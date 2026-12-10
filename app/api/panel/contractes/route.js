import { NextResponse } from "next/server";
import { nomesAdmin } from "../../../../lib/panell-rol";
import { retirarContracte, esborrarContracte } from "../../../../lib/db";
import { avuiLocal } from "../../../../lib/contractes.mjs";
import { baseUrlPublica } from "../google/util";

/** Retira o esborra l acceptacio del contracte d un centre. */
export async function POST(request) {
  // Nomes l administrador: la demostracio no desa, no envia ni exporta res.
  const rebuig = await nomesAdmin();
  if (rebuig) return rebuig;
  const tornar = (clau, valor) => {
    const url = new URL("/panel/privacitat", baseUrlPublica(request));
    url.searchParams.set(clau, valor);
    return NextResponse.redirect(url, { status: 303 });
  };

  let f;
  try {
    f = await request.formData();
  } catch {
    return tornar("error", "peticio");
  }
  const accio = String(f.get("accio") || "");

  try {
    const id = Number(f.get("id"));
    if (!Number.isInteger(id) || id <= 0 || id > 2147483647 || !["retirar", "esborrar"].includes(accio)) {
      return tornar("error", "peticio");
    }
    if (f.get("segur") !== "si") return tornar("error", "segur");
    const fet = accio === "retirar" ? await retirarContracte(id, avuiLocal()) : await esborrarContracte(id);
    return fet ? tornar("fet", accio) : tornar("error", "centre");
  } catch (e) {
    console.error("No s ha pogut desar el contracte:", e.message);
    return tornar("error", "desar");
  }
}
