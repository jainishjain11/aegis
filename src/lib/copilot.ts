import type { Conjunction, SatState, SpaceWeather } from '../types';
import { assessRisk, kpMultiplier } from './risk';

export interface Snapshot {
  states: SatState[];
  conjunctions: Conjunction[];
  weather: SpaceWeather;
  kp: number;
  time: Date;
  simKp: number | null;
}

export interface Reply { text: string; simKp?: number | null; selectId?: string; }

const list = (s: SatState[], n = 12) =>
  s.slice(0, n).map((x) => `• ${x.sat.name} — ${x.risk.total.toFixed(2)} ${x.risk.level}, ${x.orbit}, ${Math.round(x.alt)} km`).join('\n') +
  (s.length > n ? `\n…and ${s.length - n} more` : '');

const elevated = (s: SatState) => s.risk.level === 'High' || s.risk.level === 'Critical';
const byRisk = (a: SatState, b: SatState) => b.risk.total - a.risk.total;

export function answer(query: string, snap: Snapshot): Reply {
  const q = query.toLowerCase();
  const { states, conjunctions, kp, weather } = snap;

  if (/\b(reset|clear|stop|end|cancel)\b.*\b(sim|storm)|back to live/.test(q))
    return { text: 'Simulation cleared. Using live/forecast Kp again.', simKp: null };

  const g = q.match(/\bg([1-5])\b/);
  const k = q.match(/\bkp\s*(?:=|of|to)?\s*(\d(?:\.\d+)?)/);
  if (/simulat|what if|storm/.test(q) && (g || k)) {
    const sim = Math.min(9, k ? Number(k[1]) : Number(g![1]) + 4);
    const after = states.map((s) => ({ ...s, risk: assessRisk(s.lat, s.lon, s.alt, sim) }));
    const before = states.filter(elevated).length;
    const worst = after.filter(elevated).sort(byRisk);
    return {
      simKp: sim,
      text: `Simulating Kp ${sim} (multiplier ${kpMultiplier(sim)}x). High/Critical: ${before} → ${worst.length} of ${states.length}.\n${list(worst, 8)}\nSay "clear simulation" to return.`,
    };
  }

  if (/\bsaa\b|south atlantic/.test(q)) {
    const inside = states.filter((s) => s.risk.inSaa).sort(byRisk);
    return { text: inside.length ? `${inside.length} satellite(s) in the SAA at ${snap.time.toISOString().slice(0, 16)}Z:\n${list(inside, 20)}` : 'No tracked satellite is in the SAA at this time.' };
  }

  if (/high.?risk|critical|at risk|summar/.test(q)) {
    const hot = states.filter(elevated).sort(byRisk);
    const count = (l: string) => states.filter((s) => s.risk.level === l).length;
    return { text: `Kp ${kp.toFixed(2)}. Critical ${count('Critical')}, High ${count('High')}, Moderate ${count('Moderate')}, Low ${count('Low')}.\n${hot.length ? list(hot) : 'No High or Critical assets.'}` };
  }

  if (/conjunction|collision|close approach/.test(q)) {
    if (!conjunctions.length) return { text: 'No pairs within 50 km at this timestamp.' };
    return { text: conjunctions.slice(0, 10).map((c) => `• ${c.a.sat.name} ↔ ${c.b.sat.name}: ${c.distance.toFixed(1)} km, ${c.relSpeed.toFixed(2)} km/s${c.coOrbiting ? ' (co-orbiting)' : ''}`).join('\n') };
  }

  if (/weather|solar wind|\bkp\b|forecast/.test(q)) {
    const t = snap.time.getTime();
    const ahead = weather.forecast.filter((s) => s.time >= t && s.time <= t + 72 * 3600000);
    const peak = ahead.reduce((m, s) => (s.kp > m.kp ? s : m), { time: t, kp });
    return { text: `Kp ${kp.toFixed(2)}, solar wind ${Math.round(weather.windSpeed)} km/s. Peak Kp in the next 72 h: ${peak.kp.toFixed(2)} at ${new Date(peak.time).toISOString().slice(0, 16)}Z.${weather.live.forecast ? '' : ' (Fallback forecast: NOAA unavailable.)'}` };
  }

  const orbit = q.match(/\b(leo|meo|geo)\b/);
  if (orbit) {
    const sel = states.filter((s) => s.orbit === orbit[1].toUpperCase()).sort(byRisk);
    return { text: `${sel.length} ${orbit[1].toUpperCase()} satellites:\n${list(sel)}` };
  }

  const clean = q.replace(/[?.!]/g, '');
  const hit =
    states.find((s) => clean.includes(s.sat.name.toLowerCase())) ??
    states.find((s) => clean.split(/\s+/).some((w) => w.length >= 3 && s.sat.name.toLowerCase().split(/[\s()]+/)[0] === w));
  if (hit) {
    const r = hit.risk;
    return { selectId: hit.sat.id, text: `${hit.sat.name}: ${r.total.toFixed(2)} ${r.level}. Lat ${hit.lat.toFixed(1)}, lon ${hit.lon.toFixed(1)}, ${Math.round(hit.alt)} km. L=${r.lShell.toFixed(2)}, belt: ${r.beltName}, SAA: ${r.inSaa ? 'yes' : 'no'}.` };
  }

  return { text: 'Try: "Which satellites are in the SAA?", "Summarize high-risk assets", "Simulate G4 storm Kp=8", "Any conjunctions?", "Space weather forecast", "Where is ISS?"' };
}

export type Provider = 'anthropic' | 'openai';
export interface LlmConfig { provider: Provider; key: string; model: string; baseUrl: string; }

export async function askLlm(cfg: LlmConfig, question: string, snap: Snapshot): Promise<string> {
  const context = JSON.stringify({
    time: snap.time.toISOString(), kp: snap.kp, simulated: snap.simKp !== null, solarWindKms: snap.weather.windSpeed,
    satellites: [...snap.states].sort(byRisk).map((s) => [s.sat.name, s.orbit, Math.round(s.alt), +s.lat.toFixed(1), +s.lon.toFixed(1), s.risk.total, s.risk.inSaa ? 1 : 0]),
    satelliteColumns: ['name', 'orbit', 'altKm', 'lat', 'lon', 'risk0to1', 'inSAA'],
    conjunctions: snap.conjunctions.slice(0, 20).map((c) => [c.a.sat.name, c.b.sat.name, +c.distance.toFixed(1)]),
  });
  const system = `You are a satellite operations analyst. Answer briefly using only this application state. Risk scores are a heuristic model, not operational guidance.\n${context}`;
  const anthropic = cfg.provider === 'anthropic';
  const res = await fetch(anthropic ? 'https://api.anthropic.com/v1/messages' : `${cfg.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: anthropic
      ? { 'content-type': 'application/json', 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }
      : { 'content-type': 'application/json', authorization: `Bearer ${cfg.key}` },
    body: JSON.stringify(
      anthropic
        ? { model: cfg.model, max_tokens: 1024, system, messages: [{ role: 'user', content: question }] }
        : { model: cfg.model, messages: [{ role: 'system', content: system }, { role: 'user', content: question }] },
    ),
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const text = anthropic
    ? data.content?.filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('\n')
    : data.choices?.[0]?.message?.content;
  return text || 'The model returned no text.';
}
