/**
 * Contingut del mapa /panel/mapa: com circulen les dades, els avisos i la IA entre les
 * apps i aulaia.cat. Es pot ensenyar en una auditoria (també amb la sessió de
 * demostració): només s'hi posa el que s'ha comprovat al codi, amb l'estat real, i cap
 * nom de persona.
 *
 * Quan canviï un flux (lib/automatitzacions.mjs) o es faci la revisió trimestral de la
 * IA, cal repassar aquest fitxer i la data.
 */
export const ACTUALITZAT = "17 de desembre de 2026";

export const AMPLE = 1062, ALT = 880, NODE_W = 178, NODE_H = 84;

export const COLUMNES = [["Persones", 4], ["Apps", 224], ["aulaia.cat", 444], ["Automatismes", 664], ["Serveis externs", 884]];

export const TIPUS = {
  persona: "Persones", app: "Apps", aulaia: "aulaia.cat", flux: "Automatismes (n8n)", extern: "Serveis externs", control: "Agents de control",
};

export const NODES = [
  { id: "docent", tipus: "persona", x: 4, y: 48, nom: "Docent o centre", text: "Demana accés a una app" },
  { id: "coord", tipus: "persona", x: 4, y: 264, nom: "Coordinació de la IA", text: "Valida, decideix i revisa" },
  { id: "usuaris", tipus: "persona", x: 4, y: 480, nom: "Alumnat i docents", text: "Fan servir les apps" },
  { id: "trucada", tipus: "persona", x: 4, y: 660, nom: "Persona que truca", text: "Centraleta: encara no funciona" },

  { id: "apps", tipus: "app", x: 224, y: 372, nom: "Apps d'aula", text: "Cada una amb la seva base de dades" },
  { id: "plalector", tipus: "app", x: 224, y: 558, nom: "El Pla Lector", text: "Rep llistes d'usuaris d'un centre" },

  { id: "form", tipus: "aulaia", x: 444, y: 48, nom: "Formulari d'alta", text: "Un centre hi demana una app" },
  { id: "panell", tipus: "aulaia", x: 444, y: 210, nom: "Panell d'aulaia.cat", text: "Altes, avisos i activitat" },
  { id: "activitat", tipus: "aulaia", x: 444, y: 372, nom: "Bústia d'activitat", text: "Rep les xifres d'ús de les apps" },
  { id: "bd", tipus: "aulaia", x: 444, y: 534, nom: "Base de dades", text: "Sol·licituds, avisos i xifres" },

  { id: "fAlta", tipus: "flux", x: 664, y: 48, nom: "Alta de compte", text: "Demana a l'app que creï el compte" },
  { id: "fLot", tipus: "flux", x: 664, y: 150, nom: "Altes en lot", text: "Passa la llista a El Pla Lector" },
  { id: "fAvisos", tipus: "flux", x: 664, y: 252, nom: "Avisos de les apps", text: "Apunta altes, baixes i errors" },
  { id: "fVigila", tipus: "flux", x: 664, y: 354, nom: "Vigilància", text: "Cada 5 minuts: respon la web?" },
  { id: "fPubli", tipus: "flux", x: 664, y: 456, nom: "Publicacions", text: "Cada 5 minuts: ha anat bé l'última?" },
  { id: "fIa", tipus: "flux", x: 664, y: 558, nom: "Fallades d'IA", text: "Cada 10 minuts compta errors" },
  { id: "fResum", tipus: "flux", x: 664, y: 660, nom: "Resum setmanal", text: "Incidències, altes i despesa" },
  { id: "fTrucada", tipus: "flux", x: 664, y: 762, nom: "Trucada rebuda", text: "Pendent: falta el número" },

  { id: "correu", tipus: "extern", x: 884, y: 48, nom: "Servei de correu", text: "Envia els correus" },
  { id: "google", tipus: "extern", x: 884, y: 252, nom: "Compte de Google", text: "Entrada amb el compte del centre" },
  { id: "railway", tipus: "extern", x: 884, y: 388, nom: "Railway", text: "Servidors on viuen les apps" },
  { id: "github", tipus: "extern", x: 884, y: 524, nom: "GitHub", text: "El codi de cada app" },
  { id: "telefon", tipus: "extern", x: 884, y: 762, nom: "Telèfon (Twilio)", text: "Pendent" },
  { id: "ia", tipus: "extern", x: 884, y: 660, nom: "Proveïdors d'IA", text: "Google, Anthropic i OpenAI" },

  { id: "auditoria", tipus: "control", x: 444, y: 762, nom: "Auditoria de la IA", text: "Cada trimestre, quatre controls" },
  { id: "agent", tipus: "control", x: 224, y: 762, nom: "Agent d'IA", text: "Claude Code: revisa, arregla i publica" },
];

/** passos: [des de, fins a, què passa, detall] */
export const PROCESSOS = [
  {
    id: "ia", nom: "Ús de la IA", estat: "En marxa",
    text: "Algunes apps demanen ajuda a un model d'IA. Cada app parla directament amb el seu proveïdor, des del servidor.",
    passos: [
      ["usuaris", "apps", "Fan servir una funció amb IA", "Per exemple, una pista o la correcció d'un text"],
      ["apps", "ia", "L'app envia la petició", "La clau d'accés no surt mai del servidor"],
      ["ia", "apps", "Torna la resposta", "L'app la comprova abans de fer-la servir"],
      ["apps", "fAvisos", "Si falla, l'app avisa", "Sense el text de la persona"],
      ["fIa", "correu", "Si falla sovint, surt un correu", "Amb el motiu: quota, model o temps"],
      ["correu", "coord", "La coordinació ho sap", ""],
    ],
  },
  {
    id: "auditoria", nom: "Auditoria de la IA", estat: "Primera revisió feta",
    text: "Quatre controls que es repeteixen cada trimestre. La primera revisió és del 17 de desembre de 2026 i ha trobat punts per corregir. La propera, el març de 2027.",
    passos: [
      ["apps", "auditoria", "Dades personals", "Es llegeix al codi què envia cada app a la IA i es busquen noms, correus i dades sensibles"],
      ["ia", "auditoria", "Qualitat i biaixos", "Es revisen les instruccions que rep la IA. Falta provar-ho amb respostes reals"],
      ["usuaris", "auditoria", "Intents d'enganyar la IA", "Es mira si el que escriu una persona pot canviar les normes. No es guarda el que escriu l'alumnat"],
      ["activitat", "auditoria", "Consum", "Es mira el consum i els límits. L'energia no es pot mesurar: els proveïdors no donen la dada"],
      ["auditoria", "coord", "Informe", "Amb el que s'ha de corregir, per gravetat"],
    ],
  },
  {
    id: "activitat", nom: "Xifres d'ús", estat: "En marxa",
    text: "Les apps connectades envien cada hora quanta gent hi entra i quanta IA gasten. Només xifres.",
    passos: [
      ["usuaris", "google", "Entren amb el compte del centre", "A la majoria d'apps"],
      ["usuaris", "apps", "Treballen a l'app", ""],
      ["apps", "activitat", "L'app envia les xifres", "Per domini de centre, mai per persona"],
      ["activitat", "bd", "Es guarden", ""],
      ["bd", "panell", "Es veuen al panell", "Ús i cost estimat de la IA"],
    ],
  },
  {
    id: "avisos", nom: "Avisos", estat: "En marxa",
    text: "Quan una app connectada dona d'alta algú, el treu, li canvia el rol o falla, ho comunica.",
    passos: [
      ["usuaris", "apps", "Passa alguna cosa en una app", "Una alta, una baixa o un error"],
      ["apps", "fAvisos", "L'app envia un avís signat", "Amb el domini del centre com a molt: ni noms ni correus"],
      ["fAvisos", "bd", "S'apunta", ""],
      ["bd", "panell", "Surt a la pàgina d'avisos", ""],
    ],
  },
  {
    id: "acces", nom: "Demanar accés", estat: "En marxa",
    text: "Un centre demana una app i una persona ho valida abans que es creï cap compte.",
    passos: [
      ["docent", "form", "Omple el formulari", "Nom, correu i centre"],
      ["form", "bd", "Es guarda la sol·licitud", ""],
      ["form", "correu", "Es demana que confirmi el correu", ""],
      ["correu", "docent", "El docent el confirma", ""],
      ["bd", "panell", "La sol·licitud espera validació", "Ho decideix una persona"],
    ],
  },
  {
    id: "alta", nom: "Crear el compte", estat: "En marxa a 5 apps",
    text: "En validar una sol·licitud, l'app crea el compte del docent i li envia l'accés. Funciona a Ullada, Enfonsar la Flota, AulaAcull, FPSegura i La Claqueta.",
    passos: [
      ["coord", "panell", "Valida la sol·licitud", ""],
      ["panell", "fAlta", "S'envia una ordre signada", "Amb el nom i el correu del docent, que calen per crear el compte"],
      ["fAlta", "apps", "Es comprova la signatura i passa a l'app", "Sense signatura, es rebutja"],
      ["apps", "correu", "L'app crea el compte", "Mai dins d'un centre que ja existeix"],
      ["correu", "docent", "El docent rep l'accés", ""],
    ],
  },
  {
    id: "vigilancia", nom: "Vigilància", estat: "En marxa",
    text: "Es comprova que les webs responen i cada setmana se'n fa un resum.",
    passos: [
      ["fVigila", "apps", "Mira cada web cada 5 minuts", ""],
      ["fVigila", "correu", "Si una cau, surt un correu", "Després de dues fallades seguides"],
      ["bd", "fResum", "Cada dilluns es reuneix la setmana", "Incidències, altes i despesa"],
      ["fResum", "correu", "Surt el resum", ""],
      ["correu", "coord", "La coordinació el rep", ""],
    ],
  },
  {
    id: "lot", nom: "Altes en lot", estat: "En marxa",
    text: "La coordinació carrega la llista d'un centre i El Pla Lector crea els usuaris de cop, després d'una vista prèvia.",
    passos: [
      ["coord", "panell", "Carrega la llista i la confirma", "Sempre amb vista prèvia"],
      ["panell", "fLot", "S'envia una ordre signada", "Amb els noms i correus de la llista"],
      ["fLot", "plalector", "L'app crea els usuaris", "Comprova cada fila amb les seves normes"],
    ],
  },
  {
    id: "publicar", nom: "Publicar canvis", estat: "En marxa",
    text: "Els canvis de les apps els prepara un agent d'IA, amb el permís de la coordinació.",
    passos: [
      ["coord", "agent", "Demana un canvi", ""],
      ["agent", "github", "Prepara i puja el codi", "En una còpia a part, després de provar-lo"],
      ["github", "railway", "Railway publica la versió nova", "Ullada i la web del Pla Lector es pugen a mà"],
      ["railway", "apps", "L'app queda actualitzada", ""],
      ["fPubli", "railway", "Es comprova que ha anat bé", "Cada 5 minuts"],
      ["fPubli", "correu", "Si ha fallat, surt un correu", ""],
    ],
  },
  {
    id: "centraleta", nom: "Centraleta", estat: "Pendent: el codi està fet, falta el número de telèfon",
    text: "Una IA atendria el telèfon, respondria amb el catàleg i n'enviaria un resum. Encara no funciona.",
    passos: [
      ["trucada", "telefon", "Algú truca", ""],
      ["telefon", "ia", "La IA atén", "Avisa que és automàtica i que es grava"],
      ["ia", "fTrucada", "S'envia el resum", ""],
      ["fTrucada", "correu", "Surt un correu a l'equip", ""],
    ],
  },
];

export const REGLES = [
  ["L'app és qui parla", "El panell no consulta les dades de cap app. Si aulaia.cat cau, les apps segueixen funcionant."],
  ["Avisos sense noms", "Els avisos i les xifres d'ús no porten noms ni correus. Com a molt, el domini del centre."],
  ["Una persona decideix", "Cap centre no té accés fins que una persona valida la sol·licitud."],
];

/** Corba entre dues targetes i el punt del mig, on va el número del pas. */
export function ruta(a, b) {
  const y1 = a.y + NODE_H / 2, y2 = b.y + NODE_H / 2;
  if (a.x === b.x) {
    const x = a.x + NODE_W, c = x + 36;
    return { d: `M${x},${y1} C${c},${y1} ${c},${y2} ${x},${y2}`, mx: x + 27, my: (y1 + y2) / 2 };
  }
  const dreta = b.x > a.x;
  const x1 = dreta ? a.x + NODE_W : a.x, x2 = dreta ? b.x : b.x + NODE_W;
  // Anada i tornada entre les mateixes targetes: una mica separades.
  const dy = dreta ? -9 : 9;
  const dx = Math.max(40, Math.abs(x2 - x1) * 0.45) * (dreta ? 1 : -1);
  return { d: `M${x1},${y1 + dy} C${x1 + dx},${y1 + dy} ${x2 - dx},${y2 + dy} ${x2},${y2 + dy}`, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 + dy };
}
