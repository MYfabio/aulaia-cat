import { NextResponse } from "next/server";
import { nomesAdmin } from "../../../../lib/panell-rol";
import { llistarArticles } from "../../../../lib/blog";
import { MAX_ARTICLES, MAX_NOVETATS } from "../../../../lib/butlleti.mjs";
import { baixaPerId, butlletiObert, desarEsborrany, esborrarEsborrany, esborrarSubscripcio } from "../../../../lib/butlleti-dades";
import { enviarButlleti, enviarProva, prepararEsborrany } from "../../../../lib/butlleti-enviament";

export const maxDuration = 120;

function baseUrl(request) {
  const h = request.headers;
  const host = h.get("x-forwarded-host") || h.get("host");
  if (!host) return new URL(request.url).origin;
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Totes les accions de /panel/butlleti. */
export async function POST(request) {
  const rebuig = await nomesAdmin();
  if (rebuig) return rebuig;
  const tornar = (clau, valor) => {
    const url = new URL("/panel/butlleti", baseUrl(request));
    url.searchParams.set(clau, valor);
    return NextResponse.redirect(url, { status: 303 });
  };

  let f;
  try { f = await request.formData(); } catch { return tornar("error", "peticio"); }
  const accio = String(f.get("accio") || "");
  const id = Number(f.get("id"));

  try {
    if (accio === "preparar") return (await prepararEsborrany()) ? tornar("fet", "preparat") : tornar("error", "res");
    if (!Number.isInteger(id) || id <= 0) return tornar("error", "peticio");

    if (accio === "desar") {
      // L ordre es el del blog (el mes nou primer), no el del formulari.
      const marcats = new Set(f.getAll("articles").map(String));
      const articles = llistarArticles("ca").map(a => a.slug).filter(s => marcats.has(s));
      if (!articles.length || articles.length > MAX_ARTICLES) return tornar("error", "articles");
      const text = k => String(f.get(k) || "").slice(0, MAX_NOVETATS);
      const fet = await desarEsborrany(id, { articles, novetatsCa: text("novetats_ca"), novetatsEs: text("novetats_es") });
      return fet ? tornar("fet", "desat") : tornar("error", "nofound");
    }
    if (accio === "llencar") return (await esborrarEsborrany(id)) ? tornar("fet", "llencat") : tornar("error", "nofound");
    if (accio === "baixa") return (await baixaPerId(id)) ? tornar("fet", "baixa") : tornar("error", "nofound");
    if (accio === "esborrar") return (await esborrarSubscripcio(id)) ? tornar("fet", "esborrat") : tornar("error", "nofound");
    if (accio === "prova" || accio === "enviar") {
      const obert = await butlletiObert();
      if (obert?.id !== id) return tornar("error", "nofound");
      if (accio === "prova") {
        try { await enviarProva(obert); } catch (e) { console.error("Prova del butlletí: " + e.message); return tornar("error", "enviar"); }
        return tornar("fet", "prova");
      }
      if (f.get("confirma") !== "si") return tornar("error", "confirma");
      const r = await enviarButlleti(id);
      if (!r.ok) return tornar("error", r.motiu);
      if (r.errors && !r.enviats) return tornar("error", "enviar");
      return tornar("fet", r.falten ? "continua" : "enviat");
    }
  } catch (e) {
    console.error("Butlletí: " + e.message);
    return tornar("error", "desar");
  }
  return tornar("error", "peticio");
}
