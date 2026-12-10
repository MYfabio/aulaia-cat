// node --test scripts/panel/proves-sessio.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  createSessionValue, createGoogleSessionValue, rolDeSessio, entradaAmbGoogle,
} from "../../lib/panel-auth.js";

const S = "secret-de-prova-de-mes-de-32-caracters";
const CORREU = "persona@centre.test";

test("la sessió de Google és d'administrador i es reconeix com a tal", async () => {
  const v = await createGoogleSessionValue(S, " Persona@Centre.test ");
  assert.equal(await rolDeSessio(v, S, null, [CORREU]), "admin");
  assert.equal(await entradaAmbGoogle(v, S, [CORREU]), true);
  assert.ok(!v.includes("centre.test"));
});

test("treure la persona de la llista tanca la seva sessió", async () => {
  const v = await createGoogleSessionValue(S, CORREU);
  assert.equal(await rolDeSessio(v, S, null, ["altra@centre.test"]), null);
  assert.equal(await rolDeSessio(v, S, null, []), null);
});

test("la contrasenya i la demo no compten com a entrada amb Google", async () => {
  const contrasenya = await createSessionValue(S);
  assert.equal(await rolDeSessio(contrasenya, S, null, [CORREU]), "admin");
  assert.equal(await entradaAmbGoogle(contrasenya, S, [CORREU]), false);
  const demo = await createSessionValue(S, "demo", "clau-de-demo");
  assert.equal(await entradaAmbGoogle(demo, S, [CORREU]), false);
});

test("una sessió manipulada, d'un altre secret o caducada no entra", async () => {
  const v = await createGoogleSessionValue(S, CORREU);
  assert.equal(await rolDeSessio(v.replace(/^google\.\d/, "google.9"), S, null, [CORREU]), null);
  assert.equal(await rolDeSessio(v, S + "x", null, [CORREU]), null);
  const ara = Date.now;
  try { Date.now = () => ara() + 13 * 3600 * 1000; assert.equal(await rolDeSessio(v, S, null, [CORREU]), null); }
  finally { Date.now = ara; }
});
