/**
 * Crea (apagat) el flux d'n8n «Butlletí quinzenal».
 *   N8N_URL=https://... N8N_API_KEY=... node scripts/butlleti/crea-flux.mjs
 */
import fs from "node:fs";

const { N8N_URL: base, N8N_API_KEY: clau } = process.env;
if (!base || !clau) throw new Error("Calen N8N_URL i N8N_API_KEY");

const r = await fetch(`${base}/api/v1/workflows`, {
  method: "POST",
  headers: { "X-N8N-API-KEY": clau, "Content-Type": "application/json" },
  body: JSON.stringify({
    name: "Butlletí quinzenal",
    nodes: [
      { name: "Dies 1 i 15", type: "n8n-nodes-base.scheduleTrigger", typeVersion: 1.2, position: [0, 0],
        parameters: { rule: { interval: [{ field: "cronExpression", expression: "0 8 1,15 * *" }] } } },
      { name: "Prepara el butlletí", type: "n8n-nodes-base.code", typeVersion: 2, position: [240, 0],
        parameters: { jsCode: fs.readFileSync(new URL("./flux.js", import.meta.url), "utf8") } },
    ],
    connections: { "Dies 1 i 15": { main: [[{ node: "Prepara el butlletí", type: "main", index: 0 }]] } },
    settings: { saveDataErrorExecution: "all", saveDataSuccessExecution: "none", executionOrder: "v1", timezone: "Europe/Madrid" },
  }),
});
const j = await r.json();
if (!r.ok) throw new Error(`n8n ha respost ${r.status}: ${JSON.stringify(j)}`);
console.log("Creat (apagat):", j.id, j.name, "actiu:", j.active);
