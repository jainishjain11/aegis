import { Download, Globe2 } from 'lucide-react';
import { useState } from 'react';
import type { Conjunction, OrbitClass, RiskLevel, SatState } from '../types';
import { RISK_COLORS } from '../lib/risk';
import { downloadCsv, riskFactors } from '../lib/report';

interface Props { states: SatState[]; conjunctions: Conjunction[]; time: Date; kp: number; onView: (id: string) => void; onViewPair: (c: Conjunction) => void; }

type SortKey = 'id' | 'name' | 'orbit' | 'alt' | 'score' | 'level';
const COLUMNS: [SortKey, string][] = [['id', 'NORAD ID'], ['name', 'Name'], ['orbit', 'Orbit'], ['alt', 'Altitude (km)'], ['score', 'Score'], ['level', 'Risk level']];
const LEVEL: Record<RiskLevel, number> = { Low: 0, Moderate: 1, High: 2, Critical: 3 };
const ORBIT: Record<OrbitClass, number> = { LEO: 0, MEO: 1, GEO: 2 };
const value = (s: SatState, k: SortKey): string | number =>
  ({ id: Number(s.sat.id), name: s.sat.name, orbit: ORBIT[s.orbit], alt: s.alt, score: s.risk.total, level: LEVEL[s.risk.level] })[k];

export default function Analytics({ states, conjunctions, time, kp, onView, onViewPair }: Props) {
  const [text, setText] = useState('');
  const [orbit, setOrbit] = useState('All');
  const [level, setLevel] = useState('All');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'score', dir: -1 });
  const q = text.trim().toLowerCase();
  const rows = states
    .filter((s) => (orbit === 'All' || s.orbit === orbit) && (level === 'All' || s.risk.level === level) && (!q || s.sat.name.toLowerCase().includes(q) || s.sat.id.includes(q)))
    .sort((a, b) => {
      const x = value(a, sort.key);
      const y = value(b, sort.key);
      return (typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y)) * sort.dir || a.sat.name.localeCompare(b.sat.name);
    });
  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold">Conjunction &amp; Risk Analytics</h1>
        <span className="font-mono text-xs text-slate-400">{time.toISOString().slice(0, 19).replace('T', ' ')} UTC · Kp {kp.toFixed(2)}</span>
        <button className="btn" onClick={() => downloadCsv(rows, time, kp)}><Download size={12} /> Export CSV ({rows.length})</button>
      </div>
      <section className="glass p-4">
        <div className="mb-3 flex flex-wrap gap-2">
          <input className="field !w-60" placeholder="Search name or NORAD ID" value={text} onChange={(e) => setText(e.target.value)} />
          <select className="field !w-32" aria-label="Orbit" value={orbit} onChange={(e) => setOrbit(e.target.value)}>{['All', 'LEO', 'MEO', 'GEO'].map((o) => <option key={o} value={o}>{o === 'All' ? 'All orbits' : o}</option>)}</select>
          <select className="field !w-32" aria-label="Risk level" value={level} onChange={(e) => setLevel(e.target.value)}>{['All', 'Low', 'Moderate', 'High', 'Critical'].map((o) => <option key={o} value={o}>{o === 'All' ? 'All risks' : o}</option>)}</select>
        </div>
        <div className="max-h-[55vh] overflow-auto">
          <table className="data">
            <thead>
              <tr>
                {COLUMNS.map(([key, label]) => (
                  <th key={key} aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                    <button onClick={() => setSort({ key, dir: sort.key === key ? (sort.dir === 1 ? -1 : 1) : 1 })}>{label}{sort.key === key ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}</button>
                  </th>
                ))}
                <th>Active risk factors</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.sat.id}>
                  <td>{s.sat.id}</td><td>{s.sat.name}</td><td>{s.orbit}</td><td>{Math.round(s.alt).toLocaleString()}</td><td>{s.risk.total.toFixed(2)}</td>
                  <td style={{ color: RISK_COLORS[s.risk.level] }}>{s.risk.level}</td>
                  <td className="text-slate-400">{riskFactors(s).join(' · ')}</td>
                  <td><button className="btn" onClick={() => onView(s.sat.id)}><Globe2 size={12} /> View on 3D Globe</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="p-3 text-xs text-slate-400">No satellites match these filters.</p>}
        </div>
      </section>
      <section className="glass p-4">
        <h2 className="mb-2 text-sm font-semibold text-amber-300">Conjunction Proximity Alerts (&lt; 50 km): {conjunctions.length}</h2>
        <div className="max-h-72 overflow-auto">
          <table className="data">
            <thead><tr><th>Object A</th><th>Object B</th><th>Distance (km)</th><th>Relative speed (km/s)</th><th>Type</th><th /></tr></thead>
            <tbody>
              {conjunctions.map((c) => (
                <tr key={`${c.a.sat.id}-${c.b.sat.id}`}>
                  <td>{c.a.sat.name}</td><td>{c.b.sat.name}</td><td>{c.distance.toFixed(2)}</td><td>{c.relSpeed.toFixed(2)}</td>
                  <td>{c.coOrbiting ? 'Co-orbiting / docked' : 'Close approach'}</td>
                  <td><button className="btn" onClick={() => onViewPair(c)}><Globe2 size={12} /> View on 3D Globe</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!conjunctions.length && <p className="p-3 text-xs text-slate-400">No close pairs at this timestamp.</p>}
        </div>
        <p className="mt-2 text-[10px] text-slate-500">Instantaneous TLE-based screening only; position errors can be several km. Not for manoeuvre decisions.</p>
      </section>
    </div>
  );
}
