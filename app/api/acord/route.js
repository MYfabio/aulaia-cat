import { NextResponse } from "next/server";
import text from "../../../data/contracte.json";
import { altesValidades, llistarContractes, crearContracte } from "../../../lib/db";
import { centresAmbContracte, validarAcceptacio, versioVigent } from "../../../lib/contractes.mjs";
import { llegirTokenAcord } from "../../../lib/acord-enllac.mjs";
import { baseUrlPublica } from "../panel/google/util";

/** El centre accepta l acord des del seu enllaç personal. */
export async function POST(request) {
  let f = null;
  try {
    f = await request.formData();
  } catch {}
  const token = String(f?.get("c") || "");
  const tornar = error => {
    const url = new URL("/acord", baseUrlPublica(request));
    if (token.length <= 2000) url.searchParams.set("c", token);
    if (error) url.searchParams.set("error", error);
    return NextResponse.redirect(url, { status: 303 });
  };

  const versio = versioVigent(text);
  const clau = llegirTokenAcord(token, process.env.PANEL_SECRET);
  if (!versio || !clau) return tornar();
  const { dades, error } = validarAcceptacio({ signant: f.get("signant"), carrec: f.get("carrec"), autoritzat: f.get("autoritzat") }, versio);
  if (error) return tornar(error);

  try {
    const centre = centresAmbContracte(await altesValidades(), await llistarContractes(), versio).find(c => c.clau === clau);
    if (centre && centre.estat !== "acceptat") {
      await crearContracte({ ...dades, centre: centre.centre, codi_centre: centre.codi_centre });
    }
    return tornar();
  } catch (e) {
    console.error("No s ha pogut desar l acceptacio:", e.message);
    return tornar("desar");
  }
}
