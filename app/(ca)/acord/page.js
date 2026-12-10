import { notFound } from "next/navigation";
import text from "../../../data/contracte.json";
import { altesValidades, llistarContractes } from "../../../lib/db";
import { centresAmbContracte, versioVigent } from "../../../lib/contractes.mjs";
import { llegirTokenAcord } from "../../../lib/acord-enllac.mjs";

export const metadata = {
  title: "Acord de tractament de dades",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";

const ERRORS = {
  dades: "Falta el nom, el càrrec o la casella de confirmació.",
  desar: "No s'ha pogut desar. Torna-ho a provar en uns minuts.",
};

/**
 * Text de l acord. Amb l enllaç personal del centre (?c=) hi surt també el boto
 * d acceptar. Mentre no hi hagi cap text en vigor, la pagina no existeix.
 */
export default async function AcordPage({ searchParams }) {
  const versio = versioVigent(text);
  if (!versio) notFound();
  const sp = await searchParams;
  const token = typeof sp?.c === "string" ? sp.c : "";
  const clau = token ? llegirTokenAcord(token, process.env.PANEL_SECRET) : null;
  const centre = clau
    ? centresAmbContracte(await altesValidades(), await llistarContractes(), versio).find(c => c.clau === clau)
    : null;

  return (
    <div className="alta">
      <header className="alta-head">
        <h1>Acord de tractament de dades</h1>
        <p>Versió {versio}{centre && <> · <strong>{centre.centre}</strong></>}</p>
      </header>

      {text.apartats.map(a => (
        <section key={a.titol} style={{ marginBottom: "1.5rem" }}>
          <h2 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>{a.titol}</h2>
          {a.paragrafs.map((p, i) => <p key={i} style={{ marginBottom: "0.6rem" }}>{p}</p>)}
        </section>
      ))}

      {token && !centre && <p className="alta-error" role="alert">Aquest enllaç no és vàlid. Escriu-nos a hola@aulaia.cat.</p>}
      {centre?.estat === "acceptat" && (
        <p className="alta-missatge" role="status"><strong>Acceptat.</strong> El teu centre ja té acceptada aquesta versió. No cal fer res més.</p>
      )}
      {centre && centre.estat !== "acceptat" && (
        <form method="POST" action="/api/acord" className="alta-form">
          {Object.hasOwn(ERRORS, sp?.error ?? "") && <p className="alta-error" role="alert">{ERRORS[sp.error]}</p>}
          <input type="hidden" name="c" value={token} />
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="signant">Nom i cognoms</label>
              <input id="signant" name="signant" type="text" required minLength={3} maxLength={120} autoComplete="name" />
            </div>
            <div className="form-group">
              <label htmlFor="carrec">Càrrec al centre</label>
              <input id="carrec" name="carrec" type="text" required minLength={2} maxLength={80} />
            </div>
          </div>
          <p style={{ marginBottom: "1.25rem" }}>
            <label><input type="checkbox" name="autoritzat" value="si" required /> Puc acceptar aquest acord en nom del centre.</label>
          </p>
          <button type="submit" className="btn-submit">Accepto</button>
        </form>
      )}
    </div>
  );
}
