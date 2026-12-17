import "server-only";
import { llegirAjust } from "./db";
import { enviarCorreu } from "./correu";
import { CLAU_DESTINATARIS } from "./destinataris.mjs";

const perDefecte = () => [process.env.AVIS_VIGILANCIA_EMAIL || process.env.AVIS_ALTES_EMAIL || "fabio.martinez@escolaindustrial.org"];

/**
 * A qui van els informes: els correus triats al panell. Si la base de dades no respon,
 * al correu de sempre: un avís de caiguda ha de sortir justament quan alguna cosa falla.
 */
export async function destinatarisInformes() {
  try {
    const triats = await llegirAjust(CLAU_DESTINATARIS);
    if (Array.isArray(triats) && triats.length) return triats;
  } catch (e) {
    console.error("Destinataris dels informes:", e.message);
  }
  return perDefecte();
}

/** Un correu per a cadascú: així ningú no veu l'adreça dels altres. Només falla si no n'arriba cap. */
export async function enviarInforme(correu) {
  const llista = await destinatarisInformes();
  const r = await Promise.allSettled(llista.map(to => enviarCorreu({ ...correu, to })));
  const errors = r.filter(x => x.status === "rejected");
  for (const x of errors) console.error("Informe no enviat a un destinatari:", x.reason?.message);
  if (errors.length === llista.length) throw errors[0].reason;
}
