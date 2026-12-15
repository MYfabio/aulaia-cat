import { NextResponse } from "next/server";
import { crearSolicitud } from "../../../lib/db";
import apps from "../../../data/apps.json";
import { enviarTransaccional, baseDeCorreu } from "../../../lib/correu-central";
import { validarRateLimit, extraerIp, validarEmailReal } from "../../../lib/rate-limit";
import { motiuSpam } from "../../../lib/anti-spam";
import contracte from "../../../data/contracte.json";
import { butlletiActiu } from "../../../lib/butlleti-dades";
import { versioVigent } from "../../../lib/contractes.mjs";

/** URL publica real: dins del contenidor request.url apunta a localhost. */
function baseUrl(request) {
  const h = request.headers;
  const host = h.get("x-forwarded-host") || h.get("host");
  if (!host) return new URL(request.url).origin;
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/**
 * Origens que poden enviar altes des del seu propi formulari.
 * Surten del cataleg: cada app amb domini propi, amb i sense www.
 * Aixi no cal mantenir dues llistes quan donem d alta una app nova.
 */
const ORIGENS = new Set(
  apps
    .filter(a => a.domini)
    .flatMap(a => [`https://${a.domini}`, `https://www.${a.domini}`])
    .concat(["https://aulaia.cat", "https://www.aulaia.cat"])
);

function capsCors(origen) {
  if (!origen || !ORIGENS.has(origen)) return {};
  return {
    "Access-Control-Allow-Origin": origen,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export async function OPTIONS(request) {
  const caps = capsCors(request.headers.get("origin"));
  // Sense capçaleres el navegador ja bloqueja la peticio: no cal donar mes pistes.
  return new NextResponse(null, { status: Object.keys(caps).length ? 204 : 403, headers: caps });
}

function tornar(request, params, lang = "ca") {
  const url = new URL(lang === "es" ? "/es/alta" : "/alta", baseUrl(request));
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return NextResponse.redirect(url, { status: 303 });
}

/**
 * Els formularis de les apps ja tenen els seus noms de camp i no els volem
 * reescriure tots: acceptem els sinonims habituals en catala i castella.
 */
const ALIES = {
  app: ["app", "aplicacio", "slug"],
  centre: ["centre", "centro", "escola", "organitzacio"],
  codiCentre: ["codiCentre", "codi_centre", "codi"],
  localitat: ["localitat", "localidad", "poblacio"],
  contacteNom: ["contacteNom", "contacte_nom", "nom", "name", "nombre"],
  contacteRol: ["contacteRol", "contacte_rol", "rol", "carrec", "cargo", "profile"],
  contacteEmail: ["contacteEmail", "contacte_email", "correu", "email", "mail"],
  missatge: ["missatge", "mensaje", "message", "comentari"],
};

function llegir(get) {
  const dades = {};
  for (const [camp, noms] of Object.entries(ALIES)) {
    let v = "";
    for (const n of noms) {
      const x = get(n);
      if (x != null && String(x).trim()) { v = String(x).trim(); break; }
    }
    dades[camp] = v;
  }
  return dades;
}

const LIMITS = { centre: 200, codiCentre: 40, localitat: 120, contacteNom: 160, contacteRol: 120, contacteEmail: 200, missatge: 2000 };

/** Retorna el motiu del rebuig, o null si les dades son bones. */
function validar(dades) {
  if (!apps.some(a => a.slug === dades.app)) return "camps";
  if (!dades.centre || !dades.contacteNom || !dades.contacteRol || !dades.contacteEmail) return "camps";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(dades.contacteEmail)) return "email";
  return null;
}

function retallar(dades) {
  for (const [k, max] of Object.entries(LIMITS)) {
    if (dades[k] && dades[k].length > max) dades[k] = dades[k].slice(0, max);
  }
  return dades;
}

/**
 * Topall d enviaments i correus d un sol us. Val igual per al formulari i per al
 * JSON: l origen d una peticio es pot falsejar fora del navegador.
 * Retorna el codi d error, o null si l alta pot passar.
 */
async function motiuRebuig(request, dades) {
  const limit = await validarRateLimit(extraerIp(request), dades.contacteEmail);
  if (!limit.ok) {
    console.warn("Alta rebutjada pel topall: " + limit.errors.join(", "));
    return "limit";
  }
  if (!validarEmailReal(dades.contacteEmail)) {
    console.warn("Alta rebutjada: correu temporal");
    return "email";
  }
  return null;
}

/** Enviament JSON des del formulari d una altra app: responem JSON, no redirecció. */
async function altaJson(request, origen) {
  const caps = { ...capsCors(origen), "Content-Type": "application/json" };
  const json = (cos, status) => new NextResponse(JSON.stringify(cos), { status, headers: caps });

  if (!capsCors(origen)["Access-Control-Allow-Origin"]) {
    return json({ ok: false, error: "origen" }, 403);
  }

  let cos;
  try {
    cos = await request.json();
  } catch {
    return json({ ok: false, error: "peticio" }, 400);
  }

  const dades = retallar(llegir(k => cos?.[k]));
  const motiu = validar(dades);
  if (motiu) return json({ ok: false, error: motiu }, 400);

  // Spam: es descarta sense desar ni avisar, i es respon com si fos bona.
  const spam = motiuSpam(dades);
  if (spam) {
    console.warn("Alta descartada per spam (json): " + spam);
    return json({ ok: true }, 201);
  }

  try {
    const rebuig = await motiuRebuig(request, dades);
    if (rebuig) return json({ ok: false, error: rebuig }, rebuig === "limit" ? 429 : 400);
    await crearSolicitud(dades);
  } catch (e) {
    console.error("No s ha pogut desar la sol·licitud:", e.message);
    return json({ ok: false, error: "desar" }, 500);
  }
  await avisar(dades, undefined, undefined, cos?.idioma === "es" ? "es" : "ca");
  return json({ ok: true }, 201);
}

/**
 * Avisos d una alta nova. Es fan despres de desar i mai poden tombar l alta:
 * si el correu falla, la sol·licitud ja es a la base i es veu a /panel/altes.
 * Dos correus: l avis intern (que aixo arribi sol es tot el sentit d aixo) i
 * l acusament de rebuda a qui l ha demanada.
 */
async function avisar(dades, tokenVerif, baseUrl, idioma = "ca") {
  const intern = process.env.AVIS_ALTES_EMAIL || "fabio.martinez@escolaindustrial.org";
  const dadesComunes = { nom: dades.contacteNom, centre: dades.centre, correu: dades.contacteEmail, idioma };
  const comu = { app: dades.app, dades: dadesComunes };

  // Amb token (formulari d aulaia.cat) es demana verificar l adreça. Sense token
  // (altes que arriben des del formulari d una altra app) nomes s acusa la
  // rebuda: abans el correu sortia amb l enllaç buit.
  const alUsuari = tokenVerif && baseUrl
    ? enviarTransaccional({
        tipus: "alta-verif",
        per: dades.contacteEmail,
        app: dades.app,
        // La base ve de capçaleres de la peticio: si no es un host nostre, la canonica.
        dades: { ...dadesComunes, butlleti: Boolean(dades.butlleti), enllac: `${baseDeCorreu(baseUrl)}/api/verif?token=${tokenVerif}` },
      })
    : enviarTransaccional({ tipus: "alta-rebuda", per: dades.contacteEmail, ...comu });

  const resultats = await Promise.allSettled([
    alUsuari,
    // Aviso interno
    enviarTransaccional({ tipus: "alta-avis-intern", per: intern, ...comu }),
  ]);

  for (const r of resultats) {
    if (r.status === "rejected") console.error("Avis d alta: " + r.reason?.message);
    else if (!r.value?.ok) console.error("Avis d alta no enviat: " + r.value?.motiu);
  }
}

export async function POST(request) {
  const tipus = request.headers.get("content-type") || "";
  if (tipus.includes("application/json")) {
    return altaJson(request, request.headers.get("origin"));
  }

  let f;
  try {
    f = await request.formData();
  } catch {
    return tornar(request, { error: "desar" });
  }

  const lang = f.get("idioma") === "es" ? "es" : "ca";
  const dades = retallar(llegir(k => f.get(k)));

  // Spam: el camp "web" és invisible per a una persona i un bot l'omple. Es
  // descarta sense desar ni avisar, i es respon com si fos bona perquè el bot
  // no en provi una altra variant.
  const spam = motiuSpam(dades, { honeypot: f.get("web") });
  if (spam) {
    console.warn("Alta descartada per spam: " + spam);
    return tornar(request, { enviat: "1" }, lang);
  }

  const motiu = validar(dades);
  if (motiu) {
    return tornar(request, { error: motiu, ...(dades.app ? { app: dades.app } : {}) }, lang);
  }

  let solicitud;
  try {
    const rebuig = await motiuRebuig(request, dades);
    if (rebuig) return tornar(request, { error: rebuig, app: dades.app }, lang);
    // La versio la posa el servidor: el formulari nomes diu si s ha marcat la casella.
    const acordVersio = f.get("acord") === "si" ? versioVigent(contracte) : null;
    dades.butlleti = butlletiActiu() && f.get("butlleti") === "si" ? lang : null;
    solicitud = await crearSolicitud({ ...dades, acordVersio });
  } catch (e) {
    console.error("No s ha pogut desar la sol·licitud:", e.message);
    return tornar(request, { error: "desar", app: dades.app }, lang);
  }

  const baseUrl_str = baseUrl(request);
  await avisar(dades, solicitud.tokenVerif, baseUrl_str, lang);
  return tornar(request, { enviat: "1" }, lang);
}
