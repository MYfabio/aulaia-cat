import Link from "next/link";
import { notFound } from "next/navigation";
import { base } from "../lib/textos";
import { butlletiActiu } from "../lib/butlleti-dades";

const T = {
  ca: {
    titol: "Butlletí per a docents", desc: "Rep per correu els articles i les novetats de les aplicacions d'aulaia.cat, com a molt cada quinze dies.",
    correu: "El teu correu", enviar: "Apuntar-m'hi", legal: "Només per enviar-te el butlletí. T'hi pots donar de baixa des de cada correu.", dades: "Protecció de dades",
    ok: "Mira el teu correu", okText: "Si l'adreça és correcta i encara no hi eres, t'hem enviat un enllaç per confirmar. Si no el veus, mira el correu brossa.", tornar: "Tornar a l'inici",
    errors: { email: "Aquesta adreça de correu no sembla vàlida.", limit: "S'han fet massa peticions. Torna-ho a provar d'aquí a una hora.", altre: "No s'ha pogut enviar. Torna-ho a provar en uns minuts." },
  },
  es: {
    titol: "Boletín para docentes", desc: "Recibe por correo los artículos y las novedades de las aplicaciones de aulaia.cat, como mucho cada quince días.",
    correu: "Tu correo", enviar: "Apuntarme", legal: "Solo para enviarte el boletín. Puedes darte de baja desde cada correo.", dades: "Protección de datos",
    ok: "Mira tu correo", okText: "Si la dirección es correcta y todavía no estabas, te hemos enviado un enlace para confirmar. Si no lo ves, mira el correo no deseado.", tornar: "Volver al inicio",
    errors: { email: "Esta dirección de correo no parece válida.", limit: "Se han hecho demasiadas peticiones. Vuelve a intentarlo dentro de una hora.", altre: "No se ha podido enviar. Vuelve a intentarlo en unos minutos." },
  },
};

export const metadataButlleti = lang => ({
  title: T[lang].titol, description: T[lang].desc,
  alternates: { canonical: base(lang) + "/butlleti", languages: { ca: "/butlleti", es: "/es/butlleti" } },
});

export async function Butlleti({ lang, searchParams }) {
  const sp = await searchParams;
  if (!butlletiActiu()) notFound();
  const t = T[lang];
  if (sp?.enviat === "1") {
    return <div className="contact-wrap"><h1>{t.ok}</h1><p>{t.okText}</p><p style={{ marginTop: "1.5rem" }}><Link href={base(lang) || "/"} className="btn btn-primary">{t.tornar}</Link></p></div>;
  }
  return (
    <div className="contact-wrap">
      <h1>{t.titol}</h1>
      <p style={{ marginBottom: "2rem" }}>{t.desc}</p>
      {sp?.error && <p className="alta-error" role="alert">{t.errors[sp.error] || t.errors.altre}</p>}
      <form method="POST" action="/api/butlleti/alta">
        <input type="hidden" name="idioma" value={lang} />
        <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
          <label htmlFor="web">No ompliu aquest camp</label>
          <input id="web" name="web" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        <div className="form-group">
          <label htmlFor="correu">{t.correu}</label>
          <input id="correu" name="correu" type="email" required maxLength={200} autoComplete="email" />
        </div>
        <p className="form-legal">{t.legal} <Link href="/privacitat">{t.dades}</Link>.</p>
        <button type="submit" className="btn-submit">{t.enviar}</button>
      </form>
    </div>
  );
}
