import { escaparHtml } from "./html.mjs";

/**
 * Butlletí quinzenal: tria d articles i plantilla. Funcions pures, sense xarxa
 * ni base de dades (aixo es a butlleti-dades.js i butlleti-enviament.js).
 */

const WEB = "https://www.aulaia.cat";
const LLETRA = "font-family:Inter,'Segoe UI',Helvetica,Arial,sans-serif;";
const INK = "#0B2540", BLAU = "#0B4A8A", GRIS = "#566B80", RATLLA = "#D2DFEB";

export const MAX_ARTICLES = 4;
/** Un article mes vell que aixo ja no es novetat, encara que no s hagi enviat mai. */
export const DIES_NOVETAT = 35;
export const MAX_NOVETATS = 1500;

/** Articles publicats fa poc que no han sortit a cap butlletí enviat, del mes nou al mes vell. */
export function articlesNous(articles, jaEnviats, ara = new Date()) {
  const avui = ara.toISOString().slice(0, 10);
  const limit = new Date(ara.getTime() - DIES_NOVETAT * 86400000).toISOString().slice(0, 10);
  const fora = new Set(jaEnviats);
  return articles.filter(a => a.data >= limit && a.data <= avui && !fora.has(a.slug));
}

/** Els articles triats (slugs en catala) en la llengua de qui llegeix; si no hi ha traduccio, en catala. */
export function enIdioma(slugs, articlesCa, articlesEs, idioma) {
  return slugs.map(s => {
    const es = idioma === "es" && articlesEs.find(a => a.original === s);
    return es || articlesCa.find(a => a.slug === s);
  }).filter(Boolean);
}

/** Una novetat per linia. «Ullada: text» ensenya la icona i el nom de l app. */
export function llegirNovetats(text, apps) {
  return String(text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const tall = l.indexOf(":");
    const nom = tall > 0 ? l.slice(0, tall).trim().toLowerCase() : "";
    const app = nom && apps.find(a => a.nom.toLowerCase() === nom);
    return app ? { slug: app.slug, nom: app.nom, text: l.slice(tall + 1).trim() } : { text: l };
  });
}

const T = {
  ca: {
    butlleti: "Butlletí aulaia.cat", llegir: "Llegir l'article", novetats: "Novetats de les aplicacions",
    tots: "Veure tots els projectes", baixa: "Donar-me de baixa", dades: "Protecció de dades",
    motiu: "Reps aquest correu perquè vas demanar rebre les publicacions i novetats d'aulaia.cat.",
    articles: "Articles",
  },
  es: {
    butlleti: "Boletín aulaia.cat", llegir: "Leer el artículo", novetats: "Novedades de las aplicaciones",
    tots: "Ver todos los proyectos", baixa: "Darme de baja", dades: "Protección de datos",
    motiu: "Recibes este correo porque pediste recibir las publicaciones y novedades de aulaia.cat.",
    articles: "Artículos",
  },
};

export function assumpteButlleti(articles, idioma) {
  return `${T[idioma].butlleti}: ${articles[0].titol}`.slice(0, 180);
}

const retalla = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n)).replace(/[\s,.;:]+$/, "") + "…");
const urlArticle = a => `${WEB}${a.lang === "es" ? "/es" : ""}/blog/${encodeURIComponent(a.slug)}`;

/**
 * La imatge passa per l optimitzador del web: la fa petita i, si es webp, la
 * torna en JPEG als programes de correu que no l entenen (Outlook).
 */
const urlImatge = (a, amplada) => `${WEB}/_next/image?url=${encodeURIComponent(a.imatge)}&amp;w=${amplada}&amp;q=75`;

const dataLlarga = (data, idioma) =>
  new Intl.DateTimeFormat(idioma === "es" ? "es-ES" : "ca-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" }).format(data);

export function textButlleti({ articles, novetats = [], idioma = "ca", enllacBaixa }) {
  const t = T[idioma];
  return [
    t.butlleti, "",
    ...articles.flatMap(a => [a.titol, a.resum, urlArticle(a), ""]),
    ...(novetats.length ? [t.novetats, "", ...novetats.map(n => `- ${n.nom ? n.nom + ": " : ""}${n.text}`), ""] : []),
    "—", t.motiu, `${t.baixa}: ${enllacBaixa}`, `${t.dades}: ${WEB}/privacitat`,
  ].join("\n");
}

export function htmlButlleti({ articles, novetats = [], idioma = "ca", enllacBaixa, data = new Date(), avis = "" }) {
  const t = T[idioma];
  const [primer, ...resta] = articles;
  const e = escaparHtml;
  const img = (a, w, estil) => a.imatge
    ? `<a href="${e(urlArticle(a))}"><img src="${urlImatge(a, w === 640 ? 1200 : 640)}" width="${w}" alt="${e(a.imatgeAlt)}" style="display:block;width:100%;height:auto;border:0;${estil}"></a>` : "";

  return `<!DOCTYPE html>
<html lang="${idioma}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${e(t.butlleti)}</title>
<style>@media (max-width:620px){.marge{padding-left:22px!important;padding-right:22px!important}.col{display:block!important;width:100%!important;padding:0 0 12px!important}.gran{font-size:25px!important}}</style></head>
<body style="margin:0;padding:0;background:#F3F8FC;">
<div style="display:none;max-height:0;overflow:hidden;">${e(retalla(primer.resum, 140))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F3F8FC"><tr><td align="center" style="padding:28px 12px;">
${avis ? `<p style="max-width:600px;margin:0 0 18px;${LLETRA}font-size:15px;line-height:1.5;color:${INK};">${avis}</p>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="max-width:640px;background:#FFFFFF;border:1px solid ${RATLLA};border-radius:10px;text-align:left;">
<tr><td class="marge" style="padding:24px 36px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="48"><a href="${WEB}"><img src="${WEB}/icon-192.png" width="36" height="36" alt="" style="display:block;border:0;"></a></td><td style="${LLETRA}font-size:20px;font-weight:700;"><a href="${WEB}" style="color:${INK};text-decoration:none;">aulaia.cat</a></td><td align="right" style="${LLETRA}font-size:14px;color:${GRIS};">${e(dataLlarga(data, idioma))}</td></tr></table></td></tr>
${primer.imatge ? `<tr><td>${img(primer, 640, "")}</td></tr>` : ""}
<tr><td class="marge" style="padding:26px 36px 32px;">
<h1 class="gran" style="margin:0 0 12px;${LLETRA}font-size:30px;line-height:1.2;font-weight:700;"><a href="${e(urlArticle(primer))}" style="color:${INK};text-decoration:none;">${e(primer.titol)}</a></h1>
<p style="margin:0 0 20px;${LLETRA}font-size:16px;line-height:1.6;color:${GRIS};">${e(retalla(primer.resum, 240))}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${BLAU}" style="border-radius:6px;"><a href="${e(urlArticle(primer))}" style="display:inline-block;padding:13px 24px;${LLETRA}font-size:16px;font-weight:600;color:#FFFFFF;text-decoration:none;">${t.llegir}</a></td></tr></table>
</td></tr>
${resta.map(a => `<tr><td class="marge" style="padding:24px 36px;border-top:1px solid ${RATLLA};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${a.imatge ? `<td class="col" width="210" valign="top" style="padding-right:20px;">${img(a, 210, "border-radius:6px;")}</td>` : ""}<td class="col" valign="top"><a href="${e(urlArticle(a))}" style="${LLETRA}font-size:18px;line-height:1.3;font-weight:700;color:${INK};text-decoration:none;">${e(a.titol)}</a><p style="margin:8px 0 0;${LLETRA}font-size:15px;line-height:1.55;color:${GRIS};">${e(retalla(a.resum, 130))}</p></td></tr></table></td></tr>`).join("\n")}
${novetats.length ? `<tr><td class="marge" bgcolor="#E7F0F8" style="padding:26px 36px 28px;border-top:1px solid ${RATLLA};"><h2 style="margin:0 0 8px;${LLETRA}font-size:19px;font-weight:700;color:${INK};">${t.novetats}</h2><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${novetats.map(n => n.slug
    ? `<tr><td width="58" valign="top" style="padding:9px 0;"><img src="${WEB}/icones/${encodeURIComponent(n.slug)}-192.png" width="44" height="44" alt="" style="display:block;border:0;border-radius:9px;"></td><td style="padding:9px 0;${LLETRA}font-size:15px;line-height:1.5;color:${GRIS};"><a href="${WEB}${idioma === "es" ? "/es" : ""}/apps/${encodeURIComponent(n.slug)}" style="color:${INK};font-weight:700;text-decoration:none;">${e(n.nom)}</a><br>${e(n.text)}</td></tr>`
    : `<tr><td colspan="2" style="padding:9px 0;${LLETRA}font-size:15px;line-height:1.5;color:${GRIS};">${e(n.text)}</td></tr>`).join("")}</table></td></tr>` : ""}
<tr><td class="marge" align="center" style="padding:22px 36px;border-top:1px solid ${RATLLA};"><a href="${WEB}${idioma === "es" ? "/es" : ""}/#apps" style="${LLETRA}font-size:15px;font-weight:600;color:${BLAU};">${t.tots}</a></td></tr>
</table>
<p style="max-width:560px;margin:20px 0 0;${LLETRA}font-size:13px;line-height:1.7;color:${GRIS};">${t.motiu}<br><a href="${e(enllacBaixa)}" style="color:${BLAU};font-weight:600;">${t.baixa}</a> &nbsp;·&nbsp; <a href="${WEB}/privacitat" style="color:${GRIS};">${t.dades}</a></p>
</td></tr></table>
</body></html>`;
}
