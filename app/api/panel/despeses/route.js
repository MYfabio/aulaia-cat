import { NextResponse } from "next/server";
import { nomesAdmin } from "../../../../lib/panell-rol";
import { desarDespesa, esborrarDespesa } from "../../../../lib/db";
import { validarDespesa } from "../../../../lib/despeses.mjs";
import { baseUrlPublica } from "../google/util";

/** Afegeix, canvia o esborra un proveïdor de la pàgina de Despeses. */
export async function POST(request) {
  // Nomes l administrador: la demostracio no desa, no envia ni exporta res.
  const rebuig = await nomesAdmin();
  if (rebuig) return rebuig;
  const tornar = (clau, valor) => {
    const url = new URL("/panel/despeses", baseUrlPublica(request));
    url.searchParams.set(clau, valor);
    url.hash = "proveidors";
    return NextResponse.redirect(url, { status: 303 });
  };

  let f;
  try {
    f = await request.formData();
  } catch {
    return tornar("error", "peticio");
  }
  const accio = String(f.get("accio") || "");
  const brut = f.get("id");
  const id = brut ? Number(brut) : null;
  if (id !== null && (!Number.isInteger(id) || id <= 0 || id > 2147483647)) return tornar("error", "peticio");

  try {
    if (accio === "esborrar") {
      if (!id) return tornar("error", "peticio");
      if (f.get("segur") !== "si") return tornar("error", "segur");
      return (await esborrarDespesa(id)) ? tornar("fet", "esborrat") : tornar("error", "trobat");
    }
    if (accio !== "desar") return tornar("error", "peticio");
    const r = validarDespesa(Object.fromEntries(["nom", "descripcio", "import", "periode", "des_de", "fins_a"].map(k => [k, f.get(k)])));
    if (!r.ok) return tornar("error", r.error);
    return (await desarDespesa(id, r.dades)) ? tornar("fet", id ? "canviat" : "afegit") : tornar("error", "trobat");
  } catch (e) {
    console.error("No s ha pogut desar la despesa:", e.message);
    return tornar("error", "desar");
  }
}
