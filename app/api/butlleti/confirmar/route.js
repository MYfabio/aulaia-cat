import { pagina, tokenDe } from "../../../../lib/butlleti-pagina";
import { butlletiActiu, confirmar, idiomaPerConfirmar } from "../../../../lib/butlleti-dades";

export const dynamic = "force-dynamic";

const T = {
  ca: {
    titol: "Apuntar-te al butlletí", text: "Rebràs com a molt un correu cada quinze dies amb les publicacions i novetats d'aulaia.cat. T'hi pots donar de baixa quan vulguis.",
    boto: "Confirmar", fet: "Ja hi ets", fetText: "T'hem apuntat al butlletí d'aulaia.cat. Pots tancar aquesta pàgina.",
    mal: "Enllaç no vàlid o caducat", malText: "Aquest enllaç ja s'ha fet servir o ha caducat. Si encara no hi ets, torna a demanar-ho a www.aulaia.cat/butlleti.",
    error: "No s'ha pogut fer", errorText: "Torna-ho a provar d'aquí a una estona.",
  },
  es: {
    titol: "Apuntarte al boletín", text: "Recibirás como mucho un correo cada quince días con las publicaciones y novedades de aulaia.cat. Puedes darte de baja cuando quieras.",
    boto: "Confirmar", fet: "Ya estás dentro", fetText: "Te hemos apuntado al boletín de aulaia.cat. Puedes cerrar esta página.",
  },
};

/** Com la baixa: obrir l enllaç nomes pregunta, perque hi ha filtres de correu que els obren sols. */
export async function GET(request) {
  const token = tokenDe(request);
  try {
    const idioma = butlletiActiu() && token && (await idiomaPerConfirmar(token));
    if (!idioma) return pagina("ca", T.ca.mal, T.ca.malText, 400);
    return pagina(idioma, T[idioma].titol, T[idioma].text, 200, T[idioma].boto);
  } catch (e) {
    console.error("Confirmar el butlletí: " + e.message);
    return pagina("ca", T.ca.error, T.ca.errorText, 500);
  }
}

export async function POST(request) {
  const token = tokenDe(request);
  try {
    const fila = butlletiActiu() && token && (await confirmar(token));
    if (!fila) return pagina("ca", T.ca.mal, T.ca.malText, 400);
    return pagina(fila.idioma, T[fila.idioma].fet, T[fila.idioma].fetText);
  } catch (e) {
    console.error("Confirmar el butlletí: " + e.message);
    return pagina("ca", T.ca.error, T.ca.errorText, 500);
  }
}
