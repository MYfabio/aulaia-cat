import "server-only";
import apps from "../data/apps.json";
import { llegirEsdevenimentsEntre } from "./avisos-estat";
import { comptarPerEstat, llegirActivitat, solicitudsEntre } from "./db";
import { getPanelData } from "./railway";
import { getCostAnthropic, teClauAdmin } from "./anthropic-admin";
import { enviarInforme } from "./informes-enviament";
import { htmlResumSetmanal } from "./correu-informes.mjs";
import { MOTIUS, caigudes, construirCorreu, costIaPerApp, errors, persones, publicacions, setmanaAnterior } from "./resum-setmanal.mjs";

export const nomApp = slug => (slug === "aulaia-cat" ? "aulaia.cat" : apps.find(a => a.slug === slug)?.nom || slug);

/**
 * Llegeix la setmana anterior i envia el resum als correus triats al panell. El fan servir n8n cada
 * dilluns (app/api/resum-setmanal) i el botó del panell. Si una font falla, el correu
 * surt igualment i diu què no s'ha pogut llegir. Llança un error si no es pot enviar.
 */
export async function enviarResumSetmanal() {
  const setmana = setmanaAnterior(new Date());
  const noDisponible = [];
  const intenta = async (nom, fn) => {
    try { return await fn(); } catch (e) {
      console.error(`Resum setmanal: ${nom} no disponible:`, e.message);
      noDisponible.push(nom);
      return null;
    }
  };

  const [avisos, noves, estats, activitat, panell, anthropic] = await Promise.all([
    intenta("avisos", async () => {
      const r = await llegirEsdevenimentsEntre(setmana.inici, setmana.fi);
      if (r === null) throw new Error("sense ESTAT_DATABASE_URL");
      return r;
    }),
    intenta("sol·licituds", () => solicitudsEntre(setmana.inici, setmana.fi)),
    intenta("sol·licituds pendents", () => comptarPerEstat()),
    intenta("activitat", () => llegirActivitat({ desDeDia: setmana.dies[0], mesDesDe: setmana.dies[0], horesDesDe: setmana.inici })),
    intenta("Railway", () => getPanelData({ ambCost: true })),
    teClauAdmin() ? intenta("Anthropic", () => getCostAnthropic()) : Promise.resolve(null),
  ]);

  const files = avisos ?? [];
  const dies = new Set(setmana.dies);
  const dades = {
    setmana,
    caigudes: caigudes(files, setmana),
    publicacions: publicacions(files),
    errors: errors(files),
    persones: persones(files),
    solicituds: { noves: noves ?? [], pendents: estats ? estats.pendent : null },
    cost: {
      railway: panell?.cost ? { actual: panell.cost.actual, previst: panell.cost.previst } : null,
      anthropic: anthropic ? anthropic.perDia.filter(d => dies.has(d.dia)).reduce((n, d) => n + d.usd, 0) : null,
      perApp: costIaPerApp(activitat?.tokens ?? [], setmana.dies),
    },
    noDisponible,
  };

  const limitRailway = Number(process.env.LIMIT_RAILWAY_USD) || 15;
  const { assumpte, text } = construirCorreu(dades, nomApp, { limitRailway });
  const html = htmlResumSetmanal(dades, nomApp, { limitRailway, motius: MOTIUS });
  await enviarInforme({ subject: assumpte, text, html });
  return { setmana: setmana.dies[0], noDisponible };
}
