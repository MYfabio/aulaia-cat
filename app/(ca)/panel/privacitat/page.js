import Link from "next/link";
import apps from "../../../../data/apps.json";
import { altesValidades, llistarContractes, textContracte } from "../../../../lib/panell-fonts";
import { avuiLocal, centresAmbContracte, ESTATS_CONTRACTE, versioVigent } from "../../../../lib/contractes.mjs";

export const metadata = { title: "Privacitat", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const FETS = {
  acceptar: "Acceptació apuntada.",
  retirar: "Contracte marcat com a retirat. Queda a l'historial.",
  esborrar: "Anotació esborrada.",
};
const ERRORS = {
  text: "Encara no hi ha cap text de contracte en vigor: no es pot apuntar cap acceptació.",
  dades: "Falta el nom o el càrrec de qui accepta.",
  data: "La data no és vàlida o és futura.",
  centre: "No s'ha trobat. Potser ja s'havia canviat en una altra finestra.",
  repetit: "Aquest centre ja té acceptada la versió en vigor.",
  segur: "Marca la casella de confirmació abans de continuar.",
  desar: "No s'ha pogut desar. Mira els registres del servei.",
  peticio: "Petició no vàlida.",
};

const nomApp = slug => apps.find(a => a.slug === slug)?.nom || slug;
const dia = iso => iso.split("-").reverse().join("/");

function AccioContracte({ id, accio, text, pregunta }) {
  return (
    <form method="POST" action="/api/panel/contractes" className="alta-esborrar">
      <input type="hidden" name="id" value={id} />
      <label className="panel-hint"><input type="checkbox" name="segur" value="si" required /> {pregunta}</label>{" "}
      <button type="submit" name="accio" value={accio}>{text}</button>
    </form>
  );
}

export default async function PrivacitatPage({ searchParams }) {
  const sp = await searchParams;
  let centres = [], vigent = null;
  try {
    const [altes, contractes, text] = await Promise.all([altesValidades(), llistarContractes(), textContracte()]);
    vigent = versioVigent(text);
    centres = centresAmbContracte(altes, contractes, vigent);
  } catch (e) {
    return (
      <div className="panel">
        <h1>Privacitat</h1>
        <div className="panel-error-box"><strong>No s'ha pogut llegir la base de dades</strong><p>{e.message}</p></div>
      </div>
    );
  }

  const compta = estat => centres.filter(c => c.estat === estat).length;
  const error = Object.hasOwn(ERRORS, sp?.error ?? "") ? ERRORS[sp.error] : null;
  const fet = Object.hasOwn(FETS, sp?.fet ?? "") ? FETS[sp.fet] : null;

  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h1>Privacitat</h1>
          <p className="panel-sub">Quins centres han acceptat el contracte de tractament de dades</p>
        </div>
        <Link href="/panel" className="btn btn-outline">Tornar al panell</Link>
      </div>

      {error && <p className="alta-error" role="alert">{error}</p>}
      {fet && <p className="alta-missatge" role="status">{fet}</p>}

      {vigent ? (
        <p className="alta-missatge">Text en vigor: versió <b>{vigent}</b>.</p>
      ) : (
        <div className="panel-error-box">
          <strong>Encara no hi ha cap contracte en vigor</strong>
          <p>L'esborrany l'ha de revisar un assessor. Fins llavors no es pot apuntar cap acceptació.</p>
        </div>
      )}
      <p className="panel-hint" style={{ marginBottom: "1.25rem" }}>
        Un centre que no estigui «Al dia» hauria de fer servir només la demostració o dades inventades.
        Aquesta pantalla ho recorda, però no bloqueja l'accés a les apps.
      </p>

      <div className="panel-stats">
        <div className="pstat"><span className="pstat-n">{centres.length}</span><span className="pstat-k">Centres</span></div>
        <div className="pstat"><span className="pstat-n">{compta("acceptat")}</span><span className="pstat-k">Al dia</span></div>
        <div className={"pstat" + (compta("sense") > 0 ? " is-wait" : "")}><span className="pstat-n">{compta("sense")}</span><span className="pstat-k">Sense contracte</span></div>
        <div className="pstat"><span className="pstat-n">{compta("antic")}</span><span className="pstat-k">Versió antiga</span></div>
        <div className="pstat"><span className="pstat-n">{compta("retirat")}</span><span className="pstat-k">Retirats</span></div>
      </div>

      {centres.length === 0 && (
        <div className="panel-buit">
          <p><strong>Encara no hi ha cap centre validat.</strong></p>
          <p>Els centres surten aquí quan es valida la seva sol·licitud a «Altes de centres».</p>
        </div>
      )}

      <div className="panel-list">
        {centres.map(c => {
          const e = ESTATS_CONTRACTE[c.estat];
          return (
            <article key={c.clau} className="alta-fitxa">
              <div className="alta-fitxa-head">
                <div>
                  <h2>{c.centre}</h2>
                  <p className="alta-fitxa-sub">
                    {c.apps.length ? c.apps.map(nomApp).join(", ") : "Sense cap alta validada"}
                    {c.codi_centre ? ` · codi ${c.codi_centre}` : ""}
                  </p>
                </div>
                <span className={"pbadge " + e.cls}>{e.text}</span>
              </div>

              {c.historial.map((k, i) => (
                <div key={k.id}>
                  <p className="alta-resolta">
                    Versió {k.versio} · acceptada el {dia(k.acceptat_el)} per {k.signant} ({k.carrec})
                    {k.retirat_el ? ` · retirada el ${dia(k.retirat_el)}` : ""}
                  </p>
                  {i === 0 && (
                    <details>
                      <summary className="panel-hint">Retirar o corregir</summary>
                      {!k.retirat_el && <AccioContracte id={k.id} accio="retirar" text="Marcar com a retirat" pregunta="El centre ja no té contracte" />}
                      <AccioContracte id={k.id} accio="esborrar" text="Esborrar l'anotació" pregunta="Es va apuntar per error" />
                    </details>
                  )}
                </div>
              ))}

              {vigent && c.estat !== "acceptat" && (
                <form method="POST" action="/api/panel/contractes" className="alta-accions contracte-form">
                  <input type="hidden" name="clau" value={c.clau} />
                  <input type="text" name="signant" placeholder="Qui l'accepta" aria-label="Nom de qui l'accepta" required minLength={3} maxLength={120} />
                  <input type="text" name="carrec" placeholder="Càrrec" aria-label="Càrrec" required minLength={2} maxLength={80} />
                  <input type="date" name="data" aria-label="Data d'acceptació" required max={avuiLocal()} />
                  <button type="submit" name="accio" value="acceptar" className="btn btn-primary">Apuntar acceptació</button>
                </form>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
