import { Pause, Play } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import Globe, { type FocusRequest, type Overlays } from './components/Globe';
import TopBar from './components/TopBar';
import Sidebar, { type Filters } from './components/Sidebar';
import Inspector from './components/Inspector';
import ConjunctionPanel from './components/ConjunctionPanel';
import Scrubber from './components/Scrubber';
import Copilot from './components/Copilot';
import { FALLBACK_TLES } from './data/fallbackTles';
import { loadTles } from './lib/tle';
import { buildSatellites, computeState } from './lib/orbit';
import { findConjunctions } from './lib/conjunction';
import { fallbackWeather, kpAt, loadSpaceWeather } from './lib/spaceWeather';
import type { Conjunction, SatState, Satellite } from './types';

export default function App() {
  const [satellites, setSatellites] = useState<Satellite[]>(() => buildSatellites(FALLBACK_TLES));
  const [source, setSource] = useState('fallback (loading live…)');
  const [weather, setWeather] = useState(fallbackWeather);
  const [now, setNow] = useState(Date.now);
  const [offset, setOffset] = useState(0);
  const [simKp, setSimKp] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>({ text: '', orbit: 'All', risk: 'All', constellation: 'All' });
  const [overlays, setOverlays] = useState<Overlays>({ saa: true, inner: false, outer: false });
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const [spin, setSpin] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [pausedByZoom, setPausedByZoom] = useState(false);
  const [showAlerts, setShowAlerts] = useState(true);
  const [showCopilot, setShowCopilot] = useState(false);

  useEffect(() => {
    let alive = true;
    void loadTles().then((r) => {
      if (!alive) return;
      setSatellites(buildSatellites(r.tles));
      setSource(r.source);
    });
    const refresh = () => void loadSpaceWeather().then((w) => { if (alive) setWeather(w); });
    refresh();
    const clock = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(refresh, 5 * 60 * 1000);
    return () => { alive = false; clearInterval(clock); clearInterval(poll); };
  }, []);

  const time = useMemo(() => new Date(now + offset * 3600000), [now, offset]);
  const kp = simKp ?? kpAt(weather, time.getTime(), offset);
  const states = useMemo(
    () => satellites.map((s) => computeState(s, time, kp)).filter((s): s is SatState => s !== null),
    [satellites, time, kp],
  );
  const conjunctions = useMemo(() => findConjunctions(states), [states]);
  const results = useMemo(() => {
    const text = filters.text.trim().toLowerCase();
    return states
      .filter((s) =>
        (filters.orbit === 'All' || s.orbit === filters.orbit) &&
        (filters.risk === 'All' || s.risk.level === filters.risk) &&
        (filters.constellation === 'All' || s.sat.constellation === filters.constellation) &&
        (!text || s.sat.name.toLowerCase().includes(text) || s.sat.id.includes(text)))
      .sort((a, b) => b.risk.total - a.risk.total || a.sat.name.localeCompare(b.sat.name));
  }, [states, filters]);
  const visibleIds = useMemo(() => new Set(results.map((s) => s.sat.id)), [results]);
  const selected = states.find((s) => s.sat.id === selectedId) ?? null;

  // a spinning camera would drift off a zoom target, so zooming pauses rotation
  const zoom = (point: SatState['ecf'], range: number) => {
    if (spin) { setSpin(false); setPausedByZoom(true); }
    setFocus({ point, range, nonce: Date.now() });
  };
  const deselect = () => {
    setSelectedId(null);
    if (pausedByZoom) { setSpin(true); setPausedByZoom(false); }
  };
  const pick = (id: string) => {
    setSelectedId(id);
    setShowCopilot(false);
    const s = states.find((x) => x.sat.id === id);
    if (s) zoom(s.ecf, 6000000);
  };
  const zoomPair = (c: Conjunction) => {
    setSelectedId(c.a.sat.id);
    zoom({ x: (c.a.ecf.x + c.b.ecf.x) / 2, y: (c.a.ecf.y + c.b.ecf.y) / 2, z: (c.a.ecf.z + c.b.ecf.z) / 2 }, 500000);
  };

  return (
    <main className="relative h-full w-full">
      <Globe states={states} visibleIds={visibleIds} selected={selected} time={time} overlays={overlays} focus={focus} onSelect={(id) => (id ? setSelectedId(id) : deselect())} spin={spin} />
      <TopBar
        kp={kp} kpLabel={simKp !== null ? 'simulated' : offset !== 0 ? 'forecast' : weather.live.kp ? 'live' : 'fallback'}
        wind={weather.windSpeed} windLive={weather.live.wind} bz={weather.bz}
        active={states.length} highRisk={states.filter((s) => s.risk.level === 'High' || s.risk.level === 'Critical').length}
        conjunctions={conjunctions.length} source={source}
        onCopilot={() => setShowCopilot((v) => !v)} onConjunctions={() => setShowAlerts((v) => !v)}
      />
      <button
        className="glass absolute bottom-32 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 px-3 py-1.5 text-xs hover:text-cyan-300"
        onClick={() => { setSpin(!spin); setPausedByZoom(false); }}
        aria-pressed={spin}
      >
        {spin ? <Pause size={12} /> : <Play size={12} />} {spin ? 'Pause rotation' : 'Rotate Earth'}
      </button>
      <Sidebar filters={filters} setFilters={setFilters} overlays={overlays} setOverlays={setOverlays} results={results} selectedId={selectedId} onPick={pick} />
      {showAlerts && <ConjunctionPanel items={conjunctions} onZoom={zoomPair} onClose={() => setShowAlerts(false)} />}
      {selected && !showCopilot && <Inspector state={selected} onClose={deselect} onFocus={() => zoom(selected.ecf, 3000000)} />}
      <Copilot hidden={!showCopilot} snapshot={{ states, conjunctions, weather, kp, time, simKp }} onClose={() => setShowCopilot(false)} onSim={setSimKp} onSelect={setSelectedId} />
      <Scrubber offset={offset} setOffset={setOffset} time={time} kp={kp} forecast={weather.forecast} now={now} live={weather.live.forecast} simKp={simKp} onClearSim={() => setSimKp(null)} />
    </main>
  );
}
