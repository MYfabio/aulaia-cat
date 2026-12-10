// node --test scripts/contractes/proves.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { centresAmbContracte, validarAcceptacio, versioVigent, avuiLocal } from "../../lib/contractes.mjs";
import * as demo from "../../lib/demo/contractes.mjs";

const alta = (app, centre, codi_centre = null, estat = "validada") => ({ app, centre, codi_centre, estat });
const contracte = (id, centre, extra = {}) => ({ id, centre, codi_centre: null, versio: "2", retirat_el: null, ...extra });

test("sense un text en vigor no hi ha versió ni es pot acceptar", () => {
  for (const t of [undefined, {}, { versio: "1" }, { versio: "1", vigent: "true" }, { versio: " ", vigent: true }]) assert.equal(versioVigent(t), null);
  assert.equal(versioVigent({ versio: "1", vigent: true }), "1");
  assert.deepEqual(validarAcceptacio({ signant: "Persona", carrec: "Direcció", data: "2026-01-10" }, null), { error: "text" });
});

test("un centre amb dues apps surt una vegada, encara que en una falti el codi", () => {
  const r = centresAmbContracte([alta("a", "Institut Prova", "08000001"), alta("b", " institut  pròva "), alta("c", "Un altre", null, "pendent")], [], "2");
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].apps, ["a", "b"]);
  assert.equal(r[0].estat, "sense");
});

test("dos centres amb el mateix nom i codis diferents no es barregen", () => {
  const r = centresAmbContracte([alta("a", "Escola Prova", "08000001"), alta("a", "Escola Prova", "08000002"), alta("b", "Escola Prova")], [contracte(1, "Escola Prova", { codi_centre: "08000001" })], "2");
  assert.equal(r.length, 3);
  assert.equal(r.filter(c => c.estat === "acceptat").length, 1);
});

test("mana l'última anotació: al dia, versió antiga o retirat", () => {
  const estat = (...k) => centresAmbContracte([alta("a", "X")], k, "2")[0].estat;
  assert.equal(estat(contracte(1, "X")), "acceptat");
  assert.equal(estat(contracte(1, "X", { versio: "1" })), "antic");
  assert.equal(estat(contracte(1, "X"), contracte(2, "X", { retirat_el: "2026-02-02" })), "retirat");
  assert.equal(estat(contracte(1, "X", { retirat_el: "2026-02-02" }), contracte(2, "X")), "acceptat");
});

test("la data ha d'existir i no pot ser futura", () => {
  const v = data => validarAcceptacio({ signant: "Persona", carrec: "Direcció", data }, "2", "2026-06-15").error;
  assert.equal(v("2026-06-15"), undefined);
  for (const d of ["2026-06-16", "2026-02-30", "15/06/2026", "", "1999-01-01"]) assert.equal(v(d), "data");
  assert.equal(validarAcceptacio({ signant: " ", carrec: "Direcció", data: "2026-06-15" }, "2", "2026-06-15").error, "dades");
  assert.equal(avuiLocal(new Date("2026-06-15T22:30:00Z")), "2026-06-16");
});

test("la demo té tots els estats i el fitxer real no s'activa sol", () => {
  const ARA = new Date("2026-11-17T10:30:00Z");
  const r = centresAmbContracte(demo.altesValidades(ARA), demo.llistarContractes(ARA), versioVigent(demo.TEXT_DEMO));
  assert.deepEqual([...new Set(r.map(c => c.estat))].sort(), ["acceptat", "antic", "retirat", "sense"]);
  const real = JSON.parse(readFileSync(new URL("../../data/contracte.json", import.meta.url)));
  assert.equal(real.vigent === true, versioVigent(real) !== null);
});
