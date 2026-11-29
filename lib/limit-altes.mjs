/**
 * Regles del topall d altes, separades de la base de dades perque es puguin
 * provar amb node tot sol (scripts/altes/proves.mjs).
 */

/** Altes per hora des d una mateixa adreça IP. */
export const MAXIM_PER_IP_HORA = 5;
/** Altes per hora amb un mateix correu de contacte. */
export const MAXIM_PER_CORREU_HORA = 3;
/**
 * Altes per hora entre tothom. Cada alta envia dos correus i el limit per IP no
 * frena qui reparteix els enviaments entre moltes adreçes.
 */
export const MAXIM_GLOBAL_HORA = 40;

/**
 * Adreça de qui crida. Railway posa x-real-ip; el primer valor de
 * x-forwarded-for el pot escriure el client mateix, i no serveix per limitar.
 * Sense x-real-ip es mira l ultim valor, que es el que afegeix el proxy.
 */
export function extraerIp(request) {
  const h = request.headers;
  const real = h.get("x-real-ip")?.trim();
  const darrer = h.get("x-forwarded-for")?.split(",").pop()?.trim();
  return (real || darrer || "unknown").slice(0, 64);
}

/**
 * Motius de rebuig segons els comptadors. `ipCount` ja inclou la peticio actual;
 * `emailCount` i `globalCount` son les altes ja desades.
 */
export function motiusLimit({ ipCount, emailCount, globalCount }) {
  const errors = [];
  if (ipCount > MAXIM_PER_IP_HORA) errors.push("ip-limit");
  if (emailCount >= MAXIM_PER_CORREU_HORA) errors.push("email-limit");
  if (globalCount >= MAXIM_GLOBAL_HORA) errors.push("global-limit");
  return errors;
}
