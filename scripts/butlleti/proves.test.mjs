/**
 * Proves del butlletí amb una base de dades de debo en memoria (PGlite), sense
 * enviar res. PGlite no es dependencia del projecte: instal·la'l en una carpeta
 * a part i passa'n la ruta.
 *   PGLITE=/ruta/node_modules/@electric-sql/pglite/dist/index.js node --import ./scripts/correus/carregador.mjs --test scripts/butlleti/proves.test.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { articlesNous, htmlButlleti, llegirNovetats } from "../../lib/butlleti.mjs";

process.env.RESEND_API_KEY = "prova";
process.env.BUTLLETI_ACTIU = "si";
process.env.BUTLLETI_MAX_DIA = "3";

const correus = [];
let falla = null;
globalThis.fetch = async (_u, o) => {
  const cos = JSON.parse(o.body);
  if (falla?.(cos)) return { ok: false, status: 500, text: async () => "avaria" };
  correus.push({ ...cos, clau: o.headers["Idempotency-Key"] });
  return { ok: true, json: async () => ({ id: "x" }) };
};

const dia = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

test("articles nous: ni vells, ni futurs, ni ja enviats", () => {
  const a = [["futur", 2], ["avui", 0], ["enviat", -3], ["recent", -10], ["vell", -60]].map(([slug, n]) => ({ slug, data: dia(n) }));
  assert.deepEqual(articlesNous(a, ["enviat"]).map(x => x.slug), ["avui", "recent"]);
});

test("novetats: reconeix l app i s escapa tot", () => {
  const n = llegirNovetats("Ullada: informe <b>nou</b>\n\nUna altra: cosa", [{ slug: "ullada", nom: "Ullada" }]);
  assert.deepEqual(n.map(x => x.slug), ["ullada", undefined]);
  const html = htmlButlleti({ articles: [{ slug: "a", titol: "<script>", resum: "r", imatge: null }], novetats: n, enllacBaixa: "https://x/?t=1" });
  assert.doesNotMatch(html, /<script>|<b>nou/);
});

test("circuit sencer", { skip: !process.env.PGLITE && "falta PGLITE" }, async t => {
  const { PGlite } = await import(pathToFileURL(process.env.PGLITE).href);
  const pg = new PGlite();
  globalThis.__aulaiaPool = { query: (q, p) => pg.query(q, p) };
  const db = await import("../../lib/db.js");
  const dades = await import("../../lib/butlleti-dades.js");
  const env = await import("../../lib/butlleti-enviament.js");
  const { enviarTransaccional } = await import("../../lib/correu-central.js");
  const baixa = await import("../../app/api/butlleti/baixa/route.js");
  const files = q => pg.query(q).then(r => r.rows);
  const alta = butlleti => db.crearSolicitud({ app: "ullada", centre: "C", contacteNom: "N", contacteRol: "Docent", contacteEmail: "Anna@x.test", butlleti });

  await t.test("el formulari guarda la tria i la verificacio la torna", async () => {
    assert.equal((await db.verificarEmail((await alta(null)).tokenVerif)).butlleti, null);
    const { tokenVerif } = await alta("es");
    assert.equal((await db.verificarEmail(tokenVerif)).butlleti, "es");
    assert.equal(await db.verificarEmail(tokenVerif), null);
  });

  await t.test("apuntar-se dues vegades es una sola fila", async () => {
    await dades.subscriure("Anna@x.test", "es");
    await dades.subscriure("anna@x.test", "es");
    for (const n of ["b", "c", "d", "e"]) await dades.subscriure(n + "@x.test", "ca");
    assert.equal((await dades.resumButlleti()).actius, 5);
  });

  let id;
  await t.test("un sol esborrany obert encara que es demani dos cops alhora", async () => {
    // Articles fixos: els del blog caduquen com a novetat i la prova deixaria de passar.
    const slugs = ["governar-la-ia-al-centre", "skill-ia-educativa-intef"];
    const [x, y] = await Promise.all([dades.crearEsborrany(slugs), dades.crearEsborrany(slugs)]);
    assert.equal(x.id, y.id);
    id = x.id;
    assert.equal(await dades.desarEsborrany(id, { articles: slugs, novetatsCa: "Ullada: nou", novetatsEs: "Ullada: nuevo" }), true);
  });

  await t.test("la prova nomes arriba a l administrador", async () => {
    correus.length = 0;
    await env.enviarProva(await dades.butlletiObert());
    assert.equal(correus.length, 2);
    assert.ok(correus.every(c => c.to[0].endsWith("@escolaindustrial.org") && !c.headers));
    assert.equal((await files("SELECT * FROM butlleti_enviaments")).length, 0);
  });

  await t.test("apagat no envia", async () => {
    process.env.BUTLLETI_ACTIU = "";
    assert.deepEqual(await env.enviarButlleti(id), { ok: false, motiu: "apagat" });
    process.env.BUTLLETI_ACTIU = "si";
  });

  await t.test("respecta el topall, i dos clics alhora no repeteixen ningu", async () => {
    correus.length = 0;
    await Promise.all([env.enviarButlleti(id), env.enviarButlleti(id)]);
    const a = correus.map(c => c.to[0]);
    assert.equal(new Set(a).size, a.length);
    assert.equal(a.length, 3);
    assert.equal((await env.enviarButlleti(id)).motiu, "topall");
    const anna = correus.find(c => c.to[0] === "anna@x.test");
    assert.match(anna.subject, /^Boletín/);
    assert.match(anna.headers["List-Unsubscribe"], /\?t=[\w-]{32}>$/);
    assert.ok(correus.every(c => c.html.includes(c.headers["List-Unsubscribe"].slice(1, -1)) && c.clau));
  });

  await t.test("qui es dona de baixa a mig enviament ja no el rep; si falla, es pot reintentar", async () => {
    process.env.BUTLLETI_MAX_DIA = "50";
    const [p] = await dades.pendentsDe(id, 1);
    const url = "https://www.aulaia.cat/api/butlleti/baixa?t=" + p.token;
    assert.equal((await baixa.GET(new Request(url))).status, 200);
    assert.equal((await files(`SELECT butlleti FROM subscripcions WHERE id = ${p.id}`))[0].butlleti, "actiu", "obrir l enllaç no dona de baixa");
    assert.equal((await baixa.POST(new Request(url, { method: "POST" }))).status, 200);
    assert.equal((await baixa.POST(new Request(url.slice(0, -3) + "xxx", { method: "POST" }))).status, 400);

    correus.length = 0;
    falla = () => true;
    const r = await env.enviarButlleti(id);
    assert.deepEqual([r.enviats, r.errors, r.falten], [0, 1, true]);
    falla = null;
    assert.deepEqual(await env.enviarButlleti(id), { ok: true, enviats: 1, errors: 0, falten: false });
    assert.ok(!correus.some(c => c.to[0] === p.correu));
    assert.equal(await dades.butlletiObert(), null);
    assert.ok((await dades.articlesJaEnviats()).includes("skill-ia-educativa-intef"));

    // Els correus de servei li segueixen arribant, pero sense altres projectes.
    correus.length = 0;
    const servei = per => enviarTransaccional({ tipus: "alta-rebuda", per, app: "ullada", dades: {} });
    await servei(p.correu);
    await servei("nova@x.test");
    assert.doesNotMatch(correus[0].html + correus[0].text, /#apps/);
    assert.match(correus[0].html, /privacitat/);
    assert.match(correus[1].html, /#apps/);
    assert.match(correus[1].html, /butlleti\/baixa\?t=/);
    assert.equal((await dades.resumButlleti()).actius, 4, "rebre un correu de servei no apunta ningu");
  });

  await t.test("apuntar-se des de /butlleti: cal confirmar, i no diu qui hi es", async () => {
    const alta = await import("../../app/api/butlleti/alta/route.js");
    const conf = await import("../../app/api/butlleti/confirmar/route.js");
    let ip = 0;
    const demana = (correu, extra = {}) => {
      const f = new FormData();
      for (const [k, v] of Object.entries({ correu, idioma: "es", ...extra })) f.set(k, v);
      return alta.POST(new Request("http://localhost/api/butlleti/alta", { method: "POST", body: f, headers: { host: "localhost:3000", "x-real-ip": extra.ip || "10.0.0." + ++ip } })).then(r => r.headers.get("location"));
    };
    const estat = async c => (await files(`SELECT butlleti FROM subscripcions WHERE correu = '${c}'`))[0]?.butlleti;
    correus.length = 0;
    const ok = await demana("Nou@x.test");
    assert.match(ok, /\/es\/butlleti\?enviat=1$/);
    assert.equal(correus.length, 1);
    assert.equal(await estat("nou@x.test"), "no");
    assert.equal(await demana("nou@x.test"), ok, "repetir no envia un segon correu");
    assert.equal(await demana("c@x.test"), ok, "qui ja hi es rep la mateixa resposta");
    assert.equal(await demana("bot@x.test", { web: "spam" }), ok);
    assert.equal(correus.length, 1);
    assert.match(await demana("dolent"), /error=email/);

    const url = correus[0].text.match(/https:\S+confirmar\S+/)[0];
    assert.equal((await conf.GET(new Request(url))).status, 200);
    assert.equal(await estat("nou@x.test"), "no", "obrir l enllaç no apunta");
    assert.equal((await conf.POST(new Request(url, { method: "POST" }))).status, 200);
    assert.equal(await estat("nou@x.test"), "actiu");
    assert.equal((await conf.POST(new Request(url, { method: "POST" }))).status, 400, "un sol us");

    await demana("tard@x.test");
    await files("UPDATE subscripcions SET confirma_el = now() - interval '49 hours' WHERE correu = 'tard@x.test'");
    assert.equal((await conf.POST(new Request(correus.at(-1).text.match(/https:\S+confirmar\S+/)[0], { method: "POST" }))).status, 400, "caducat");

    for (let i = 0; i < 5; i++) await demana(`m${i}@x.test`, { ip: "9.9.9.9" });
    assert.match(await demana("m6@x.test", { ip: "9.9.9.9" }), /error=limit/);
    process.env.BUTLLETI_ACTIU = "";
    assert.equal((await alta.POST(new Request("http://localhost/x", { method: "POST" }))).status, 404);
    process.env.BUTLLETI_ACTIU = "si";
  });

  await t.test("termini de conservacio: nomes cau el que te mes de dos anys", async () => {
    await files("UPDATE solicituds SET creada_el = now() - interval '25 months' WHERE id = 1");
    await files("UPDATE solicituds SET creada_el = now() - interval '23 months' WHERE id = 2");
    assert.deepEqual(await db.esborrarCaducades(), { altes: 1, missatges: 0 });
    await files("UPDATE subscripcions SET creat_el = now() - interval '25 months'");
    const actius = (await dades.resumButlleti()).actius;
    assert.ok((await dades.esborrarNoSubscrites()) > 0);
    assert.equal((await dades.resumButlleti()).actius, actius, "qui hi esta apuntat no s esborra");
    assert.deepEqual((await files("SELECT id FROM solicituds")).map(r => r.id), [2]);
  });

  await t.test("sense base de dades, el correu de servei surt igual", async () => {
    globalThis.__aulaiaPool = { query: async () => { throw new Error("caiguda"); } };
    correus.length = 0;
    assert.equal((await enviarTransaccional({ tipus: "alta-rebuda", per: "z@x.test", app: "ullada", dades: {} })).ok, true);
    assert.doesNotMatch(correus[0].html, /#apps/);
  });
});
