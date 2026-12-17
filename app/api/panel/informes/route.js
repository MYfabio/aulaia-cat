import { NextResponse } from "next/server";
import { nomesAdmin } from "../../../../lib/panell-rol";
import { desarAjust } from "../../../../lib/db";
import { enviarInforme } from "../../../../lib/informes-enviament";
import { CLAU_DESTINATARIS, llegirDestinataris } from "../../../../lib/destinataris.mjs";
import { htmlVigilancia } from "../../../../lib/correu-informes.mjs";
import { enviarResumSetmanal, nomApp } from "../../../../lib/resum-setmanal-enviament";
import { MOTIUS_IA, correuVigilancia } from "../../../../lib/vigilancia.mjs";
import { baseUrlPublica } from "../google/util";

// Un de cada color, perquè es vegi com queda cada avís. Res d'això ha passat.
const EXEMPLE = [
  { app: "ullada", estat: "caiguda", codi: 502, segons: 1.4, versio: null },
  { app: "dictats", estat: "publicacio-fallida", codi: 0, segons: null, versio: null },
  { app: "pla-lector", estat: "ia-falla", codi: 0, segons: null, versio: null, motiu: "cupo-dia", model: null, vegades: 4 },
  { app: "matescac", estat: "recuperada", codi: 200, segons: 0.4, versio: null },
];

/** Botons de la pàgina d'Automatitzacions: desen a qui van els informes o n'envien un. */
export async function POST(request) {
  // Nomes l administrador: la demostracio no desa, no envia ni exporta res.
  const rebuig = await nomesAdmin();
  if (rebuig) return rebuig;
  const tornar = (clau, valor) => {
    const url = new URL("/panel/automatitzacions", baseUrlPublica(request));
    url.searchParams.set(clau, valor);
    // L avis surt a la seccio dels correus, al final de la pagina.
    url.hash = "correus";
    return NextResponse.redirect(url, { status: 303 });
  };
  try {
    const f = await request.formData();
    const quin = f.get("quin");
    if (quin === "correus") {
      const r = llegirDestinataris(f.get("correus"));
      if (!r.ok) return tornar("error", r.error);
      await desarAjust(CLAU_DESTINATARIS, r.correus);
      return tornar("enviat", "correus");
    }
    if (quin === "resum") {
      await enviarResumSetmanal();
      return tornar("enviat", "resum");
    }
    if (quin === "avis") {
      const { text } = correuVigilancia(EXEMPLE, nomApp);
      const nota = "Això és una prova: cap d'aquestes incidències ha passat.";
      await enviarInforme({
        subject: "Prova: així arriben els avisos de les apps",
        text: `${nota}\n\n${text}`, html: htmlVigilancia(EXEMPLE, nomApp, { motiusIa: MOTIUS_IA, nota }),
      });
      return tornar("enviat", "avis");
    }
    return tornar("error", "peticio");
  } catch (e) {
    console.error("Informes: no s'ha pogut enviar:", e.message);
    return tornar("error", "correu");
  }
}
