import "server-only";
import apps from "../data/apps.json";
import appsEs from "../data/apps.es.json";
import { htmlCorreu, peuText, triarProjectes } from "./correu-html.mjs";
import { butlletiActiu, preferencies } from "./butlleti-dades";

const API = "https://api.resend.com/emails";

/**
 * Enviament de correu amb Resend.
 * Mentre el domini no estigui verificat, RESEND_FROM pot ser
 * onboarding@resend.dev, que Resend deixa fer servir per a proves.
 * `html` es opcional; el text pla hi va sempre.
 */
export async function enviarCorreu({ to, subject, text, html, replyTo, from: remitent, headers, idempotencia }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("Falta RESEND_API_KEY");
  const from = remitent || process.env.RESEND_FROM || "aulaia.cat <onboarding@resend.dev>";

  const res = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(idempotencia ? { "Idempotency-Key": idempotencia } : {}) },
    body: JSON.stringify({ from, to: [to], subject, text, ...(html ? { html } : {}), reply_to: replyTo || "hola@aulaia.cat", ...(headers ? { headers } : {}) }),
  });

  if (!res.ok) {
    const cos = await res.text().catch(() => "");
    throw new Error(`Resend ha respost ${res.status}: ${cos.slice(0, 200)}`);
  }
  return res.json();
}

/** Altres apps per ensenyar al peu d un correu, amb la categoria en la seva llengua. */
export function projectesDe(slug, es = false) {
  return triarProjectes(apps, slug).map(a => ({
    slug: a.slug, nom: a.nom, categoria: (es && appsEs[a.slug]?.categoria) || a.categoria,
  }));
}

/**
 * Bloc de projectes i enllaç de baixa d un correu de servei. Amb el butlletí
 * apagat surt el bloc i prou. Encès, qui s ha donat de baixa no el veu, i si no
 * es pot saber (base de dades caiguda) tampoc s ensenya: el correu surt igual.
 */
export async function peuDe(per, slug, es) {
  let baixa = "";
  if (butlletiActiu()) {
    try {
      const pref = await preferencies(per);
      if (!pref.projectes) return { projectes: [], text: peuText(es, { projectes: false }) };
      baixa = `https://www.aulaia.cat/api/butlleti/baixa?t=${pref.token}`;
    } catch (e) {
      console.error("Preferències de correu: " + e.message);
      return { projectes: [], text: peuText(es, { projectes: false }) };
    }
  }
  return { projectes: projectesDe(slug, es), baixa, text: peuText(es, { baixa }) };
}

export async function enviarCorreuValidacio(solicitud) {
  const app = apps.find(a => a.slug === solicitud.app);
  const nom = app?.nom || solicitud.app;
  const enConstruccio = app && app.estat !== "produccio";
  // Hi ha apps en servei on el centre encara no pot entrar el dia que el
  // validem, perquè el compte l'hi hem de crear nosaltres. A aquestes no els
  // podem prometre accés immediat: se'ls avisa quan el compte estigui llest.
  const altaManual = Boolean(app && app.altaManual);

  const cos = enConstruccio
    ? `${nom} encara està en construcció. T'avisarem personalment quan estigui llest perquè el vostre centre sigui dels primers a provar-lo.`
    : altaManual
    ? `Ara us preparem l'accés: a ${nom} els comptes els donem d'alta nosaltres, un per un. T'escriurem a aquest mateix correu quan el del vostre centre estigui llest i ja hi pugueu entrar. No cal que facis res més mentrestant.`
    : `Ja podeu començar a fer-lo servir amb aquest mateix correu (${solicitud.contacte_email}).`;

  // Nomes hi ha boto si avui ja s hi pot entrar.
  const enllac = !enConstruccio && !altaManual && app?.url ? app.url : "";

  const linies = [
    `Hola ${solicitud.contacte_nom},`,
    "",
    `Hem validat la sol·licitud d'accés de ${solicitud.centre} a ${nom}.`,
    "",
    cos,
    "",
    ...(enllac ? [enllac, ""] : []),
    "Si tens qualsevol dubte, respon a aquest correu i te'l resolem.",
    "",
    "Fabio Martínez",
    "aulaia.cat",
  ];

  const peu = await peuDe(solicitud.contacte_email, solicitud.app, false);

  return enviarCorreu({
    to: solicitud.contacte_email,
    subject: `Accés validat a ${nom} · aulaia.cat`,
    text: [...linies, ...peu.text].join("\n"),
    html: htmlCorreu({
      titol: `Accés validat a ${nom}`,
      linies,
      enllac,
      boto: `Entrar a ${nom}`,
      projectes: peu.projectes,
      baixa: peu.baixa,
      drets: true,
    }),
  });
}
