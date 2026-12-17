import { getCostAnthropicMensual, getFacturesRailway, llistarDespeses, teClauAdmin } from "../../../../lib/panell-fonts";
import { canviEurUsd } from "../../../../lib/canvi.mjs";
import { calcularDespeses, mesLocal, ORIGENS, PERIODES } from "../../../../lib/despeses.mjs";
import Grafica from "./Grafica";
import "./despeses.css";

export const metadata = { title: "Despeses", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const FETS = { afegit: "Despesa afegida.", canviat: "Canvis desats.", esborrat: "Despesa esborrada." };
// Les puntuals tenen el seu apartat i el seu formulari.
const { unic: _, ...REPETIDES } = PERIODES;
const ERRORS = {
  nom: "Escriu un nom (fins a 60 lletres).",
  descripcio: "La descripció és massa llarga (fins a 160 lletres).",
  import: "L'import no és vàlid. Escriu, per exemple, 20 o 20,50.",
  mes: "El mes no és vàlid. Escriu-lo com 2026-07.",
  ordre: "El mes d'acabar és anterior al de començar.",
  segur: "Marca la casella de confirmació abans d'esborrar.",
  trobat: "No s'ha trobat. Potser ja s'havia esborrat en una altra finestra.",
  desar: "No s'ha pogut desar. Torna-ho a provar d'aquí a una estona.",
  peticio: "Petició no vàlida.",
};

const num = v => v.toLocaleString("ca-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const eur = v => num(v) + " €";
const nomMes = mes => new Date(mes + "-15T12:00:00Z").toLocaleDateString("ca-ES", { month: "long", year: "numeric", timeZone: "UTC" });
const desDe = mes => { const n = nomMes(mes); return /^[ao]/.test(n) ? `d'${n}` : `de ${n}`; };
const dia = iso => new Date(iso).toLocaleDateString("ca-ES", { day: "numeric", month: "long", timeZone: "Europe/Madrid" });

function FormulariPuntual({ d, avui }) {
  return (
    <form method="POST" action="/api/panel/despeses" className="desp-form">
      {d && <input type="hidden" name="id" value={d.id} />}
      <input type="hidden" name="periode" value="unic" />
      <label>Què és<input name="nom" required maxLength={60} defaultValue={d?.nom} placeholder="Ulleres de realitat virtual" /></label>
      <label>Import en euros<input name="import" required inputMode="decimal" maxLength={12} defaultValue={d ? num(d.import_centims / 100) : ""} placeholder="20" /></label>
      <label>Mes que es va pagar<input name="des_de" type="month" required pattern="20[0-9]{2}-(0[1-9]|1[0-2])" placeholder="2026-07" defaultValue={d?.des_de ?? avui} /></label>
      <label className="ample">Descripció breu<input name="descripcio" maxLength={160} defaultValue={d?.descripcio} placeholder="Per a què serveix" /></label>
      <button type="submit" name="accio" value="desar" className="btn btn-primary">{d ? "Desar els canvis" : "Afegir la despesa"}</button>
    </form>
  );
}

function Formulari({ d, primerMes }) {
  return (
    <form method="POST" action="/api/panel/despeses" className="desp-form">
      {d && <input type="hidden" name="id" value={d.id} />}
      <label>Proveïdor<input name="nom" required maxLength={60} defaultValue={d?.nom} placeholder="Resend" /></label>
      <label>Import en euros<input name="import" required inputMode="decimal" maxLength={12} defaultValue={d ? num(d.import_centims / 100) : ""} placeholder="20" /></label>
      <label>Es paga<select name="periode" defaultValue={d?.periode ?? "mes"}>{Object.entries(REPETIDES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
      <label className="ample">Descripció breu<input name="descripcio" maxLength={160} defaultValue={d?.descripcio} placeholder="Per a què serveix" /></label>
      <label>Primer mes<input name="des_de" type="month" required pattern="20[0-9]{2}-(0[1-9]|1[0-2])" placeholder="2026-07" defaultValue={d?.des_de ?? primerMes} /></label>
      <label>Últim mes, si ja no es paga<input name="fins_a" type="month" pattern="20[0-9]{2}-(0[1-9]|1[0-2])" placeholder="2026-12" defaultValue={d?.fins_a ?? ""} /></label>
      <button type="submit" name="accio" value="desar" className="btn btn-primary">{d ? "Desar els canvis" : "Afegir el proveïdor"}</button>
    </form>
  );
}

function Proveidor({ d, avui }) {
  const puntual = d.periode === "unic";
  const acabat = d.fins_a && d.fins_a < avui;
  return (
    <li className={acabat ? "is-acabat" : ""}>
      <div className="desp-prov">
        <div><strong>{d.nom}</strong>{d.descripcio && <span>{d.descripcio}</span>}<span>{puntual ? nomMes(d.des_de) : `Des ${desDe(d.des_de)}${d.fins_a ? `, fins a ${nomMes(d.fins_a)}` : ""}`}</span></div>
        <p><b>{eur(d.import_centims / 100)}</b> {puntual ? "" : PERIODES[d.periode]}</p>
      </div>
      <details>
        <summary>Canviar o esborrar</summary>
        {puntual ? <FormulariPuntual d={d} /> : <Formulari d={d} />}
        <form method="POST" action="/api/panel/despeses" className="alta-esborrar">
          <input type="hidden" name="id" value={d.id} />
          <input type="hidden" name="periode" value={d.periode} />
          <p className="panel-hint">{puntual ? "Esborra-la només si t'has equivocat." : "Si ja no el pagues, posa-hi l'últim mes: el que ja has gastat segueix comptant. Esborra'l només si t'has equivocat."}</p>
          <label className="panel-hint"><input type="checkbox" name="segur" value="si" required /> Sí, esborra {d.nom} i tot el que ha sumat</label>{" "}
          <button type="submit" name="accio" value="esborrar">Esborrar</button>
        </form>
      </details>
    </li>
  );
}

export default async function DespesesPage({ searchParams }) {
  const sp = await searchParams;
  const falta = [];
  const intenta = (nom, p) => p.catch(e => { console.error(`Despeses: ${nom}: ${e.message}`); falta.push(nom); return null; });

  const [llista, factures, canvi, teApi] = await Promise.all([
    intenta("els proveïdors apuntats", llistarDespeses()),
    intenta("les factures de Railway", getFacturesRailway()),
    canviEurUsd(),
    teClauAdmin(),
  ]);
  const despeses = llista ?? [];
  const avui = mesLocal();
  const primer = [factures?.perMes[0]?.mes, ...despeses.map(d => d.des_de)].filter(m => m && m <= avui).sort()[0] ?? avui;
  const api = teApi ? await intenta("el cost de l'API d'Anthropic", getCostAnthropicMensual(primer)) : null;
  if (!teApi) falta.push("el cost de l'API d'Anthropic");
  // Sense el canvi del dia, els dòlars no es poden sumar amb els euros: es diu, no s'inventa.
  if (!canvi) falta.push("el canvi de dòlar a euro");

  const c = calcularDespeses({ railway: factures?.perMes ?? null, api, despeses, taxa: canvi?.eurPerUsd ?? null });
  const error = Object.hasOwn(ERRORS, sp?.error ?? "") ? ERRORS[sp.error] : null;
  const fet = Object.hasOwn(FETS, sp?.fet ?? "") ? FETS[sp.fet] : null;
  const fixes = despeses.filter(d => d.periode !== "unic");
  const puntuals = despeses.filter(d => d.periode === "unic").sort((x, y) => y.des_de.localeCompare(x.des_de));
  const parcial = falta.length > 0 || c.mesos.some(m => m.incomplet);

  return (
    <div className="panel">
      <div className="panel-head"><div><h1>Despeses</h1><p className="panel-sub">Tot el que costa el projecte, des {desDe(c.desDe)}</p></div></div>

      {parcial && (
        <div className="panel-avis"><strong>Els totals no són complets</strong><ul>
          {falta.map(f => <li key={f}>No s'ha pogut llegir {f}.</li>)}
          {c.mesos.filter(m => m.incomplet).map(m => <li key={m.mes}>Falta el cost de l'API d'Anthropic de {nomMes(m.mes)}.</li>)}
        </ul></div>
      )}

      {error && <p className="panel-error" role="alert">{error}</p>}
      {fet && <p className="desp-fet" role="status">{fet}</p>}

      <div className="panel-stats">
        <div className="pstat"><span className="pstat-n">{eur(c.aquestMes.total)}</span><span className="pstat-k">Aquest mes, fins ara</span></div>
        <div className="pstat"><span className="pstat-n">{eur(c.aquestAny.total)}</span><span className="pstat-k">Any {c.aquestAny.any}</span></div>
        <div className="pstat"><span className="pstat-n">{c.mitjana === null ? "—" : eur(c.mitjana)}</span><span className="pstat-k">{c.mesosMitjana > 1 ? `Mitjana dels últims ${c.mesosMitjana} mesos` : "Mes anterior"}</span></div>
        <div className="pstat"><span className="pstat-n">{eur(c.total.total)}</span><span className="pstat-k">Des del principi</span></div>
      </div>

      <section className="panel-sec">
        <div className="panel-sec-head"><h2>Per mesos</h2></div>
        <Grafica mesos={c.mesos} origens={ORIGENS} />
        {factures?.cicle && <p className="panel-nota">Railway porta {num(factures.cicle.usd)} $ gastats del període en curs. Es cobrarà el {dia(factures.cicle.fi)} i comptarà aquell mes.</p>}
        <div className="desp-taula"><table>
          <thead><tr><th scope="col">Mes</th>{ORIGENS.map(o => <th key={o.clau} scope="col">{o.nom}</th>)}<th scope="col">Total</th></tr></thead>
          <tbody>{[...c.mesos].reverse().map(m => (
            <tr key={m.mes}><th scope="row">{nomMes(m.mes)}</th>{ORIGENS.map(o => <td key={o.clau}>{o.clau === "api" && m.incomplet ? "?" : eur(m[o.clau])}</td>)}<td><b>{eur(m.total)}</b></td></tr>
          ))}</tbody>
        </table></div>
      </section>

      <section className="panel-sec">
        <div className="panel-sec-head"><h2>Per anys</h2></div>
        <div className="desp-taula"><table>
          <thead><tr><th scope="col">Any</th>{ORIGENS.map(o => <th key={o.clau} scope="col">{o.nom}</th>)}<th scope="col">Total</th></tr></thead>
          <tbody>{[...c.anys].reverse().map(a => (
            <tr key={a.any}><th scope="row">{a.any}{a.mesos < 12 && <small> ({a.mesos} {a.mesos === 1 ? "mes" : "mesos"})</small>}</th>{ORIGENS.map(o => <td key={o.clau}>{eur(a[o.clau])}</td>)}<td><b>{eur(a.total)}</b></td></tr>
          ))}</tbody>
        </table></div>
      </section>

      <section className="panel-sec" id="proveidors">
        <div className="panel-sec-head"><h2>Proveïdors que es paguen cada mes o cada any</h2></div>
        {fixes.length ? <ul className="desp-llista">{fixes.map(d => <Proveidor key={d.id} d={d} avui={avui} />)}</ul>
          : <div className="panel-buit"><p><strong>Encara no hi ha cap proveïdor.</strong></p><p>Afegeix aquí el que pagues a part: subscripcions, dominis, serveis.</p></div>}
        <details className="desp-afegir" open={!fixes.length ? true : undefined}>
          <summary>Afegir un proveïdor</summary>
          <Formulari primerMes={primer} />
        </details>
      </section>

      <section className="panel-sec" id="puntuals">
        <div className="panel-sec-head"><h2>Despeses puntuals</h2></div>
        {puntuals.length ? <ul className="desp-llista">{puntuals.map(d => <Proveidor key={d.id} d={d} avui={avui} />)}</ul>
          : <p className="panel-nota desp-buit">El que es paga un sol cop: un aparell, un domini, una llicència. Compta només al mes que es va pagar.</p>}
        <details className="desp-afegir">
          <summary>Afegir una despesa puntual</summary>
          <FormulariPuntual avui={avui} />
        </details>
      </section>

      <p className="panel-nota desp-peu">
        Railway i l'API d'Anthropic es llegeixen soles dels seus comptes. Cobren en dòlars i aquí surten en euros
        {canvi ? ` al canvi del Banc Central Europeu${canvi.data ? ` del ${canvi.data.split("-").reverse().join("/")}` : ""} per a tots els mesos` : ""}:
        el càrrec del banc pot variar una mica. Cada import compta al mes que es cobra. Google (Gemini) i OpenAI no es poden llegir des d'aquí: si en pagues, apunta-ho com a proveïdor.
      </p>
    </div>
  );
}
