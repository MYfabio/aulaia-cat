// node --test scripts/despeses/proves.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { calcularDespeses, centimsDelMes, facturesPerMes, llegirImport, mesLocal, mesosEntre, validarDespesa } from "../../lib/despeses.mjs";
import { llegirCostMensual } from "../../lib/cost-ia.mjs";
import { NODES, PROCESSOS, AMPLE, ALT, NODE_H, NODE_W } from "../../lib/mapa-automatismes.mjs";

const d = (extra = {}) => ({ import_centims: 2000, periode: "mes", des_de: "2026-07", fins_a: null, ...extra });

test("els mesos passen d'un any a l'altre", () => {
  assert.deepEqual(mesosEntre("2026-11", "2027-02"), ["2026-11", "2026-12", "2027-01", "2027-02"]);
  // Les 23:30 UTC del 31 ja són dia 1 a Catalunya.
  assert.equal(mesLocal(new Date("2026-12-31T23:30:00Z")), "2027-01");
});

test("imports: coma, punt i milers; el que no és clar es rebutja", () => {
  for (const [t, v] of [["20", 2000], ["20,50", 2050], ["20.5", 2050], ["1.250,00", 125000], ["1.250", 125000], ["18 €", 1800]]) assert.equal(llegirImport(t), v, t);
  for (const t of ["", "0", "-5", "abc", "1,234,5", "20,505", "1e3", null]) assert.equal(llegirImport(t), null, String(t));
});

test("formulari", () => {
  const be = { nom: " Resend ", descripcio: "Correus", import: "20", periode: "mes", des_de: "2026-07", fins_a: "" };
  assert.deepEqual(validarDespesa(be).dades, { nom: "Resend", descripcio: "Correus", centims: 2000, periode: "mes", desDe: "2026-07", finsA: null });
  assert.equal(validarDespesa({ ...be, nom: "" }).error, "nom");
  assert.equal(validarDespesa({ ...be, des_de: "2026-13" }).error, "mes");
  assert.equal(validarDespesa({ ...be, fins_a: "2026-06" }).error, "ordre");
  assert.equal(validarDespesa({ ...be, periode: "constructor" }).error, "peticio");
});

test("cada mes, cada any o un sol cop", () => {
  assert.equal(centimsDelMes(d(), "2026-06"), 0);
  assert.equal(centimsDelMes(d({ fins_a: "2026-09" }), "2026-09"), 2000);
  assert.equal(centimsDelMes(d({ fins_a: "2026-09" }), "2026-10"), 0);
  assert.equal(centimsDelMes(d({ periode: "any" }), "2026-08"), 0);
  assert.equal(centimsDelMes(d({ periode: "any" }), "2027-07"), 2000);
  assert.equal(centimsDelMes(d({ periode: "unic" }), "2026-07"), 2000);
  assert.equal(centimsDelMes(d({ periode: "unic" }), "2027-07"), 0);
});

test("factures de Railway: cèntims, sense crèdits ni anul·lades, dues el mateix mes", () => {
  const r = facturesPerMes([
    { periodEnd: "2026-09-16T08:00:00Z", status: "paid", amountPaid: 2000, amountDue: 2000 },
    { periodEnd: "2026-08-20T15:00:00Z", status: "paid", amountPaid: 1000, amountDue: 1000 },
    { periodEnd: "2026-08-16T08:00:00Z", status: "paid", amountPaid: 250, amountDue: 250 },
    { periodEnd: "2026-10-16T08:00:00Z", status: "open", amountPaid: 0, amountDue: 3000 },
    { periodEnd: "2026-10-16T08:00:00Z", status: "void", amountPaid: 0, amountDue: 9900 },
  ]);
  assert.deepEqual(r, [{ mes: "2026-08", usd: 12.5 }, { mes: "2026-09", usd: 20 }, { mes: "2026-10", usd: 30 }]);
});

test("totals per mes i per any; el que falta es diu", () => {
  const r = calcularDespeses({
    railway: [{ mes: "2026-11", usd: 10 }, { mes: "2027-01", usd: 20 }],
    api: [{ mes: "2026-11", usd: 2 }, { mes: "2026-12", usd: null }, { mes: "2027-01", usd: 4 }],
    despeses: [d({ des_de: "2026-12" })], taxa: 0.5, ara: new Date("2027-01-15T12:00:00Z"),
  });
  assert.deepEqual(r.mesos.map(m => m.total), [6, 20, 32]);
  assert.deepEqual(r.mesos.map(m => m.incomplet), [false, true, false]);
  assert.deepEqual(r.anys.map(a => [a.any, a.mesos, a.total]), [["2026", 2, 26], ["2027", 1, 32]]);
  assert.equal(r.total.total, 58);
  const p = calcularDespeses({ railway: [], api: [], despeses: [d({ des_de: "2026-12" }), d({ des_de: "2026-12", periode: "unic", import_centims: 5000 })], taxa: 1, ara: new Date("2027-01-15T12:00:00Z") });
  assert.deepEqual(p.mesos.map(m => [m.altres, m.puntuals, m.total]), [[20, 50, 70], [20, 0, 20]]);
  assert.equal(r.mitjana, 13);
  const buit = calcularDespeses({ railway: null, api: null, despeses: [], taxa: null, ara: new Date("2027-01-15T12:00:00Z") });
  assert.equal(buit.mesos.length, 1);
  assert.equal(buit.mitjana, null);
});

test("cost mensual de l'API: un mes que falla no surt com a zero", async () => {
  const demanats = [];
  const client = { beta: { organization: { analytics: { cost: { list: async p => {
    demanats.push(p);
    if (p.starting_at.startsWith("2026-08")) throw new Error("no");
    return { data_refreshed_at: null, async *iterPages() { yield { data: [{ cost: { amount: "150.5" } }, { cost: { amount: "49.5" } }] }; } };
  } } } } } };
  const r = await llegirCostMensual(client, ["2026-07", "2026-08", "2026-09"], new Date("2026-09-10T00:00:00Z"));
  assert.deepEqual(r, [{ mes: "2026-07", usd: 2 }, { mes: "2026-08", usd: null }, { mes: "2026-09", usd: 2 }]);
  assert.equal(demanats[0].ending_at, "2026-08-01T00:00:00Z");
  assert.equal(demanats[2].ending_at, undefined);
});

test("mapa: tots els passos porten a targetes que existeixen i no se'n solapa cap", () => {
  const ids = new Set(NODES.map(n => n.id));
  assert.equal(ids.size, NODES.length);
  for (const p of PROCESSOS) for (const [a, b] of p.passos) assert.ok(ids.has(a) && ids.has(b) && a !== b, `${p.id}: ${a} → ${b}`);
  for (const n of NODES) {
    assert.ok(n.x + NODE_W <= AMPLE && n.y + NODE_H <= ALT, n.id);
    for (const m of NODES) if (m !== n && m.x === n.x) assert.ok(Math.abs(m.y - n.y) >= NODE_H + 10, `${n.id} i ${m.id}`);
  }
  assert.ok(!/fabio/i.test(JSON.stringify([NODES, PROCESSOS])));
});
