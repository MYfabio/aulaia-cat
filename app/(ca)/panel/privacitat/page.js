import Link from "next/link";
import apps from "../../../../data/apps.json";
import { altesValidades, llistarContractes, textContracte, enllacAcord } from "../../../../lib/panell-fonts";
import { centresAmbContracte, ESTATS_CONTRACTE, versioVigent } from "../../../../lib/contractes.mjs";

export const metadata = { title: "Privacitat", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const FETS = {
  retirar: "Acord marcat com a retirat. Queda a l'historial.",
  esborrar: "Anotació esborrada.",
};
const ERRORS = {
  centre: "No s'ha trobat. Potser ja s'havia canviat en una altra finestra.",
  segur: "Marca la casella de confirmació abans de continuar.",
  desar: "No s'ha pogut desar. Mira els registres del servei.",
  peticio: "Petició no vàlida.",
};

const nomApp = slug => apps.find(a => a.slug === slug)?.nom || slug;
const dia = iso => iso.split("-").reverse().join("/");

/** Obre el correu ja escrit: no s envia res fins que ho fa la persona. */
function correuAcord(c, enllac) {
  const cos = `Hola,\n\nPerquè ${c.centre} pugui fer servir les aplicacions d'aulaia.cat amb dades reals, cal que algú que pugui actuar en nom del centre accepti l'acord de tractament de dades. És llegir-lo i fer un clic:\n\n${enllac}\n\nGràcies,\naulaia.cat`;
  return `mailto:${encodeURIComponent(c.correu || "")}?subject=${encodeURIComponent("Acord de tractament de dades · aulaia.cat")}&body=${encodeURIComponent(cos)}`;
}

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
  let centres = [], vigent = null, enllacos = [];
  try {
    const [altes, contractes, text] = await Promise.all([altesValidades(), llistarContractes(), textContracte()]);
    vigent = versioVigent(text);
    centres = centresAmbContracte(altes, contractes, vigent);
    enllacos = await Promise.all(centres.map(c => enllacAcord(c.clau)));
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
          <p className="panel-sub">Quins centres han acceptat l'acord de tractament de dades</p>
        </div>
        <Link href="/panel" className="btn btn-outline">Tornar al panell</Link>
      </div>

      {error && <p className="alta-error" role="alert">{error}</p>}
      {fet && <p className="alta-missatge" role="status">{fet}</p>}

      {vigent ? (
        <p className="alta-missatge">Text en vigor: versió <b>{vigent}</b>.</p>
      ) : (
        <div className="panel-error-box">
          <strong>Encara no hi ha cap acord en vigor</strong>
          <p>Quan hi hagi el text definitiu, cada centre l'acceptarà amb un clic: en demanar l'alta o des del seu enllaç.</p>
        </div>
      )}
      <p className="panel-hint" style={{ marginBottom: "1.25rem" }}>
        Un centre que no estigui «Al dia» hauria de fer servir només la demostració o dades inventades.
        Aquesta pantalla ho recorda, però no bloqueja l'accés a les apps.
      </p>

      <div className="panel-stats">
        <div className="pstat"><span className="pstat-n">{centres.length}</span><span className="pstat-k">Centres</span></div>
        <div className="pstat"><span className="pstat-n">{compta("acceptat")}</span><span className="pstat-k">Al dia</span></div>
        <div className={"pstat" + (compta("sense") > 0 ? " is-wait" : "")}><span className="pstat-n">{compta("sense")}</span><span className="pstat-k">Sense acceptar</span></div>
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
        {centres.map((c, i) => {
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

              {c.historial.map((k, n) => (
                <div key={k.id}>
                  <p className="alta-resolta">
                    Versió {k.versio} · acceptada el {dia(k.acceptat_el)} per {k.signant} ({k.carrec})
                    {k.retirat_el ? ` · retirada el ${dia(k.retirat_el)}` : ""}
                  </p>
                  {n === 0 && (
                    <details>
                      <summary className="panel-hint">Retirar o corregir</summary>
                      {!k.retirat_el && <AccioContracte id={k.id} accio="retirar" text="Marcar com a retirat" pregunta="El centre ja no té l'acord" />}
                      <AccioContracte id={k.id} accio="esborrar" text="Esborrar l'anotació" pregunta="Es va apuntar per error" />
                    </details>
                  )}
                </div>
              ))}

              {vigent && c.estat !== "acceptat" && (
                <div className="alta-accions">
                  <a className="btn btn-primary" href={correuAcord(c, enllacos[i])}>Preparar el correu</a>
                  <a className="btn btn-outline" href={enllacos[i]}>Obrir l&apos;enllaç del centre</a>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
