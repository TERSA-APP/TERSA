import { useEffect, useRef, useState } from 'react';

/**
 * Barres groupées en SVG (1 ou 2 séries), axe unique, grille discrète,
 * infobulle au toucher, légende si plusieurs séries, tableau accessible.
 * data: [{ label, values: [n, ...] }]  series: [{ name, color }]
 */
export default function BarChart({ data, series, format = (v) => String(v), height = 190, title }) {
  const box = useRef(null);
  const [w, setW] = useState(320);
  const [sel, setSel] = useState(null);
  const [table, setTable] = useState(false);

  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.floor(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const max = Math.max(1, ...data.flatMap((d) => d.values));
  const nice = niceMax(max);
  const padL = 46, padB = 26, padT = 10;
  const iw = w - padL - 4, ih = height - padB - padT;
  const gw = iw / data.length;
  const n = series.length;
  const bw = Math.max(6, Math.min(26, (gw - 10) / n - 2));
  const y = (v) => padT + ih - (v / nice) * ih;
  const ticks = [0, nice / 2, nice];

  return (
    <div className="col" style={{ gap: 8 }}>
      {n > 1 && (
        <div className="row wrap" style={{ gap: 14 }}>
          {series.map((s) => <span key={s.name} className="row small" style={{ gap: 6 }}><span style={{ width: 12, height: 12, borderRadius: 3, background: s.color }} />{s.name}</span>)}
        </div>
      )}
      <div ref={box} style={{ position: 'relative', width: '100%' }}>
        <svg width={w} height={height} role="img" aria-label={title} style={{ display: 'block', overflow: 'visible' }}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={w - 4} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth="1" />
              <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{short(t)}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const gx = padL + i * gw;
            const start = gx + (gw - (n * bw + (n - 1) * 2)) / 2;
            return (
              <g key={d.label}>
                {sel === i && <rect x={gx + 2} y={padT} width={gw - 4} height={ih} rx="6" fill="var(--soft)" />}
                {d.values.map((v, k) => {
                  const h = Math.max(v > 0 ? 2 : 0, padT + ih - y(v));
                  const x = start + k * (bw + 2);
                  const top = padT + ih - h;
                  const r = Math.min(4, bw / 2, h);
                  return <path key={k} d={`M${x},${padT + ih} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${padT + ih} Z`} fill={series[k].color} />;
                })}
                <text x={gx + gw / 2} y={height - 8} textAnchor="middle" fontSize="11" fill={sel === i ? 'var(--ink)' : 'var(--muted)'} fontWeight={sel === i ? 700 : 400}>{d.label}</text>
                <rect x={gx} y={0} width={gw} height={height} fill="transparent" style={{ cursor: 'pointer' }}
                  onClick={() => setSel(sel === i ? null : i)} onMouseEnter={() => setSel(i)} onMouseLeave={() => setSel(null)} />
              </g>
            );
          })}
          <line x1={padL} x2={w - 4} y1={padT + ih} y2={padT + ih} stroke="var(--line)" strokeWidth="1" />
        </svg>
        {sel !== null && (
          <div role="status" style={{ position: 'absolute', top: -6, left: Math.min(Math.max(0, padL + sel * gw + gw / 2 - 80), w - 160), width: 160, background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12, padding: '8px 10px', boxShadow: '0 6px 18px rgba(0,0,0,.12)', pointerEvents: 'none', fontSize: 13 }}>
            <p className="strong" style={{ marginBottom: 4 }}>{data[sel].full || data[sel].label}</p>
            {series.map((s, k) => (
              <p key={s.name} className="row between" style={{ gap: 8 }}><span className="row" style={{ gap: 6 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: s.color }} />{s.name}</span><span className="strong">{format(data[sel].values[k])}</span></p>
            ))}
          </div>
        )}
      </div>
      <button className="link" style={{ alignSelf: 'flex-start', padding: 0 }} onClick={() => setTable((v) => !v)} aria-expanded={table}>{table ? 'Masquer le tableau' : 'Voir en tableau'}</button>
      {table && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr><th style={th}>Mois</th>{series.map((s) => <th key={s.name} style={{ ...th, textAlign: 'right' }}>{s.name}</th>)}</tr></thead>
            <tbody>{data.map((d) => <tr key={d.label}><td style={td}>{d.full || d.label}</td>{d.values.map((v, k) => <td key={k} style={{ ...td, textAlign: 'right' }}>{format(v)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const th = { textAlign: 'left', padding: '6px 4px', borderBottom: '1px solid var(--line)', color: 'var(--muted)', fontWeight: 600 };
const td = { padding: '6px 4px', borderBottom: '1px solid var(--line-soft)', whiteSpace: 'nowrap' };

function niceMax(v) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
function short(v) {
  if (v >= 1e6) return (v / 1e6).toString().replace('.', ',') + ' M';
  if (v >= 1e3) return (v / 1e3).toString().replace('.', ',') + ' k';
  return String(Math.round(v * 10) / 10).replace('.', ',');
}
