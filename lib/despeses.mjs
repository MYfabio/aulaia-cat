/**
 * Despeses del projecte: factures de Railway, cost de l'API d'Anthropic i els
 * proveïdors que s'apunten a mà. Funcions pures; la lectura la fan lib/railway.js,
 * lib/anthropic-admin.js i lib/db.js.
 *
 * Cada import compta al mes en què es cobra: una factura de Railway, al mes que es
 * tanca; un proveïdor anual, sencer al mes de la renovació. Els imports en euros es
 * guarden en cèntims.
 */

export const PERIODES = { mes: "cada mes", any: "cada any", unic: "un sol cop" };
export const ORIGENS = [
  { clau: "railway", nom: "Servidors (Railway)" },
  { clau: "api", nom: "API d'Anthropic" },
  { clau: "altres", nom: "Altres proveïdors" },
  { clau: "puntuals", nom: "Despeses puntuals" },
];

const MES = /^(20\d\d)-(0[1-9]|1[0-2])$/;
const num = mes => Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5)) - 1;
const deNum = n => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;

/** El mes 'AAAA-MM' a Catalunya. */
export function mesLocal(data = new Date()) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit" }).formatToParts(data);
  return `${p.find(x => x.type === "year").value}-${p.find(x => x.type === "month").value}`;
}

export function mesosEntre(desDe, finsA) {
  const out = [];
  for (let n = num(desDe); n <= num(finsA); n++) out.push(deNum(n));
  return out;
}

/** «20», «20,50», «1.250,00» o «20.5» → cèntims. Null si no és un import vàlid. */
export function llegirImport(text) {
  let t = String(text ?? "").replace(/[€\s]/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, "");
  t = t.replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(t)) return null;
  const c = Math.round(Number(t) * 100);
  return c > 0 ? c : null;
}

/** Valida el formulari d'un proveïdor. Torna { ok, dades } o { ok: false, error }. */
export function validarDespesa(f) {
  const nom = String(f.nom ?? "").trim().replace(/\s+/g, " ");
  const descripcio = String(f.descripcio ?? "").trim().replace(/\s+/g, " ");
  if (!nom || nom.length > 60) return { ok: false, error: "nom" };
  if (descripcio.length > 160) return { ok: false, error: "descripcio" };
  const centims = llegirImport(f.import);
  if (centims === null) return { ok: false, error: "import" };
  if (!Object.hasOwn(PERIODES, f.periode)) return { ok: false, error: "peticio" };
  const desDe = String(f.des_de ?? ""), finsA = String(f.fins_a ?? "").trim() || null;
  if (!MES.test(desDe) || (finsA && !MES.test(finsA))) return { ok: false, error: "mes" };
  if (finsA && finsA < desDe) return { ok: false, error: "ordre" };
  return { ok: true, dades: { nom, descripcio, centims, periode: f.periode, desDe, finsA: f.periode === "unic" ? null : finsA } };
}

/** Cèntims que una despesa apuntada costa en un mes. */
export function centimsDelMes(d, mes) {
  const dif = num(mes) - num(d.des_de);
  if (dif < 0 || (d.fins_a && mes > d.fins_a)) return 0;
  if (d.periode === "unic") return dif === 0 ? d.import_centims : 0;
  if (d.periode === "any") return dif % 12 === 0 ? d.import_centims : 0;
  return d.import_centims;
}

/**
 * Factures de Railway tal com les dona la seva API (imports en cèntims de dòlar) →
 * [{ mes, usd }]. Compta el que s'ha pagat de debò, sense els crèdits; una factura
 * encara per pagar compta pel que es deu. Les anul·lades i els esborranys, no.
 */
export function facturesPerMes(factures) {
  const out = new Map();
  for (const f of factures ?? []) {
    if (!f?.periodEnd || f.status === "void" || f.status === "draft" || f.status === "uncollectible") continue;
    const centims = f.status === "paid" ? f.amountPaid : f.amountDue;
    if (!Number.isFinite(centims) || centims <= 0) continue;
    const mes = mesLocal(new Date(f.periodEnd));
    out.set(mes, (out.get(mes) || 0) + centims / 100);
  }
  return [...out].map(([mes, usd]) => ({ mes, usd })).sort((a, b) => a.mes.localeCompare(b.mes));
}

/**
 * Ajunta-ho tot.
 *
 * @param {object} e
 * @param {{mes, usd}[]|null} e.railway  null si no s'ha pogut llegir
 * @param {{mes, usd}[]|null} e.api      null si no s'ha pogut llegir; usd null si falta un mes
 * @param {object[]} e.despeses          files de la taula
 * @param {number|null} e.taxa           euros per dòlar
 */
export function calcularDespeses({ railway, api, despeses, taxa, ara = new Date() }) {
  const avui = mesLocal(ara);
  const t = taxa || 0;
  const r = new Map((railway ?? []).map(x => [x.mes, x.usd]));
  const a = new Map((api ?? []).map(x => [x.mes, x.usd]));
  const inicis = [...r.keys(), ...despeses.map(d => d.des_de)].filter(m => m <= avui).sort();
  const desDe = inicis[0] ?? avui;

  const centims = (quines, mes) => despeses.filter(quines).reduce((n, d) => n + centimsDelMes(d, mes), 0);
  const mesos = mesosEntre(desDe, avui).map(mes => {
    const fila = {
      mes,
      railway: (r.get(mes) || 0) * t,
      api: (a.get(mes) || 0) * t,
      altres: centims(d => d.periode !== "unic", mes) / 100,
      puntuals: centims(d => d.periode === "unic", mes) / 100,
      // Falta una dada que hauria de ser-hi: el total d'aquest mes és més baix que el real.
      incomplet: a.has(mes) && a.get(mes) === null,
    };
    return { ...fila, total: fila.railway + fila.api + fila.altres + fila.puntuals };
  });

  const suma = files => files.reduce((s, f) => ({
    railway: s.railway + f.railway, api: s.api + f.api, altres: s.altres + f.altres,
    puntuals: s.puntuals + f.puntuals, total: s.total + f.total,
  }), { railway: 0, api: 0, altres: 0, puntuals: 0, total: 0 });
  const anys = [...new Set(mesos.map(m => m.mes.slice(0, 4)))].map(any => {
    const files = mesos.filter(m => m.mes.startsWith(any));
    return { any, mesos: files.length, ...suma(files) };
  });
  const tancats = mesos.filter(m => m.mes < avui).slice(-3);
  return {
    desDe, avui, mesos, anys, total: suma(mesos),
    aquestMes: mesos.at(-1), aquestAny: anys.at(-1),
    mitjana: tancats.length ? suma(tancats).total / tancats.length : null, mesosMitjana: tancats.length,
  };
}
