/**
 * Contracte d encarregat del tractament: quins centres el tenen acceptat.
 * Funcions pures (scripts/contractes/proves.mjs). El text vigent el diu
 * data/contracte.json: mentre «vigent» sigui fals no es pot acceptar
 * res. El centre l accepta amb un clic: en demanar l alta o des del seu enllaç.
 */

const net = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const normal = nom => net(nom, 300).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Els codis de centre de Catalunya son 8 xifres; la resta no serveix per identificar. */
const codiValid = codi => (/^\d{8}$/.test(net(codi, 20)) ? net(codi, 20) : null);

/** La versio en vigor, o null si encara no n hi ha cap que es pugui fer servir. */
export function versioVigent(text) {
  const versio = net(text?.versio, 40);
  return text?.vigent === true && versio ? versio : null;
}

export const ESTATS_CONTRACTE = {
  sense:     { text: "Sense acceptar", cls: "wait" },
  antic:     { text: "Versió antiga",   cls: "wait" },
  retirat:   { text: "Retirat",         cls: "off" },
  acceptat:  { text: "Al dia",          cls: "ok" },
};

/**
 * Una fila per centre: els de les altes validades i els que tenen contracte.
 * El mateix centre pot haver demanat dues apps, una amb codi i l altra sense:
 * s ajunten pel codi i, si en falta, pel nom.
 */
export function centresAmbContracte(altes, contractes, vigent) {
  // Un nom amb dos codis diferents son dos centres: en aquest cas el nom sol no decideix.
  const codisPerNom = new Map();
  for (const x of [...altes, ...contractes]) {
    const codi = codiValid(x.codi_centre);
    if (!codi) continue;
    const nom = normal(x.centre);
    codisPerNom.set(nom, (codisPerNom.get(nom) || new Set()).add(codi));
  }
  const clauDe = x => {
    const codi = codiValid(x.codi_centre);
    if (codi) return "codi:" + codi;
    const codis = codisPerNom.get(normal(x.centre));
    return codis?.size === 1 ? "codi:" + [...codis][0] : "nom:" + normal(x.centre);
  };

  const centres = new Map();
  const fila = x => {
    const clau = clauDe(x);
    if (!centres.has(clau)) {
      centres.set(clau, {
        clau, centre: net(x.centre, 300), codi_centre: clau.startsWith("codi:") ? clau.slice(5) : null,
        apps: [], historial: [], correu: null,
      });
    }
    return centres.get(clau);
  };
  for (const a of altes) {
    if (a.estat !== "validada" || !normal(a.centre)) continue;
    const c = fila(a);
    if (!c.apps.includes(a.app)) c.apps.push(a.app);
    c.correu ??= a.contacte_email || null;
  }
  for (const k of contractes) fila(k).historial.push(k);

  for (const c of centres.values()) {
    c.historial.sort((a, b) => b.id - a.id);
    const ultim = c.historial[0];
    c.estat = !ultim ? "sense" : ultim.retirat_el ? "retirat" : ultim.versio === vigent ? "acceptat" : "antic";
  }
  const ordre = Object.keys(ESTATS_CONTRACTE);
  return [...centres.values()].sort(
    (a, b) => ordre.indexOf(a.estat) - ordre.indexOf(b.estat) || a.centre.localeCompare(b.centre, "ca")
  );
}

/** Avui a Catalunya, 'AAAA-MM-DD'. */
export const avuiLocal = (ara = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(ara);

/** Comprova el formulari d acceptacio. La data es sempre la del clic. Torna { dades } o { error }. */
export function validarAcceptacio({ signant, carrec, autoritzat }, vigent, avui = avuiLocal()) {
  if (!vigent) return { error: "text" };
  const dades = { signant: net(signant, 120), carrec: net(carrec, 80), data: avui, versio: vigent };
  if (dades.signant.length < 3 || dades.carrec.length < 2 || autoritzat !== "si") return { error: "dades" };
  return { dades };
}
