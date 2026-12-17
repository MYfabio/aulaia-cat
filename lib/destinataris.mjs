/** Correus que reben els informes interns. Funció pura: la llista es desa a ajustos_panell. */
export const MAXIM_DESTINATARIS = 5;
export const CLAU_DESTINATARIS = "destinataris-informes";

/** Text amb un correu per línia (o separats per comes) → { ok, correus } o { ok: false, error }. */
export function llegirDestinataris(text) {
  const correus = [...new Set(String(text ?? "").split(/[\s,;]+/).map(c => c.trim().toLowerCase()).filter(Boolean))];
  if (!correus.length) return { ok: false, error: "cap" };
  if (correus.length > MAXIM_DESTINATARIS) return { ok: false, error: "massa" };
  if (correus.some(c => c.length > 254 || !/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(c))) return { ok: false, error: "adreca" };
  return { ok: true, correus };
}
