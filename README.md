# Satellite Vulnerability Mapper 2026

## Quick start (Node 18+)

    npm install
    cp .env.example .env      # optional: add a Cesium Ion token
    npm run dev               # http://localhost:5173

`npm run build` makes a production bundle; `npm run typecheck` runs TypeScript.

## v2
- Glass HUD with fallbacks for reduced transparency and motion.
- The Earth rotates continuously (2°/s); it pauses while you drag or after a zoom, and there is a pause button.
- Vite floor raised to 5.4.21 (security fixes); Node 18.18+ declared.

## Data
- **TLEs:** CelesTrak `active` group, cached 2 h (CelesTrak blocks repeated downloads).
  Offline fallback: 15 real element sets from SatNOGS DB, epoch 15-16 Dec 2026.
- **Selection:** the file is ordered by catalog number, so a literal first 250 would contain no Starlink.
  The app takes a mix: ISS, Starlink, GPS, GOES, NOAA, then others.
- **TLE limit:** since July 2026, newly cataloged objects (100000+) are not published in TLE format.
- **Space weather:** NOAA SWPC. Wind speed comes from `rtsw_wind_1m.json`; `rtsw_mag_1m.json` only has the magnetic field.
  If NOAA is unreachable the UI labels values as fallback; that forecast is synthetic.

## Model limits
The risk score is a simple educational heuristic (Low < 0.35, Moderate < 0.6, High < 0.85, else Critical).
L-shell uses a centred dipole; belt shells on the globe are illustrative. Conjunctions are an instantaneous
TLE-based screen and must not be used for operational decisions.

## Copilot keys
A key you enter stays in page memory and is sent only to the provider you pick. Do not deploy this publicly with a shared key.
