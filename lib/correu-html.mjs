import { escaparHtml } from "./html.mjs";

/**
 * Disseny dels correus d aulaia.cat. Funcio pura: rep el contingut i torna HTML.
 *
 * El text pla continua sent la font: els paragrafs surten de les mateixes linies
 * de la plantilla, i aixi les dues versions del correu no poden dir coses
 * diferents. Taules i estils en linia perque Outlook i Gmail no entenen res mes.
 * Tot valor passa per escaparHtml: hi ha noms i missatges que escriu qualsevol.
 */

const WEB = "https://www.aulaia.cat";
const URL_DADES = `${WEB}/privacitat`;
const LLETRA = "font-family:Inter,'Segoe UI',Helvetica,Arial,sans-serif;";
const INK = "#0B2540", BLAU = "#0B4A8A", GRIS = "#566B80", FONS = "#F3F8FC", RATLLA = "#D2DFEB";

export function urlProjectes(es) {
  return `${WEB}${es ? "/es" : ""}/#apps`;
}

/**
 * Peu de text pla dels correus a docents: projectes i proteccio de dades. L acord
 * de tractament (/acord) no s enllaça: encara no te cap versio vigent.
 */
export function peuText(es, { projectes = true, baixa = "" } = {}) {
  return es ? [
    ...(projectes ? ["", "Conoce todos los proyectos:", urlProjectes(es)] : []),
    ...(baixa ? ["", "No recibir más información de otros proyectos:", baixa] : []),
    "", "Protección de datos:", URL_DADES, "Para consultar, corregir o borrar tus datos, escribe a hola@aulaia.cat.",
  ] : [
    ...(projectes ? ["", "Coneix tots els projectes:", urlProjectes(es)] : []),
    ...(baixa ? ["", "No rebre més informació d'altres projectes:", baixa] : []),
    "", "Protecció de dades:", URL_DADES, "Per consultar, corregir o esborrar les teves dades, escriu a hola@aulaia.cat.",
  ];
}

/** Fins a `maxim` apps en servei: primer les relacionades amb la del correu, despres la resta del cataleg. */
export function triarProjectes(apps, slug, maxim = 4) {
  const actual = apps.find(a => a.slug === slug);
  const enServei = a => a && a.estat === "produccio" && a.slug !== slug;
  const relacionades = (actual?.relacionats || []).map(s => apps.find(a => a.slug === s));
  return [...new Set([...relacionades, ...apps])].filter(enServei).slice(0, maxim);
}

/** Agrupa les linies en paragrafs: una linia buida en separa dos. */
function paragrafs(linies) {
  const grups = [[]];
  for (const l of linies.join("\n").split("\n")) {
    if (l.trim()) grups.at(-1).push(l);
    else if (grups.at(-1).length) grups.push([]);
  }
  return grups.filter(g => g.length);
}

function linia(l) {
  const net = escaparHtml(l);
  if (/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(l)) return `<a href="mailto:${net}" style="color:${BLAU};">${net}</a>`;
  if (l === "aulaia.cat") return `<a href="${WEB}" style="color:${BLAU};">aulaia.cat</a>`;
  return net;
}

const p = (grup, estil = "") =>
  `<p style="margin:0 0 16px;${LLETRA}font-size:16px;line-height:1.6;color:${INK};${estil}">${grup.map(linia).join("<br>")}</p>`;

function blocBoto(enllac, boto, t) {
  // Nomes https (o http en local): mai un javascript: a un href.
  if (!enllac || !/^https?:\/\//i.test(enllac)) return "";
  const url = escaparHtml(enllac);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 16px;"><tr><td bgcolor="${BLAU}" style="border-radius:6px;"><a href="${url}" style="display:inline-block;padding:14px 26px;${LLETRA}font-size:16px;font-weight:600;line-height:1.3;color:#FFFFFF;text-decoration:none;">${escaparHtml(boto)}</a></td></tr></table>
<p style="margin:0 0 24px;${LLETRA}font-size:13px;line-height:1.5;color:${GRIS};">${t.alternativa}<br><a href="${url}" style="color:${BLAU};word-break:break-all;">${url}</a></p>`;
}

function blocCamps(camps) {
  if (!camps?.length) return "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;border-top:1px solid ${RATLLA};">${camps.map(([nom, valor]) =>
    `<tr><td width="120" valign="top" style="padding:10px 12px 10px 0;border-bottom:1px solid ${RATLLA};${LLETRA}font-size:14px;line-height:1.5;color:${GRIS};">${escaparHtml(nom)}</td><td valign="top" style="padding:10px 0;border-bottom:1px solid ${RATLLA};${LLETRA}font-size:15px;line-height:1.5;color:${INK};word-break:break-word;">${linia(String(valor || "—"))}</td></tr>`
  ).join("")}</table>`;
}

function blocProjectes(projectes, es, t) {
  if (!projectes?.length) return "";
  const base = `${WEB}${es ? "/es" : ""}/apps/`;
  return `<tr><td class="marge" style="padding:28px 36px 32px;border-top:1px solid ${RATLLA};">
<h2 style="margin:0 0 6px;${LLETRA}font-size:18px;line-height:1.3;font-weight:700;color:${INK};">${t.projectesTitol}</h2>
<p style="margin:0 0 12px;${LLETRA}font-size:15px;line-height:1.5;color:${GRIS};">${t.projectesText}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${projectes.map(a => {
    const url = base + encodeURIComponent(a.slug);
    return `<tr><td width="56" style="padding:10px 0;"><a href="${url}"><img src="${WEB}/icones/${encodeURIComponent(a.slug)}-192.png" width="44" height="44" alt="" style="display:block;border:0;border-radius:9px;"></a></td><td style="padding:10px 0;${LLETRA}font-size:15px;line-height:1.4;"><a href="${url}" style="color:${INK};font-weight:600;text-decoration:none;">${escaparHtml(a.nom)}</a><br><span style="font-size:14px;color:${GRIS};">${escaparHtml(a.categoria)}</span></td></tr>`;
  }).join("")}</table>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:14px 0 0;"><tr><td style="border:1px solid ${BLAU};border-radius:6px;"><a href="${urlProjectes(es)}" style="display:inline-block;padding:11px 20px;${LLETRA}font-size:15px;font-weight:600;color:${BLAU};text-decoration:none;">${t.projectesBoto}</a></td></tr></table>
</td></tr>`;
}

const TEXTOS = {
  ca: {
    alternativa: "Si el botó no funciona, copia aquest enllaç al navegador:",
    projectesTitol: "Coneix la resta de projectes",
    projectesText: "Aplicacions gratuïtes per a l'aula, fetes des d'un institut públic.",
    projectesBoto: "Veure tots els projectes",
    peu: "Institut Escola Industrial de Sabadell",
    dades: "Protecció de dades",
    baixa: "No rebre més informació d'altres projectes",
    drets: "Per consultar, corregir o esborrar les teves dades, escriu a",
  },
  es: {
    alternativa: "Si el botón no funciona, copia este enlace en el navegador:",
    projectesTitol: "Conoce el resto de proyectos",
    projectesText: "Aplicaciones gratuitas para el aula, hechas desde un instituto público.",
    projectesBoto: "Ver todos los proyectos",
    peu: "Institut Escola Industrial de Sabadell",
    dades: "Protección de datos",
    baixa: "No recibir más información de otros proyectos",
    drets: "Para consultar, corregir o borrar tus datos, escribe a",
  },
};

/**
 * @param {{titol: string, linies: string[], enllac?: string, boto?: string,
 *   camps?: [string, string][], projectes?: object[], es?: boolean}} correu
 * `linies`: el text pla. La linia que es l enllaç es converteix en boto, i el que
 * ve despres de «—» (la presentacio d en Fabio) va en un bloc a part.
 */
export function htmlCorreu({ titol, linies, enllac, boto, camps, projectes, baixa, drets = false, es = false }) {
  const t = TEXTOS[es ? "es" : "ca"];
  const tall = linies.indexOf("—");
  const cos = paragrafs(tall < 0 ? linies : linies.slice(0, tall));
  const presentacio = tall < 0 ? [] : paragrafs(linies.slice(tall + 1));
  const ambBoto = Boolean(enllac && boto);
  const posicio = ambBoto ? cos.findIndex(g => g.length === 1 && g[0] === enllac) : -1;
  const abans = posicio < 0 ? cos : cos.slice(0, posicio);
  const despres = posicio < 0 ? [] : cos.slice(posicio + 1);
  // El text que la safata ensenya al costat de l assumpte.
  const previ = cos.find(g => !/^Hola\b/.test(g[0]) && g[0] !== enllac)?.join(" ") || titol;

  return `<!DOCTYPE html>
<html lang="${es ? "es" : "ca"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${escaparHtml(titol)}</title>
<style>@media (max-width:620px){.marge{padding-left:22px!important;padding-right:22px!important}}</style></head>
<body style="margin:0;padding:0;background:${FONS};">
<div style="display:none;max-height:0;overflow:hidden;">${escaparHtml(previ.slice(0, 140))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${FONS}"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="max-width:600px;background:#FFFFFF;border:1px solid ${RATLLA};border-radius:10px;text-align:left;">
<tr><td class="marge" style="padding:24px 36px;border-bottom:1px solid ${RATLLA};"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:12px;"><a href="${WEB}"><img src="${WEB}/icon-192.png" width="36" height="36" alt="" style="display:block;border:0;"></a></td><td style="${LLETRA}font-size:20px;font-weight:700;"><a href="${WEB}" style="color:${INK};text-decoration:none;">aulaia.cat</a></td></tr></table></td></tr>
<tr><td class="marge" style="padding:32px 36px 16px;">
<h1 style="margin:0 0 20px;${LLETRA}font-size:25px;line-height:1.25;font-weight:700;color:${INK};">${escaparHtml(titol)}</h1>
${abans.map(g => p(g)).join("\n")}
${blocCamps(camps)}
${ambBoto ? blocBoto(enllac, boto, t) : ""}
${despres.map(g => p(g)).join("\n")}
</td></tr>
${presentacio.length ? `<tr><td class="marge" style="padding:24px 36px 12px;border-top:1px solid ${RATLLA};">
<h2 style="margin:0 0 10px;${LLETRA}font-size:16px;line-height:1.3;font-weight:700;color:${INK};">${escaparHtml(presentacio[0].join(" "))}</h2>
${presentacio.slice(1).map(g => p(g, `font-size:15px;color:${GRIS};margin-bottom:12px;`)).join("\n")}
</td></tr>` : ""}
${blocProjectes(projectes, es, t)}
</table>
<p style="margin:20px 0 0;${LLETRA}font-size:13px;line-height:1.6;color:${GRIS};">aulaia.cat · ${t.peu}<br><a href="${URL_DADES}" style="color:${GRIS};">${t.dades}</a>${baixa ? ` &nbsp;·&nbsp; <a href="${escaparHtml(baixa)}" style="color:${GRIS};">${t.baixa}</a>` : ""}${drets ? `<br>${t.drets} <a href="mailto:hola@aulaia.cat" style="color:${GRIS};">hola@aulaia.cat</a>` : ""}</p>
</td></tr></table>
</body></html>`;
}
