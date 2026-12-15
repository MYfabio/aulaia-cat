/**
 * Proves del disseny dels correus. No envia res: intercepta la crida a Resend.
 *   node --import ./scripts/correus/carregador.mjs --test scripts/correus/disseny.test.mjs
 * Amb MOSTRES=carpeta hi desa cada correu en HTML per mirar-lo al navegador.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, writeFileSync } from "node:fs";

process.env.RESEND_API_KEY = "prova";
const { enviarTransaccional, TIPUS_VALIDS } = await import("../../lib/correu-central.js");
const { enviarCorreuValidacio, projectesDe } = await import("../../lib/correu.js");

let ultim;
globalThis.fetch = async (_url, opcions) => {
  ultim = JSON.parse(opcions.body);
  return { ok: true, json: async () => ({ id: "prova" }) };
};
const desar = nom => process.env.MOSTRES && writeFileSync(`${process.env.MOSTRES}/${nom}.html`, ultim.html);

const ENLLAC = "https://www.aulaia.cat/api/verif?token=abc&x=1";
const DADES = {
  nom: "Anna Garcia", centre: "Institut de Prova", correu: "anna@example.cat", enllac: ENLLAC, percentatge: 72,
  motiu: "dubte", perfil: "docent", via: "blog", apps: ["dictats"], text: "Bon dia,\n\nEs pot provar amb 2n d'ESO?",
};
const enviar = (tipus, dades = {}) => enviarTransaccional({ tipus, per: "anna@example.cat", app: "ullada", dades: { ...DADES, ...dades } });

for (const tipus of TIPUS_VALIDS) for (const idioma of ["ca", "es"]) {
  test(`${tipus} (${idioma}): text i HTML`, async () => {
    assert.deepEqual(await enviar(tipus, { idioma }), { ok: true });
    assert.ok(ultim.text && ultim.html);
    assert.doesNotMatch(ultim.html + ultim.text, /undefined|null|\[object/);
    const acces = tipus === "enllac-acces", intern = tipus.endsWith("avis-intern");
    assert.equal(ultim.html.includes("/#apps"), !acces && !intern);
    assert.equal(ultim.text.includes("/#apps"), !acces && !intern);
    assert.ok(ultim.html.includes("https://www.aulaia.cat/privacitat"));
    assert.equal(ultim.text.includes("https://www.aulaia.cat/privacitat"), !acces && !intern);
    if (ultim.text.includes(ENLLAC)) assert.ok(ultim.html.includes('href="' + ENLLAC.replace("&", "&amp;") + '"'));
    desar(`${tipus}-${idioma}`);
  });
}

test("el que escriu la gent surt escapat", async () => {
  for (const tipus of TIPUS_VALIDS) {
    await enviar(tipus, { nom: "<img src=x>", centre: '"><script>', text: "<b>hola</b>", correu: "<i>@x.cat" });
    assert.doesNotMatch(ultim.html, /<img src=x|<script|<b>|<i>/);
  }
});

test("validacio: boto nomes si ja s hi pot entrar", async () => {
  const s = { contacte_nom: "Anna", contacte_email: "anna@example.cat", centre: "Institut de Prova" };
  await enviarCorreuValidacio({ ...s, app: "dictats" });
  assert.match(ultim.html, /Entrar a dictats\.cat/);
  desar("alta-validada");
  for (const app of ["pla-lector", "ciutatviva"]) {
    await enviarCorreuValidacio({ ...s, app });
    assert.doesNotMatch(ultim.html, /Entrar a/);
  }
  desar("alta-validada-construccio");
});

test("els projectes del peu estan en servei, no repeteixen l app i tenen icona", async () => {
  for (const slug of ["ullada", "pla-lector", "no-existeix"]) {
    const llista = projectesDe(slug);
    assert.equal(llista.length, 4);
    assert.ok(!llista.some(a => a.slug === slug));
    for (const a of llista) assert.ok(existsSync(`public/icones/${a.slug}-192.png`), a.slug);
  }
  assert.ok(projectesDe("ullada", true).every(a => a.categoria));
});
