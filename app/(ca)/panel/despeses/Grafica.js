"use client";
import { useState } from "react";

const eur = v => v.toLocaleString("ca-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
const nomMes = (mes, format) => new Date(mes + "-15T12:00:00Z").toLocaleDateString("ca-ES", { ...format, timeZone: "UTC" }).replace(".", "");

const W = 860, H = 300, ESQ = 52, DALT = 24, BAIX = 34;

/** Pas rodó de l'eix: 1, 2, 2,5 o 5 per una potència de deu. */
function pasEix(maxim) {
  const brut = maxim / 4, pot = 10 ** Math.floor(Math.log10(brut));
  return [1, 2, 2.5, 5, 10].map(x => x * pot).find(x => x >= brut);
}

/** Barres apilades per mes. La mateixa informació surt escrita a la taula de sota. */
export default function Grafica({ mesos, origens }) {
  const anys = [...new Set(mesos.map(m => m.mes.slice(0, 4)))];
  const [vista, setVista] = useState("ultims");
  const [sobre, setSobre] = useState(null);
  const files = vista === "ultims" ? mesos.slice(-12) : mesos.filter(m => m.mes.startsWith(vista));
  const maxim = Math.max(...files.map(m => m.total), 1);
  const pas = pasEix(maxim), sostre = Math.ceil(maxim / pas) * pas;
  const y = v => DALT + (H - DALT - BAIX) * (1 - v / sostre);
  const banda = (W - ESQ) / files.length, ample = Math.min(56, banda * 0.6);
  const triat = sobre !== null ? files[sobre] : null;

  return (
    <figure className="desp-grafica">
      <div className="desp-grafica-cap">
        <ul className="desp-llegenda">{origens.map(o => <li key={o.clau}><i className={"s-" + o.clau} />{o.nom}</li>)}</ul>
        {anys.length > 1 && (
          <div className="pl-tema desp-vista" role="group" aria-label="Període de la gràfica">
            {[["ultims", "Últims 12 mesos"], ...anys.map(a => [a, a])].map(([v, t]) => (
              <button key={v} type="button" className={vista === v ? "is-actiu" : ""} aria-pressed={vista === v} onClick={() => { setVista(v); setSobre(null); }}>{t}</button>
            ))}
          </div>
        )}
      </div>
      <div className="desp-llenc" onMouseLeave={() => setSobre(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Despesa per mes. ${files.map(m => `${nomMes(m.mes, { month: "long", year: "numeric" })}: ${eur(m.total)}`).join(". ")}`}>
          {Array.from({ length: Math.round(sostre / pas) + 1 }, (_, i) => i * pas).map(v => (
            <g key={v}><line x1={ESQ} x2={W} y1={y(v)} y2={y(v)} className={v ? "reixa" : "base"} /><text x={ESQ - 8} y={y(v) + 4} textAnchor="end">{v.toLocaleString("ca-ES")} €</text></g>
          ))}
          {files.map((m, i) => {
            const x = ESQ + banda * i + (banda - ample) / 2;
            const trossos = origens.filter(o => m[o.clau] > 0);
            let acumulat = 0;
            return (
              <g key={m.mes} className={sobre !== null && sobre !== i ? "apagat" : ""}>
                {trossos.map((o, k) => {
                  const baix = y(acumulat); acumulat += m[o.clau];
                  const ultim = k === trossos.length - 1;
                  // Dos píxels de separació entre trossos; el de dalt porta les puntes rodones.
                  const alt = Math.max(1, baix - y(acumulat) - (ultim ? 0 : 2)), cim = baix - alt, r = ultim ? Math.min(4, alt) : 0;
                  return <path key={o.clau} className={"s-" + o.clau} d={`M${x},${baix} V${cim + r} Q${x},${cim} ${x + r},${cim} H${x + ample - r} Q${x + ample},${cim} ${x + ample},${cim + r} V${baix} Z`} />;
                })}
                <text x={x + ample / 2} y={y(m.total) - 7} textAnchor="middle" className="valor">{Math.round(m.total)}</text>
                <text x={x + ample / 2} y={H - 12} textAnchor="middle">{nomMes(m.mes, { month: "short" })}{i === 0 || m.mes.endsWith("-01") ? ` ${m.mes.slice(2, 4)}` : ""}</text>
                <rect x={ESQ + banda * i} y={0} width={banda} height={H} fill="transparent" onMouseEnter={() => setSobre(i)} onClick={() => setSobre(i)} />
              </g>
            );
          })}
        </svg>
        {triat && (
          <div className="desp-pista" style={sobre < files.length / 2 ? { left: `${((ESQ + banda * (sobre + 1)) / W) * 100}%` } : { right: `${((W - ESQ - banda * sobre) / W) * 100}%` }}>
            <strong>{nomMes(triat.mes, { month: "long", year: "numeric" })}</strong>
            {origens.map(o => <span key={o.clau}><i className={"s-" + o.clau} />{o.nom}<b>{eur(triat[o.clau])}</b></span>)}
            <span className="suma">Total<b>{eur(triat.total)}</b></span>
          </div>
        )}
      </div>
    </figure>
  );
}
