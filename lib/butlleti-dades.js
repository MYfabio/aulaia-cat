import "server-only";
import { randomBytes } from "node:crypto";
import { query } from "./db";

/**
 * Subscripcions i butlletins. Una fila de `subscripcions` per adreça:
 *   butlleti   'no' (nomes ha rebut correus de servei), 'actiu' o 'baixa'
 *   projectes  si els correus de servei li poden ensenyar altres projectes
 * La fila de qui s ha donat de baixa es conserva: es el que evita tornar-li a escriure.
 * El token va a l enllaç de baixa, aixi l adreça no surt mai en cap URL.
 */

/** Versio del text de la casella del formulari: si canvia el text, canvia aixo. */
export const TEXT_CONSENTIMENT = "2026-12";

/** Interruptor general. Apagat: ni casella al formulari ni cap enviament a subscriptors. */
export const butlletiActiu = () => process.env.BUTLLETI_ACTIU === "si";

let promesa = null;
function assegurar() {
  if (!promesa) promesa = crear().catch(e => { promesa = null; throw e; });
  return promesa;
}

async function crear() {
  await query(`CREATE TABLE IF NOT EXISTS subscripcions (
    id           SERIAL PRIMARY KEY,
    token        TEXT NOT NULL UNIQUE,
    correu       TEXT NOT NULL UNIQUE,
    idioma       TEXT NOT NULL DEFAULT 'ca',
    butlleti     TEXT NOT NULL DEFAULT 'no',
    projectes    BOOLEAN NOT NULL DEFAULT true,
    text_versio  TEXT,
    alta_el      TIMESTAMPTZ,
    baixa_el     TIMESTAMPTZ,
    creat_el     TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  // Peticio feta a /butlleti i encara no confirmada des del correu.
  await query(`ALTER TABLE subscripcions ADD COLUMN IF NOT EXISTS confirma_token TEXT UNIQUE`);
  await query(`ALTER TABLE subscripcions ADD COLUMN IF NOT EXISTS confirma_el TIMESTAMPTZ`);
  await query(`ALTER TABLE subscripcions ADD COLUMN IF NOT EXISTS confirma_idioma TEXT`);
  await query(`CREATE TABLE IF NOT EXISTS butlletins (
    id           SERIAL PRIMARY KEY,
    estat        TEXT NOT NULL DEFAULT 'esborrany',
    articles     TEXT[] NOT NULL DEFAULT '{}',
    novetats_ca  TEXT NOT NULL DEFAULT '',
    novetats_es  TEXT NOT NULL DEFAULT '',
    creat_el     TIMESTAMPTZ NOT NULL DEFAULT now(),
    enviat_el    TIMESTAMPTZ
  )`);
  // Com a molt un butlletí obert: dos clics seguits no en poden crear dos.
  await query(`CREATE UNIQUE INDEX IF NOT EXISTS butlletins_obert_idx ON butlletins ((true)) WHERE estat <> 'enviat'`);
  await query(`CREATE TABLE IF NOT EXISTS butlleti_enviaments (
    butlleti_id    INTEGER NOT NULL REFERENCES butlletins(id) ON DELETE CASCADE,
    subscripcio_id INTEGER NOT NULL REFERENCES subscripcions(id) ON DELETE CASCADE,
    creat_el       TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (butlleti_id, subscripcio_id)
  )`);
}

const net = correu => String(correu).trim().toLowerCase();
const nouToken = () => randomBytes(24).toString("base64url");

/* ---------- Persones ---------- */

/** Preferencies de qui rep un correu de servei; crea la fila si no hi es. */
export async function preferencies(correu) {
  await assegurar();
  await query(`INSERT INTO subscripcions (token, correu) VALUES ($1, $2) ON CONFLICT (correu) DO NOTHING`, [nouToken(), net(correu)]);
  return (await query(`SELECT token, projectes FROM subscripcions WHERE correu = $1`, [net(correu)]))[0];
}

/** Alta al butlletí. Nomes es crida quan l adreça s ha confirmat des del correu. */
export async function subscriure(correu, idioma) {
  await assegurar();
  await query(
    `INSERT INTO subscripcions (token, correu, idioma, butlleti, text_versio, alta_el)
     VALUES ($1, $2, $3, 'actiu', $4, now())
     ON CONFLICT (correu) DO UPDATE SET butlleti = 'actiu', projectes = true, idioma = $3, text_versio = $4, alta_el = now(), baixa_el = NULL`,
    [nouToken(), net(correu), idioma === "es" ? "es" : "ca", TEXT_CONSENTIMENT]
  );
}

/** Peticions de confirmacio per hora entre tothom: cada una envia un correu. */
const MAXIM_CONFIRMACIONS_HORA = 30;

/**
 * Peticio des de /butlleti. No apunta ningu: torna el token per confirmar, o
 * null si no s ha d enviar res (ja hi es, o se n ha enviat un fa poc).
 */
export async function demanarConfirmacio(correu, idioma) {
  const { token } = await preferencies(correu);
  const [{ n }] = await query(`SELECT COUNT(*)::int AS n FROM subscripcions WHERE confirma_el > now() - interval '1 hour'`);
  if (n >= MAXIM_CONFIRMACIONS_HORA) return null;
  const rows = await query(
    `UPDATE subscripcions SET confirma_token = $2, confirma_el = now(), confirma_idioma = $3
     WHERE token = $1 AND butlleti <> 'actiu' AND (confirma_el IS NULL OR confirma_el < now() - interval '1 hour')
     RETURNING confirma_token`,
    [token, nouToken(), idioma === "es" ? "es" : "ca"]
  );
  return rows[0]?.confirma_token || null;
}

const PER_CONFIRMAR = `confirma_token = $1 AND confirma_el > now() - interval '48 hours'`;

export async function idiomaPerConfirmar(token) {
  await assegurar();
  return (await query(`SELECT confirma_idioma FROM subscripcions WHERE ${PER_CONFIRMAR}`, [token]))[0]?.confirma_idioma || null;
}

export async function confirmar(token) {
  await assegurar();
  const fila = (await query(
    `WITH f AS (SELECT id, correu, confirma_idioma FROM subscripcions WHERE ${PER_CONFIRMAR})
     UPDATE subscripcions s SET confirma_token = NULL FROM f WHERE s.id = f.id AND s.confirma_token = $1
     RETURNING f.correu, f.confirma_idioma AS idioma`, [token]))[0];
  if (!fila) return null;
  await subscriure(fila.correu, fila.idioma);
  return fila;
}

const FER_BAIXA = `UPDATE subscripcions SET butlleti = 'baixa', projectes = false, baixa_el = COALESCE(baixa_el, now())`;

export async function baixaPerToken(token) {
  await assegurar();
  return (await query(`${FER_BAIXA} WHERE token = $1 RETURNING idioma`, [token]))[0] || null;
}

export async function idiomaDeToken(token) {
  await assegurar();
  return (await query(`SELECT idioma FROM subscripcions WHERE token = $1`, [token]))[0]?.idioma || null;
}

export async function baixaPerId(id) {
  await assegurar();
  return (await query(`${FER_BAIXA} WHERE id = $1 RETURNING id`, [id])).length > 0;
}

/** Dret de supressio: esborra la fila sencera, tambe la marca de baixa. */
export async function esborrarSubscripcio(id) {
  await assegurar();
  return (await query(`DELETE FROM subscripcions WHERE id = $1 RETURNING id`, [id])).length > 0;
}

/** Files de qui nomes ha rebut correus de servei: mateix termini que les altes (dos cursos). */
export async function esborrarNoSubscrites() {
  await assegurar();
  return (await query(`DELETE FROM subscripcions WHERE butlleti = 'no' AND projectes AND creat_el < now() - interval '24 months' RETURNING id`)).length;
}

/* ---------- Butlletins ---------- */

export async function butlletiObert() {
  await assegurar();
  return (await query(`SELECT * FROM butlletins WHERE estat <> 'enviat' ORDER BY id LIMIT 1`))[0] || null;
}

export async function articlesJaEnviats() {
  await assegurar();
  return (await query(`SELECT DISTINCT unnest(articles) AS slug FROM butlletins WHERE estat = 'enviat'`)).map(r => r.slug);
}

export async function crearEsborrany(articles) {
  await assegurar();
  await query(`INSERT INTO butlletins (articles) VALUES ($1) ON CONFLICT DO NOTHING`, [articles]);
  return butlletiObert();
}

/** Nomes es pot canviar o llençar mentre no ha sortit cap correu. */
export async function desarEsborrany(id, { articles, novetatsCa, novetatsEs }) {
  await assegurar();
  return (await query(
    `UPDATE butlletins SET articles = $2, novetats_ca = $3, novetats_es = $4 WHERE id = $1 AND estat = 'esborrany' RETURNING id`,
    [id, articles, novetatsCa, novetatsEs]
  )).length > 0;
}

export async function esborrarEsborrany(id) {
  await assegurar();
  return (await query(`DELETE FROM butlletins WHERE id = $1 AND estat = 'esborrany' RETURNING id`, [id])).length > 0;
}

export async function marcarEnviant(id) {
  await assegurar();
  return (await query(`UPDATE butlletins SET estat = 'enviant' WHERE id = $1 AND estat IN ('esborrany', 'enviant') RETURNING *`, [id]))[0] || null;
}

export async function pendentsDe(id, maxim) {
  return query(
    `SELECT s.id, s.correu, s.idioma, s.token FROM subscripcions s
     WHERE s.butlleti = 'actiu' AND NOT EXISTS (SELECT 1 FROM butlleti_enviaments e WHERE e.butlleti_id = $1 AND e.subscripcio_id = s.id)
     ORDER BY s.id LIMIT $2`, [id, maxim]);
}

/**
 * Reserva l enviament abans de fer-lo. Si dos clics coincideixen nomes un el
 * fa, i qui s hagi donat de baixa fa un segon ja no el rep.
 */
export async function reservar(id, persona) {
  return (await query(
    `INSERT INTO butlleti_enviaments (butlleti_id, subscripcio_id)
     SELECT $1, id FROM subscripcions WHERE id = $2 AND butlleti = 'actiu'
     ON CONFLICT DO NOTHING RETURNING subscripcio_id`, [id, persona])).length > 0;
}

export async function alliberar(id, persona) {
  await query(`DELETE FROM butlleti_enviaments WHERE butlleti_id = $1 AND subscripcio_id = $2`, [id, persona]);
}

export async function enviatsUltimes24h() {
  await assegurar();
  return (await query(`SELECT COUNT(*)::int AS n FROM butlleti_enviaments WHERE creat_el > now() - interval '24 hours'`))[0].n;
}

export async function tancarButlleti(id) {
  await query(`UPDATE butlletins SET estat = 'enviat', enviat_el = now() WHERE id = $1 AND estat = 'enviant'`, [id]);
}

/** Tot el que ensenya /panel/butlleti. */
export async function resumButlleti() {
  await assegurar();
  const [obert, jaEnviats, historial, persones, comptes] = await Promise.all([
    butlletiObert(),
    articlesJaEnviats(),
    query(`SELECT b.id, b.articles, b.enviat_el, (SELECT COUNT(*)::int FROM butlleti_enviaments e WHERE e.butlleti_id = b.id) AS enviats
           FROM butlletins b WHERE b.estat = 'enviat' ORDER BY b.enviat_el DESC LIMIT 12`),
    query(`SELECT id, correu, idioma, butlleti, alta_el, baixa_el FROM subscripcions WHERE butlleti <> 'no' ORDER BY COALESCE(baixa_el, alta_el, creat_el) DESC LIMIT 300`),
    query(`SELECT COUNT(*) FILTER (WHERE butlleti = 'actiu')::int AS actius, COUNT(*) FILTER (WHERE butlleti = 'baixa')::int AS baixes FROM subscripcions`),
  ]);
  const fets = obert ? (await query(`SELECT COUNT(*)::int AS n FROM butlleti_enviaments WHERE butlleti_id = $1`, [obert.id]))[0].n : 0;
  return { actiu: butlletiActiu(), obert: obert && { ...obert, fets }, jaEnviats, historial, persones, ...comptes[0] };
}
