/** Demostracio del panell: butlletí. Tot inventat (vegeu lib/demo/base.mjs). */
import { DIA } from "./base.mjs";

export function resumButlleti(ara = new Date()) {
  const fa = dies => new Date(ara.getTime() - dies * DIA);
  const persones = [["anna.puig", "ca", 2], ["marc.soler", "ca", 5], ["lucia.romero", "es", 9], ["jordi.vila", "ca", 16]]
    .map(([nom, idioma, dies], i) => ({ id: i + 1, correu: `${nom}@institut-demo.test`, idioma, butlleti: "actiu", alta_el: fa(dies), baixa_el: null }));
  persones.push({ id: 9, correu: "pere.mas@escola-demo.test", idioma: "ca", butlleti: "baixa", alta_el: fa(40), baixa_el: fa(12) });
  return {
    actiu: true,
    // Sense articles: la pagina hi posa els ultims del blog, que ja son publics.
    obert: { id: 3, estat: "esborrany", articles: null, novetats_ca: "Ullada: informe del grup en una sola pàgina.", novetats_es: "Ullada: informe del grupo en una sola página.", fets: 0 },
    jaEnviats: [],
    historial: [{ id: 2, articles: [], enviat_el: fa(14), enviats: 4 }, { id: 1, articles: [], enviat_el: fa(29), enviats: 3 }],
    persones, actius: 4, baixes: 1,
  };
}
