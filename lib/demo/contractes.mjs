/** Demostracio: contractes inventats, amb la mateixa forma que les files de la taula. */
import { CENTRES, PERSONES, DIA, diaLocal } from "./base.mjs";
import { llistarSolicituds } from "./gestio.mjs";

export const TEXT_DEMO = { versio: "demo-2", vigent: true };

/** [posicio entre els centres validats, persona, versio, fa quants dies, retirat] */
const FETS = [[0, 1, "demo-2", 12, false], [1, 4, "demo-2", 20, false], [2, 9, "demo-1", 160, false], [3, 12, "demo-2", 45, true], [4, 14, "demo-2", 6, false]];

export function llistarContractes(ara = new Date()) {
  const codis = [...new Set(llistarSolicituds("validada", null, ara).map(s => s.codi_centre))];
  return FETS.map(([c, p, versio, dies, retirat], i) => {
    const centre = CENTRES.find(x => x.codi === codis[c]);
    return {
      id: i + 1, centre: centre.nom, codi_centre: centre.codi, versio,
      acceptat_el: diaLocal(ara.getTime() - dies * DIA), signant: PERSONES[p], carrec: "Direcció",
      retirat_el: retirat ? diaLocal(ara.getTime() - 3 * DIA) : null,
    };
  });
}

export const altesValidades = (ara = new Date()) => llistarSolicituds("validada", null, ara);
