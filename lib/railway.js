import "server-only";
import { calcularCost, MESURES } from "./cost-railway.mjs";
import { facturesPerMes } from "./despeses.mjs";

const ENDPOINT = "https://backboard.railway.com/graphql/v2";

function esc(s) {
  return String(s).replace(/"/g, '\\"');
}

async function gql(query) {
  const token = process.env.RAILWAY_API_TOKEN;
  if (!token) throw new Error("Falta RAILWAY_API_TOKEN");

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
    cache: "no-store",
  });

  if (!res.ok) throw new Error(`Railway ha respost ${res.status}`);
  const json = await res.json();
  if (json.errors) throw new Error(json.errors[0]?.message || "Error de Railway");
  return json.data;
}

/** Projectes, serveis i entorns del workspace. */
async function fetchProjects(workspaceId) {
  const data = await gql(`query {
    workspace(workspaceId: "${esc(workspaceId)}") {
      name
      projects { edges { node {
        id name description deletedAt
        services { edges { node { id name } } }
        environments { edges { node { id name } } }
      } } }
    }
  }`);
  const ws = data?.workspace;
  if (!ws) return { name: "", projects: [] };
  return {
    name: ws.name,
    // Un projecte esborrat segueix sortint dos dies, amb deletedAt, fins que Railway l elimina.
    projects: ws.projects.edges.filter(e => !e.node.deletedAt).map(e => ({
      id: e.node.id,
      name: e.node.name,
      description: e.node.description || "",
      services: e.node.services.edges.map(s => s.node),
      envId: (e.node.environments.edges.find(x => x.node.name === "production")
        || e.node.environments.edges[0])?.node.id || null,
    })),
  };
}

/**
 * Dominis i ultim desplegament de molts serveis alhora.
 * Fem servir alies GraphQL per no encadenar desenes de peticions.
 */
async function fetchServiceDetail(targets) {
  // Railway limita l'amplada de cada consulta (max 500): per lots.
  const LOT = 10;
  const out = {};
  for (let i = 0; i < targets.length; i += LOT) {
    Object.assign(out, await fetchServiceDetailLot(targets.slice(i, i + LOT)));
  }
  return out;
}

async function fetchServiceDetailLot(targets) {
  if (targets.length === 0) return {};
  const parts = targets.map((t, i) => `
    d${i}: domains(projectId: "${esc(t.projectId)}", environmentId: "${esc(t.envId)}", serviceId: "${esc(t.serviceId)}") {
      serviceDomains { domain }
      customDomains { domain status { certificateStatus verified } }
    }
    p${i}: deployments(first: 1, input: {projectId: "${esc(t.projectId)}", environmentId: "${esc(t.envId)}", serviceId: "${esc(t.serviceId)}"}) {
      edges { node { id status createdAt meta } }
    }`);
  const data = await gql(`query { ${parts.join("\n")} }`);

  const out = {};
  targets.forEach((t, i) => {
    const dom = data[`d${i}`] || {};
    const dep = data[`p${i}`]?.edges?.[0]?.node || null;
    const meta = dep?.meta || {};
    out[t.serviceId] = {
      serviceDomains: (dom.serviceDomains || []).map(x => x.domain),
      customDomains: (dom.customDomains || []).map(x => ({
        domain: x.domain,
        cert: x.status?.certificateStatus || null,
        verified: !!x.status?.verified,
      })),
      deploy: dep
        ? {
            id: dep.id,
            status: dep.status,
            at: dep.createdAt,
            commit: (meta.commitMessage || "").split("\n")[0] || null,
            hash: meta.commitHash ? String(meta.commitHash).slice(0, 7) : null,
            repo: meta.repo || null,
            branch: meta.branch || null,
          }
        : null,
    };
  });
  return out;
}

/**
 * Consum del cicle de facturacio en curs i memoria ocupada ara mateix.
 *
 * Quatre consultes separades, i cadascuna pot fallar sense tombar les altres:
 * demanades juntes amb alies, Railway rebutja el conjunt sencer. La de memoria
 * es una sola consulta per a tot el workspace, agrupada per servei, en lloc
 * d una per servei. La de facturacio (consum oficial, cicle i avis de despesa)
 * pot no estar permesa segons el token: sense ella el cost es calcula igual,
 * pero no inclou el que han gastat els projectes esborrats.
 */
async function fetchCost(workspaceId) {
  const w = esc(workspaceId);
  const mesures = `[${MESURES.join(", ")}]`;
  const fa20min = new Date(Date.now() - 20 * 60000).toISOString();

  // Una consulta que falla deixa la seva part de la pagina buida, pero ha de
  // quedar escrit quina ha estat i per que: sense aixo no es pot saber si es el
  // token, un limit de Railway o un canvi de la seva API.
  const oNull = nom => e => {
    console.error(`Railway, cost: la consulta de ${nom} ha fallat: ${e.message}`);
    return null;
  };

  const [actual, previst, memoria, facturacio] = await Promise.all([
    gql(`query { usage(workspaceId: "${w}", measurements: ${mesures}, groupBy: [PROJECT_ID]) {
      measurement value tags { projectId }
    } }`).then(d => d.usage || []).catch(oNull("consum del cicle")),
    gql(`query { estimatedUsage(workspaceId: "${w}", measurements: ${mesures}) {
      measurement estimatedValue projectId
    } }`).then(d => d.estimatedUsage || []).catch(oNull("consum previst")),
    gql(`query { metrics(workspaceId: "${w}", startDate: "${fa20min}", measurements: [MEMORY_USAGE_GB],
      groupBy: [SERVICE_ID, PROJECT_ID], sampleRateSeconds: 300, averagingWindowSeconds: 300) {
      tags { projectId serviceId } values { ts value }
    } }`).then(d => d.metrics || []).catch(oNull("memoria")),
    gql(`query { workspace(workspaceId: "${w}") { customer {
      currentUsage billingPeriod { start end } usageLimit { softLimit hardLimit }
    } } }`).then(d => d.workspace?.customer || null).catch(oNull("facturacio")),
  ]);

  return { actual, previst, memoria, facturacio };
}

/**
 * Trafic HTTP agregat de tots els serveis, agrupat per codi d estat.
 * Railway limita a 1000 punts per serie, per aixo calculem el pas.
 */
export async function getTrafficData(dies = 7) {
  const workspaceId = process.env.RAILWAY_WORKSPACE_ID;
  if (!workspaceId) throw new Error("Falta RAILWAY_WORKSPACE_ID");

  const { projects } = await fetchProjects(workspaceId);
  const targets = [];
  for (const p of projects) {
    if (!p.envId) continue;
    for (const s of p.services) {
      if (/^Postgres/i.test(s.name)) continue;
      targets.push({ project: p.name, service: s.name, envId: p.envId, serviceId: s.id });
    }
  }
  if (targets.length === 0) return { apps: [], serie: [], total: 0, errors: 0, dies };

  const end = new Date();
  const start = new Date(end.getTime() - dies * 86400000);
  const step = dies <= 1 ? 900 : dies <= 7 ? 3600 : 21600;

  /*
   * Railway nomes deixa 19 consultes de registre HTTP simultanies per espai de
   * treball, i cada alias del lot en compta una. Amb prou serveis, demanar-ho
   * tot de cop falla sencer. Ho partim en trossos i els demanem un darrere
   * l altre.
   */
  const PER_LOT = 10;
  const data = {};
  let fallats = 0;

  for (let inici = 0; inici < targets.length; inici += PER_LOT) {
    const tros = targets.slice(inici, inici + PER_LOT);
    const parts = tros.map((t, j) => `
    t${inici + j}: httpMetricsGroupedByStatus(
      environmentId: "${esc(t.envId)}", serviceId: "${esc(t.serviceId)}",
      startDate: "${start.toISOString()}", endDate: "${end.toISOString()}", stepSeconds: ${step}
    ) { statusCode samples { ts value } }`);

    try {
      Object.assign(data, await gql(`query { ${parts.join("\n")} }`));
    } catch (e) {
      // Un tros que falla no ha de deixar la pagina sense les dades dels altres.
      console.error(`Trafic: el lot ${inici / PER_LOT + 1} no ha respost:`, e.message);
      fallats += tros.length;
    }
  }

  if (fallats === targets.length) {
    return { apps: [], serie: [], total: 0, errors: 0, dies, indisponible: true };
  }

  const serieMap = new Map(); // ts -> { ok, err }
  const apps = [];

  // Un 404 de bot, un 429 de limit i un 500 de servidor son problemes
  // completament diferents. Agrupar-los tots com "error" no informa de res.
  const bucket = code => {
    if (code >= 500) return "servidor";
    if (code === 429) return "limit";
    if (code === 404) return "noTrobat";
    if (code >= 400) return "altres4xx";
    return "ok";
  };

  targets.forEach((t, i) => {
    const grups = data[`t${i}`] || [];
    let total = 0;
    const b = { ok: 0, noTrobat: 0, limit: 0, altres4xx: 0, servidor: 0 };
    const propia = new Map();
    for (const g of grups) {
      const k = bucket(g.statusCode);
      for (const s of g.samples || []) {
        const v = s.value || 0;
        total += v;
        b[k] += v;
        propia.set(s.ts, (propia.get(s.ts) || 0) + v);
        const acc = serieMap.get(s.ts) || { ok: 0, err: 0 };
        if (k === "ok") acc.ok += v; else acc.err += v;
        serieMap.set(s.ts, acc);
      }
    }
    if (total > 0) {
      apps.push({
        name: t.project,
        service: t.service,
        total: Math.round(total),
        ok: Math.round(b.ok),
        noTrobat: Math.round(b.noTrobat),
        limit: Math.round(b.limit),
        altres4xx: Math.round(b.altres4xx),
        servidor: Math.round(b.servidor),
        errors: Math.round(b.noTrobat + b.limit + b.altres4xx + b.servidor),
        pics: [...propia.entries()].sort((a, b2) => a[0] - b2[0]).map(([, v]) => v),
      });
    }
  });

  apps.sort((a, b) => b.total - a.total);
  const incomplet = fallats > 0;
  const serie = [...serieMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([ts, v]) => ({ ts, ok: v.ok, err: v.err }));

  const suma = camp => apps.reduce((n, a) => n + (a[camp] || 0), 0);
  return {
    apps,
    serie,
    total: suma("total"),
    errors: suma("errors"),
    noTrobat: suma("noTrobat"),
    limit: suma("limit"),
    servidor: suma("servidor"),
    dies,
    incomplet,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Tot el que necessita el panell, en tres rondes de peticions.
 *
 * `ambCost` afegeix el cost de cada projecte i la memoria per servei. Nomes el
 * demana la pagina d Infraestructura: son tres consultes mes i el Resum i
 * Fonaments no les necessiten.
 */
export async function getPanelData({ ambCost = false } = {}) {
  const workspaceId = process.env.RAILWAY_WORKSPACE_ID;
  if (!workspaceId) throw new Error("Falta RAILWAY_WORKSPACE_ID");

  const { name: workspace, projects } = await fetchProjects(workspaceId);

  const targets = [];
  for (const p of projects) {
    if (!p.envId) continue;
    for (const s of p.services) {
      if (/^Postgres/i.test(s.name)) continue;
      targets.push({ projectId: p.id, envId: p.envId, serviceId: s.id });
    }
  }

  const [detail, consum] = await Promise.all([
    fetchServiceDetail(targets),
    ambCost ? fetchCost(workspaceId) : null,
  ]);

  // Sense el consum del cicle no hi ha cost a ensenyar; la memoria sola no n es prou.
  const fact = consum?.facturacio || null;
  const cost = consum && consum.actual && consum.previst
    ? calcularCost({
        projectes: projects,
        actual: consum.actual,
        previst: consum.previst,
        memoria: consum.memoria || [],
        oficial: fact?.currentUsage ?? null,
      })
    : null;

  const apps = projects
    .map(p => ({
      ...p,
      databases: p.services.filter(s => /^Postgres/i.test(s.name)).length,
      services: p.services
        .filter(s => !/^Postgres/i.test(s.name))
        .map(s => ({ ...s, ...(detail[s.id] || {}) })),
      cost: cost ? cost.perProjecte[p.id] || null : null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    workspace,
    apps,
    cost: cost
      ? {
          ...cost.total,
          senseMemoria: !consum.memoria,
          // Sense la consulta de facturacio no se sap el que han gastat els projectes esborrats.
          senseFacturacio: !fact,
          cicle: fact?.billingPeriod || null,
          avis: fact?.usageLimit?.softLimit ?? null,
          tall: fact?.usageLimit?.hardLimit ?? null,
        }
      : null,
    generatedAt: new Date().toISOString(),
  };
}

/** Factures de Railway des del principi, sumades per mes, i el que porta gastat el cicle en curs. */
export async function getFacturesRailway() {
  const workspaceId = process.env.RAILWAY_WORKSPACE_ID;
  if (!workspaceId) throw new Error("Falta RAILWAY_WORKSPACE_ID");
  const data = await gql(`query { workspace(workspaceId: "${esc(workspaceId)}") { customer {
    currentUsage billingPeriod { end }
    invoices { periodEnd status amountPaid amountDue }
  } } }`);
  const c = data?.workspace?.customer;
  if (!c) throw new Error("Railway no deixa llegir les factures amb aquest token");
  return {
    perMes: facturesPerMes(c.invoices),
    cicle: c.billingPeriod?.end ? { usd: c.currentUsage ?? 0, fi: c.billingPeriod.end } : null,
  };
}
