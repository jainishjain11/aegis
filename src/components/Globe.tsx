import { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import type { SatState, Vec3 } from '../types';
import { EARTH_RADIUS_KM, RISK_COLORS } from '../lib/risk';
import { orbitTrail } from '../lib/orbit';

export interface FocusRequest { point: Vec3; range: number; nonce: number; }
export interface Overlays { saa: boolean; inner: boolean; outer: boolean; }

interface Props {
  states: SatState[];
  visibleIds: Set<string>;
  selected: SatState | null;
  time: Date;
  overlays: Overlays;
  focus: FocusRequest | null;
  onSelect: (id: string | null) => void;
  spin: boolean;
  active: boolean;
}

const SPIN_RATE = Cesium.Math.toRadians(2); // degrees per second: one turn every 3 minutes

const toCartesian = (p: Vec3) => new Cesium.Cartesian3(p.x * 1000, p.y * 1000, p.z * 1000);

function beltEntity(innerL: number, outerL: number, color: Cesium.Color): Cesium.Entity.ConstructorOptions {
  const radii = (l: number) => new Cesium.Cartesian3(l * EARTH_RADIUS_KM * 1000, l * EARTH_RADIUS_KM * 1000, l * EARTH_RADIUS_KM * 1000);
  return {
    position: Cesium.Cartesian3.ZERO,
    ellipsoid: {
      radii: radii(outerL),
      innerRadii: radii(innerL),
      minimumCone: Cesium.Math.toRadians(60),
      maximumCone: Cesium.Math.toRadians(120),
      material: color.withAlpha(0.08),
      outline: true,
      outlineColor: color.withAlpha(0.25),
    },
  };
}

export default function Globe({ states, visibleIds, selected, time, overlays, focus, onSelect, spin, active }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const pointsRef = useRef<Cesium.PointPrimitiveCollection | null>(null);
  const byId = useRef(new Map<string, Cesium.PointPrimitive>());
  const trailRef = useRef<Cesium.Entity | null>(null);
  const overlayRef = useRef<Record<keyof Overlays, Cesium.Entity> | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;
  const spinRef = useRef(spin);
  spinRef.current = spin;
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const token = (import.meta.env.VITE_CESIUM_ION_TOKEN ?? '').trim();
    const viewer = new Cesium.Viewer(host.current!, {
      // bundled imagery: renders with no token and no network
      baseLayer: Cesium.ImageryLayer.fromProviderAsync(
        Cesium.TileMapServiceImageryProvider.fromUrl(Cesium.buildModuleUrl('Assets/Textures/NaturalEarthII')),
        {},
      ),
      animation: false, timeline: false, geocoder: false, baseLayerPicker: false, homeButton: false,
      sceneModePicker: false, navigationHelpButton: false, fullscreenButton: false, infoBox: false, selectionIndicator: false,
    });
    viewerRef.current = viewer;
    viewer.camera.setView({ destination: Cesium.Cartesian3.fromDegrees(-30, 5, 32000000) });

    if (token && token !== 'your_token_here') {
      Cesium.Ion.defaultAccessToken = token;
      Cesium.createWorldImageryAsync()
        .then((provider) => { if (!viewer.isDestroyed()) viewer.imageryLayers.addImageryProvider(provider); })
        .catch(() => setNotice('Cesium Ion token rejected. Using bundled Natural Earth imagery.'));
    }

    const points = viewer.scene.primitives.add(new Cesium.PointPrimitiveCollection()) as Cesium.PointPrimitiveCollection;
    pointsRef.current = points;

    trailRef.current = viewer.entities.add({
      polyline: {
        positions: [],
        width: 2,
        arcType: Cesium.ArcType.NONE,
        material: new Cesium.PolylineDashMaterialProperty({ color: Cesium.Color.CYAN, dashLength: 8 }),
      },
    });

    overlayRef.current = {
      saa: viewer.entities.add({
        rectangle: {
          coordinates: Cesium.Rectangle.fromDegrees(-90, -50, 40, -5),
          height: 400000,
          material: Cesium.Color.RED.withAlpha(0.25),
          outline: true,
          outlineColor: Cesium.Color.RED,
        },
      }),
      inner: viewer.entities.add(beltEntity(1.2, 3, Cesium.Color.ORANGE)),
      outer: viewer.entities.add(beltEntity(3, 10, Cesium.Color.MEDIUMPURPLE)),
    };

    const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
    handler.setInputAction((e: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      // drillPick so translucent overlays do not swallow clicks on satellites
      const hit = viewer.scene.drillPick(e.position, 8).find((p) => typeof p.id === 'string');
      select.current(hit ? (hit.id as string) : null);
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

    // Orbit the camera westward about the polar axis so the Earth appears to turn eastward.
    // Satellites and overlays stay fixed to the globe. Holding the mouse or touch pauses it.
    let dragging = false;
    let last = performance.now();
    const down = () => { dragging = true; };
    const up = () => { dragging = false; };
    const canvas = viewer.scene.canvas;
    canvas.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    const removeSpin = viewer.scene.preRender.addEventListener(() => {
      const t = performance.now();
      const dt = Math.min((t - last) / 1000, 0.1); // no jump after a background tab
      last = t;
      if (spinRef.current && !dragging) viewer.camera.rotate(Cesium.Cartesian3.UNIT_Z, SPIN_RATE * dt);
    });

    const map = byId.current;
    return () => {
      removeSpin();
      canvas.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      handler.destroy();
      viewer.destroy();
      viewerRef.current = null;
      map.clear();
    };
  }, []);

  useEffect(() => {
    const points = pointsRef.current;
    if (!points || !viewerRef.current) return;
    const seen = new Set<string>();
    for (const s of states) {
      const id = s.sat.id;
      seen.add(id);
      let p = byId.current.get(id);
      if (!p) {
        p = points.add({ id });
        byId.current.set(id, p!);
      }
      const isSelected = selected?.sat.id === id;
      p!.position = toCartesian(s.ecf);
      p!.color = Cesium.Color.fromCssColorString(RISK_COLORS[s.risk.level]);
      p!.pixelSize = isSelected ? 13 : 6;
      p!.outlineColor = Cesium.Color.WHITE;
      p!.outlineWidth = isSelected ? 2 : 0;
      p!.show = isSelected || visibleIds.has(id);
    }
    byId.current.forEach((p, id) => {
      if (!seen.has(id)) { points.remove(p); byId.current.delete(id); }
    });
  }, [states, visibleIds, selected]);

  useEffect(() => {
    if (viewerRef.current) viewerRef.current.useDefaultRenderLoop = active;
  }, [active]);

  const selectedSat = selected?.sat;
  const minute = Math.floor(time.getTime() / 10000);
  useEffect(() => {
    const trail = trailRef.current;
    if (!trail?.polyline) return;
    const positions = selectedSat ? orbitTrail(selectedSat, new Date(minute * 10000)).map(toCartesian) : [];
    trail.polyline.positions = new Cesium.ConstantProperty(positions);
  }, [selectedSat, minute]);

  useEffect(() => {
    const o = overlayRef.current;
    if (!o) return;
    o.saa.show = overlays.saa;
    o.inner.show = overlays.inner;
    o.outer.show = overlays.outer;
  }, [overlays]);

  useEffect(() => {
    if (!focus || !viewerRef.current) return;
    viewerRef.current.camera.flyToBoundingSphere(new Cesium.BoundingSphere(toCartesian(focus.point), 1000), {
      offset: new Cesium.HeadingPitchRange(0, -Cesium.Math.PI_OVER_TWO, focus.range),
      duration: 1.5,
    });
  }, [focus]);

  return (
    <>
      <div ref={host} className="absolute inset-0" />
      {notice && <div className="glass absolute left-1/2 top-24 z-10 -translate-x-1/2 px-3 py-1 text-xs text-amber-300">{notice}</div>}
    </>
  );
}
