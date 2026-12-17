import { ACTUALITZAT, REGLES } from "../../../../lib/mapa-automatismes.mjs";
import MapaAutomatismes from "./MapaAutomatismes";

export const metadata = { title: "Mapa d'automatismes", robots: { index: false, follow: false } };

export default function MapaPage() {
  return (
    <div className="panel mapa-pagina">
      <div className="panel-head"><div><h1>Mapa d'automatismes</h1><p className="panel-sub">Com es connecten les apps, quines dades viatgen i qui ho revisa. Actualitzat el {ACTUALITZAT}.</p></div></div>
      <MapaAutomatismes />
      <div className="mapa-regles">
        {REGLES.map(([t, c]) => <div key={t}><h2>{t}</h2><p>{c}</p></div>)}
      </div>
    </div>
  );
}
