/** Deixa que node carregui els fitxers de lib/ com ho fa Next: imports sense extensio, JSON i «server-only». */
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

registerHooks({
  resolve(nom, context, seguent) {
    if (nom === "next/server") nom = "next/server.js";
    if (nom === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    if (/^\.\.?\//.test(nom) && !context.parentURL?.includes("/node_modules/") && !/\.(m?js|json)$/.test(nom)) nom += ".js";
    return seguent(nom, context);
  },
  load(url, context, seguent) {
    if (url.startsWith("file:") && url.endsWith(".json")) {
      return { format: "module", source: "export default " + readFileSync(fileURLToPath(url), "utf8"), shortCircuit: true };
    }
    if (!url.includes("/node_modules/") && /\/(lib|app)\/.+\.js$/.test(url)) {
      return { format: "module", source: readFileSync(fileURLToPath(url), "utf8"), shortCircuit: true };
    }
    return seguent(url, context);
  },
});
