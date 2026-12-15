import { NextResponse } from "next/server";

/** Pagina senzilla, amb un boto opcional, per a la baixa i la confirmacio. Els textos son nostres. */
export function pagina(idioma, titol, text, estat = 200, boto = "") {
  const html = `<!doctype html><html lang="${idioma}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="color-scheme" content="light"><title>${titol} · aulaia.cat</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1.25rem;line-height:1.6;color:#0B2540;background:#fff"><h1 style="font-size:1.5rem">${titol}</h1><p>${text}</p>${boto ? `<form method="post"><button style="font:inherit;font-weight:600;padding:.75rem 1.4rem;border:0;border-radius:6px;background:#0B4A8A;color:#fff;cursor:pointer">${boto}</button></form>` : ""}</body></html>`;
  // L enllaç es personal: ni memoria cau ni adreça completa cap a fora.
  return new NextResponse(html, { status: estat, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

export const tokenDe = request => {
  const t = new URL(request.url).searchParams.get("t") || "";
  return /^[\w-]{5,64}$/.test(t) ? t : null;
};
