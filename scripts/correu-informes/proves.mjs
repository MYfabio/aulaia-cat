// node --test scripts/correu-informes/proves.mjs
// Amb MOSTRES=<carpeta>, hi desa els correus d'exemple per mirar-los al navegador.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { htmlPendents, htmlResumSetmanal, htmlVigilancia } from "../../lib/correu-informes.mjs";
import { llegirDestinataris } from "../../lib/destinataris.mjs";
import { MOTIUS } from "../../lib/resum-setmanal.mjs";
import { ESTATS, MOTIUS_IA } from "../../lib/vigilancia.mjs";

const apps = JSON.parse(fs.readFileSync(new URL("../../data/apps.json", import.meta.url), "utf8"));
const nom = s => (s === "aulaia-cat" ? "aulaia.cat" : apps.find(a => a.slug === s)?.nom || s);
const desa = (n, html) => { if (process.env.MOSTRES) fs.writeFileSync(path.join(process.env.MOSTRES, n), html); };

const setmana = { dies: ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"] };
const buit = { setmana, caigudes: [], publicacions: [], errors: { ia: [], altres: [] }, persones: [], solicituds: { noves: [], pendents: 0 }, cost: { railway: { actual: 4.2, previst: 9.8 }, anthropic: 0.4, perApp: [] }, noDisponible: [] };
const ple = {
  ...buit,
  caigudes: [{ app: "fpsegura", vegades: 2, minuts: 25, seguiaCaiguda: false }, { app: "typeedu", vegades: 1, minuts: 300, seguiaCaiguda: true }],
  publicacions: [{ app: "ullada", fallida: 1, encallada: 0, noRespon: 1 }],
  errors: { ia: [{ app: "pla-lector", total: 7, motius: { "cupo-dia": 5, temps: 2 } }], altres: [{ app: "kiosko", n: 3 }] },
  persones: [{ app: "ullada", altes: 12, invitades: 3, baixes: 1, canvisRol: 0 }, { app: "matescac", altes: 0, invitades: 0, baixes: 0, canvisRol: 2 }],
  solicituds: { noves: [{ centre: "Institut d'Exemple <b>", app: "ullada" }], pendents: 4 },
  cost: { railway: { actual: 11.3, previst: 17.6 }, anthropic: 2.35, perApp: [{ app: "museu-apagat", usd: 1.9, senseTarifa: false }, { app: "aulaacull", usd: 0.6, senseTarifa: true }] },
};

const correcte = html => {
  for (const t of ["table", "tr", "td"]) {
    assert.equal((html.match(new RegExp(`<${t}[ >]`, "g")) || []).length, (html.match(new RegExp(`</${t}>`, "g")) || []).length, `etiquetes ${t} tancades`);
  }
  assert.ok(!/undefined|NaN|\[object/.test(html), "cap valor buit");
};

test("destinataris: un per línia, sense repetits, i les adreces dolentes es rebutgen", () => {
  assert.deepEqual(llegirDestinataris(" A@b.cat\r\nc@d.org, a@b.cat ").correus, ["a@b.cat", "c@d.org"]);
  assert.equal(llegirDestinataris("  ").error, "cap");
  assert.equal(llegirDestinataris("a@b.cat no-es-correu").error, "adreca");
  assert.equal(llegirDestinataris("a@b.cat<script>").error, "adreca");
  assert.equal(llegirDestinataris(Array.from({ length: 6 }, (_, i) => `p${i}@b.cat`).join("\n")).error, "massa");
});

test("setmana tranquil·la", () => {
  const html = htmlResumSetmanal(buit, nom, { motius: MOTIUS });
  correcte(html); desa("setmanal-tranquil.html", html);
  assert.match(html, /Tot ha anat bé/);
  assert.ok(!html.includes("Què ha passat"));
  assert.match(html, /Dins del límit/);
});

test("setmana amb incidències: surt tot i s'escapa el que ve de fora", () => {
  const html = htmlResumSetmanal(ple, nom, { motius: MOTIUS });
  correcte(html); desa("setmanal.html", html);
  for (const t of ["FP", "quota del dia: 5", "Seguia caiguda", "Per sobre del límit", "4 sol·licituds esperen", "+12"]) assert.ok(html.includes(t), t);
  assert.ok(html.includes("&lt;b&gt;") && !html.includes("Exemple <b>"));
});

test("si no es poden llegir els avisos, no diu que tot ha anat bé", () => {
  const html = htmlResumSetmanal({ ...buit, noDisponible: ["avisos", "Railway"], cost: { railway: null, anthropic: null, perApp: [] } }, nom);
  correcte(html);
  assert.ok(!html.includes("Tot ha anat bé"));
  assert.match(html, /No s'ha pogut llegir|No s&#39;ha pogut llegir/);
});

test("vigilància: tots els estats, i el més greu mana", () => {
  const canvis = ESTATS.map((estat, i) => ({ app: apps[i].slug, estat, codi: estat === "caiguda" ? 502 : 0, segons: 1.4, versio: null, ...(estat === "ia-falla" ? { motiu: "cupo-dia", model: "gemini-3.6-flash", vegades: 4 } : {}) }));
  const html = htmlVigilancia(canvis, nom, { motiusIa: MOTIUS_IA });
  correcte(html); desa("vigilancia.html", html);
  assert.match(html, /5 apps necessiten atenció/);
  assert.ok(html.indexOf("Caiguda") < html.indexOf("Torna a funcionar"));
  const torna = htmlVigilancia([{ app: "ullada", estat: "recuperada", codi: 200, segons: 0.4, versio: null }], nom);
  correcte(torna); desa("vigilancia-torna.html", torna);
  assert.match(torna, /Res\. Només/);
});

test("sol·licituds pendents", () => {
  const html = htmlPendents([{ centre: "Escola <i>", app: "ullada", contacte_nom: "Nom", contacte_email: "a@b.cat", localitat: "", codi_centre: null }], nom);
  correcte(html); desa("pendents.html", html);
  assert.ok(html.includes("1 sol·licitud per validar") && !html.includes("Escola <i>"));
});
