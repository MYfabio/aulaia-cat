import { NextResponse } from "next/server";
import { contarSolicitudesPorIp } from "../../../../lib/db";
import { MAXIM_PER_IP_HORA, extraerIp } from "../../../../lib/limit-altes.mjs";
import { validarEmailReal } from "../../../../lib/rate-limit";
import { butlletiActiu, demanarConfirmacio } from "../../../../lib/butlleti-dades";
import { enviarConfirmacio } from "../../../../lib/butlleti-enviament";
import { baseDeCorreu } from "../../../../lib/correu-central";

/**
 * Peticio des de /butlleti. La resposta es la mateixa tant si el correu ja hi
 * era com si no: ningu pot fer servir el formulari per saber qui esta apuntat.
 */
export async function POST(request) {
  if (!butlletiActiu()) return new NextResponse(null, { status: 404 });
  let f;
  try { f = await request.formData(); } catch { f = new FormData(); }
  const es = f.get("idioma") === "es";
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  const proto = request.headers.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  const tornar = (clau, valor) => {
    const url = new URL((es ? "/es" : "") + "/butlleti", baseDeCorreu(`${proto}://${host}`));
    url.searchParams.set(clau, valor);
    return NextResponse.redirect(url, { status: 303 });
  };

  if (f.get("web")) return tornar("enviat", "1"); // camp trampa: es un bot
  const correu = String(f.get("correu") || "").trim();
  if (correu.length > 200 || !/^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]{2,}$/.test(correu) || !validarEmailReal(correu)) return tornar("error", "email");
  try {
    if ((await contarSolicitudesPorIp(extraerIp(request))) > MAXIM_PER_IP_HORA) return tornar("error", "limit");
    const token = await demanarConfirmacio(correu, es ? "es" : "ca");
    if (token) await enviarConfirmacio(correu, token, es ? "es" : "ca");
  } catch (e) {
    console.error("Petició del butlletí: " + e.message);
    return tornar("error", "altre");
  }
  return tornar("enviat", "1");
}
