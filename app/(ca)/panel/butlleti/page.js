import Link from "next/link";
import apps from "../../../../data/apps.json";
import { llistarArticles } from "../../../../lib/blog";
import { MAX_ARTICLES, MAX_NOVETATS, articlesNous, enIdioma, htmlButlleti, llegirNovetats } from "../../../../lib/butlleti.mjs";
import { resumButlleti } from "../../../../lib/panell-fonts";

export const metadata = { title: "Butlletí", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const AVISOS = {
  preparat: "Esborrany preparat.", desat: "Canvis desats.", prova: "Prova enviada al teu correu, en català i en castellà.",
  llencat: "Esborrany llençat.", enviat: "Butlletí enviat a tothom.", continua: "S'ha enviat una part. Torna a prémer «Continua l'enviament» per acabar (si has arribat al topall del dia, demà).",
  baixa: "Persona donada de baixa.", esborrat: "Persona esborrada.",
};
const ERRORS = {
  peticio: "Petició no vàlida.", nofound: "Ja no hi és, o el butlletí ja s'ha començat a enviar.", articles: `Tria entre 1 i ${MAX_ARTICLES} articles.`,
  res: "No hi ha cap article nou per enviar.", apagat: "El butlletí està apagat: no s'ha enviat res.", confirma: "Marca la casella de confirmació abans d'enviar.",
  ningu: "No hi ha cap subscriptor.", topall: "Ja s'ha arribat al topall de correus d'avui. Continua-ho demà.", enviar: "El servei de correu ha fallat. Mira els registres.", desar: "No s'ha pogut desar. Mira els registres.",
};

const data = d => d ? new Date(d).toLocaleDateString("ca-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Madrid" }) : "—";

function Accio({ accio, id, children, cls = "btn btn-outline" }) {
  return (
    <form method="POST" action="/api/panel/butlleti">
      {id && <input type="hidden" name="id" value={id} />}
      <button type="submit" name="accio" value={accio} className={cls}>{children}</button>
    </form>
  );
}

export default async function ButlletiPage({ searchParams }) {
  const sp = await searchParams;
  let d, error = null;
  try { d = await resumButlleti(); } catch (e) { error = e.message; }
  if (error) return <div className="panel"><h1>Butlletí</h1><p className="alta-error">No s'ha pogut llegir la base de dades: {error}</p></div>;

  const ca = llistarArticles("ca"), es = llistarArticles("es");
  const b = d.obert;
  const triats = b ? b.articles ?? ca.slice(0, MAX_ARTICLES).map(a => a.slug) : [];
  const nous = articlesNous(ca, d.jaEnviats);
  const candidats = [...new Set([...triats, ...nous.map(a => a.slug)])].map(s => ca.find(a => a.slug === s)).filter(Boolean);
  const avis = AVISOS[sp?.fet], mal = ERRORS[sp?.error];

  const vista = idioma => {
    const articles = enIdioma(triats, ca, es, idioma);
    return articles.length ? htmlButlleti({ articles, idioma, enllacBaixa: "https://www.aulaia.cat/api/butlleti/baixa?t=prova",
      novetats: llegirNovetats(idioma === "es" ? b.novetats_es : b.novetats_ca, apps) }) : "";
  };

  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h1>Butlletí</h1>
          <p className="panel-sub">Articles i novetats per a qui ho ha demanat. Res no surt sense que ho confirmis aquí.</p>
        </div>
      </div>

      {avis && <p className="panel-hint" role="status">{avis}</p>}
      {mal && <p className="alta-error" role="alert">{mal}</p>}
      {!d.actiu && <p className="panel-hint"><strong>Apagat.</strong> La casella no surt al formulari d'altes i no es pot enviar a ningú. Pots preparar esborranys i enviar-te proves.</p>}

      <div className="panel-stats">
        <div className="pstat"><span className="pstat-n">{d.actius}</span><span className="pstat-k">Subscriptors</span></div>
        <div className="pstat"><span className="pstat-n">{d.baixes}</span><span className="pstat-k">Baixes</span></div>
        <div className="pstat"><span className="pstat-n">{d.historial.length}</span><span className="pstat-k">Enviats</span></div>
        <div className="pstat"><span className="pstat-n">{nous.length}</span><span className="pstat-k">Articles nous</span></div>
      </div>

      {!b && (
        <div className="panel-buit">
          <p><strong>No hi ha cap butlletí en preparació.</strong></p>
          {nous.length ? <Accio accio="preparar" cls="btn btn-primary">Preparar el butlletí</Accio> : <p>Quan publiquis un article nou, el podràs preparar.</p>}
        </div>
      )}

      {b && b.estat === "esborrany" && (
        <article className="alta-fitxa">
          <h2>Butlletí en preparació</h2>
          <form method="POST" action="/api/panel/butlleti">
            <input type="hidden" name="id" value={b.id} />
            <fieldset style={{ border: 0, padding: 0, margin: "1rem 0" }}>
              <legend><strong>Articles</strong> (fins a {MAX_ARTICLES}; el més recent surt gran)</legend>
              {candidats.map(a => (
                <label key={a.slug} style={{ display: "block", padding: "0.4rem 0" }}>
                  <input type="checkbox" name="articles" value={a.slug} defaultChecked={triats.includes(a.slug)} /> {a.titol} <small>· {data(a.data)}</small>
                </label>
              ))}
            </fieldset>
            <div className="form-group">
              <label htmlFor="nca">Novetats en català (opcional)</label>
              <textarea id="nca" name="novetats_ca" rows={4} maxLength={MAX_NOVETATS} defaultValue={b.novetats_ca} placeholder="Ullada: ara el docent veu l'informe de tot el grup." />
            </div>
            <div className="form-group">
              <label htmlFor="nes">Novetats en castellà (opcional)</label>
              <textarea id="nes" name="novetats_es" rows={4} maxLength={MAX_NOVETATS} defaultValue={b.novetats_es} placeholder="Ullada: ahora el docente ve el informe de todo el grupo." />
            </div>
            <p className="form-legal">Una novetat per línia. Si comença amb el nom d'una app i dos punts, surt amb la seva icona.</p>
            <button type="submit" name="accio" value="desar" className="btn btn-primary">Desar els canvis</button>
          </form>
          <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", marginTop: "1rem" }}>
            <Accio accio="prova" id={b.id}>Enviar-me una prova</Accio>
            <Accio accio="llencar" id={b.id}>Llençar l'esborrany</Accio>
          </div>
        </article>
      )}

      {b && (
        <article className="alta-fitxa">
          <h2>{b.estat === "enviant" ? "Enviament a mitges" : "Enviar"}</h2>
          {b.estat === "enviant" && <p>L'han rebut {b.fets} persones. Qui ja el té no el tornarà a rebre.</p>}
          {d.actiu && d.actius > 0 ? (
            <form method="POST" action="/api/panel/butlleti">
              <input type="hidden" name="id" value={b.id} />
              <label style={{ display: "block", margin: "0.6rem 0" }}>
                <input type="checkbox" name="confirma" value="si" required /> He revisat la prova. Un cop enviat no es pot desfer.
              </label>
              <button type="submit" name="accio" value="enviar" className="btn btn-primary">
                {b.estat === "enviant" ? "Continua l'enviament" : `Enviar a ${d.actius} ${d.actius === 1 ? "persona" : "persones"}`}
              </button>
            </form>
          ) : <p>{d.actiu ? "Encara no hi ha cap subscriptor." : "El butlletí està apagat."}</p>}
        </article>
      )}

      {b && ["ca", "es"].map(idioma => (
        <details key={idioma} open={idioma === "ca"} style={{ margin: "1rem 0" }}>
          <summary><strong>Vista prèvia en {idioma === "es" ? "castellà" : "català"}</strong></summary>
          <iframe title={"Vista prèvia " + idioma} srcDoc={vista(idioma)} sandbox="" style={{ width: "100%", height: "40rem", border: "1px solid var(--rule)", marginTop: "0.6rem", background: "#fff" }} />
        </details>
      ))}

      {d.historial.length > 0 && (
        <article className="alta-fitxa">
          <h2>Enviats</h2>
          {d.historial.map(h => <p key={h.id}>{data(h.enviat_el)} · {h.enviats} {h.enviats === 1 ? "persona" : "persones"}{h.articles.length > 0 && <> · {h.articles.map(s => ca.find(a => a.slug === s)?.titol || s).join(" · ")}</>}</p>)}
        </article>
      )}

      <article className="alta-fitxa">
        <h2>Subscriptors</h2>
        {d.persones.length === 0 && <p>Encara no s'hi ha apuntat ningú.</p>}
        {d.persones.map(p => (
          <details key={p.id} style={{ padding: "0.5rem 0", borderTop: "1px solid var(--rule)" }}>
            <summary style={{ overflowWrap: "anywhere" }}>{p.correu} <span className={"pbadge " + (p.butlleti === "actiu" ? "ok" : "off")}>{p.butlleti === "actiu" ? "Actiu" : "Baixa"}</span></summary>
            <p className="alta-fitxa-sub">{p.idioma === "es" ? "Castellà" : "Català"} · alta {data(p.alta_el)}{p.baixa_el && ` · baixa ${data(p.baixa_el)}`}</p>
            <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
              {p.butlleti === "actiu" && <Accio accio="baixa" id={p.id}>Donar de baixa</Accio>}
              <Accio accio="esborrar" id={p.id}>Esborrar les seves dades del butlletí</Accio>
            </div>
          </details>
        ))}
      </article>
      <p><Link href="/panel">Tornar al panell</Link></p>
    </div>
  );
}
