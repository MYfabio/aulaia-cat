import { NextResponse } from "next/server";
import { baixaPerToken, idiomaDeToken } from "../../../../lib/butlleti-dades";

export const dynamic = "force-dynamic";

const T = {
  ca: {
    titol: "Donar-te de baixa", text: "No rebràs més el butlletí d'aulaia.cat ni t'ensenyarem altres projectes als correus. Els avisos del teu compte (accés, verificació) continuaran arribant.",
    boto: "Confirmar la baixa", fet: "Baixa feta", fetText: "No tornaràs a rebre el butlletí. Pots tancar aquesta pàgina.",
    mal: "Enllaç no vàlid", malText: "Aquest enllaç no és correcte. Respon el correu que has rebut i et donem de baixa nosaltres.",
    error: "No s'ha pogut fer", errorText: "Torna-ho a provar d'aquí a una estona o respon el correu que has rebut.",
    prova: "Enllaç de prova", provaText: "En un butlletí de debò, aquí es confirma la baixa.",
  },
  es: {
    titol: "Darte de baja", text: "No recibirás más el boletín de aulaia.cat ni te enseñaremos otros proyectos en los correos. Los avisos de tu cuenta (acceso, verificación) seguirán llegando.",
    boto: "Confirmar la baja", fet: "Baja hecha", fetText: "No volverás a recibir el boletín. Puedes cerrar esta página.",
    error: "No se ha podido hacer", errorText: "Vuelve a intentarlo dentro de un rato o responde al correo que has recibido.",
  },
};

function pagina(idioma, titol, text, estat = 200, boto = "") {
  const html = `<!doctype html><html lang="${idioma}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="color-scheme" content="light"><title>${titol} · aulaia.cat</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1.25rem;line-height:1.6;color:#0B2540;background:#fff"><h1 style="font-size:1.5rem">${titol}</h1><p>${text}</p>${boto ? `<form method="post"><button style="font:inherit;font-weight:600;padding:.75rem 1.4rem;border:0;border-radius:6px;background:#0B4A8A;color:#fff;cursor:pointer">${boto}</button></form>` : ""}</body></html>`;
  // L enllaç es personal: ni memoria cau ni adreça completa cap a fora.
  return new NextResponse(html, { status: estat, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

const tokenDe = request => {
  const t = new URL(request.url).searchParams.get("t") || "";
  return /^[\w-]{5,64}$/.test(t) ? t : null;
};

/** Obrir l enllaç nomes pregunta: hi ha filtres de correu que obren tots els enllaços sols. */
export async function GET(request) {
  const token = tokenDe(request);
  if (token === "prova") return pagina("ca", T.ca.prova, T.ca.provaText);
  try {
    const idioma = token && (await idiomaDeToken(token));
    if (!idioma) return pagina("ca", T.ca.mal, T.ca.malText, 400);
    const t = T[idioma] || T.ca;
    return pagina(idioma, t.titol, t.text, 200, t.boto);
  } catch (e) {
    console.error("Baixa del butlletí: " + e.message);
    return pagina("ca", T.ca.error, T.ca.errorText, 500);
  }
}

/** El boto de la pagina i el de «cancel·la la subscripció» de Gmail o Outlook. */
export async function POST(request) {
  const token = tokenDe(request);
  try {
    const fila = token && (await baixaPerToken(token));
    if (!fila) return pagina("ca", T.ca.mal, T.ca.malText, 400);
    const t = T[fila.idioma] || T.ca;
    return pagina(fila.idioma, t.fet, t.fetText);
  } catch (e) {
    console.error("Baixa del butlletí: " + e.message);
    return pagina("ca", T.ca.error, T.ca.errorText, 500);
  }
}
