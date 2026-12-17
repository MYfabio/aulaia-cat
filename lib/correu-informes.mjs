/**
 * Disseny dels correus interns que rep l'administració: resum setmanal, avisos de
 * la vigilància i sol·licituds pendents. Funcions pures: reben les mateixes dades
 * que la versió de text pla (que sempre s'envia també) i tornen HTML.
 *
 * Taules i estils en línia perquè Gmail i Outlook no entenen res més. Tot el que
 * ve de fora passa per escaparHtml.
 */
import { escaparHtml as h } from "./html.mjs";

const WEB = "https://www.aulaia.cat";
const LLETRA = "font-family:Inter,'Segoe UI',Helvetica,Arial,sans-serif;";
const INK = "#0B2540", BLAU = "#0B4A8A", GRIS = "#566B80", FONS = "#F3F8FC", RATLLA = "#D2DFEB";

// Cada to porta fons clar i text fosc, amb prou contrast també en petit.
const TONS = {
  be: { fons: "#E3F5EA", text: "#12633A", viu: "#1E8E55" },
  alerta: { fons: "#FFF1DC", text: "#8A4B00", viu: "#D9822B" },
  greu: { fons: "#FDE7E7", text: "#9B1C1C", viu: "#C93434" },
  ia: { fons: "#F0E8FB", text: "#5B2B94", viu: "#7C4DBC" },
  neutre: { fons: "#EAF1F8", text: BLAU, viu: BLAU },
};

const taula = (cos, estil = "", extra = "") =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"${extra} style="${estil}">${cos}</table>`;

const icona = slug => `${WEB}/${slug === "aulaia-cat" ? "icon-192.png" : `icones/${encodeURIComponent(slug)}-192.png`}`;

const pindola = (text, to = "neutre") =>
  `<span style="display:inline-block;padding:3px 10px;border-radius:12px;background:${TONS[to].fons};color:${TONS[to].text};${LLETRA}font-size:13px;line-height:1.4;font-weight:600;">${h(text)}</span>`;

const boto = (text, url) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${BLAU}" style="border-radius:6px;"><a href="${h(url)}" style="display:inline-block;padding:13px 24px;${LLETRA}font-size:16px;font-weight:600;line-height:1.3;color:#FFFFFF;text-decoration:none;">${h(text)}</a></td></tr></table>`;

const seccio = (titol, cos) =>
  `<tr><td class="marge" style="padding:26px 32px 0;"><h2 style="margin:0 0 10px;${LLETRA}font-size:18px;line-height:1.3;font-weight:700;color:${INK};">${h(titol)}</h2>${cos}</td></tr>`;

const frase = text => `<p style="margin:0;${LLETRA}font-size:15px;line-height:1.55;color:${GRIS};">${h(text)}</p>`;

/** Una fila per app: icona, nom, detall i, a la dreta, una píndola. */
function filaApp({ slug, nom, detall, dreta = "", to }) {
  return `<tr><td width="52" valign="top" style="padding:11px 0;border-top:1px solid ${RATLLA};"><img src="${icona(slug)}" width="38" height="38" alt="" style="display:block;border:0;border-radius:8px;"></td>`
    + `<td valign="top" style="padding:11px 10px 11px 0;border-top:1px solid ${RATLLA};${LLETRA}font-size:15px;line-height:1.45;color:${INK};"><strong>${h(nom)}</strong>${detall ? `<br><span style="font-size:14px;color:${GRIS};">${h(detall)}</span>` : ""}</td>`
    + `<td align="right" valign="top" style="padding:11px 0;border-top:1px solid ${RATLLA};white-space:nowrap;">${dreta ? pindola(dreta, to) : ""}</td></tr>`;
}

/** Barra horitzontal feta amb taula: és l'única que surt igual a tots els programes de correu. */
function barra(valor, maxim, to, alt = 10) {
  const pct = maxim > 0 ? Math.max(1, Math.min(100, Math.round((valor / maxim) * 100))) : 1;
  const tros = (w, color) => `<td width="${w}%" height="${alt}" bgcolor="${color}" style="font-size:0;line-height:0;">&nbsp;</td>`;
  return taula(`<tr>${tros(pct, TONS[to].viu)}${pct < 100 ? tros(100 - pct, "#E4ECF4") : ""}</tr>`);
}

function marc({ titolPagina, previ, capcalera, cos, peu }) {
  return `<!DOCTYPE html>
<html lang="ca"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${h(titolPagina)}</title>
<style>@media (max-width:620px){.marge{padding-left:20px!important;padding-right:20px!important}.xifra{display:inline-block!important;width:49%!important;box-sizing:border-box!important}}</style></head>
<body style="margin:0;padding:0;background:${FONS};">
<div style="display:none;max-height:0;overflow:hidden;">${h(previ)}</div>
${taula(`<tr><td align="center" style="padding:24px 10px;">${taula(`${capcalera}${cos}<tr><td style="height:30px;font-size:0;line-height:0;">&nbsp;</td></tr>`, `max-width:640px;background:#FFFFFF;border:1px solid ${RATLLA};border-radius:12px;border-collapse:separate;overflow:hidden;text-align:left;`, ' bgcolor="#FFFFFF"')}
<p style="margin:18px 0 0;${LLETRA}font-size:13px;line-height:1.6;color:${GRIS};">${peu}</p></td></tr>`, "", ` bgcolor="${FONS}"`)}
</body></html>`;
}

const franja = ({ color, sobre, titol, sota }) =>
  `<tr><td class="marge" bgcolor="${color}" style="padding:26px 32px;background:${color};">`
  + taula(`<tr><td width="44" valign="top" style="padding-top:2px;"><img src="${WEB}/icon-192.png" width="32" height="32" alt="" style="display:block;border:0;border-radius:7px;"></td><td style="${LLETRA}color:#FFFFFF;"><div style="font-size:14px;line-height:1.4;color:#FFFFFF;">${h(sobre)}</div><h1 style="margin:2px 0 0;${LLETRA}font-size:24px;line-height:1.25;font-weight:700;color:#FFFFFF;">${h(titol)}</h1>${sota ? `<div style="margin-top:6px;font-size:15px;line-height:1.5;color:#FFFFFF;">${h(sota)}</div>` : ""}</td></tr>`)
  + `</td></tr>`;

const PEU = `aulaia.cat · Correu automàtic per a l'administració · <a href="${WEB}/panel" style="color:${GRIS};">Obre el panell</a>`;

const usd = n => `${n.toFixed(2).replace(".", ",")} $`;
const temps = min => (min >= 120 ? `${Math.round(min / 60)} h` : `${min} min`);
const suma = (llista, camp) => llista.reduce((n, x) => n + (x[camp] || 0), 0);
const plural = (n, un, molts) => `${n} ${n === 1 ? un : molts}`;

/**
 * Resum setmanal. `dades` és el mateix objecte que rep construirCorreu
 * (lib/resum-setmanal.mjs); `motius` són els textos de les fallades d'IA.
 */
export function htmlResumSetmanal(dades, nomApp, { limitRailway = 15, motius = {} } = {}) {
  const { setmana, caigudes, publicacions, errors, persones, cost } = dades;
  const falta = new Set(dades.noDisponible ?? []);
  const senseAvisos = falta.has("avisos");
  const fmt = d => d.split("-").reverse().slice(0, 2).join("/");
  const dates = `${fmt(setmana.dies[0])} – ${fmt(setmana.dies[6])}`;
  const { noves, pendents } = dades.solicituds ?? { noves: [], pendents: null };

  const nCaigudes = caigudes.reduce((n, c) => n + (c.vegades || 1), 0);
  const nPubli = suma(publicacions, "fallida") + suma(publicacions, "encallada") + suma(publicacions, "noRespon");
  const nIa = suma(errors.ia, "total"), nAltres = suma(errors.altres, "n");
  const nAltes = suma(persones, "altes");
  const passa = new Set([...caigudes, ...publicacions, ...errors.ia, ...errors.altres].map(x => x.app)).size;

  const sota = senseAvisos ? "Aquesta setmana no s'han pogut llegir els avisos: no se sap si hi ha hagut incidències."
    : passa ? `${plural(passa, "app té", "apps tenen")} alguna cosa per mirar.` : "Tot ha anat bé: cap caiguda, cap publicació fallida i cap error.";

  // --- Les quatre xifres ---
  const xifra = (n, etiqueta, to) =>
    `<td class="xifra" width="25%" valign="top" style="padding:4px;">${taula(`<tr><td align="center" bgcolor="${TONS[to].fons}" style="padding:14px 6px;border-radius:8px;${LLETRA}color:${TONS[to].text};"><div style="font-size:28px;line-height:1.1;font-weight:700;">${h(n)}</div><div style="font-size:13px;line-height:1.35;margin-top:4px;">${h(etiqueta)}</div></td></tr>`)}</td>`;
  const x = (n, etiqueta, dolent) => (senseAvisos ? xifra("?", etiqueta, "neutre") : xifra(n, etiqueta, n ? dolent : "be"));
  const xifres = `<tr><td class="marge" style="padding:20px 28px 0;">${taula(`<tr>${x(nCaigudes, nCaigudes === 1 ? "caiguda" : "caigudes", "greu")}${x(nPubli, "publicacions amb problemes", "alerta")}${x(nIa + nAltres, "avisos d'error", "ia")}${senseAvisos ? xifra("?", "altes de persones", "neutre") : xifra(nAltes, "altes de persones", "neutre")}</tr>`)}</td></tr>`;

  const blocs = [];

  if (pendents) {
    blocs.push(`<tr><td class="marge" style="padding:20px 32px 0;">${taula(`<tr><td bgcolor="${TONS.neutre.fons}" style="padding:18px 20px;border-radius:8px;"><p style="margin:0 0 12px;${LLETRA}font-size:16px;line-height:1.45;color:${INK};"><strong>${h(plural(pendents, "sol·licitud espera", "sol·licituds esperen"))}</strong> que la validis.</p>${boto("Revisa les sol·licituds", `${WEB}/panel/altes`)}</td></tr>`)}</td></tr>`);
  }

  if (!senseAvisos) {
    const files = [
      ...caigudes.map(c => filaApp({
        slug: c.app, nom: nomApp(c.app), to: "greu",
        detall: `${plural(c.vegades || 1, "caiguda", "caigudes")}, uns ${temps(c.minuts)} sense respondre`,
        dreta: c.seguiaCaiguda ? "Seguia caiguda diumenge" : "Ha tornat",
        ...(c.seguiaCaiguda ? {} : { to: "be" }),
      })),
      ...publicacions.map(p => filaApp({
        slug: p.app, nom: nomApp(p.app), to: "alerta", dreta: "Publicació",
        detall: [p.fallida && plural(p.fallida, "fallida", "fallides"), p.encallada && plural(p.encallada, "encallada", "encallades"), p.noRespon && `${p.noRespon} sense resposta`].filter(Boolean).join(", "),
      })),
      ...errors.ia.map(e => filaApp({
        slug: e.app, nom: nomApp(e.app), to: "ia", dreta: plural(e.total, "avís d'IA", "avisos d'IA"),
        detall: Object.entries(e.motius).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${motius[k] || k}: ${n}`).join(" · "),
      })),
      ...errors.altres.map(e => filaApp({ slug: e.app, nom: nomApp(e.app), to: "alerta", dreta: plural(e.n, "error", "errors"), detall: "Altres errors de l'app" })),
    ];
    if (files.length) blocs.push(seccio("Què ha passat", taula(files.join(""))));
  }

  // --- Altes ---
  const altes = [];
  if (noves.length) {
    altes.push(taula(noves.map(s => filaApp({ slug: s.app, nom: s.centre, detall: `Demana ${nomApp(s.app)}`, dreta: "Nou centre", to: "be" })).join("")));
  } else if (!falta.has("sol·licituds")) altes.push(frase("Cap centre nou ha demanat accés aquesta setmana."));
  if (persones.length) {
    altes.push(`<p style="margin:16px 0 6px;${LLETRA}font-size:15px;line-height:1.4;font-weight:600;color:${INK};">Persones a les apps</p>`
      + taula(persones.map(p => filaApp({
        slug: p.app, nom: nomApp(p.app), dreta: p.altes ? `+${p.altes}` : "", to: "be",
        detall: [p.invitades && plural(p.invitades, "invitada", "invitades"), p.baixes && plural(p.baixes, "baixa", "baixes"), p.canvisRol && plural(p.canvisRol, "canvi de rol", "canvis de rol")].filter(Boolean).join(", "),
      })).join("")));
  }
  if (altes.length) blocs.push(seccio("Altes", altes.join("")));

  // --- Despesa ---
  const despesa = [];
  const r = cost?.railway;
  if (r) {
    const sobre = r.previst > limitRailway;
    const to = sobre ? "greu" : r.previst > limitRailway * 0.8 ? "alerta" : "be";
    despesa.push(taula(`<tr><td style="${LLETRA}font-size:15px;line-height:1.5;color:${INK};"><strong>Servidors (Railway)</strong></td><td align="right">${pindola(sobre ? "Per sobre del límit" : "Dins del límit", to)}</td></tr>`)
      + `<div style="height:8px;font-size:0;line-height:0;">&nbsp;</div>${barra(r.previst, limitRailway, to)}`
      + `<p style="margin:8px 0 0;${LLETRA}font-size:14px;line-height:1.5;color:${GRIS};">${h(`${usd(r.actual)} gastats aquest mes. Previsió a final de mes: ${usd(r.previst)}, amb un límit de ${limitRailway} $.`)}</p>`);
  } else despesa.push(frase("No s'ha pogut llegir la despesa de Railway."));
  const perApp = (cost?.perApp ?? []).filter(p => p.usd > 0 || p.senseTarifa);
  const anthropic = cost?.anthropic;
  if (anthropic != null) despesa.push(`<p style="margin:16px 0 0;${LLETRA}font-size:15px;line-height:1.5;color:${INK};"><strong>Claude (Anthropic)</strong>: ${h(usd(anthropic))} aquesta setmana.</p>`);
  if (perApp.length) {
    const maxim = Math.max(...perApp.map(p => p.usd));
    despesa.push(`<p style="margin:16px 0 8px;${LLETRA}font-size:15px;line-height:1.4;font-weight:600;color:${INK};">IA per app, cost estimat</p>`
      + taula(perApp.slice(0, 8).map(p => `<tr><td width="38%" style="padding:5px 10px 5px 0;${LLETRA}font-size:14px;line-height:1.35;color:${INK};">${h(nomApp(p.app))}</td><td style="padding:5px 0;">${barra(p.usd, maxim, "neutre", 8)}</td><td width="76" align="right" style="padding:5px 0 5px 10px;${LLETRA}font-size:14px;color:${INK};white-space:nowrap;">${h(usd(p.usd))}${p.senseTarifa ? " *" : ""}</td></tr>`).join(""))
      + (perApp.some(p => p.senseTarifa) ? `<p style="margin:6px 0 0;${LLETRA}font-size:13px;line-height:1.4;color:${GRIS};">* Algun model no té tarifa: el cost real és més alt.</p>` : "")
      + (perApp.length > 8 ? `<p style="margin:6px 0 0;${LLETRA}font-size:13px;line-height:1.4;color:${GRIS};">I ${perApp.length - 8} apps més, amb menys cost.</p>` : ""));
  }
  blocs.push(seccio("Despesa", despesa.join("")));

  if (falta.size) {
    blocs.push(`<tr><td class="marge" style="padding:22px 32px 0;">${taula(`<tr><td bgcolor="${TONS.alerta.fons}" style="padding:14px 18px;border-radius:8px;${LLETRA}font-size:14px;line-height:1.5;color:${TONS.alerta.text};"><strong>No s'ha pogut llegir:</strong> ${h([...falta].join(", "))}. Aquestes dades falten al resum.</td></tr>`)}</td></tr>`);
  }
  blocs.push(`<tr><td class="marge" style="padding:26px 32px 0;">${boto("Obre el panell", `${WEB}/panel`)}</td></tr>`);

  return marc({
    titolPagina: `Resum setmanal ${dates}`, previ: sota,
    capcalera: franja({ color: senseAvisos || passa ? INK : TONS.be.text, sobre: `Setmana del ${dates}`, titol: "Resum setmanal", sota }),
    cos: xifres + blocs.join(""), peu: PEU,
  });
}

const ESTATS = {
  caiguda: { to: "greu", curt: "Caiguda", que: "No respon." },
  "publicacio-fallida": { to: "alerta", curt: "Publicació fallida", que: "La publicació ha fallat. Segueix en marxa la versió anterior." },
  "publicacio-no-respon": { to: "alerta", curt: "No respon", que: "S'ha publicat, però la web no respon." },
  "publicacio-encallada": { to: "alerta", curt: "Encallada", que: "Porta més de 25 minuts publicant-se." },
  "ia-falla": { to: "ia", curt: "Falla la IA", que: "" },
  recuperada: { to: "be", curt: "Torna a funcionar", que: "Torna a respondre." },
};
const ORDRE = Object.keys(ESTATS);
const minuscula = t => t.charAt(0).toLowerCase() + t.slice(1);
const majuscula = t => t.charAt(0).toUpperCase() + t.slice(1);

/** Avís de la vigilància. `canvis` és la llista ja validada per llegirAvis. */
export function htmlVigilancia(canvis, nomApp, { motiusIa = {}, nota = "" } = {}) {
  const llista = [...canvis].sort((a, b) => ORDRE.indexOf(a.estat) - ORDRE.indexOf(b.estat));
  const pitjor = ESTATS[llista[0].estat];
  const una = llista.length === 1;
  const problemes = llista.filter(c => c.estat !== "recuperada").length;
  const titol = una ? `${nomApp(llista[0].app)}: ${minuscula(pitjor.curt)}`
    : problemes ? `${plural(problemes, "app necessita", "apps necessiten")} atenció` : `${llista.length} apps tornen a funcionar`;
  const files = llista.map(c => {
    const e = ESTATS[c.estat];
    const dades = [
      c.estat === "ia-falla" ? majuscula(motiusIa[c.motiu] || c.motiu) + "." : e.que,
      c.vegades ? `${plural(c.vegades, "vegada", "vegades")} en l'última hora.` : "",
      c.codi ? `Codi ${c.codi}${c.segons != null ? `, en ${String(c.segons).replace(".", ",")} s` : ""}.` : "",
      c.model ? `Model ${c.model}.` : "", c.versio ? `Versió ${c.versio}.` : "",
    ].filter(Boolean).join(" ");
    return filaApp({ slug: c.app, nom: nomApp(c.app), detall: dades, dreta: e.curt, to: e.to });
  });

  const hiHa = fn => llista.some(c => fn(c.estat));
  const passos = [];
  if (hiHa(e => e === "caiguda" || e === "publicacio-no-respon")) passos.push("Obre la web. Si tampoc et carrega, demana a Claude que miri els registres a Railway i la torni a posar en marxa.");
  if (hiHa(e => e === "publicacio-fallida" || e === "publicacio-encallada")) passos.push("Demana a Claude que miri per què no s'ha publicat i ho torni a provar. La gent segueix veient la versió anterior.");
  if (hiHa(e => e === "ia-falla")) passos.push("L'app segueix funcionant i el docent pot fer la feina a mà. Si és la quota del dia, espera a demà o amplia-la; si és el model, demana a Claude que el canviï.");
  const accio = passos.length
    ? seccio("Què has de fer", passos.map(t => `<p style="margin:0 0 10px;${LLETRA}font-size:15px;line-height:1.55;color:${INK};">${h(t)}</p>`).join(""))
    : seccio("Què has de fer", frase("Res. Només és perquè ho sàpigues."));
  const nomesIa = llista.every(c => c.estat === "ia-falla");

  return marc({
    titolPagina: titol, previ: llista.map(c => `${nomApp(c.app)}: ${minuscula(ESTATS[c.estat].curt)}`).join(" · "),
    capcalera: franja({ color: TONS[pitjor.to].text, sobre: "Vigilància de les apps", titol, sota: nota }),
    cos: `<tr><td class="marge" style="padding:14px 32px 0;">${taula(files.join(""))}</td></tr>${accio}<tr><td class="marge" style="padding:18px 32px 0;">${nomesIa ? boto("Mira els avisos", `${WEB}/panel/avisos`) : boto("Mira l'estat de les apps", `${WEB}/panel`)}</td></tr>`,
    peu: PEU,
  });
}

/** Sol·licituds pendents, quan es demanen per correu des del panell. */
export function htmlPendents(solicituds, nomApp) {
  const n = solicituds.length;
  const files = solicituds.map(s => filaApp({
    slug: s.app, nom: s.centre, to: "neutre", dreta: nomApp(s.app),
    detall: [s.contacte_nom, s.contacte_email, s.localitat, s.codi_centre && `codi ${s.codi_centre}`].filter(Boolean).join(" · "),
  }));
  return marc({
    titolPagina: "Sol·licituds pendents", previ: plural(n, "sol·licitud per validar", "sol·licituds per validar"),
    capcalera: franja({ color: INK, sobre: "Altes", titol: plural(n, "sol·licitud per validar", "sol·licituds per validar") }),
    cos: `<tr><td class="marge" style="padding:14px 32px 0;">${taula(files.join(""))}</td></tr><tr><td class="marge" style="padding:22px 32px 0;">${boto("Revisa les sol·licituds", `${WEB}/panel/altes`)}</td></tr>`,
    peu: PEU,
  });
}
