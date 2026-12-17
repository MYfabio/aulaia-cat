import { NextResponse } from "next/server";
import { esborrarCaducades } from "../../../lib/db";
import { esborrarNoSubscrites } from "../../../lib/butlleti-dades";
import { enviarResumSetmanal } from "../../../lib/resum-setmanal-enviament";
import { dataRecent, signaturaValida } from "../../../lib/vigilancia.mjs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * n8n crida aquí cada dilluns a les 8:00 (flux «Resum setmanal»), signat amb
 * AULAIA_WEBHOOK_SECRET i recent: { "data": "<ISO>" }. Llegeix la setmana
 * anterior, en fa el correu i l'envia al propietari. Si una font falla, el
 * correu surt igualment i diu què no s'ha pogut llegir.
 */
export async function POST(request) {
  const cos = await request.text();
  if (cos.length > 1000 || !signaturaValida(cos, request.headers.get("x-aulaia-signature"), process.env.AULAIA_WEBHOOK_SECRET)) {
    return NextResponse.json({ ok: false, motiu: "signatura" }, { status: 401 });
  }
  let data;
  try { data = JSON.parse(cos)?.data; } catch { data = null; }
  if (!dataRecent(data)) return NextResponse.json({ ok: false, motiu: "data" }, { status: 400 });

  // Termini de conservacio (dos cursos). Si falla, el resum surt igual i es torna a provar dilluns vinent.
  try {
    const fora = await esborrarCaducades();
    await esborrarNoSubscrites();
    if (fora.altes || fora.missatges) console.log(`Termini de conservació: ${fora.altes} sol·licituds i ${fora.missatges} missatges esborrats`);
  } catch (e) {
    console.error("Termini de conservació: " + e.message);
  }

  try {
    return NextResponse.json({ ok: true, ...(await enviarResumSetmanal()) });
  } catch (e) {
    console.error("Resum setmanal: no s'ha pogut enviar el correu:", e.message);
    return NextResponse.json({ ok: false, motiu: "correu" }, { status: 502 });
  }
}
