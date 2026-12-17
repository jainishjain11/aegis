import type { SatState } from '../types';

export function riskFactors(s: SatState): string[] {
  const r = s.risk;
  return [
    `${s.orbit} +${r.altitude.toFixed(1)}`,
    ...(r.beltName === 'None' ? [] : [`${r.beltName} belt +${r.belt.toFixed(1)}`]),
    ...(r.inSaa ? [`SAA +${r.saa.toFixed(1)}`] : []),
    ...(r.multiplier > 1 ? [`Kp ×${r.multiplier.toFixed(1)}`] : []),
  ];
}

const cell = (v: string | number) => {
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = `'${s}`; // names come from a feed: block spreadsheet formulas
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(states: SatState[], time: Date, kp: number): string {
  const head = ['Time (UTC)', 'Kp', 'NORAD ID', 'Name', 'Orbit', 'Latitude', 'Longitude', 'Altitude (km)', 'Score', 'Risk level', 'L-shell', 'Risk factors'];
  const rows = states.map((s) => [time.toISOString(), kp, s.sat.id, s.sat.name, s.orbit, +s.lat.toFixed(3), +s.lon.toFixed(3), Math.round(s.alt), s.risk.total, s.risk.level, +s.risk.lShell.toFixed(2), riskFactors(s).join('; ')]);
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}

export function downloadCsv(states: SatState[], time: Date, kp: number) {
  const url = URL.createObjectURL(new Blob(['\ufeff', toCsv(states, time, kp)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `aegis-orbital-risk-${time.toISOString().slice(0, 16).replace(/:/g, '')}Z.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
