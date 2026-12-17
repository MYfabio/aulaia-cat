import "server-only";
import { Pool } from "pg";
import { randomBytes } from "node:crypto";

/**
 * Connexio a Postgres. Reutilitzem el pool entre invocacions perque en
 * desenvolupament Next recarrega els moduls a cada canvi i acabariem
 * obrint connexions sense parar.
 */
const globalForDb = globalThis;

function crearPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Falta DATABASE_URL");
  return new Pool({
    connectionString,
    max: 3,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ssl: connectionString.includes("railway.internal") ? false : { rejectUnauthorized: false },
  });
}

export function pool() {
  if (!globalForDb.__aulaiaPool) globalForDb.__aulaiaPool = crearPool();
  return globalForDb.__aulaiaPool;
}

export async function query(text, params) {
  const res = await pool().query(text, params);
  return res.rows;
}

/**
 * Crea la taula si no existeix. La cridem abans de cada operacio:
 * es una comprovacio barata i evita haver de mantenir migracions
 * per a un esquema d una sola taula.
 */
let taulaPromesa = null;
export function assegurarEsquema() {
  if (!taulaPromesa) {
    taulaPromesa = crearEsquema().catch(e => {
      taulaPromesa = null;
      throw e;
    });
  }
  return taulaPromesa;
}

async function crearEsquema() {
  await query(`
    CREATE TABLE IF NOT EXISTS solicituds (
      id             SERIAL PRIMARY KEY,
      app            TEXT NOT NULL,
      centre         TEXT NOT NULL,
      codi_centre    TEXT,
      localitat      TEXT,
      contacte_nom   TEXT NOT NULL,
      contacte_rol   TEXT NOT NULL,
      contacte_email TEXT NOT NULL,
      missatge       TEXT,
      estat          TEXT NOT NULL DEFAULT 'pendent',
      token_verif    VARCHAR(32),
      verif_email    BOOLEAN DEFAULT false,
      fecha_verif    TIMESTAMPTZ,
      creada_el      TIMESTAMPTZ NOT NULL DEFAULT now(),
      resolta_el     TIMESTAMPTZ,
      nota_interna   TEXT
    )
  `);
  // Primer les columnes noves i despres els index que les fan servir: en una
  // taula que ja existia d abans, CREATE TABLE IF NOT EXISTS no hi afegeix
  // columnes, i crear l index abans feia fallar cada peticio.
  await query(`ALTER TABLE solicituds ADD COLUMN IF NOT EXISTS token_verif VARCHAR(32)`);
  await query(`ALTER TABLE solicituds ADD COLUMN IF NOT EXISTS verif_email BOOLEAN DEFAULT false`);
  await query(`ALTER TABLE solicituds ADD COLUMN IF NOT EXISTS fecha_verif TIMESTAMPTZ`);
  // Versio de l acord de dades acceptada en demanar l alta, o null si no es va marcar.
  await query(`ALTER TABLE solicituds ADD COLUMN IF NOT EXISTS acord_versio TEXT`);
  // Llengua del butlletí demanat al formulari ("ca" o "es"), o null si no es va marcar.
  await query(`ALTER TABLE solicituds ADD COLUMN IF NOT EXISTS butlleti TEXT`);

  await query(`CREATE INDEX IF NOT EXISTS solicituds_estat_idx ON solicituds (estat, creada_el DESC)`);
  await query(`CREATE INDEX IF NOT EXISTS solicituds_token_idx ON solicituds (token_verif) WHERE token_verif IS NOT NULL`);
  await query(`CREATE INDEX IF NOT EXISTS solicituds_email_idx ON solicituds (contacte_email, creada_el DESC)`);
}

export async function crearSolicitud(dades) {
  await assegurarEsquema();

  // Generar token de verificación (32 chars hexadecimales)
  const tokenVerif = randomBytes(16).toString("hex");

  const rows = await query(
    `INSERT INTO solicituds
       (app, centre, codi_centre, localitat, contacte_nom, contacte_rol, contacte_email, missatge, token_verif, acord_versio, butlleti)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     RETURNING id`,
    [
      dades.app,
      dades.centre,
      dades.codiCentre || null,
      dades.localitat || null,
      dades.contacteNom,
      dades.contacteRol,
      dades.contacteEmail,
      dades.missatge || null,
      tokenVerif,
      dades.acordVersio || null,
      dades.butlleti || null,
    ]
  );
  return { id: rows[0].id, tokenVerif };
}

export async function llistarSolicituds(estat = null, app = null) {
  await assegurarEsquema();
  let where = [];
  let params = [];
  if (estat) {
    where.push(`estat = $${where.length + 1}`);
    params.push(estat);
  }
  if (app) {
    where.push(`app = $${where.length + 1}`);
    params.push(app);
  }
  const whereClause = where.length ? ` WHERE ${where.join(" AND ")}` : "";
  return query(`SELECT * FROM solicituds${whereClause} ORDER BY creada_el DESC LIMIT 200`, params);
}

/** Sol·licituds noves d'un interval (sense les rebutjades), per al resum setmanal. Només app i centre. */
export async function solicitudsEntre(inici, fi) {
  await assegurarEsquema();
  return query(
    `SELECT app, centre FROM solicituds WHERE creada_el >= $1 AND creada_el < $2 AND estat <> 'rebutjada' ORDER BY creada_el`,
    [inici, fi]
  );
}

export async function comptarPerEstat() {
  await assegurarEsquema();
  const rows = await query(`SELECT estat, COUNT(*)::int AS n FROM solicituds GROUP BY estat`);
  const out = { pendent: 0, validada: 0, rebutjada: 0 };
  for (const r of rows) out[r.estat] = r.n;
  return out;
}

/**
 * Centres diferents que han demanat acces (els rebutjats no compten). Es compta
 * pel nom, sense majuscules ni espais, perque un centre que demana dues apps
 * es un sol centre. Nomes surt el nombre: cap nom de centre es public.
 */
export async function comptarCentres() {
  await assegurarEsquema();
  const rows = await query(
    `SELECT COUNT(DISTINCT lower(btrim(centre)))::int AS n FROM solicituds WHERE estat <> 'rebutjada' AND btrim(centre) <> ''`
  );
  return rows[0]?.n ?? 0;
}

export async function canviarEstat(id, estat, nota) {
  await assegurarEsquema();
  const rows = await query(
    `UPDATE solicituds SET estat = $2, resolta_el = now(), nota_interna = COALESCE($3, nota_interna)
     WHERE id = $1 RETURNING *`,
    [id, estat, nota || null]
  );
  return rows[0] || null;
}

/** Per treure de la safata les proves i el que arribi per error. */
export async function esborrarSolicitud(id) {
  await assegurarEsquema();
  const rows = await query(`DELETE FROM solicituds WHERE id = $1 RETURNING id`, [id]);
  return rows[0] || null;
}

/** Verificar email con token */
export async function verificarEmail(token) {
  await assegurarEsquema();
  const rows = await query(
    `UPDATE solicituds
     SET verif_email = true, fecha_verif = now()
     WHERE token_verif = $1 AND verif_email = false
     RETURNING id, centre, contacte_email, butlleti`,
    [token]
  );
  return rows[0] || null;
}

/** Obtener solicitud por token */
export async function obtenerSolicitudPorToken(token) {
  await assegurarEsquema();
  const rows = await query(
    `SELECT id, centre, contacte_email, verif_email FROM solicituds WHERE token_verif = $1`,
    [token]
  );
  return rows[0] || null;
}

/** Rate limiting: contar solicitudes por IP en última hora */
export async function contarSolicitudesPorIp(ip) {
  // Crear tabla de logs si no existe
  await query(`
    CREATE TABLE IF NOT EXISTS rate_limit_logs (
      id SERIAL PRIMARY KEY,
      ip TEXT NOT NULL,
      creada_el TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  // Registrar esta solicitud
  await query(
    `INSERT INTO rate_limit_logs (ip) VALUES ($1)`,
    [ip]
  );

  // Contar en última hora
  const rows = await query(
    `SELECT COUNT(*)::int AS n FROM rate_limit_logs
     WHERE ip = $1 AND creada_el > now() - interval '1 hour'`,
    [ip]
  );

  // Limpiar registros antiguos (>24h)
  await query(`DELETE FROM rate_limit_logs WHERE creada_el < now() - interval '1 day'`);

  return rows[0]?.n || 0;
}

/** Rate limiting: contar solicitudes por email en última hora */
export async function contarSolicitudesPorEmail(email) {
  await assegurarEsquema();
  const rows = await query(
    `SELECT COUNT(*)::int AS n FROM solicituds
     WHERE lower(contacte_email) = lower($1) AND creada_el > now() - interval '1 hour'`,
    [email]
  );
  return rows[0]?.n || 0;
}

/** Rate limiting: sol·licituds desades en l'última hora, de qui sigui */
export async function contarSolicitudesRecents() {
  await assegurarEsquema();
  const rows = await query(
    `SELECT COUNT(*)::int AS n FROM solicituds WHERE creada_el > now() - interval '1 hour'`
  );
  return rows[0]?.n || 0;
}

/* ---------- Contactes: CRP, serveis educatius i centres als quals presentem el projecte ---------- */

// Es guarda la promesa, no un booleà: si tres consultes arriben alhora, les tres
// esperen la mateixa creació. Dues CREATE TABLE simultànies fan fallar Postgres.
let contactesPromesa = null;
function assegurarContactes() {
  if (!contactesPromesa) {
    contactesPromesa = crearContactes().catch(e => {
      contactesPromesa = null;
      throw e;
    });
  }
  return contactesPromesa;
}

async function crearContactes() {
  await query(`
    CREATE TABLE IF NOT EXISTS contactes (
      id          SERIAL PRIMARY KEY,
      tipus       TEXT NOT NULL DEFAULT 'centre',
      nom         TEXT NOT NULL,
      municipi    TEXT,
      comarca     TEXT,
      codi_centre TEXT,
      correu      TEXT NOT NULL,
      font        TEXT,
      estat       TEXT NOT NULL DEFAULT 'pendent',
      creat_el    TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  await query(`CREATE UNIQUE INDEX IF NOT EXISTS contactes_correu_idx ON contactes (lower(correu))`);
  await query(`CREATE INDEX IF NOT EXISTS contactes_estat_idx ON contactes (estat, comarca)`);
  await query(`
    CREATE TABLE IF NOT EXISTS contacte_events (
      id          SERIAL PRIMARY KEY,
      contacte_id INTEGER NOT NULL REFERENCES contactes(id) ON DELETE CASCADE,
      tipus       TEXT NOT NULL,
      text        TEXT,
      quan        TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  await query(`CREATE INDEX IF NOT EXISTS contacte_events_idx ON contacte_events (contacte_id, quan DESC)`);
}

/** Retorna la fila creada, o null si aquest correu ja hi era. */
export async function afegirContacte(c) {
  await assegurarContactes();
  const rows = await query(
    `INSERT INTO contactes (tipus, nom, municipi, comarca, codi_centre, correu, font)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (lower(correu)) DO NOTHING
     RETURNING *`,
    [c.tipus || "centre", c.nom, c.municipi || null, c.comarca || null, c.codiCentre || null, c.correu, c.font || null]
  );
  return rows[0] || null;
}

export async function llistarContactes({ estat, tipus, comarca, q } = {}) {
  await assegurarContactes();
  const where = [];
  const params = [];
  if (estat) { params.push(estat); where.push(`estat = $${params.length}`); }
  if (tipus) { params.push(tipus); where.push(`tipus = $${params.length}`); }
  if (comarca) { params.push(comarca); where.push(`comarca = $${params.length}`); }
  if (q) { params.push("%" + q + "%"); where.push(`(nom ILIKE $${params.length} OR municipi ILIKE $${params.length} OR correu ILIKE $${params.length})`); }
  const clausula = where.length ? " WHERE " + where.join(" AND ") : "";
  return query(`SELECT * FROM contactes${clausula} ORDER BY comarca NULLS LAST, municipi NULLS LAST, nom LIMIT 400`, params);
}

export async function comptarContactes() {
  await assegurarContactes();
  const rows = await query(`SELECT estat, COUNT(*)::int AS n FROM contactes GROUP BY estat`);
  const out = { pendent: 0, enviat: 0, respost: 0, interessat: 0, baixa: 0 };
  for (const r of rows) out[r.estat] = r.n;
  return out;
}

export async function comarquesDeContactes() {
  await assegurarContactes();
  const rows = await query(`SELECT DISTINCT comarca FROM contactes WHERE comarca IS NOT NULL ORDER BY comarca`);
  return rows.map(r => r.comarca);
}

export async function registrarEventContacte(id, tipus, text, estat) {
  await assegurarContactes();
  await query(`INSERT INTO contacte_events (contacte_id, tipus, text) VALUES ($1,$2,$3)`, [id, tipus, text || null]);
  if (estat) await query(`UPDATE contactes SET estat = $2 WHERE id = $1`, [id, estat]);
}

export async function eventsDeContactes(ids) {
  await assegurarContactes();
  if (!ids.length) return [];
  return query(`SELECT * FROM contacte_events WHERE contacte_id = ANY($1::int[]) ORDER BY quan DESC`, [ids]);
}

export async function esborrarContacte(id) {
  await assegurarContactes();
  const rows = await query(`DELETE FROM contactes WHERE id = $1 RETURNING id`, [id]);
  return rows.length > 0;
}

/* ---------- Missatges: dubtes, incidencies i col·laboracions que arriben de l assistent ---------- */

// Taula a part de `solicituds` perque una dubte no es un centre: aquella taula
// exigeix app, centre i rol, i `comptarCentres` compta centres. Barrejar-hi
// missatges faria mentir les xifres del panell.
let missatgesPromesa = null;
function assegurarMissatges() {
  if (!missatgesPromesa) {
    missatgesPromesa = crearMissatges().catch(e => {
      missatgesPromesa = null;
      throw e;
    });
  }
  return missatgesPromesa;
}

async function crearMissatges() {
  await query(`
    CREATE TABLE IF NOT EXISTS missatges (
      id        SERIAL PRIMARY KEY,
      tipus     TEXT NOT NULL,
      perfil    TEXT,
      apps      TEXT[] NOT NULL DEFAULT '{}',
      via       TEXT,
      nom       TEXT NOT NULL,
      centre    TEXT,
      correu    TEXT NOT NULL,
      text      TEXT,
      idioma    TEXT NOT NULL DEFAULT 'ca',
      estat     TEXT NOT NULL DEFAULT 'pendent',
      creat_el  TIMESTAMPTZ NOT NULL DEFAULT now(),
      resolt_el TIMESTAMPTZ
    )
  `);
  await query(`CREATE INDEX IF NOT EXISTS missatges_estat_idx ON missatges (estat, creat_el DESC)`);
  await query(`CREATE INDEX IF NOT EXISTS missatges_correu_idx ON missatges (lower(correu), creat_el DESC)`);
}

export async function crearMissatge(m) {
  await assegurarMissatges();
  const rows = await query(
    `INSERT INTO missatges (tipus, perfil, apps, via, nom, centre, correu, text, idioma)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING id`,
    [m.tipus, m.perfil || null, m.apps || [], m.via || null, m.nom, m.centre || null, m.correu, m.text || null, m.idioma || "ca"]
  );
  return { id: rows[0].id };
}

export async function llistarMissatges({ estat, tipus } = {}) {
  await assegurarMissatges();
  const where = [];
  const params = [];
  if (estat) { params.push(estat); where.push(`estat = $${params.length}`); }
  if (tipus) { params.push(tipus); where.push(`tipus = $${params.length}`); }
  const clausula = where.length ? " WHERE " + where.join(" AND ") : "";
  return query(`SELECT * FROM missatges${clausula} ORDER BY creat_el DESC LIMIT 200`, params);
}

export async function comptarMissatges() {
  await assegurarMissatges();
  const rows = await query(`SELECT estat, COUNT(*)::int AS n FROM missatges GROUP BY estat`);
  const out = { pendent: 0, respost: 0, arxivat: 0 };
  for (const r of rows) out[r.estat] = r.n;
  return out;
}

export async function canviarEstatMissatge(id, estat) {
  await assegurarMissatges();
  const rows = await query(
    `UPDATE missatges SET estat = $2, resolt_el = CASE WHEN $2 = 'pendent' THEN NULL ELSE now() END
     WHERE id = $1 RETURNING id`,
    [id, estat]
  );
  return rows.length > 0;
}

export async function esborrarMissatge(id) {
  await assegurarMissatges();
  const rows = await query(`DELETE FROM missatges WHERE id = $1 RETURNING id`, [id]);
  return rows.length > 0;
}

/** Mesos que es guarden les sol·licituds i els missatges (dos cursos). Ho diu la pàgina de privacitat. */
const MESOS_CONSERVACIO = 24;

/** Esborra el que ha passat el termini. La crida el resum setmanal. */
export async function esborrarCaducades() {
  await assegurarEsquema();
  await assegurarMissatges();
  const limit = `now() - interval '${MESOS_CONSERVACIO} months'`;
  const altes = await query(`DELETE FROM solicituds WHERE creada_el < ${limit} RETURNING id`);
  const missatges = await query(`DELETE FROM missatges WHERE creat_el < ${limit} RETURNING id`);
  return { altes: altes.length, missatges: missatges.length };
}

/* ---------- Fonaments: revisions que envia l agent local (scripts/fonaments) ---------- */

// Una fila per revisio, amb el JSON sencer: l agent ja l envia net
// (lib/fonaments.mjs) i el panell nomes en llegeix les dues ultimes.
let fonamentsPromesa = null;
function assegurarFonaments() {
  if (!fonamentsPromesa) {
    fonamentsPromesa = crearFonaments().catch(e => {
      fonamentsPromesa = null;
      throw e;
    });
  }
  return fonamentsPromesa;
}

async function crearFonaments() {
  await query(`
    CREATE TABLE IF NOT EXISTS revisions_fonaments (
      id        SERIAL PRIMARY KEY,
      creada_el TIMESTAMPTZ NOT NULL DEFAULT now(),
      origen    TEXT,
      dades     JSONB NOT NULL
    )
  `);
  await query(`CREATE INDEX IF NOT EXISTS revisions_fonaments_idx ON revisions_fonaments (creada_el DESC)`);
}

/** Les 60 ultimes basten: poc mes d un any de revisions setmanals. */
const MAX_REVISIONS_FONAMENTS = 60;

export async function desarRevisioFonaments(dades) {
  await assegurarFonaments();
  const rows = await query(
    `INSERT INTO revisions_fonaments (origen, dades) VALUES ($1, $2) RETURNING id, creada_el`,
    [dades.origen || null, JSON.stringify(dades)]
  );
  await query(
    `DELETE FROM revisions_fonaments
     WHERE id NOT IN (SELECT id FROM revisions_fonaments ORDER BY creada_el DESC LIMIT $1)`,
    [MAX_REVISIONS_FONAMENTS]
  );
  return rows[0];
}

export async function ultimesRevisionsFonaments(n = 2) {
  await assegurarFonaments();
  return query(
    `SELECT id, creada_el, origen, dades FROM revisions_fonaments ORDER BY creada_el DESC LIMIT $1`,
    [n]
  );
}

/** Topall per correu: quants missatges ha enviat aquesta adreça en l ultima hora. */
export async function contarMissatgesPerEmail(correu) {
  await assegurarMissatges();
  const rows = await query(
    `SELECT COUNT(*)::int AS n FROM missatges
     WHERE lower(correu) = lower($1) AND creat_el > now() - interval '1 hour'`,
    [correu]
  );
  return rows[0]?.n || 0;
}

/* ---------- Activitat: usuaris actius i tokens d IA que informa cada app (lib/activitat.mjs) ---------- */

// Una fila per app, hora i domini de centre. Nomes xifres: cap nom, cap correu,
// cap identificador de persona. `dia` es el dia de Catalunya al qual pertany
// l hora, i `ia` es { model: { e, s, l, w } } amb els tokens d aquella hora.
let activitatPromesa = null;
function assegurarActivitat() {
  if (!activitatPromesa) {
    activitatPromesa = crearActivitat().catch(e => {
      activitatPromesa = null;
      throw e;
    });
  }
  return activitatPromesa;
}

async function crearActivitat() {
  await query(`
    CREATE TABLE IF NOT EXISTS activitat_hores (
      app         TEXT NOT NULL,
      hora        TIMESTAMPTZ NOT NULL,
      dia         DATE NOT NULL,
      domini      TEXT NOT NULL,
      actius_hora INTEGER NOT NULL,
      actius_dia  INTEGER NOT NULL,
      ia          JSONB NOT NULL DEFAULT '{}',
      rebut_el    TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (app, hora, domini)
    )
  `);
  await query(`CREATE INDEX IF NOT EXISTS activitat_hores_dia_idx ON activitat_hores (dia, app)`);
  await query(`CREATE INDEX IF NOT EXISTS activitat_hores_hora_idx ON activitat_hores (hora)`);
}

/** El que tingui mes de 13 mesos s esborra sol: prou per comparar amb el curs anterior. */
const MESOS_ACTIVITAT = 13;
const PURGA_CADA_MS = 24 * 60 * 60 * 1000;
let ultimaPurgaActivitat = 0;

/**
 * Desa l informe d una hora. Es una foto sencera: si l app torna a enviar la
 * mateixa hora, el que hi havia se substitueix, no se suma. `informe` ha de
 * venir de netejarInforme, i `app` de la clau, mai del cos de la peticio.
 */
export async function desarInformeActivitat(app, informe) {
  await assegurarActivitat();
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    await client.query(`DELETE FROM activitat_hores WHERE app = $1 AND hora = $2::timestamptz`, [app, informe.hora]);
    await client.query(
      `INSERT INTO activitat_hores (app, hora, dia, domini, actius_hora, actius_dia, ia)
       SELECT $1, $2::timestamptz, ($2::timestamptz AT TIME ZONE 'Europe/Madrid')::date, d.domini, d.ah, d.ad, d.ia::jsonb
       FROM unnest($3::text[], $4::int[], $5::int[], $6::text[]) AS d(domini, ah, ad, ia)
       ON CONFLICT (app, hora, domini) DO UPDATE
         SET actius_hora = EXCLUDED.actius_hora, actius_dia = EXCLUDED.actius_dia,
             ia = EXCLUDED.ia, dia = EXCLUDED.dia, rebut_el = now()`,
      [
        app,
        informe.hora,
        informe.dominis.map(d => d.domini),
        informe.dominis.map(d => d.actiusHora),
        informe.dominis.map(d => d.actiusDia),
        informe.dominis.map(d => JSON.stringify(d.ia)),
      ]
    );
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }

  // La purga no cal a cada informe: un cop al dia per proces n hi ha prou.
  if (Date.now() - ultimaPurgaActivitat > PURGA_CADA_MS) {
    ultimaPurgaActivitat = Date.now();
    await query(`DELETE FROM activitat_hores WHERE hora < now() - make_interval(months => $1)`, [MESOS_ACTIVITAT]).catch(e =>
      console.error("Activitat: la purga ha fallat:", e.message)
    );
  }
}

/**
 * Tot el que pinta /panel/activitat, en quatre consultes acotades per data.
 * @param {{desDeDia: string, mesDesDe: string, horesDesDe: Date}} finestra
 */
export async function llegirActivitat({ desDeDia, mesDesDe, horesDesDe }) {
  await assegurarActivitat();
  // L ultim informe de cada dia porta els actius de tot el dia.
  const dies = await query(
    `WITH ultima AS (
       SELECT app, dia, max(hora) AS hora FROM activitat_hores WHERE dia >= $1::date GROUP BY app, dia
     )
     SELECT a.app, to_char(a.dia, 'YYYY-MM-DD') AS dia, a.domini, a.actius_dia
     FROM activitat_hores a
     JOIN ultima u ON u.app = a.app AND u.dia = a.dia AND u.hora = a.hora`,
    [desDeDia]
  );
  const recents = await query(
    `SELECT app, hora, domini, actius_hora FROM activitat_hores WHERE hora >= $1`,
    [horesDesDe]
  );
  const tokens = await query(
    `SELECT a.app, a.domini, to_char(a.dia, 'YYYY-MM-DD') AS dia, m.key AS model,
            sum((m.value->>'e')::bigint) AS e, sum((m.value->>'s')::bigint) AS s,
            sum((m.value->>'l')::bigint) AS l, sum((m.value->>'w')::bigint) AS w
     FROM activitat_hores a
     CROSS JOIN LATERAL jsonb_each(a.ia) AS m
     WHERE a.dia >= $1::date
     GROUP BY a.app, a.domini, a.dia, m.key`,
    [mesDesDe]
  );
  const ultims = await query(
    `SELECT app, max(hora) AS hora FROM activitat_hores WHERE hora > now() - interval '45 days' GROUP BY app`
  );
  return { dies, recents, tokens, ultims };
}

/* ---------- Contractes d encarregat del tractament, per centre ---------- */

let contractesPromesa = null;
function assegurarContractes() {
  if (!contractesPromesa) {
    contractesPromesa = query(`
      CREATE TABLE IF NOT EXISTS contractes_centre (
        id          SERIAL PRIMARY KEY,
        centre      TEXT NOT NULL,
        codi_centre TEXT,
        versio      TEXT NOT NULL,
        acceptat_el DATE NOT NULL,
        signant     TEXT NOT NULL,
        carrec      TEXT NOT NULL,
        retirat_el  DATE,
        creat_el    TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `).then(() => query(`ALTER TABLE contractes_centre ADD COLUMN IF NOT EXISTS solicitud_id INTEGER`)).catch(e => {
      contractesPromesa = null;
      throw e;
    });
  }
  return contractesPromesa;
}

/** Les dates surten com a text 'AAAA-MM-DD': com a Date ballarien un dia segons la zona. */
export async function llistarContractes() {
  await assegurarContractes();
  return query(
    `SELECT id, centre, codi_centre, versio, acceptat_el::text, signant, carrec, retirat_el::text
     FROM contractes_centre ORDER BY id DESC`
  );
}

/** Totes les altes validades, sense el limit de 200 de la safata. */
export async function altesValidades() {
  await assegurarEsquema();
  return query(`SELECT app, centre, codi_centre, estat, contacte_email FROM solicituds WHERE estat = 'validada' ORDER BY creada_el DESC`);
}

export async function crearContracte(c) {
  await assegurarContractes();
  await query(
    `INSERT INTO contractes_centre (centre, codi_centre, versio, acceptat_el, signant, carrec) VALUES ($1,$2,$3,$4,$5,$6)`,
    [c.centre, c.codi_centre || null, c.versio, c.data, c.signant, c.carrec]
  );
}

/**
 * En validar una alta on es va acceptar l acord, l acceptacio passa al registre:
 * aixi no es perd si despres s esborra la sol·licitud de la safata.
 */
export async function acordDeSolicitud(s) {
  if (!s?.acord_versio) return;
  await assegurarContractes();
  await query(
    `INSERT INTO contractes_centre (centre, codi_centre, versio, acceptat_el, signant, carrec, solicitud_id)
     SELECT $1,$2,$3,($4::timestamptz AT TIME ZONE 'Europe/Madrid')::date,$5,$6,$7
     WHERE NOT EXISTS (SELECT 1 FROM contractes_centre WHERE solicitud_id = $7)`,
    [s.centre, s.codi_centre || null, s.acord_versio, s.creada_el, s.contacte_nom, s.contacte_rol, s.id]
  );
}

export async function retirarContracte(id, dia) {
  await assegurarContractes();
  const rows = await query(
    `UPDATE contractes_centre SET retirat_el = $2 WHERE id = $1 AND retirat_el IS NULL RETURNING id`, [id, dia]
  );
  return rows.length > 0;
}

/** Nomes per a anotacions fetes per error: un contracte que s acaba es retira, no s esborra. */
export async function esborrarContracte(id) {
  await assegurarContractes();
  const rows = await query(`DELETE FROM contractes_centre WHERE id = $1 RETURNING id`, [id]);
  return rows.length > 0;
}

/* ---------- Despeses: proveidors apuntats a ma ---------- */

let despesesPromesa = null;
function assegurarDespeses() {
  if (!despesesPromesa) {
    despesesPromesa = query(`
      CREATE TABLE IF NOT EXISTS despeses (
        id             SERIAL PRIMARY KEY,
        nom            TEXT NOT NULL,
        descripcio     TEXT NOT NULL DEFAULT '',
        import_centims INTEGER NOT NULL CHECK (import_centims > 0),
        periode        TEXT NOT NULL CHECK (periode IN ('mes','any','unic')),
        des_de         CHAR(7) NOT NULL,
        fins_a         CHAR(7),
        creat_el       TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `).catch(e => {
      despesesPromesa = null;
      throw e;
    });
  }
  return despesesPromesa;
}

export async function llistarDespeses() {
  await assegurarDespeses();
  return query(
    `SELECT id, nom, descripcio, import_centims, periode, des_de, fins_a FROM despeses
     ORDER BY (fins_a IS NOT NULL), lower(nom), id`
  );
}

/** Crea el proveidor (id null) o en canvia un. Torna false si no existeix. */
export async function desarDespesa(id, d) {
  await assegurarDespeses();
  const valors = [d.nom, d.descripcio, d.centims, d.periode, d.desDe, d.finsA];
  const rows = id
    ? await query(
        `UPDATE despeses SET nom=$1, descripcio=$2, import_centims=$3, periode=$4, des_de=$5, fins_a=$6 WHERE id=$7 RETURNING id`,
        [...valors, id]
      )
    : await query(
        `INSERT INTO despeses (nom, descripcio, import_centims, periode, des_de, fins_a) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        valors
      );
  return rows.length > 0;
}

export async function esborrarDespesa(id) {
  await assegurarDespeses();
  const rows = await query(`DELETE FROM despeses WHERE id = $1 RETURNING id`, [id]);
  return rows.length > 0;
}

/* ---------- Ajustos del panell ---------- */

let ajustosPromesa = null;
function assegurarAjustos() {
  if (!ajustosPromesa) {
    ajustosPromesa = query(`
      CREATE TABLE IF NOT EXISTS ajustos_panell (
        clau   TEXT PRIMARY KEY,
        valor  JSONB NOT NULL,
        canvi  TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `).catch(e => {
      ajustosPromesa = null;
      throw e;
    });
  }
  return ajustosPromesa;
}

export async function llegirAjust(clau) {
  await assegurarAjustos();
  const rows = await query(`SELECT valor FROM ajustos_panell WHERE clau = $1`, [clau]);
  return rows[0]?.valor ?? null;
}

export async function desarAjust(clau, valor) {
  await assegurarAjustos();
  await query(
    `INSERT INTO ajustos_panell (clau, valor) VALUES ($1, $2::jsonb)
     ON CONFLICT (clau) DO UPDATE SET valor = EXCLUDED.valor, canvi = now()`,
    [clau, JSON.stringify(valor)]
  );
}
