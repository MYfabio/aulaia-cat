import "server-only";
import apps from "../data/apps.json";
import accessos from "../data/accessos.json";
import { enviarCorreu, peuDe } from "./correu";
import { htmlCorreu } from "./correu-html.mjs";
import { enllacPermes, hostsDe, hostPerRegistre, baseSegura } from "./enllac-correu.mjs";

/**
 * Correu transaccional per a la resta d apps del cataleg.
 *
 * Per que centralitzat: Resend nomes verifica 3 dominis al pla gratuit i
 * nosaltres en tenim vuit. Amb un sol domini verificat aqui, i totes les apps
 * cridant aquest servei, el limit deixa de ser un problema i hi ha un sol lloc
 * on arreglar l entregabilitat (SPF, DKIM, DMARC i reputacio). Reaprofita
 * `enviarCorreu`, que ja es el que fa servir la safata d altes.
 *
 * Que NO es: un servei d avisos. Nomes correu d identitat — enllaç d acces,
 * confirmacio d alta, avis al coordinador. Els recordatoris d aula van per
 * Classroom o dins de l app, i mai a l alumnat: sovint son menors i el
 * responsable de les seves dades es el centre, no nosaltres. Barrejar-hi
 * avisos massius tambe posaria en risc la reputacio del domini del qual depen
 * poder entrar a les apps.
 */

export function potEnviar() {
  return !!process.env.RESEND_API_KEY;
}

/** Adreça de treball de qui respon: les respostes a aquests correus li arriben a ell. */
const REPLY_FABIO = "fabio.martinez@escolaindustrial.org";

/**
 * Plantilles tancades. El servei no accepta assumpte ni cos lliures: si els
 * acceptes, qui et robi la clau te un rele per enviar el que vulgui des dels
 * teus dominis, i el domini acaba a les llistes negres. Afegir un tipus nou
 * obliga a tocar aquest fitxer, que es exactament el control que volem.
 *
 * `ambEnllac`: la plantilla porta un enllaç que ve de qui crida. Aquest enllaç
 * es l unica part lliure del correu, i per aixo es valida (veure motiuEnllac).
 *
 * Disseny (lib/correu-html.mjs): `titol` i `boto` son del correu maquetat;
 * `projectes` hi afegeix la llista de la resta d apps (als d acces no, que poden
 * anar a alumnat). Els avisos interns porten `cosHtml`, `camps` i `enllacPropi`.
 */
const PLANTILLES = {
  "alta-verif": {
    projectes: true,
    titol: c => c.es ? `Confirma tu dirección` : `Confirma la teva adreça`,
    boto: c => c.es ? `Confirmar la dirección` : `Confirmar l'adreça`,
    ambEnllac: true,
    replyTo: REPLY_FABIO,
    assumpte: c => c.es ? `Verifica tu dirección · ${c.nomApp}` : `Verifica la teva adreça · ${c.nomApp}`,
    text: c => c.es ? [
      `Hola${c.nom ? " " + c.nom : ""},`,
      "",
      `Hemos recibido la solicitud de acceso de ${c.centre || "tu centro"} a ${c.nomApp}.`,
      "Para confirmar que esta es tu dirección, pulsa el enlace de abajo:",
      "",
      c.enllac,
      "",
      ...(c.butlleti ? ["Al confirmarla también te apuntas al boletín de publicaciones y novedades, como marcaste en el formulario.", ""] : []),
      "El enlace caduca en 48 horas. Si no habéis solicitado esta verificación, podéis ignorar este correo.",
      ...presentacio(c),
    ] : [
      `Hola${c.nom ? " " + c.nom : ""},`,
      "",
      `Hem rebut la sol·licitud d'accés de ${c.centre || "el teu centre"} a ${c.nomApp}.`,
      "Per confirmar que aquesta és la teva adreça, clica l'enllaç de sota:",
      "",
      c.enllac,
      "",
      ...(c.butlleti ? ["En confirmar-la també t'apuntes al butlletí de publicacions i novetats, tal com vas marcar al formulari.", ""] : []),
      "L'enllaç caduca en 48 hores. Si no heu sol·licitat aquesta verificació, podeu ignorar aquest correu.",
      ...presentacio(c),
    ],
  },
  "enllac-acces": {
    titol: c => `Entra a ${c.nomApp}`,
    boto: c => `Entrar a ${c.nomApp}`,
    ambEnllac: true,
    assumpte: c => `El teu enllaç d'accés a ${c.nomApp}`,
    text: c => [
      "Hola,",
      "",
      `Aquest és l'enllaç per entrar a ${c.nomApp}. Caduca aviat i només es pot fer servir una vegada.`,
      "",
      c.enllac,
      "",
      "Si no has demanat entrar, no cal que facis res: sense obrir l'enllaç no passa res.",
    ],
  },
  // L app avisa el docent quan el superadmin li ha creat el compte: és el
  // «t'escriurem quan estigui llest» del correu de validació (apps amb altaManual).
  "compte-llest": {
    projectes: true,
    titol: c => c.es ? `Ya tienes cuenta en ${c.nomApp}` : `Ja tens compte a ${c.nomApp}`,
    boto: c => c.es ? `Entrar en ${c.nomApp}` : `Entrar a ${c.nomApp}`,
    ambEnllac: true,
    replyTo: REPLY_FABIO,
    assumpte: c => c.es ? `Ya tienes cuenta en ${c.nomApp}` : `Ja tens compte a ${c.nomApp}`,
    text: c => c.es ? [
      "Hola,",
      "",
      `Ya tienes cuenta en ${c.nomApp} con este correo (${c.correu}). Para entrar la primera vez, abre este enlace:`,
      "",
      c.enllac,
      "",
      "El enlace solo sirve una vez y caduca en 7 días.",
      `Para volver a entrar más adelante, ve a la página de acceso de ${c.nomApp}, elige la opción para docentes de otros centros y pide un enlace nuevo con este mismo correo.`,
      ...presentacio(c),
    ] : [
      "Hola,",
      "",
      `Ja tens compte a ${c.nomApp} amb aquest correu (${c.correu}). Per entrar la primera vegada, obre aquest enllaç:`,
      "",
      c.enllac,
      "",
      "L'enllaç només serveix una vegada i caduca en 7 dies.",
      `Per tornar a entrar més endavant, ves a la pàgina d'accés de ${c.nomApp}, tria l'opció per a docents d'altres centres i demana un enllaç nou amb aquest mateix correu.`,
      ...presentacio(c),
    ],
  },
  // Igual que «compte-llest», per a les apps on només s entra amb el Google del
  // centre (La Claqueta): l enllaç és la pàgina d accés, no un enllaç d un sol ús.
  "compte-llest-google": {
    projectes: true,
    titol: c => c.es ? `Ya tienes cuenta en ${c.nomApp}` : `Ja tens compte a ${c.nomApp}`,
    boto: c => c.es ? `Entrar en ${c.nomApp}` : `Entrar a ${c.nomApp}`,
    ambEnllac: true,
    replyTo: REPLY_FABIO,
    assumpte: c => c.es ? `Ya tienes cuenta en ${c.nomApp}` : `Ja tens compte a ${c.nomApp}`,
    text: c => c.es ? [
      "Hola,",
      "",
      `Tu centro ya está dado de alta en ${c.nomApp} y tú lo administras con este correo (${c.correu}). Para entrar, abre esta página y elige «Entrar con Google» con tu cuenta de Google del centro:`,
      "",
      c.enllac,
      "",
      "No hay contraseña nueva: siempre se entra con la cuenta de Google del centro. El resto de docentes y el alumnado de tu centro entran igual, y tú decides desde dentro quién es docente.",
      ...presentacio(c),
    ] : [
      "Hola,",
      "",
      `El teu centre ja està donat d'alta a ${c.nomApp} i tu l'administres amb aquest correu (${c.correu}). Per entrar, obre aquesta pàgina i tria «Entra amb Google» amb el teu compte de Google del centre:`,
      "",
      c.enllac,
      "",
      "No hi ha cap contrasenya nova: sempre s'entra amb el compte de Google del centre. La resta de docents i l'alumnat del teu centre entren igual, i tu decideixes des de dins qui és docent.",
      ...presentacio(c),
    ],
  },
  // Resultat de la demostració d una app, a qui hi ha deixat voluntàriament el
  // correu del centre en acabar-la. L unic valor lliure es un percentatge (0-100).
  "demo-resultat": {
    projectes: true,
    titol: c => c.es ? `Tu resultado: ${c.percentatge} %` : `El teu resultat: ${c.percentatge} %`,
    boto: c => c.es ? `Ver ${c.nomApp}` : `Veure ${c.nomApp}`,
    ambEnllac: true,
    replyTo: REPLY_FABIO,
    assumpte: c => c.es ? `Tu resultado en la demostración de ${c.nomApp}` : `El teu resultat a la demostració de ${c.nomApp}`,
    text: c => c.es ? [
      "Hola,",
      "",
      `Has hecho la demostración de ${c.nomApp} y nos has dejado este correo para recibir el resultado: ${c.percentatge} % de acierto en las preguntas que se corrigen solas.`,
      "",
      "Es solo una demostración: en una prueba real el docente ve el informe de cada alumno y del grupo, y corrige la pregunta abierta.",
      "",
      `Si quieres usar ${c.nomApp} con tu alumnado, es gratuita. Puedes verla y pedir acceso aquí:`,
      "",
      c.enllac,
      "",
      "Hemos guardado este correo para poder escribirte sobre la herramienta. Si prefieres que lo borremos, responde a este mensaje y lo hacemos.",
      ...presentacio(c),
    ] : [
      "Hola,",
      "",
      `Has fet la demostració de ${c.nomApp} i ens has deixat aquest correu per rebre el resultat: ${c.percentatge} % d'encert a les preguntes que es corregeixen soles.`,
      "",
      "És només una demostració: en una prova real el docent veu l'informe de cada alumne i del grup, i corregeix la pregunta oberta.",
      "",
      `Si vols fer servir ${c.nomApp} amb el teu alumnat, és gratuïta. La pots veure i demanar-hi accés aquí:`,
      "",
      c.enllac,
      "",
      "Hem guardat aquest correu per poder-te escriure sobre l'eina. Si prefereixes que l'esborrem, respon aquest missatge i ho fem.",
      ...presentacio(c),
    ],
  },
  "alta-rebuda": {
    projectes: true,
    titol: c => c.es ? `Hemos recibido tu solicitud` : `Hem rebut la teva sol·licitud`,
    replyTo: REPLY_FABIO,
    assumpte: c => c.es ? `Hemos recibido tu solicitud · ${c.nomApp}` : `Hem rebut la teva sol·licitud · ${c.nomApp}`,
    text: c => c.es ? [
      `Hola${c.nom ? " " + c.nom : ""},`,
      "",
      `Hemos recibido la solicitud de acceso de ${c.centre || "tu centro"} a ${c.nomApp}.`,
      "La revisamos y te respondemos a esta misma dirección. No hace falta que hagas nada más.",
      ...presentacio(c),
    ] : [
      `Hola${c.nom ? " " + c.nom : ""},`,
      "",
      `Hem rebut la sol·licitud d'accés de ${c.centre || "el teu centre"} a ${c.nomApp}.`,
      "La revisem i et responem a aquesta mateixa adreça. No cal que facis res més.",
      ...presentacio(c),
    ],
  },
  "alta-avis-intern": {
    titol: c => `Alta nova a ${c.nomApp}`,
    boto: () => "Revisar la sol·licitud",
    enllacPropi: "https://www.aulaia.cat/panel/altes?estat=pendent",
    cosHtml: c => [`${c.centre || "Un centre"} demana accés a ${c.nomApp}. Si respons aquest correu, li arriba a qui ho ha demanat.`],
    camps: c => [["Centre", c.centre], ["Contacte", c.nom], ["Correu", c.correu], ["Aplicació", c.nomApp]],
    // Respondre l'avis arriba a qui ha demanat l'alta, no a la bústia general.
    replyTo: c => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(c.correu) ? c.correu : undefined,
    assumpte: c => `🔔 Alta nova: ${c.centre || "sense centre"} · ${c.nomApp}`,
    text: c => [
      `⚡ Sol·licitud nova per validar a ${c.nomApp}`,
      "",
      `Centre: ${c.centre || "—"}`,
      `Contacte: ${c.nom || "—"}`,
      `Email: ${c.correu || "—"}`,
      "",
      "🔗 Validar directament:",
      "https://www.aulaia.cat/panel/altes?estat=pendent",
      "",
      "Respon a aquest email o valida des del panel.",
    ],
  },
  "missatge-rebut": {
    projectes: true,
    titol: c => c.es ? `Hemos recibido tu mensaje` : `Hem rebut el teu missatge`,
    replyTo: REPLY_FABIO,
    assumpte: c => c.es ? "Hemos recibido tu mensaje · aulaia.cat" : "Hem rebut el teu missatge · aulaia.cat",
    text: c => c.es ? [
      `Hola${c.nom ? " " + c.nom : ""},`,
      "",
      "Hemos recibido tu mensaje y lo leeremos personalmente.",
      "",
      "Las aplicaciones de aulaia.cat son gratuitas y están en fase de prueba, dentro de un proyecto educativo del Institut Escola Industrial de Sabadell. Las lleva un equipo muy reducido, así que puede que tardemos unos días en contestarte. Gracias por la paciencia.",
      "",
      "Si es urgente o quieres añadir algo, responde a este correo.",
      "",
      "Fabio Martínez",
      "aulaia.cat",
    ] : [
      `Hola${c.nom ? " " + c.nom : ""},`,
      "",
      "Hem rebut el teu missatge i el llegirem personalment.",
      "",
      "Les aplicacions d'aulaia.cat són gratuïtes i estan en fase de prova, dins d'un projecte educatiu de l'Institut Escola Industrial de Sabadell. Les porta un equip molt reduït, així que pot ser que trigui uns dies a contestar-te. Gràcies per la paciència.",
      "",
      "Si és urgent o hi vols afegir res, respon a aquest correu.",
      "",
      "Fabio Martínez",
      "aulaia.cat",
    ],
  },
  "missatge-avis-intern": {
    titol: c => `${MOTIUS_MISSATGE[c.motiu] || "Missatge"} de ${c.nom || "sense nom"}`,
    boto: () => "Veure'l al panell",
    enllacPropi: "https://www.aulaia.cat/panel/missatges?estat=pendent",
    cosHtml: c => [c.text || "(sense text)", "", "Si respons aquest correu, li arriba a qui ha escrit."],
    camps: c => [
      ["Nom", c.nom], ["Centre", c.centre], ["Perfil", PERFILS_MISSATGE[c.perfil]], ["Correu", c.correu],
      ["Apps", c.appsNoms], ["Com ens ha trobat", VIES_MISSATGE[c.via]],
    ],
    // Respondre l avis arriba a qui ha escrit, no a la bústia general.
    replyTo: c => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(c.correu) ? c.correu : undefined,
    assumpte: c => `💬 ${MOTIUS_MISSATGE[c.motiu] || "Missatge"}: ${c.nom || "sense nom"}${c.centre ? " · " + c.centre : ""}`,
    text: c => [
      `Nou missatge de l'assistent d'aulaia.cat · ${MOTIUS_MISSATGE[c.motiu] || "Missatge"}`,
      "",
      `Nom: ${c.nom || "—"}`,
      `Centre: ${c.centre || "—"}`,
      `Perfil: ${PERFILS_MISSATGE[c.perfil] || "—"}`,
      `Email: ${c.correu || "—"}`,
      `Apps: ${c.appsNoms || "—"}`,
      `Com ens ha trobat: ${VIES_MISSATGE[c.via] || "—"}`,
      "",
      c.text || "(sense text)",
      "",
      "Veure'l al panell:",
      "https://www.aulaia.cat/panel/missatges?estat=pendent",
      "",
      "Respon a aquest email per contestar directament.",
    ],
  },
};

const MOTIUS_MISSATGE = { dubte: "Dubte", incidencia: "Incidència", collaboracio: "Col·laboració" };
const PERFILS_MISSATGE = { docent: "Docent", direccio: "Direcció o coordinació", altre: "Una altra persona" };
const VIES_MISSATGE = { buscador: "Buscador", recomanacio: "Recomanació", xarxes: "Xarxes socials", blog: "Article del blog", altre: "Altres" };

/**
 * Presentacio que tanca els correus d'alta: qui som, que fem i per que ens
 * interessa que el centre ens digui el que li falla o li falta.
 */
function presentacio(c) {
  return c.es ? [
    "",
    "—",
    "",
    "Quién soy y por qué te escribo",
    "",
    "Soy Fabio Martínez y trabajo en el Institut Escola Industrial de Sabadell, donde estamos desarrollando estas aplicaciones para el aula. Queremos crear aplicaciones funcionales y gratuitas para las escuelas públicas, hechas a partir de lo que pasa de verdad en clase.",
    "",
    "Por eso tu colaboración es importante: cualquier ayuda para mejorarlas o para detectar fallos nos sirve muchísimo. Si algo no funciona, si te falta algo o si se te ocurre una mejora, avísanos respondiendo a este correo o escribiéndome directamente:",
    "",
    REPLY_FABIO,
    "",
    "Gracias por probarlo.",
    "",
    "Fabio Martínez",
    "aulaia.cat",
  ] : [
    "",
    "—",
    "",
    "Qui soc i per què t'escric",
    "",
    "Soc en Fabio Martínez i treballo a l'Institut Escola Industrial de Sabadell, on estem desenvolupant aquestes aplicacions per a l'aula. Volem crear aplicacions funcionals i gratuïtes per a les escoles públiques, fetes a partir del que passa de debò a classe.",
    "",
    "Per això la teva col·laboració és important: qualsevol ajuda per millorar-les o per detectar errors ens va molt bé. Si alguna cosa no funciona, si et falta res o si se't acut una millora, avisa'ns responent aquest correu o escrivint-me directament:",
    "",
    REPLY_FABIO,
    "",
    "Gràcies per provar-ho.",
    "",
    "Fabio Martínez",
    "aulaia.cat",
  ];
}

export const TIPUS_VALIDS = Object.keys(PLANTILLES);

/** Nom public de l app, tret del cataleg: aixi el correu no menteix mai. */
function nomApp(slug) {
  return apps.find(a => a.slug === slug)?.nom || "aulaia.cat";
}

/**
 * Els valors venen d altres apps. Van dins d un correu de text pla, aixi que
 * el risc no es HTML sino injectar linies que semblin capçaleres o allargar
 * el missatge sense limit.
 */
function net(valor, maxim = 120) {
  return String(valor ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, maxim);
}

/** Com `net`, pero conserva els salts de linia: es per al text d un missatge, que va al cos i no a una capçalera. */
function netBloc(valor, maxim = 2000) {
  return String(valor ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, maxim);
}

/** Noms de l app a partir dels slugs, del cataleg: un slug que no hi es no surt. */
function nomsApps(slugs) {
  if (!Array.isArray(slugs)) return "";
  return slugs
    .map(s => apps.find(a => a.slug === s)?.nom)
    .filter(Boolean)
    .join(", ");
}

/* ---------- Enllaços dins del correu ---------- */

const BASE_CANONICA = "https://www.aulaia.cat";
const HOSTS_AULAIA = hostsDe({ domini: "aulaia.cat" });

/** http://localhost nomes val fora de produccio, per provar en aquest ordinador. */
function enLocal() {
  return process.env.NODE_ENV !== "production";
}

/**
 * Hosts on pot apuntar l enllaç d un correu enviat en nom d una app: els
 * d aulaia.cat i els d aquella app (domini i url del cataleg, i la url
 * d accessos, que es on viu de debo quan no te domini propi).
 */
function hostsPermesos(slug) {
  const hosts = new Set(HOSTS_AULAIA);
  const propis = hostsDe(
    apps.find(a => a.slug === slug),
    accessos.find(a => a.slug === slug)
  );
  for (const h of propis) hosts.add(h);
  return hosts;
}

/**
 * Motiu pel qual l enllaç d una peticio no pot sortir, o null si es bo (o si
 * la plantilla no en porta). Es mira el mateix text que anira al correu.
 */
export function motiuEnllac({ tipus, app, dades }) {
  if (!PLANTILLES[tipus]?.ambEnllac) return null;
  const enllac = net(dades?.enllac, 500);
  return enllacPermes(enllac, hostsPermesos(app), { local: enLocal() }) ? null : "enllac-no-permes";
}

/**
 * Base per als enllaços que escriu aulaia.cat mateix (verificar l adreça).
 * La base de la peticio ve de capçaleres; si no es un host nostre, la canonica.
 */
export function baseDeCorreu(base) {
  return baseSegura(base, HOSTS_AULAIA, BASE_CANONICA, { local: enLocal() });
}

/**
 * @param {{tipus: string, per: string, app?: string, dades?: object}} peticio
 * @returns {Promise<{ok: boolean, motiu?: string}>}
 */
export async function enviarTransaccional({ tipus, per, app, dades }) {
  if (!potEnviar()) return { ok: false, motiu: "sense-configurar" };
  if (!dades || typeof dades !== "object") dades = {};

  const plantilla = PLANTILLES[tipus];
  if (!plantilla) return { ok: false, motiu: "tipus-desconegut" };

  if (typeof per !== "string" || !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(per)) {
    return { ok: false, motiu: "adreca-invalida" };
  }

  const motiu = motiuEnllac({ tipus, app, dades });
  if (motiu) {
    console.warn(`Correu central: enllaç no permès a «${tipus}» (${hostPerRegistre(net(dades.enllac, 500))})`);
    return { ok: false, motiu };
  }

  const context = {
    nomApp: nomApp(app),
    es: dades.idioma === "es",
    nom: net(dades.nom),
    centre: net(dades.centre),
    correu: net(dades.correu),
    butlleti: dades.butlleti === true,
    // L enllaç d acces es llarg per naturalesa i ha d arribar sencer.
    enllac: net(dades.enllac, 500),
    motiu: net(dades.motiu, 40),
    perfil: net(dades.perfil, 60),
    via: net(dades.via, 60),
    appsNoms: nomsApps(dades.apps),
    text: netBloc(dades.text),
    // Nomes un enter de 0 a 100: qualsevol altra cosa surt com a 0.
    percentatge: Number.isFinite(Number(dades.percentatge)) ? Math.max(0, Math.min(100, Math.round(Number(dades.percentatge)))) : 0,
  };

  const linies = plantilla.text(context);
  const peu = plantilla.projectes ? await peuDe(per, app, context.es) : { projectes: [], text: [] };

  try {
    await enviarCorreu({
      to: per,
      subject: plantilla.assumpte(context),
      text: [...linies, ...peu.text].join("\n"),
      html: htmlCorreu({
        titol: plantilla.titol(context),
        linies: plantilla.cosHtml ? plantilla.cosHtml(context) : linies,
        enllac: plantilla.enllacPropi || (plantilla.ambEnllac ? context.enllac : ""),
        boto: plantilla.boto?.(context),
        camps: plantilla.camps?.(context),
        projectes: peu.projectes,
        baixa: peu.baixa,
        drets: Boolean(plantilla.projectes),
        es: context.es,
      }),
      replyTo: typeof plantilla.replyTo === "function" ? plantilla.replyTo(context) : plantilla.replyTo,
    });
    return { ok: true };
  } catch (e) {
    // El detall va al registre i no a qui ha cridat: pot portar informacio del
    // compte de Resend.
    console.error("Correu central: " + e.message);
    return { ok: false, motiu: "proveidor" };
  }
}
