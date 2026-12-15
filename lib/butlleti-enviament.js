import "server-only";
import apps from "../data/apps.json";
import { llistarArticles } from "./blog";
import { enviarCorreu } from "./correu";
import { htmlCorreu } from "./correu-html.mjs";
import { MAX_ARTICLES, articlesNous, assumpteButlleti, enIdioma, htmlButlleti, llegirNovetats, textButlleti } from "./butlleti.mjs";
import * as dades from "./butlleti-dades";

const WEB = "https://www.aulaia.cat";
export const enllacBaixa = token => `${WEB}/api/butlleti/baixa?t=${token}`;

/** Resend gratuit: 100 correus al dia per a tot. El butlletí n deixa per a les altes. */
const maximDia = () => Math.max(1, Number(process.env.BUTLLETI_MAX_DIA) || 60);
const PAUSA_MS = 600; // Resend limita les peticions per segon

/** El contingut d un butlletí en una llengua, o null si no hi queda cap article. */
export function contingut(butlleti, idioma) {
  const articles = enIdioma(butlleti.articles, llistarArticles("ca"), llistarArticles("es"), idioma);
  if (!articles.length) return null;
  return { articles, idioma, novetats: llegirNovetats(idioma === "es" ? butlleti.novetats_es : butlleti.novetats_ca, apps) };
}

/** Obre un esborrany amb els articles nous, o torna el que ja hi ha obert. null: no hi ha res de nou. */
export async function prepararEsborrany() {
  const obert = await dades.butlletiObert();
  if (obert) return obert;
  const nous = articlesNous(llistarArticles("ca"), await dades.articlesJaEnviats());
  if (!nous.length) return null;
  return dades.crearEsborrany(nous.slice(0, MAX_ARTICLES).map(a => a.slug));
}

/** La prova va nomes a l administrador, en les dues llengues. */
export async function enviarProva(butlleti) {
  const per = process.env.AVIS_ALTES_EMAIL || "fabio.martinez@escolaindustrial.org";
  for (const idioma of ["ca", "es"]) {
    const c = contingut(butlleti, idioma);
    if (!c) throw new Error("El butlletí no té cap article");
    const baixa = enllacBaixa("prova");
    await enviarCorreu({
      to: per,
      subject: `[Prova ${idioma}] ${assumpteButlleti(c.articles, idioma)}`,
      text: textButlleti({ ...c, enllacBaixa: baixa }),
      html: htmlButlleti({ ...c, enllacBaixa: baixa, avis: `<strong>Prova: només l'has rebut tu.</strong> <a href="${WEB}/panel/butlleti">Revisar i enviar al panell</a>` }),
    });
  }
}

/** Correu per confirmar la peticio feta a /butlleti. */
export async function enviarConfirmacio(per, token, idioma) {
  const es = idioma === "es";
  const enllac = `${WEB}/api/butlleti/confirmar?t=${token}`;
  const linies = es ? [
    "Hola,", "", "Has pedido recibir las publicaciones y novedades de aulaia.cat. Para apuntarte, confirma que este correo es tuyo:", "",
    enllac, "", "El enlace caduca en 48 horas. Si no lo has pedido tú, ignora este correo: no te apuntaremos.",
  ] : [
    "Hola,", "", "Has demanat rebre les publicacions i novetats d'aulaia.cat. Per apuntar-t'hi, confirma que aquest correu és teu:", "",
    enllac, "", "L'enllaç caduca en 48 hores. Si no ho has demanat tu, ignora aquest correu: no t'hi apuntarem.",
  ];
  await enviarCorreu({
    to: per,
    subject: es ? "Confirma tu suscripción · aulaia.cat" : "Confirma la teva subscripció · aulaia.cat",
    text: [...linies, "", `${es ? "Protección de datos" : "Protecció de dades"}: ${WEB}/privacitat`].join("\n"),
    html: htmlCorreu({ titol: es ? "Confirma tu suscripción" : "Confirma la teva subscripció", linies, enllac, boto: es ? "Apuntarme" : "Apuntar-m'hi", drets: true, es }),
  });
}

/** Envia fins al topall del dia. Es pot repetir: qui ja l ha rebut no el rep dues vegades. */
export async function enviarButlleti(id) {
  if (!dades.butlletiActiu()) return { ok: false, motiu: "apagat" };
  const queda = maximDia() - (await dades.enviatsUltimes24h());
  if (queda <= 0) return { ok: false, motiu: "topall" };
  if (!(await dades.pendentsDe(id, 1)).length && !(await dades.butlletiObert())?.estat?.includes("enviant")) return { ok: false, motiu: "ningu" };
  const butlleti = await dades.marcarEnviant(id);
  if (!butlleti) return { ok: false, motiu: "nofound" };
  const perIdioma = { ca: contingut(butlleti, "ca"), es: contingut(butlleti, "es") };
  if (!perIdioma.ca) return { ok: false, motiu: "articles" };

  let enviats = 0, errors = 0;
  for (const p of await dades.pendentsDe(id, queda)) {
    if (!(await dades.reservar(id, p.id))) continue;
    const c = perIdioma[p.idioma] || perIdioma.ca;
    const baixa = enllacBaixa(p.token);
    try {
      await enviarCorreu({
        to: p.correu,
        subject: assumpteButlleti(c.articles, c.idioma),
        text: textButlleti({ ...c, enllacBaixa: baixa }),
        html: htmlButlleti({ ...c, enllacBaixa: baixa }),
        // Boto de baixa que Gmail i Outlook ensenyen al costat del remitent.
        headers: { "List-Unsubscribe": `<${baixa}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        // Si Resend ja l havia acceptat i la resposta es va perdre, no el repeteix.
        idempotencia: `butlleti-${id}-${p.id}`,
      });
      enviats++;
    } catch (e) {
      errors++;
      console.error(`Butlletí ${id}, subscripció ${p.id}: ${e.message}`);
      await dades.alliberar(id, p.id);
      if (errors >= 3) break; // el servei falla: no cal insistir amb tothom
    }
    await new Promise(r => setTimeout(r, PAUSA_MS));
  }
  const falten = (await dades.pendentsDe(id, 1)).length > 0;
  if (!falten) await dades.tancarButlleti(id);
  return { ok: true, enviats, errors, falten };
}
