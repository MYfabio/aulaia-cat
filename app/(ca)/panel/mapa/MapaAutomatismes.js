"use client";

import { useState } from "react";
import { ALT, AMPLE, COLUMNES, NODES, NODE_H, NODE_W, PROCESSOS, TIPUS, ruta } from "../../../../lib/mapa-automatismes.mjs";
import "./mapa.css";

const perId = Object.fromEntries(NODES.map(n => [n.id, n]));
const totes = [...new Map(PROCESSOS.flatMap(p => p.passos).map(([a, b]) => [`${a}>${b}`, [a, b]])).values()];

export default function MapaAutomatismes() {
  const [triat, setTriat] = useState(PROCESSOS[0].id);
  const proces = PROCESSOS.find(p => p.id === triat);
  const encesos = new Set(proces.passos.flatMap(([a, b]) => [a, b]));

  return (
    <div className="mapa">
      <div className="mapa-processos" role="group" aria-label="Processos">
        {PROCESSOS.map(p => (
          <button key={p.id} type="button" aria-pressed={p.id === triat} onClick={() => setTriat(p.id)}>{p.nom}</button>
        ))}
      </div>

      <div className="mapa-tauler" tabIndex={0} role="region" aria-label={`Recorregut del procés ${proces.nom}. Els passos també surten escrits a sota.`}>
        <div className="mapa-llenc" style={{ width: AMPLE, height: ALT }}>
          {COLUMNES.map(([nom, x]) => <div key={nom} className="mapa-columna" style={{ left: x }}>{nom}</div>)}
          <svg width={AMPLE} height={ALT} aria-hidden="true">
            <defs>
              <marker id="mapa-fletxa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" /></marker>
            </defs>
            {totes.map(([a, b]) => <path key={a + b} className="fons" d={ruta(perId[a], perId[b]).d} />)}
            {proces.passos.map(([a, b]) => <path key={triat + a + b} className="ences" d={ruta(perId[a], perId[b]).d} markerEnd="url(#mapa-fletxa)" />)}
          </svg>
          {NODES.map(n => (
            <div key={n.id} className={`mapa-node t-${n.tipus}${encesos.has(n.id) ? " ences" : ""}`} style={{ left: n.x, top: n.y, width: NODE_W, height: NODE_H }}>
              <strong>{n.nom}</strong><span>{n.text}</span>
            </div>
          ))}
          {proces.passos.map(([a, b], i) => {
            const r = ruta(perId[a], perId[b]);
            return <b key={i} className="mapa-numero" style={{ left: r.mx, top: r.my }} aria-hidden="true">{i + 1}</b>;
          })}
        </div>
      </div>
      <p className="mapa-llegenda">{Object.entries(TIPUS).map(([k, nom]) => <span key={k}><i className={`t-${k}`} />{nom}</span>)}</p>

      <section className="mapa-detall" aria-live="polite">
        <div>
          <h2>{proces.nom}</h2>
          <p>{proces.text}</p>
          <p className="mapa-estat">{proces.estat}</p>
        </div>
        <ol>
          {proces.passos.map(([a, b, que, detall], i) => (
            <li key={i}><strong>{que}</strong><span>{perId[a].nom} → {perId[b].nom}{detall ? `. ${detall}.` : ""}</span></li>
          ))}
        </ol>
      </section>
    </div>
  );
}
