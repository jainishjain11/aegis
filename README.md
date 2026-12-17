# AEGIS-Orbital

See which satellites are exposed to radiation and space weather, now and over the next 72 hours.

![Version](https://img.shields.io/badge/version-3.0.1-06b6d4)
![React](https://img.shields.io/badge/React-18.3.1-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6.3-3178c6)
![Cesium](https://img.shields.io/badge/Cesium-1.127.0-6cad37)
![Vite](https://img.shields.io/badge/Vite-5.4.21-646cff)
![Node](https://img.shields.io/badge/Node-%3E%3D18.18-339933)

## What it does

AEGIS-Orbital propagates up to 250 active Earth-orbiting satellites in the browser using `satellite.js` (SGP4/SDP4) and CelesTrak two-line element sets (TLEs). At each timestamp, it evaluates each satellite's orbital altitude class, centred-dipole L-shell (Van Allen belts), and South Atlantic Anomaly (SAA) exposure, scales that exposure by the live or forecast NOAA SWPC planetary `Kp` index, and screens all pairs for instantaneous conjunctions under 50 km.

## Features

### Overview (`#/`)
- **Mission Control KPIs:** Displays active satellite count and TLE source, current `Kp` index and source label (`live`, `forecast`, `simulated`, or `fallback`), High + Critical asset count, and active conjunction pairs within 50 km.
- **Quick navigation:** Direct launch button to the 3D globe and cards linking to Space Weather, Risk Analytics, and AI Copilot.

### 3D Tracker (`#/tracker`)
- **Interactive Cesium Globe:** Renders satellites color-coded by risk level (`Low`, `Moderate`, `High`, `Critical`) over bundled Natural Earth II imagery (or Cesium Ion World Imagery when configured).
- **Continuous Earth Rotation:** Rotates at 2°/s, pauses automatically while dragging or zoomed onto a target, and includes a Pause/Rotate toggle.
- **Overlays & Orbit Trails:** Toggleable South Atlantic Anomaly bounding box and illustrative Inner/Outer Van Allen belt shells, plus a 90-minute orbit trail for the selected satellite.
- **Filtering & Inspector:** Filter by name/NORAD ID, orbit class (`LEO`, `MEO`, `GEO`), risk level, or constellation (`ISS`, `Starlink`, `GPS`, `GOES`, `NOAA`, `Other`). Clicking a satellite opens its factor breakdown, orbital telemetry, and raw TLE.
- **Time-Travel Scrubber & Conjunction Panel:** Scrub from `-24 h` to `+72 h` against the `Kp` forecast, inspect close pairs (`< 50 km`), and export filtered results to CSV.

### Space Weather (`#/weather`)
- **Live SWPC Telemetry:** Shows Planetary `Kp`, solar wind speed (`km/s`), proton density (`/cm³`), and IMF `Bz` (`nT`), clearly labeled as `NOAA SWPC` or `fallback / unavailable`.
- **Geomagnetic Storm Scale:** Visual `G0`–`G5` indicator derived from the current `Kp`.
- **72-Hour Kp Forecast:** Interactive bar chart and 3-hour window table showing UTC start time, `Kp`, `G`-scale level, and the resulting risk multiplier, alongside impact notes for radiation belts, the SAA, and LEO drag.

### Analytics (`#/analytics`)
- **Sortable Risk Table:** Search, filter by orbit or risk level, and sort by NORAD ID, name, orbit, altitude, score, or risk level, with active risk factors listed per row.
- **Conjunction Proximity Table:** Lists all pairs within `50 km` with separation distance, relative speed (`km/s`), and classification (`Co-orbiting / docked` vs. `Close approach`).
- **Deep Links & Export:** Jump from any satellite or conjunction pair straight to the 3D globe, or export the filtered table as a CSV report.

### AI Copilot (`#/copilot` & Tracker drawer)
- **Built-in Offline Analyst:** Rule-based assistant that summarizes high-risk assets, finds satellites in the SAA, and runs storm simulations (e.g., `Simulate G4 storm Kp=8`).
- **Bring-Your-Own-Key LLM Mode:** Optional Anthropic or OpenAI-compatible client-side integration (API key is kept in page memory only).
- **Methodology Tab:** Built-in reference summarizing the SGP4 propagation, L-shell, SAA, risk scoring, conjunction screening, and data sources.

## How the risk score works

Risk is computed per satellite at the active timestamp in `src/lib/risk.ts`:

$$\text{total} = \min\Big(1,\ (\text{altitude} + \text{belt} + \text{saa}) \times \text{kpMultiplier}\Big)$$

rounded to 3 decimal places.

### Factors and weights

| Factor | Condition | Weight |
| :--- | :--- | :---: |
| **Altitude (`orbitClass`)** | `LEO` (`alt < 2,000 km`) | `+0.1` |
| | `MEO` (`2,000 km <= alt <= 35,000 km`) | `+0.4` |
| | `GEO` (`alt > 35,000 km`) | `+0.3` |
| **Van Allen Belt (`beltName`)** | `Inner` (`1.2 <= L <= 3`) | `+0.8` |
| | `Outer` (`3 < L <= 10`) | `+0.6` |
| | `None` (outside `1.2–10`) | `+0.0` |
| **South Atlantic Anomaly (`inSaa`)** | Inside SAA box | `+0.4` |
| | Outside SAA box | `+0.0` |

### L-shell and SAA formulas
- **Centred-dipole geomagnetic north pole:** `80.8° N, 72.7° W`
- **L-shell:**

$$L = \frac{r}{\max(\cos^2(\lambda_m),\ 10^{-6})}, \quad r = \frac{6371 + \text{alt}_{\text{km}}}{6371}$$

  where $\lambda_m$ is magnetic latitude.
- **SAA bounds:** `-50° <= lat <= -5°` and `-90° <= lon <= 40°`

### Kp multipliers & risk thresholds

| Planetary `Kp` | Multiplier |
| :--- | :---: |
| `Kp >= 5` | `2.5×` |
| `Kp >= 4` | `2.0×` |
| `Kp >= 3` | `1.5×` |
| `Kp < 3` | `1.0×` |

| Score range | Risk level | Color |
| :--- | :--- | :--- |
| `< 0.35` | `Low` | `#22c55e` |
| `0.35` to `< 0.60` | `Moderate` | `#eab308` |
| `0.60` to `< 0.85` | `High` | `#f97316` |
| `>= 0.85` | `Critical` | `#ef4444` |

## Data flow

```mermaid
flowchart LR
  CT["CelesTrak active TLEs"] -->|"2 h localStorage cache"| TLE["tle.ts (250-sat mix)"]
  FB["SatNOGS 15-TLE fallback"] -->|"if offline"| TLE
  TLE --> ORB["orbit.ts (satellite.js SGP4/SDP4)"]

  NOAA_KP["NOAA SWPC Kp & 3-day forecast"] --> SW["spaceWeather.ts"]
  NOAA_SW["NOAA SWPC rtsw_wind_1m & rtsw_mag_1m"] --> SW
  SW_FB["Synthetic fallback weather"] -->|"if unreachable"| SW

  ORB --> RISK["risk.ts (L-shell, SAA, Kp)"]
  SW --> RISK
  ORB --> CONJ["conjunction.ts (< 50 km pairs)"]

  RISK --> UI["Overview · 3D Tracker · Weather · Analytics · Copilot"]
  CONJ --> UI
  SW --> UI
```

## Quick start

Requires **Node.js `>= 18.18`** (declared in `package.json`).

```powershell
npm install
Copy-Item .env.example .env   # optional: add VITE_CESIUM_ION_TOKEN for Ion imagery
npm run dev                   # starts Vite dev server at http://localhost:5173
```

*(On macOS/Linux, use `cp .env.example .env`.)*

Verification and production build commands:

```powershell
npm run typecheck   # tsc --noEmit
npm run build       # builds production bundle into dist/
npm run preview     # previews the dist/ bundle locally
```

## Project structure

```text
├── index.html                  # App entry HTML and page title
├── package.json                # Dependencies, scripts, Node engine, and package overrides
├── vercel.json                 # Vercel SPA/build configuration
├── vite.config.ts              # Vite + React + vite-plugin-cesium config
└── src/
    ├── App.tsx                 # Top-level state, polling, routing, and layout
    ├── index.css               # Tailwind layers and glass HUD styles
    ├── types.ts                # Shared TypeScript interfaces
    ├── data/fallbackTles.ts    # 15 offline SatNOGS DB TLEs (epoch 15–16 Dec 2026)
    ├── components/
    │   ├── Globe.tsx           # Cesium 3D globe, overlays, rotation, and picking
    │   ├── TopBar.tsx          # Tracker HUD bar with live stats and actions
    │   ├── Sidebar.tsx         # Constellation/risk filters and overlay toggles
    │   ├── Inspector.tsx       # Selected satellite risk breakdown and TLE view
    │   ├── ConjunctionPanel.tsx# Close-approach alert list (< 50 km)
    │   ├── Scrubber.tsx        # -24 h to +72 h time-travel and Kp sim bar
    │   ├── Copilot.tsx         # Rule-based + optional BYOK LLM analyst UI
    │   ├── Navbar.tsx          # Top navigation bar across the 5 routes
    │   └── Starfield.tsx       # Background starfield for non-globe pages
    ├── lib/
    │   ├── tle.ts              # CelesTrak fetch, 2 h cache, and balanced 250-sat mix
    │   ├── orbit.ts            # SGP4/SDP4 propagation and 90-minute orbit trails
    │   ├── risk.ts             # Altitude, L-shell, SAA, and Kp risk scoring
    │   ├── conjunction.ts      # Pairwise 3D distance screening (< 50 km)
    │   ├── spaceWeather.ts     # NOAA SWPC fetchers and synthetic fallback
    │   ├── copilot.ts          # Local rule engine and Anthropic/OpenAI fetchers
    │   ├── report.ts           # Risk factor labels and CSV export
    │   └── router.ts           # Hash-based router (#/, #/tracker, etc.)
    └── pages/
        ├── Overview.tsx        # Mission Control landing page
        ├── Weather.tsx         # Space weather cards, G-scale, and 72 h forecast
        ├── Analytics.tsx       # Sortable risk table and conjunction table
        └── Methodology.tsx     # In-app formula and data-source documentation
```

## Data sources and offline fallback

- **TLEs:** Fetched from CelesTrak's `active` group and cached in `localStorage` (`svm.tle.v1`) for 2 hours to respect rate limits. Because the feed is ordered by catalog number, `selectSatellites` picks a balanced 250-satellite mix (up to 10 ISS, 110 Starlink, 32 GPS, 10 GOES, 10 NOAA, and remaining `Other`). Newly cataloged objects (`100000+`, since July 2026) are not published in TLE format. If CelesTrak is unreachable and no cache exists, the app falls back to 15 real element sets from SatNOGS DB (epoch 15–16 Dec 2026).
- **Space Weather:** Fetched from NOAA SWPC (`planetary_k_index_1m.json`, `rtsw_wind_1m.json`, `rtsw_mag_1m.json`, and `noaa-planetary-k-index-forecast.json`). If NOAA is unreachable, the app falls back to `Kp = 2.33`, `windSpeed = 420 km/s`, `bz = null`, `density = null`, and a synthetic 3-hour `Kp` forecast, labeled as fallback in the UI.
- **Imagery:** Uses Cesium's bundled Natural Earth II tiles offline. If `VITE_CESIUM_ION_TOKEN` is set in `.env`, Cesium Ion World Imagery is layered on top.
- **No NASA feed:** No NASA data feed is connected to this application.

## Deploying to Vercel

1. Import the repository into Vercel (`vercel.json` is included).
2. *(Optional)* Add `VITE_CESIUM_ION_TOKEN` in Vercel Project Settings if you want Cesium Ion imagery. Because `VITE_*` variables are embedded into the client bundle, restrict the token to your deployment domain in Cesium Ion.

## Troubleshooting

- **`@zip.js/zip.js` "Missing specifier" (`lib/zip-no-worker.js`) or duplicate `@cesium/engine` errors:**
  `package.json` pins `@cesium/engine` (`15.0.0`), `@cesium/widgets` (`11.0.0`), and `@zip.js/zip.js` (`2.7.73`) via `overrides`. If you hit this error after pulling or editing dependencies, delete `node_modules` and `package-lock.json`, then run `npm install`:
  ```powershell
  Remove-Item -Recurse -Force node_modules, package-lock.json
  npm install
  ```
- **Cesium Ion imagery notice:** If `VITE_CESIUM_ION_TOKEN` is invalid or rejected, the globe displays a notice and continues rendering with bundled Natural Earth II imagery.
- **CelesTrak unavailable:** Repeated rapid refreshes can be throttled by CelesTrak; the 2-hour `localStorage` cache or SatNOGS fallback keeps the app functional.

## Limitations

- **Educational heuristic:** The vulnerability score is a simplified educational heuristic, not a validated radiation model. L-shell uses a centred dipole, the SAA is a fixed lat/lon rectangle, belt shells on the globe are illustrative, and atmospheric LEO drag is not included in the numeric score.
- **Conjunction alerts:** Pairwise `< 50 km` screening is instantaneous and TLE-based with no look-ahead propagation or covariance—position errors can be several kilometers, so it must not be used for operational or manoeuvre decisions.
- **Synthetic fallback forecast:** When NOAA SWPC is unreachable, the 72-hour `Kp` forecast is a repeating synthetic pattern, not a real space weather prediction.
- **Copilot API keys:** Any LLM API key you enter stays in page memory and is sent directly from your browser to the provider you select. Do not deploy publicly with a shared key.
