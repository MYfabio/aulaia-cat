/** Demostracio: despeses inventades, amb la mateixa forma que les de debo. */
import { mesLocal, mesosEntre } from "../despeses.mjs";
import { soroll } from "./base.mjs";

const enrere = (ara, n) => mesLocal(new Date(Date.UTC(ara.getUTCFullYear(), ara.getUTCMonth() - n, 15)));
const MESOS = 8;

export function llistarDespeses(ara = new Date()) {
  const fila = (id, nom, descripcio, import_centims, periode, desDe, finsA = null) =>
    ({ id, nom, descripcio, import_centims, periode, des_de: enrere(ara, desDe), fins_a: finsA === null ? null : enrere(ara, finsA) });
  return [
    fila(1, "Servei de correu", "Exemple: enviament de correus", 1500, "mes", MESOS),
    fila(2, "Eina de disseny", "Exemple: subscripció", 1200, "mes", 5),
    fila(3, "Domini", "Exemple: renovació anual", 1800, "any", 6),
    fila(4, "Eina antiga", "Exemple: ja no es paga", 900, "mes", MESOS, 4),
    fila(5, "Ulleres de realitat virtual", "Exemple: compra d'un sol cop", 2900, "unic", 3),
  ];
}

export function getFacturesRailway(ara = new Date()) {
  const perMes = mesosEntre(enrere(ara, MESOS), mesLocal(ara)).map((mes, i) => ({ mes, usd: 9 + i * 1.6 + soroll("factura-" + mes) * 4 }));
  return { perMes, cicle: { usd: 3.4, fi: new Date(ara.getTime() + 12 * 86400000).toISOString() } };
}

export function getCostAnthropicMensual(desDe, ara = new Date()) {
  return mesosEntre(desDe, mesLocal(ara)).map(mes => ({ mes, usd: 1.5 + soroll("api-" + mes) * 5 }));
}
