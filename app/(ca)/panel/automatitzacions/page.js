import { destinatarisInformes } from "../../../../lib/panell-fonts";
import { MAXIM_DESTINATARIS } from "../../../../lib/destinataris.mjs";
import { FLUXOS, ESTATS_FLUX } from "../../../../lib/automatitzacions.mjs";

export const metadata = {
  title: "Automatitzacions",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const ERRORS = {
  cap: "Escriu almenys un correu.",
  massa: `Com a molt, ${MAXIM_DESTINATARIS} correus.`,
  adreca: "Alguna adreça no és vàlida. Escriu-ne una per línia.",
};
const ENVIATS = {
  correus: "Correus desats. Els propers informes hi arribaran.",
  resum: "Resum enviat. Arribarà d'aquí a un moment.",
  avis: "Avís de prova enviat. Arribarà d'aquí a un moment.",
};

export default async function AutomatitzacionsPage({ searchParams }) {
  const sp = await searchParams;
  const correus = await destinatarisInformes();
  const enviat = Object.hasOwn(ENVIATS, sp?.enviat ?? "") ? ENVIATS[sp.enviat] : null;
  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h1>Automatitzacions</h1>
          <p className="panel-sub">Les feines que n8n fa soles</p>
        </div>
      </div>

      <section className="panel-sec">
        <div className="scrollx">
          <table className="ptable">
            <thead>
              <tr>
                <th scope="col">Flux</th>
                <th scope="col">Què fa</th>
                <th scope="col">Estat</th>
                <th scope="col">Nota</th>
              </tr>
            </thead>
            <tbody>
              {FLUXOS.map(f => (
                <tr key={f.clau}>
                  <td>{f.pagina ? <a href={f.pagina}>{f.nom}</a> : f.nom}</td>
                  <td>{f.funcio}</td>
                  <td><span className={`pbadge ${ESTATS_FLUX[f.estat].cls}`}>{ESTATS_FLUX[f.estat].text}</span></td>
                  <td>{f.motiu}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel-sec" id="correus">
        <div className="panel-sec-head"><h2>Informes per correu</h2></div>
        {enviat && <p role="status" style={{ margin: ".9rem 0", fontWeight: 600, color: "var(--ok)" }}>{enviat}</p>}
        {sp?.error && <p className="panel-error" role="alert">{Object.hasOwn(ERRORS, sp.error) ? ERRORS[sp.error] : "No s'ha pogut fer. Torna-ho a provar d'aquí a una estona."}</p>}
        <form method="POST" action="/api/panel/informes" style={{ display: "grid", gap: ".6rem", maxWidth: "30rem", margin: "1rem 0 1.75rem", justifyItems: "start" }}>
          <label htmlFor="correus-informes" style={{ fontWeight: 600 }}>Correus que reben el resum setmanal i els avisos</label>
          <textarea id="correus-informes" name="correus" required rows={Math.max(2, correus.length + 1)} maxLength={1400} defaultValue={correus.join("\n")} spellCheck={false} autoCapitalize="none" style={{ width: "100%", boxSizing: "border-box", padding: ".6rem .75rem", font: "inherit", border: "1px solid var(--rule)", borderRadius: 6 }} />
          <span className="panel-hint">Un per línia, {MAXIM_DESTINATARIS} com a molt. El resum porta noms de centres i la despesa.</span>
          <button type="submit" name="quin" value="correus" className="btn btn-outline">Desa els correus</button>
        </form>
        <p className="panel-nota">Per veure com arriben: el resum porta les dades de la setmana passada; l'avís de prova és inventat i ho diu. S'envien a tots els correus de la llista.</p>
        <form method="POST" action="/api/panel/informes" className="panel-accions">
          <button type="submit" name="quin" value="resum" className="btn btn-primary">Envia'm el resum setmanal</button>
          <button type="submit" name="quin" value="avis" className="btn btn-outline">Envia'm un avís de prova</button>
        </form>
      </section>
    </div>
  );
}
