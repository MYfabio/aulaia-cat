import { NextResponse } from "next/server";
import { enviarProva, prepararEsborrany } from "../../../../lib/butlleti-enviament";
import { dataRecent, signaturaValida } from "../../../../lib/vigilancia.mjs";

export const dynamic = "force-dynamic";

/**
 * n8n crida aquí els dies 1 i 15 (signat amb AULAIA_WEBHOOK_SECRET i recent).
 * Prepara l'esborrany i n'envia la prova al propietari, i prou: als
 * subscriptors només s'hi envia des de /panel/butlleti.
 */
export async function POST(request) {
  const cos = await request.text();
  if (cos.length > 1000 || !signaturaValida(cos, request.headers.get("x-aulaia-signature"), process.env.AULAIA_WEBHOOK_SECRET)) {
    return NextResponse.json({ ok: false, motiu: "signatura" }, { status: 401 });
  }
  let data;
  try { data = JSON.parse(cos)?.data; } catch { data = null; }
  if (!dataRecent(data)) return NextResponse.json({ ok: false, motiu: "data" }, { status: 400 });
  try {
    const esborrany = await prepararEsborrany();
    if (!esborrany) return NextResponse.json({ ok: true, nou: false });
    await enviarProva(esborrany);
    return NextResponse.json({ ok: true, nou: true, id: esborrany.id });
  } catch (e) {
    console.error("Butlletí, preparar: " + e.message);
    return NextResponse.json({ ok: false, motiu: "error" }, { status: 502 });
  }
}
