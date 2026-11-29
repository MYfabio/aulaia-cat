import "server-only";
import { contarSolicitudesPorIp, contarSolicitudesPorEmail, contarSolicitudesRecents } from "./db";
import { motiusLimit } from "./limit-altes.mjs";

export { extraerIp } from "./limit-altes.mjs";

/** Anti-spam: limita les sol·licituds per IP, per correu i en total (limit-altes.mjs). */
export async function validarRateLimit(ip, email) {
  const ipCount = await contarSolicitudesPorIp(ip);
  const emailCount = await contarSolicitudesPorEmail(email);
  const globalCount = await contarSolicitudesRecents();
  const errors = motiusLimit({ ipCount, emailCount, globalCount });

  return {
    ok: errors.length === 0,
    errors,
    ipCount,
    emailCount,
  };
}

/** Validar email para detectar dominios chatarra */
export function validarEmailReal(email) {
  // Dominios descartables comunes
  const dominiosDescartables = [
    "tempmail", "guerrillamail", "mailinator", "throwaway",
    "yopmail", "temp-mail", "10minutemail", "mailnesia"
  ];

  const domain = email.split("@")[1]?.toLowerCase() || "";

  // Comprobar si el dominio está en la lista negra
  const esDescartable = dominiosDescartables.some(d => domain.includes(d));

  return !esDescartable;
}
