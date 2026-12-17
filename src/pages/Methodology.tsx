const SECTIONS: [string, string[]][] = [
  ['SGP4 propagation', ['satellite.js applies SGP4/SDP4 to each two-line element set.', 'ECI position → geodetic latitude, longitude, altitude (via Greenwich sidereal time); Earth-fixed coordinates drive the globe.', 'Accuracy degrades as element sets age.']],
  ['Van Allen L-shell', ['L = r / cos²(magnetic latitude), r in Earth radii, centred dipole (pole 80.8° N, 72.7° W).', 'Inner belt 1.2 ≤ L ≤ 3: +0.8. Outer belt 3 < L ≤ 10: +0.6.']],
  ['South Atlantic Anomaly', ['Box: latitude −50° to −5°, longitude −90° to +40°: +0.4.', 'This is a simplification of the real, altitude-dependent region.']],
  ['Vulnerability score', ['Altitude: LEO (<2,000 km) +0.1, MEO (2,000–35,000 km) +0.4, GEO (>35,000 km) +0.3.', 'Total = (altitude + belt + SAA) × Kp multiplier, capped at 1.0.', 'Multiplier: Kp ≥5 2.5×, ≥4 2.0×, ≥3 1.5×, else 1.0×.', 'Levels: Low <0.35, Moderate <0.6, High <0.85, Critical ≥0.85.', 'An educational heuristic, not a validated radiation model.']],
  ['Conjunctions', ['Pairwise 3D distance at the current timestamp; pairs under 50 km are flagged.', 'No look-ahead or covariance.']],
  ['Data sources', ['NOAA SWPC: Kp, 3-day Kp forecast, real-time solar wind and magnetic field.', 'CelesTrak active-satellite TLEs; offline fallback of 15 element sets from SatNOGS DB (15–16 Dec 2026).', 'Imagery: Natural Earth (bundled), or Cesium Ion with your token.', 'No NASA data feed is connected.']],
];

export default function Methodology() {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {SECTIONS.map(([title, items]) => (
        <section key={title} className="glass p-4">
          <h2 className="text-sm font-semibold text-cyan-300">{title}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-300">{items.map((i) => <li key={i}>{i}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
