import React, { useCallback, useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { feature as topojsonFeature } from 'topojson-client';

type Coord = [number, number]; // [lon, lat]

interface PolygonGeom {
    outer: Coord[];
    inners: Coord[][];
}

interface GeoBounds {
    minLon: number;
    maxLon: number;
    minLat: number;
    maxLat: number;
}

interface ParsedZone {
    name: string;
    polygons: PolygonGeom[];
    coords: Coord[];
    bbox: GeoBounds;
    spanDeg: number;
}

interface ViewportProjection {
    vx0: number;
    vx1: number;
    vy0: number;
    vy1: number;
    width: number;
    height: number;
    bbox: GeoBounds;
    toPx: (lon: number, lat: number) => [number, number];
}

interface MultiRingPoly {
    outers: Coord[][];
    inners: Coord[][];
}

interface VectorGeography {
    waterPolys: MultiRingPoly[];
    islandPolys: MultiRingPoly[];
    coastlines: Coord[][];
}

interface ShotPoint {
    x: number;
    y: number;
}

interface OverpassElement {
    type: 'way' | 'relation' | 'node';
    id?: number;
    tags?: Record<string, string>;
    geometry?: Array<{ lon: number; lat: number }>;
    members?: Array<{
        type: string;
        role?: string;
        geometry?: Array<{ lon: number; lat: number }>;
    }>;
}

interface RegionalLabel {
    name: string;
    lon: number;
    lat: number;
    angle: number;
    type: 'water' | 'land';
}

interface TopoGeometry {
    type: string;
    coordinates?: unknown;
    geometries?: TopoGeometry[];
}

interface TopoFeature {
    properties?: Record<string, unknown>;
    geometry?: {
        type: 'Polygon' | 'MultiPolygon';
        coordinates: Coord[][] | Coord[][][];
    };
}

interface TopoFeatureCollection {
    features: TopoFeature[];
}

interface TopoTopology {
    type: 'Topology';
    objects: Record<string, TopoGeometry>;
}


type RenderStyle =
    | 'clean_vector'
    | 'clean_vector_grid'
    | 'dark_vector'
    | 'esri_aerial'
    | 'transparent';

type CropMode = 'rect' | 'polygon' | 'bounds';
type ActiveTab = 'vector' | 'cutter';
type LabelMode = 'yes' | 'no';
type AspectRatioPreset = 'auto' | '16:9-1080' | '16:9-1440' | '4:3' | '1:1';
type PolyRatioMode = 'center' | 'expand_poly';

const REGIONAL_SCALE_THRESHOLD_DEG = 1.1;

const REGIONAL_LABELS: RegionalLabel[] = [
    { name: 'St Lawrence River', lon: -70.72, lat: 47.03, angle: -28, type: 'water' },
    { name: 'St Lawrence River', lon: -70.66, lat: 46.96, angle: -28, type: 'water' },
    { name: "Île d'Orléans", lon: -70.96, lat: 46.92, angle: -25, type: 'land' },
    { name: 'Gulf of St. Lawrence', lon: -62.8, lat: 47.6, angle: 0, type: 'water' },
    { name: 'Prince Edward Island', lon: -63.2, lat: 46.35, angle: 0, type: 'land' },
    { name: 'Northumberland Strait', lon: -63.8, lat: 46.05, angle: -20, type: 'water' },
    { name: 'Chaleur Bay', lon: -65.3, lat: 47.95, angle: -10, type: 'water' },
    { name: 'Magdalen Islands', lon: -61.8, lat: 47.4, angle: 0, type: 'land' },
];

const DEFAULT_KML = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <Placemark id="00A8E44819432F30E86E">
    <name>Map 1, Stage 1</name>
    <Polygon>
      <outerBoundaryIs>
        <LinearRing>
          <coordinates>
            -71.0916185979266,46.79978824491154,0 -70.2417345161829,46.79510762342641,0 -70.24604919185909,47.2748536449926,0 -71.09739824466335,47.2769140104519,0 -71.0916185979266,46.79978824491154,0
          </coordinates>
        </LinearRing>
      </outerBoundaryIs>
    </Polygon>
  </Placemark>
  <Placemark id="09E1604914432F3419D4">
    <name>Map 1, Stage 4</name>
    <Polygon>
      <outerBoundaryIs>
        <LinearRing>
          <coordinates>
            -65.45958534335614,48.5405534158737,0 -65.45958534335614,45.59058690647466,0 -60.80492954210462,45.59058690647466,0 -60.80492954210462,48.5405534158737,0 -65.45958534335614,48.5405534158737,0
          </coordinates>
        </LinearRing>
      </outerBoundaryIs>
    </Polygon>
  </Placemark>
</Document>
</kml>`;

function sanitizeKmlString(raw: string): string {
    let cleaned = raw.replace(/<\?earth[\s\S]*?\?>/gi, '').trim();
    const kmlClose = cleaned.lastIndexOf('</kml>');
    if (kmlClose !== -1) {
        cleaned = cleaned.slice(0, kmlClose + 6);
    }
    if (!cleaned.includes('<kml')) {
        cleaned = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document>${cleaned}</Document></kml>`;
    }
    return cleaned;
}

function parseCoords(coordStr: string | null | undefined): Coord[] {
    if (!coordStr) return [];
    const coords: Coord[] = [];
    for (const token of coordStr.trim().split(/\s+/)) {
        const parts = token.split(',');
        if (parts.length < 2) continue;
        const lon = Number(parts[0]);
        const lat = Number(parts[1]);
        if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
        if (lon < -180 || lon > 180 || lat < -90 || lat > 90) continue;
        coords.push([lon, lat]);
    }
    return coords;
}

function normalizeRing(ring: Coord[]): Coord[] {
    const clean = ring.filter(([lon, lat]) => Number.isFinite(lon) && Number.isFinite(lat));
    if (clean.length < 3) return [];
    const first = clean[0];
    const last = clean[clean.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) clean.push([...first] as Coord);
    const distinct = new Set(clean.slice(0, -1).map(([lon, lat]) => `${lon},${lat}`));
    return distinct.size >= 3 ? clean : [];
}

function getRingArea(ring: Coord[]): number {
    let area = 0;
    for (let i = 0; i < ring.length - 1; i++) {
        area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
    }
    return Math.abs(area / 2);
}

function escapeXml(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/\"/g, '&quot;').replace(/'/g, '&apos;');
}

function ringToKml(ring: Coord[]): string {
    return normalizeRing(ring).map(([lon, lat]) => `${lon},${lat},0`).join(' ');
}

function computeCoordsBounds(coords: Coord[]): GeoBounds {
    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;

    coords.forEach(([lon, lat]) => {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
    });

    return { minLon, maxLon, minLat, maxLat };
}

function getElementsByLocalName(parent: Document | Element, localName: string): Element[] {
    const namespaced = Array.from(parent.getElementsByTagNameNS('*', localName));
    return namespaced.length ? namespaced : Array.from(parent.getElementsByTagName(localName));
}

function parseKmlString(rawText: string): ParsedZone[] {
    const cleaned = sanitizeKmlString(rawText);
    if (!cleaned) return [];
    const parser = new DOMParser();
    const xml = parser.parseFromString(cleaned, 'text/xml');
    if (xml.querySelector('parsererror')) return [];

    const placemarks = getElementsByLocalName(xml, 'Placemark');
    const parsed: ParsedZone[] = [];

    placemarks.forEach((pm, i) => {
        const nameEl = getElementsByLocalName(pm, 'name')[0];
        const baseName = nameEl?.textContent?.trim() || `Zone ${i + 1}`;
        const polys = getElementsByLocalName(pm, 'Polygon');

        polys.forEach((poly, pIdx) => {
            const outerEl = getElementsByLocalName(poly, 'outerBoundaryIs')[0];
            const outerCoords = outerEl
                ? parseCoords(getElementsByLocalName(outerEl, 'coordinates')[0]?.textContent)
                : [];
            const outerRing = normalizeRing(outerCoords);
            if (outerRing.length < 4 || getRingArea(outerRing) < 1e-12) return;

            const innerEls = getElementsByLocalName(poly, 'innerBoundaryIs');
            const inners = innerEls
                .map((el) => normalizeRing(parseCoords(getElementsByLocalName(el, 'coordinates')[0]?.textContent)))
                .filter((ring) => ring.length >= 4 && getRingArea(ring) >= 1e-12);

            const bbox = computeCoordsBounds(outerRing);
            const spanDeg = Math.max(bbox.maxLon - bbox.minLon, bbox.maxLat - bbox.minLat);

            parsed.push({
                name: polys.length > 1 ? `${baseName} (${pIdx + 1})` : baseName,
                polygons: [{ outer: outerRing, inners }],
                coords: outerRing,
                bbox,
                spanDeg,
            });
        });
    });

    return parsed;
}

function lonToX(lon: number): number {
    return (lon + 180) / 360;
}

function latToY(lat: number): number {
    const rad = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
    return (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2;
}

function xToLon(x: number): number {
    return x * 360 - 180;
}

function yToLat(y: number): number {
    const n = Math.PI - 2 * Math.PI * y;
    return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

function getPresetTargetRatio(preset: AspectRatioPreset): number | null {
    if (preset === '16:9-1080' || preset === '16:9-1440') return 16 / 9;
    if (preset === '4:3') return 4 / 3;
    if (preset === '1:1') return 1;
    return null;
}

function expandRingToRatio(ring: Coord[], targetRatio: number): Coord[] {
    if (ring.length < 3) return ring;
    const mercPts = ring.map(([lon, lat]) => ({ x: lonToX(lon), y: latToY(lat) }));
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    mercPts.forEach((p) => {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
    });

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const w = Math.max(maxX - minX, 1e-9);
    const h = Math.max(maxY - minY, 1e-9);
    const currentRatio = w / h;

    let scaleX = 1;
    let scaleY = 1;
    if (currentRatio < targetRatio) {
        scaleX = (h * targetRatio) / w;
    } else if (currentRatio > targetRatio) {
        scaleY = (w / targetRatio) / h;
    }

    return mercPts.map((p) => [
        xToLon(cx + (p.x - cx) * scaleX),
        yToLat(cy + (p.y - cy) * scaleY),
    ]);
}

function getEffectiveZone(
    zone: ParsedZone,
    aspectPreset: AspectRatioPreset,
    polyRatioMode: PolyRatioMode
): ParsedZone {
    const targetRatio = getPresetTargetRatio(aspectPreset);
    if (targetRatio === null || polyRatioMode !== 'expand_poly') {
        return zone;
    }

    const polygons: PolygonGeom[] = zone.polygons.map((poly) => {
        const transformedOuter = expandRingToRatio(poly.outer, targetRatio);
        const source = poly.outer.map(([lon, lat]) => ({ x: lonToX(lon), y: latToY(lat) }));
        const target = transformedOuter.map(([lon, lat]) => ({ x: lonToX(lon), y: latToY(lat) }));
        const sourceCenter = {
            x: (Math.min(...source.map((p) => p.x)) + Math.max(...source.map((p) => p.x))) / 2,
            y: (Math.min(...source.map((p) => p.y)) + Math.max(...source.map((p) => p.y))) / 2,
        };
        const targetCenter = {
            x: (Math.min(...target.map((p) => p.x)) + Math.max(...target.map((p) => p.x))) / 2,
            y: (Math.min(...target.map((p) => p.y)) + Math.max(...target.map((p) => p.y))) / 2,
        };
        const sx = (Math.max(...target.map((p) => p.x)) - Math.min(...target.map((p) => p.x))) /
            Math.max(Math.max(...source.map((p) => p.x)) - Math.min(...source.map((p) => p.x)), 1e-12);
        const sy = (Math.max(...target.map((p) => p.y)) - Math.min(...target.map((p) => p.y))) /
            Math.max(Math.max(...source.map((p) => p.y)) - Math.min(...source.map((p) => p.y)), 1e-12);
        const transform = (ring: Coord[]) => ring.map(([lon, lat]) => {
            const x = lonToX(lon), y = latToY(lat);
            return [xToLon(targetCenter.x + (x - sourceCenter.x) * sx),
                yToLat(targetCenter.y + (y - sourceCenter.y) * sy)] as Coord;
        });
        return { outer: transformedOuter, inners: poly.inners.map(transform) };
    });

    const outer = polygons[0]?.outer ?? zone.coords;
    const bbox = computeCoordsBounds(outer);
    const spanDeg = Math.max(bbox.maxLon - bbox.minLon, bbox.maxLat - bbox.minLat);

    return {
        ...zone,
        polygons,
        coords: outer,
        bbox,
        spanDeg,
    };
}

function computeViewport(
    zone: ParsedZone,
    padPct: number,
    outWidth: number,
    aspectPreset: AspectRatioPreset
): ViewportProjection {
    const { minLon, maxLon, minLat, maxLat } = zone.bbox;
    const x0 = lonToX(minLon);
    const x1 = lonToX(maxLon);
    const y0 = latToY(maxLat);
    const y1 = latToY(minLat);

    let dx = Math.max(x1 - x0, 1e-6);
    let dy = Math.max(y1 - y0, 1e-6);
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;

    dx *= 1 + (padPct / 100) * 2;
    dy *= 1 + (padPct / 100) * 2;

    let width = outWidth || 1200;
    let height = Math.max(200, Math.round(width * (dy / dx)));

    if (aspectPreset === '16:9-1080') {
        width = 1920;
        height = 1080;
    } else if (aspectPreset === '16:9-1440') {
        width = 2560;
        height = 1440;
    } else if (aspectPreset === '4:3') {
        width = 1600;
        height = 1200;
    } else if (aspectPreset === '1:1') {
        width = 1400;
        height = 1400;
    }

    const maxPixels = 20_000_000;
    if (width * height > maxPixels) {
        const scale = Math.sqrt(maxPixels / (width * height));
        width = Math.max(300, Math.floor(width * scale));
        height = Math.max(200, Math.floor(height * scale));
    }

    const targetRatio = width / height;
    const boxRatio = dx / dy;
    if (boxRatio < targetRatio) {
        dx = dy * targetRatio;
    } else {
        dy = dx / targetRatio;
    }

    const vx0 = cx - dx / 2;
    const vx1 = cx + dx / 2;
    const vy0 = cy - dy / 2;
    const vy1 = cy + dy / 2;

    return {
        vx0,
        vx1,
        vy0,
        vy1,
        width,
        height,
        bbox: {
            minLon: xToLon(vx0),
            maxLon: xToLon(vx1),
            minLat: yToLat(vy1),
            maxLat: yToLat(vy0),
        },
        toPx: (lon: number, lat: number) => [
            ((lonToX(lon) - vx0) / (vx1 - vx0)) * width,
            ((latToY(lat) - vy0) / (vy1 - vy0)) * height,
        ],
    };
}

function drawPolygonRing(
    ctx: CanvasRenderingContext2D,
    ring: Coord[],
    toPx: (lon: number, lat: number) => [number, number]
) {
    if (!ring || ring.length < 3) return;
    ring.forEach((pt, idx) => {
        const [x, y] = toPx(pt[0], pt[1]);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.closePath();
}

function stitchWays(wayGeoms: Array<Array<{ lon: number; lat: number }>>): Coord[][] {
    const segments = wayGeoms
        .map((g) => g.map((pt) => [pt.lon, pt.lat] as Coord))
        .filter((s) => s.length >= 2);
    const rings: Coord[][] = [];
    const used = new Array<boolean>(segments.length).fill(false);

    const distSq = (a: Coord, b: Coord) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
    const EPS = 1e-9;

    for (let i = 0; i < segments.length; i++) {
        if (used[i]) continue;
        used[i] = true;
        const ring: Coord[] = [...segments[i]];

        let extended = true;
        while (extended) {
            extended = false;
            const head = ring[0];
            const tail = ring[ring.length - 1];
            if (distSq(head, tail) < EPS && ring.length > 3) break;

            for (let j = 0; j < segments.length; j++) {
                if (used[j]) continue;
                const seg = segments[j];
                const sHead = seg[0];
                const sTail = seg[seg.length - 1];

                if (distSq(tail, sHead) < EPS) {
                    ring.push(...seg.slice(1));
                    used[j] = true;
                    extended = true;
                } else if (distSq(tail, sTail) < EPS) {
                    ring.push(...[...seg].reverse().slice(1));
                    used[j] = true;
                    extended = true;
                } else if (distSq(head, sTail) < EPS) {
                    ring.unshift(...seg.slice(0, -1));
                    used[j] = true;
                    extended = true;
                } else if (distSq(head, sHead) < EPS) {
                    ring.unshift(...[...seg].reverse().slice(0, -1));
                    used[j] = true;
                    extended = true;
                }
            }
        }
        if (ring.length >= 3) rings.push(ring);
    }

    return rings;
}

function processOverpassElements(elements: OverpassElement[]): VectorGeography {
    const waterPolys: MultiRingPoly[] = [];
    const islandPolys: MultiRingPoly[] = [];
    const coastlines: Coord[][] = [];

    elements.forEach((el) => {
        const tags = el.tags || {};
        const isIsland = tags.place === 'island' || tags.natural === 'land';

        if (el.type === 'way' && el.geometry) {
            const coords: Coord[] = el.geometry.map((pt) => [pt.lon, pt.lat]);
            if (tags.natural === 'coastline') {
                coastlines.push(coords);
            } else if (isIsland) {
                islandPolys.push({ outers: [coords], inners: [] });
            } else {
                waterPolys.push({ outers: [coords], inners: [] });
            }
        } else if (el.type === 'relation' && el.members) {
            const outerGeoms: Array<Array<{ lon: number; lat: number }>> = [];
            const innerGeoms: Array<Array<{ lon: number; lat: number }>> = [];
            el.members.forEach((m) => {
                if (m.type === 'way' && m.geometry) {
                    if (m.role === 'inner') innerGeoms.push(m.geometry);
                    else outerGeoms.push(m.geometry);
                }
            });
            const outers = stitchWays(outerGeoms);
            const inners = stitchWays(innerGeoms);
            if (outers.length > 0) {
                if (isIsland) islandPolys.push({ outers, inners });
                else waterPolys.push({ outers, inners });
            }
        }
    });

    return { waterPolys, islandPolys, coastlines };
}

function hexToRgba(hex: string, alpha: number): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function sanitizeFilename(name: string): string {
    return name.replace(/[^a-z0-9_\-\s]/gi, '_').trim() || 'zone';
}

export const TrueVectorKmlExporter: React.FC = () => {
    const [zones, setZones] = useState<ParsedZone[]>([]);
    const [currentIdx, setCurrentIdx] = useState<number>(0);
    const [activeTab, setActiveTab] = useState<ActiveTab>('vector');

    const [kmlInput, setKmlInput] = useState<string>(DEFAULT_KML);
    const [styleMode, setStyleMode] = useState<RenderStyle>('clean_vector');
    const [cropMode, setCropMode] = useState<CropMode>('rect');
    const [aspectPreset, setAspectPreset] = useState<AspectRatioPreset>('16:9-1080');
    const [polyRatioMode, setPolyRatioMode] = useState<PolyRatioMode>('expand_poly');
    const [paddingInput, setPaddingInput] = useState<number>(12);
    const [strokeColor, setStrokeColor] = useState<string>('#facc15');
    const [strokeWidth, setStrokeWidth] = useState<number>(6);
    const [fillOpacity, setFillOpacity] = useState<number>(0);
    const [outWidth, setOutWidth] = useState<number>(1200);
    const [showLabel, setShowLabel] = useState<boolean>(false);
    const [labelMode, setLabelMode] = useState<LabelMode>('no');

    const [statusText, setStatusText] = useState<string>('Initializing...');
    const [statusVariant, setStatusVariant] = useState<'default' | 'ok' | 'warn'>('default');
    const [engineLabel, setEngineLabel] = useState<string>('Auto');
    const [exportStatus, setExportStatus] = useState<string>('Ready.');
    const [progressPct, setProgressPct] = useState<number>(0);
    const [isBatchExporting, setIsBatchExporting] = useState<boolean>(false);

    // Screenshot cutter state
    const [shotCropMode, setShotCropMode] = useState<CropMode>('polygon');
    const [shotStrokeWidth, setShotStrokeWidth] = useState<number>(3);
    const [hasShotImg, setHasShotImg] = useState<boolean>(false);

    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const vectorCacheRef = useRef(new Map<string, VectorGeography>());
    const rawOverpassCacheRef = useRef(new Map<string, OverpassElement[] | null>());
    // Avoid hammering public Overpass instances after a failed lookup, but retry automatically.
    const overpassFailureUntilRef = useRef(new Map<string, number>());
    const freshwaterGeoRef = useRef<TopoFeatureCollection | null>(null);
    const naturalEarthCacheRef = useRef<TopoFeatureCollection | null>(null);
    const tileCacheRef = useRef(new Map<string, Promise<HTMLImageElement | null>>());
    const shotImgRef = useRef<HTMLImageElement | null>(null);
    const shotPointsRef = useRef<ShotPoint[]>([]);
    const draggingPtRef = useRef<number>(-1);
    const renderSequenceRef = useRef(0);

    const loadTile = useCallback(
        (z: number, x: number, y: number): Promise<HTMLImageElement | null> => {
            const key = `${z}/${y}/${x}`;
            const cached = tileCacheRef.current.get(key);
            if (cached) return cached;

            const promise = new Promise<HTMLImageElement | null>((resolve) => {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.onload = () => resolve(img);
                img.onerror = () => { tileCacheRef.current.delete(key); resolve(null); };
                img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
            });

            tileCacheRef.current.set(key, promise);
            while (tileCacheRef.current.size > 256) {
                const oldest = tileCacheRef.current.keys().next().value;
                if (oldest === undefined || oldest === key) break;
                tileCacheRef.current.delete(oldest);
            }
            return promise;
        },
        []
    );

    const drawEsriSatellite = useCallback(
        async (ctx: CanvasRenderingContext2D, vp: ViewportProjection, isCurrent: () => boolean) => {
            const mercSpanX = vp.vx1 - vp.vx0;
            const targetTiles = vp.width / 256;
            const zoom = Math.max(2, Math.min(17, Math.round(Math.log2(targetTiles / mercSpanX))));
            const numTiles = Math.pow(2, zoom);
            const minTx = Math.floor(vp.vx0 * numTiles);
            const maxTx = Math.floor(vp.vx1 * numTiles);
            const minTy = Math.max(0, Math.floor(vp.vy0 * numTiles));
            const maxTy = Math.min(numTiles - 1, Math.floor(vp.vy1 * numTiles));
            const jobs: Array<Promise<void>> = [];

            for (let tx = minTx; tx <= maxTx; tx++) {
                for (let ty = minTy; ty <= maxTy; ty++) {
                    const wrappedTx = ((tx % numTiles) + numTiles) % numTiles;
                    jobs.push(loadTile(zoom, wrappedTx, ty).then((img) => {
                        if (!img || !isCurrent()) return;
                        const tileX0 = tx / numTiles;
                        const tileY0 = ty / numTiles;
                        const tileSizeMerc = 1 / numTiles;
                        const dx = ((tileX0 - vp.vx0) / (vp.vx1 - vp.vx0)) * vp.width;
                        const dy = ((tileY0 - vp.vy0) / (vp.vy1 - vp.vy0)) * vp.height;
                        const dw = (tileSizeMerc / (vp.vx1 - vp.vx0)) * vp.width;
                        const dh = (tileSizeMerc / (vp.vy1 - vp.vy0)) * vp.height;
                        ctx.drawImage(img, dx, dy, dw + 0.6, dh + 0.6);
                    }));
                }
            }
            await Promise.all(jobs);
        },
        [loadTile]
    );

    const getNaturalEarthLand = useCallback(async (): Promise<TopoFeatureCollection> => {
        if (naturalEarthCacheRef.current) return naturalEarthCacheRef.current;

        setStatusVariant('warn');
        setStatusText('Loading Natural Earth regional vector land/coastline data...');

        const urls = [
            'https://cdn.jsdelivr.net/npm/world-atlas@2/land-10m.json',
            'https://cdn.jsdelivr.net/npm/world-atlas@2/land-50m.json',
        ];

        for (const url of urls) {
            try {
                const resp = await fetch(url);
                if (!resp.ok) continue;
                const topo = (await resp.json()) as TopoTopology;
                const landObj = topo.objects.land;
                if (!landObj) continue;
                // The topology and object are runtime JSON from world-atlas. Cast at
                // this boundary; topojson-client supplies the actual conversion.
                const geo = topojsonFeature(
                    topo as unknown as Parameters<typeof topojsonFeature>[0],
                    landObj as unknown as Parameters<typeof topojsonFeature>[1]
                ) as unknown as TopoFeatureCollection;
                naturalEarthCacheRef.current = geo;
                return geo;
            } catch (err) {
                console.warn('Failed fetching Natural Earth data:', url, err);
            }
        }

        throw new Error('Could not load Natural Earth vector data.');
    }, []);

    const drawNaturalEarthLandmass = useCallback(
        (
            ctx: CanvasRenderingContext2D,
            landGeo: TopoFeatureCollection,
            vp: ViewportProjection
        ) => {
            ctx.beginPath();
            landGeo.features.forEach((feat) => {
                const geom = feat.geometry;
                if (!geom) return;
                const polys: Coord[][][] =
                    geom.type === 'Polygon'
                        ? [geom.coordinates as Coord[][]]
                        : (geom.coordinates as Coord[][][]);

                polys.forEach((polyRings) => {
                    const outer = polyRings[0];
                    if (!outer) return;
                    let fMinLon = 180;
                    let fMaxLon = -180;
                    let fMinLat = 90;
                    let fMaxLat = -90;
                    for (let i = 0; i < outer.length; i++) {
                        const [ln, lt] = outer[i];
                        if (ln < fMinLon) fMinLon = ln;
                        if (ln > fMaxLon) fMaxLon = ln;
                        if (lt < fMinLat) fMinLat = lt;
                        if (lt > fMaxLat) fMaxLat = lt;
                    }
                    if (
                        fMaxLon < vp.bbox.minLon ||
                        fMinLon > vp.bbox.maxLon ||
                        fMaxLat < vp.bbox.minLat ||
                        fMinLat > vp.bbox.maxLat
                    ) {
                        return;
                    }

                    polyRings.forEach((ring) => drawPolygonRing(ctx, ring, vp.toPx));
                });
            });
            ctx.fill('evenodd');
        },
        []
    );

    const drawFreshwaterBodies = useCallback(
        async (
            ctx: CanvasRenderingContext2D,
            vp: ViewportProjection,
            waterColor: string,
            shoreColor: string,
            showVectorLabels: boolean,
            isDark: boolean
        ) => {
            if (!freshwaterGeoRef.current) {
                const lakeUrls = [
                    'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_lakes.geojson',
                    'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_lakes.geojson',
                ];

                for (const url of lakeUrls) {
                    try {
                        const resp = await fetch(url);
                        if (!resp.ok) continue;
                        const parsed = (await resp.json()) as TopoFeatureCollection;
                        if (Array.isArray(parsed.features)) {
                            freshwaterGeoRef.current = parsed;
                            break;
                        }
                    } catch (err) {
                        console.warn('Failed loading Natural Earth lakes GeoJSON:', url, err);
                    }
                }
            }

            const waterGeo = freshwaterGeoRef.current;
            if (!waterGeo) return;

            ctx.save();
            ctx.fillStyle = waterColor;
            ctx.strokeStyle = shoreColor;
            ctx.lineWidth = 1.25;

            waterGeo.features.forEach((feat) => {
                const geom = feat.geometry;
                if (!geom || (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon')) return;

                const polys: Coord[][][] =
                    geom.type === 'Polygon'
                        ? [geom.coordinates as Coord[][]]
                        : (geom.coordinates as Coord[][][]);

                let intersectsViewport = false;
                for (const polyRings of polys) {
                    const outer = polyRings[0];
                    if (!outer || outer.length < 3) continue;
                    let fMinLon = 180;
                    let fMaxLon = -180;
                    let fMinLat = 90;
                    let fMaxLat = -90;
                    for (let i = 0; i < outer.length; i++) {
                        const [ln, lt] = outer[i];
                        if (ln < fMinLon) fMinLon = ln;
                        if (ln > fMaxLon) fMaxLon = ln;
                        if (lt < fMinLat) fMinLat = lt;
                        if (lt > fMaxLat) fMaxLat = lt;
                    }
                    if (
                        fMaxLon >= vp.bbox.minLon &&
                        fMinLon <= vp.bbox.maxLon &&
                        fMaxLat >= vp.bbox.minLat &&
                        fMinLat <= vp.bbox.maxLat
                    ) {
                        intersectsViewport = true;
                        break;
                    }
                }

                if (!intersectsViewport) return;

                ctx.beginPath();
                polys.forEach((polyRings) => {
                    polyRings.forEach((ring) => drawPolygonRing(ctx, ring, vp.toPx));
                });
                ctx.fill('evenodd');
                ctx.stroke();

                if (showVectorLabels && feat.properties) {
                    const rawName =
                        (feat.properties.name as string | undefined) ||
                        (feat.properties.NAME as string | undefined);
                    const outer = polys[0]?.[0];
                    if (rawName && outer && outer.length >= 3) {
                        let sumLon = 0;
                        let sumLat = 0;
                        let count = 0;
                        for (let i = 0; i < outer.length; i++) {
                            const [ln, lt] = outer[i];
                            if (
                                ln >= vp.bbox.minLon &&
                                ln <= vp.bbox.maxLon &&
                                lt >= vp.bbox.minLat &&
                                lt <= vp.bbox.maxLat
                            ) {
                                sumLon += ln;
                                sumLat += lt;
                                count++;
                            }
                        }
                        if (count > 0) {
                            const [px, py] = vp.toPx(sumLon / count, sumLat / count);
                            ctx.save();
                            ctx.font =
                                "italic 600 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
                            ctx.textAlign = 'center';
                            ctx.fillStyle = isDark ? '#7dd3fc' : '#0369a1';
                            ctx.fillText(rawName, px, py);
                            ctx.restore();
                        }
                    }
                }
            });

            ctx.restore();
        },
        []
    );

    const getOverpassLocalElements = useCallback(
        async (bbox: GeoBounds): Promise<OverpassElement[] | null> => {
            const key = `${bbox.minLat.toFixed(2)},${bbox.minLon.toFixed(2)},${bbox.maxLat.toFixed(2)},${bbox.maxLon.toFixed(2)}`;
            const cached = rawOverpassCacheRef.current.get(key);
            if (cached) return cached;
            if (rawOverpassCacheRef.current.has(key)) {
                const retryAt = overpassFailureUntilRef.current.get(key) ?? 0;
                if (Date.now() < retryAt) return null;
                rawOverpassCacheRef.current.delete(key);
            }

            setStatusVariant('warn');
            setStatusText('Fetching high-detail road-free water & island geometry from available Overpass servers...');

            const b = `${bbox.minLat},${bbox.minLon},${bbox.maxLat},${bbox.maxLon}`;
            // Keep the query focused on polygonal water/island features. A short server-side
            // timeout plus a client-side abort prevents one unresponsive mirror from blocking
            // the fallback chain for a minute or more.
            const query = `[out:json][timeout:18][maxsize:268435456];(
                way["natural"="water"](${b});
                relation["natural"="water"](${b});
                way["waterway"="riverbank"](${b});
                relation["waterway"="riverbank"](${b});
                way["natural"="coastline"](${b});
                way["place"="island"](${b});
                relation["place"="island"](${b});
                way["landuse"="reservoir"](${b});
            );out geom;`;

            // Prefer the North American regional mirror for the built-in St. Lawrence
            // example, then use independent global mirrors. The old kumi hostname has
            // moved to private.coffee.
            const endpoints = [
                'https://ovp.dresel.systems/api-na/interpreter',
                'https://overpass.private.coffee/api/interpreter',
                'https://maps.vk.com/osm/tools/overpass/api/interpreter',
                'https://overpass-api.de/api/interpreter',
            ];

            for (const ep of endpoints) {
                const controller = new AbortController();
                const timeoutId = window.setTimeout(() => controller.abort(), 12000);
                try {
                    const resp = await fetch(ep, {
                        method: 'POST',
                        body: 'data=' + encodeURIComponent(query),
                        signal: controller.signal,
                        headers: { Accept: 'application/json' },
                    });
                    if (!resp.ok) {
                        console.warn(`Overpass endpoint returned HTTP ${resp.status}:`, ep);
                        continue;
                    }

                    const data = (await resp.json()) as {
                        elements?: OverpassElement[];
                        remark?: string;
                    };
                    if (data.remark) {
                        console.warn('Overpass query rejected:', ep, data.remark);
                        continue;
                    }
                    if (!Array.isArray(data.elements)) {
                        console.warn('Overpass endpoint returned an unexpected response:', ep);
                        continue;
                    }

                    const elements = data.elements;
                    rawOverpassCacheRef.current.set(key, elements);
                    vectorCacheRef.current.set(key, processOverpassElements(elements));
                    overpassFailureUntilRef.current.delete(key);
                    while (rawOverpassCacheRef.current.size > 24) {
                        const oldest = rawOverpassCacheRef.current.keys().next().value;
                        if (oldest === undefined) break;
                        rawOverpassCacheRef.current.delete(oldest);
                        vectorCacheRef.current.delete(oldest);
                        overpassFailureUntilRef.current.delete(oldest);
                    }
                    return elements;
                } catch (err) {
                    console.warn('Overpass endpoint failed:', ep, err);
                } finally {
                    window.clearTimeout(timeoutId);
                }
            }

            // A failed request is only cached briefly. The previous implementation cached
            // null indefinitely, so one transient timeout permanently downgraded that zone.
            rawOverpassCacheRef.current.set(key, null);
            overpassFailureUntilRef.current.set(key, Date.now() + 45000);
            while (rawOverpassCacheRef.current.size > 24) {
                const oldest = rawOverpassCacheRef.current.keys().next().value;
                if (oldest === undefined) break;
                rawOverpassCacheRef.current.delete(oldest);
                vectorCacheRef.current.delete(oldest);
                overpassFailureUntilRef.current.delete(oldest);
            }
            return null;
        },
        []
    );

    const renderZoneForIndex = useCallback(
        async (idx: number, targetCanvas?: HTMLCanvasElement, backgroundRender = false) => {
            const renderId = backgroundRender ? null : ++renderSequenceRef.current;
            const isStale = () => renderId !== null && renderId !== renderSequenceRef.current;
            const canvas = targetCanvas ?? canvasRef.current;
            if (!canvas || zones.length === 0 || !zones[idx]) return;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            // Choose the data source from the original imported geometry, not the
            // aspect-ratio-expanded render geometry. Expanding the polygon changes
            // its viewport, but must not silently switch a local Overpass zone to
            // the lower-detail regional Natural Earth renderer.
            const sourceZone = zones[idx];
            const isBoundsCrop = cropMode === 'bounds';
            const zone = getEffectiveZone(sourceZone, aspectPreset, polyRatioMode);
            // Bounds mode exports the tight rectangular extent of the polygon
            // without clipping to its outline or adding margin padding.
            const vp = computeViewport(
                zone,
                isBoundsCrop ? 0 : paddingInput,
                outWidth || 1200,
                isBoundsCrop ? 'auto' : aspectPreset
            );

            canvas.width = vp.width;
            canvas.height = vp.height;

            ctx.clearRect(0, 0, vp.width, vp.height);
            ctx.save();

            if (cropMode === 'polygon') {
                ctx.beginPath();
                zone.polygons.forEach((poly) => {
                    drawPolygonRing(ctx, poly.outer, vp.toPx);
                    poly.inners.forEach((ring) => drawPolygonRing(ctx, ring, vp.toPx));
                });
                ctx.clip('evenodd');
            }

            const isRegional = sourceZone.spanDeg >= REGIONAL_SCALE_THRESHOLD_DEG;
            const showVectorLabels = labelMode === 'yes';

            if (styleMode === 'transparent') {
                setEngineLabel('Transparent Vector');
                setStatusVariant('ok');
                setStatusText(`Rendered ${zone.name} (${vp.width} × ${vp.height} px)`);
            } else if (styleMode === 'esri_aerial') {
                setEngineLabel('Esri World Imagery (CORS-Safe Tiles)');
                setStatusVariant('warn');
                setStatusText('Loading Esri aerial tiles...');
                await drawEsriSatellite(ctx, vp, () => !isStale());
                if (isStale()) return;
                setStatusVariant('ok');
                setStatusText(`Rendered ${zone.name} (${vp.width} × ${vp.height} px)`);
            } else {
                const isDark = styleMode === 'dark_vector';
                const landColor = isDark ? '#1e262c' : '#e6f7e8';
                const waterColor = isDark ? '#0f1d2e' : '#9ed7f5';
                const shoreColor = isDark ? '#2c3d4f' : '#7ec4ea';

                if (isRegional) {
                    setEngineLabel('Natural Earth 10m + Lakes Vector (Regional)');
                    ctx.fillStyle = waterColor;
                    ctx.fillRect(0, 0, vp.width, vp.height);

                    try {
                        const landGeo = await getNaturalEarthLand();
                        if (isStale()) return;
                        ctx.fillStyle = landColor;
                        drawNaturalEarthLandmass(ctx, landGeo, vp);
                        await drawFreshwaterBodies(
                            ctx,
                            vp,
                            waterColor,
                            shoreColor,
                            showVectorLabels,
                            isDark
                        );
                        if (isStale()) return;
                        setStatusVariant('ok');
                        setStatusText(`Rendered ${zone.name} (${vp.width} × ${vp.height} px)`);
                    } catch (err) {
                        console.warn('Regional fallback to base fill:', err);
                        setStatusVariant('warn');
                        setStatusText('Regional vector unavailable — showing base water fill');
                    }
                } else {
                    setEngineLabel('Overpass Road-Free Vector (Local)');
                    ctx.fillStyle = landColor;
                    ctx.fillRect(0, 0, vp.width, vp.height);

                    const elements = await getOverpassLocalElements(vp.bbox);
                    if (isStale()) return;
                    if (elements) {
                        const cacheKey = `${vp.bbox.minLat.toFixed(2)},${vp.bbox.minLon.toFixed(2)},${vp.bbox.maxLat.toFixed(2)},${vp.bbox.maxLon.toFixed(2)}`;
                        const geo = vectorCacheRef.current.get(cacheKey) ?? processOverpassElements(elements);

                        ctx.fillStyle = waterColor;
                        ctx.strokeStyle = shoreColor;
                        ctx.lineWidth = 1;

                        geo.waterPolys.forEach((wp) => {
                            ctx.beginPath();
                            wp.outers.forEach((ring) => drawPolygonRing(ctx, ring, vp.toPx));
                            wp.inners.forEach((ring) => drawPolygonRing(ctx, ring, vp.toPx));
                            ctx.fill('evenodd');
                            ctx.stroke();
                        });

                        ctx.fillStyle = landColor;
                        geo.islandPolys.forEach((ip) => {
                            ctx.beginPath();
                            ip.outers.forEach((ring) => drawPolygonRing(ctx, ring, vp.toPx));
                            ip.inners.forEach((ring) => drawPolygonRing(ctx, ring, vp.toPx));
                            ctx.fill('evenodd');
                            ctx.stroke();
                        });

                        if (geo.coastlines.length > 0) {
                            ctx.strokeStyle = shoreColor;
                            ctx.lineWidth = 1.5;
                            geo.coastlines.forEach((line) => {
                                if (line.length < 2) return;
                                ctx.beginPath();
                                line.forEach((pt, i) => {
                                    const [px, py] = vp.toPx(pt[0], pt[1]);
                                    if (i === 0) ctx.moveTo(px, py);
                                    else ctx.lineTo(px, py);
                                });
                                ctx.stroke();
                            });
                        }

                        if (showVectorLabels) {
                            const drawnNames = new Set<string>();
                            ctx.font =
                                "italic 600 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
                            ctx.textAlign = 'center';

                            elements.forEach((el) => {
                                const name = el.tags?.name;
                                if (!name || drawnNames.has(name)) return;
                                const isWater =
                                    el.tags?.natural === 'water' ||
                                    el.tags?.waterway === 'riverbank';
                                const isIsland = el.tags?.place === 'island';
                                if (!isWater && !isIsland) return;

                                let pts: Array<{ lon: number; lat: number }> = [];
                                if (el.geometry) pts = el.geometry;
                                else if (el.members?.[0]?.geometry) {
                                    pts = el.members[0].geometry;
                                }
                                if (pts.length < 3) return;

                                let sumLon = 0;
                                let sumLat = 0;
                                pts.forEach((p) => {
                                    sumLon += p.lon;
                                    sumLat += p.lat;
                                });
                                const cLon = sumLon / pts.length;
                                const cLat = sumLat / pts.length;
                                if (
                                    cLon < vp.bbox.minLon ||
                                    cLon > vp.bbox.maxLon ||
                                    cLat < vp.bbox.minLat ||
                                    cLat > vp.bbox.maxLat
                                ) {
                                    return;
                                }

                                const [px, py] = vp.toPx(cLon, cLat);
                                drawnNames.add(name);
                                ctx.fillStyle = isWater
                                    ? isDark
                                        ? '#7dd3fc'
                                        : '#0369a1'
                                    : isDark
                                    ? '#cbd5e1'
                                    : '#374151';
                                ctx.fillText(name, px, py);
                            });
                            ctx.textAlign = 'left';
                        }

                        setStatusVariant('ok');
                        setStatusText(
                            `Road-Free Vector Ready (${geo.waterPolys.length} waterbodies)`
                        );
                    } else {
                        try {
                            const landGeo = await getNaturalEarthLand();
                            if (isStale()) return;
                            ctx.fillStyle = waterColor;
                            ctx.fillRect(0, 0, vp.width, vp.height);
                            ctx.fillStyle = landColor;
                            drawNaturalEarthLandmass(ctx, landGeo, vp);
                            await drawFreshwaterBodies(
                                ctx,
                                vp,
                                waterColor,
                                shoreColor,
                                showVectorLabels,
                                isDark
                            );
                            setStatusVariant('warn');
                            setStatusText('Overpass busy — fell back to Natural Earth vector');
                        } catch {
                            setStatusVariant('warn');
                            setStatusText('Vector server busy — showing clean landmass');
                        }
                    }
                }

                if (showVectorLabels) {
                    ctx.font =
                        "italic 600 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
                    ctx.textAlign = 'center';
                    REGIONAL_LABELS.forEach((lbl) => {
                        if (
                            lbl.lon < vp.bbox.minLon ||
                            lbl.lon > vp.bbox.maxLon ||
                            lbl.lat < vp.bbox.minLat ||
                            lbl.lat > vp.bbox.maxLat
                        ) {
                            return;
                        }
                        const [px, py] = vp.toPx(lbl.lon, lbl.lat);
                        ctx.save();
                        ctx.translate(px, py);
                        ctx.rotate((lbl.angle * Math.PI) / 180);
                        ctx.fillStyle =
                            lbl.type === 'water'
                                ? isDark
                                    ? '#7dd3fc'
                                    : '#0369a1'
                                : isDark
                                ? '#cbd5e1'
                                : '#374151';
                        ctx.fillText(lbl.name, 0, 0);
                        ctx.restore();
                    });
                    ctx.textAlign = 'left';
                }

                if (styleMode === 'clean_vector_grid') {
                    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
                    ctx.lineWidth = 1;
                    const step = vp.width / 8;
                    for (let gx = step; gx < vp.width; gx += step) {
                        ctx.beginPath();
                        ctx.moveTo(gx, 0);
                        ctx.lineTo(gx, vp.height);
                        ctx.stroke();
                    }
                    for (let gy = step; gy < vp.height; gy += step) {
                        ctx.beginPath();
                        ctx.moveTo(0, gy);
                        ctx.lineTo(vp.width, gy);
                        ctx.stroke();
                    }
                }
            }

            if (isStale()) return;
            ctx.restore();

            const normalizedFillOpacity = (fillOpacity || 0) / 100;
            zone.polygons.forEach((poly) => {
                ctx.beginPath();
                drawPolygonRing(ctx, poly.outer, vp.toPx);
                poly.inners.forEach((ring) => drawPolygonRing(ctx, ring, vp.toPx));

                if (normalizedFillOpacity > 0) {
                    ctx.fillStyle = hexToRgba(strokeColor, normalizedFillOpacity);
                    ctx.fill('evenodd');
                }
                if (strokeWidth > 0) {
                    ctx.strokeStyle = strokeColor;
                    ctx.lineWidth = strokeWidth;
                    ctx.lineJoin = 'round';
                    ctx.stroke();
                }
            });

            if (showLabel) {
                ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
                const textW = ctx.measureText(zone.name).width;
                ctx.fillStyle = 'rgba(18, 21, 26, 0.78)';
                ctx.fillRect(20, 20, textW + 28, 40);
                ctx.fillStyle = '#ffffff';
                ctx.fillText(zone.name, 34, 47);
            }
        },
        [
            zones,
            aspectPreset,
            polyRatioMode,
            paddingInput,
            outWidth,
            cropMode,
            styleMode,
            fillOpacity,
            strokeColor,
            strokeWidth,
            showLabel,
            labelMode,
            drawEsriSatellite,
            getNaturalEarthLand,
            drawNaturalEarthLandmass,
            drawFreshwaterBodies,
            getOverpassLocalElements,
        ]
    );

    const renderShotEditor = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const img = shotImgRef.current;
        if (!img) {
            canvas.width = 900;
            canvas.height = 600;
            ctx.fillStyle = '#14181f';
            ctx.fillRect(0, 0, 900, 600);
            ctx.fillStyle = '#8b949e';
            ctx.font = '15px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(
                'Upload a Google Earth screenshot on the left to align and cut out your polygon.',
                450,
                300
            );
            ctx.textAlign = 'left';
            return;
        }

        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        const pts = shotPointsRef.current;
        if (pts.length >= 3) {
            ctx.save();
            ctx.beginPath();
            pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
            ctx.closePath();
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 3;
            ctx.stroke();

            pts.forEach((p) => {
                ctx.beginPath();
                ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
                ctx.fillStyle = '#facc15';
                ctx.fill();
                ctx.strokeStyle = '#000';
                ctx.lineWidth = 2;
                ctx.stroke();
            });
            ctx.restore();
        }
    }, []);

    const initShotHandles = useCallback(() => {
        const img = shotImgRef.current;
        if (!img || zones.length === 0 || !zones[currentIdx]) return;
        const zone = getEffectiveZone(zones[currentIdx], aspectPreset, polyRatioMode);
        const ring = zone.polygons[0].outer;
        const pts =
            ring.length > 3 &&
            ring[0][0] === ring[ring.length - 1][0] &&
            ring[0][1] === ring[ring.length - 1][1]
                ? ring.slice(0, -1)
                : ring;

        const bounds = computeCoordsBounds(ring);
        const xMin = lonToX(bounds.minLon);
        const xMax = lonToX(bounds.maxLon);
        const yMin = latToY(bounds.maxLat);
        const yMax = latToY(bounds.minLat);

        const marginX = img.width * 0.2;
        const marginY = img.height * 0.2;
        const boxW = img.width * 0.6;
        const boxH = img.height * 0.6;

        shotPointsRef.current = pts.map(([lon, lat]) => ({
            x: marginX + ((lonToX(lon) - xMin) / (xMax - xMin || 1)) * boxW,
            y: marginY + ((latToY(lat) - yMin) / (yMax - yMin || 1)) * boxH,
        }));

        renderShotEditor();
    }, [zones, currentIdx, aspectPreset, polyRatioMode, renderShotEditor]);

    const loadKmlText = useCallback((text: string) => {
        const parsed = parseKmlString(text);
        if (parsed.length === 0) {
            window.alert('No valid Polygon features found in that KML.');
            return;
        }
        setZones(parsed);
        setCurrentIdx(0);
    }, []);

    useEffect(() => {
        loadKmlText(DEFAULT_KML);
        return () => { renderSequenceRef.current += 1; };
    }, [loadKmlText]);

    useEffect(() => {
        if (activeTab === 'vector') {
            void renderZoneForIndex(currentIdx);
        } else {
            renderSequenceRef.current += 1;
            renderShotEditor();
        }
    }, [activeTab, currentIdx, renderZoneForIndex, renderShotEditor]);

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            const canvas = canvasRef.current;
            if (draggingPtRef.current === -1 || activeTab !== 'cutter' || !canvas) return;
            const rect = canvas.getBoundingClientRect();
            const scaleX = canvas.width / rect.width;
            const scaleY = canvas.height / rect.height;
            shotPointsRef.current[draggingPtRef.current] = {
                x: Math.max(0, Math.min(canvas.width, (e.clientX - rect.left) * scaleX)),
                y: Math.max(0, Math.min(canvas.height, (e.clientY - rect.top) * scaleY)),
            };
            renderShotEditor();
        };

        const handleMouseUp = () => {
            draggingPtRef.current = -1;
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [activeTab, renderShotEditor]);

    const handleKmlFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 10 * 1024 * 1024) {
            setStatusVariant('warn');
            setStatusText('KML file is too large (10 MB maximum).');
            e.target.value = '';
            return;
        }
        const reader = new FileReader();
        reader.onerror = () => { setStatusVariant('warn'); setStatusText('Could not read the selected KML file.'); };
        reader.onload = (ev) => {
            const content = typeof ev.target?.result === 'string' ? ev.target.result : '';
            setKmlInput(content);
            loadKmlText(content);
        };
        reader.readAsText(file);
    };

    const handleShotFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/') || file.size > 25 * 1024 * 1024) {
            setStatusVariant('warn');
            setStatusText('Choose an image file smaller than 25 MB.');
            e.target.value = '';
            return;
        }
        const reader = new FileReader();
        reader.onerror = () => { setStatusVariant('warn'); setStatusText('Could not read the selected image.'); };
        reader.onload = (ev) => {
            const src = typeof ev.target?.result === 'string' ? ev.target.result : '';
            if (!src) return;
            const img = new Image();
            img.onload = () => {
                shotImgRef.current = img;
                setHasShotImg(true);
                initShotHandles();
            };
            img.onerror = () => { setStatusVariant('warn'); setStatusText('The selected image could not be decoded.'); };
            img.src = src;
        };
        reader.readAsDataURL(file);
    };

    const handleCopyAdjustedKml = async () => {
        if (zones.length === 0 || !zones[currentIdx]) return;
        const adj = getEffectiveZone(zones[currentIdx], aspectPreset, polyRatioMode);
        const polygonXml = adj.polygons.map((poly) => {
            const innerXml = poly.inners.map((ring) => `
          <innerBoundaryIs><LinearRing><coordinates>${ringToKml(ring)}</coordinates></LinearRing></innerBoundaryIs>`).join('');
            return `<Polygon><outerBoundaryIs><LinearRing><coordinates>${ringToKml(poly.outer)}</coordinates></LinearRing></outerBoundaryIs>${innerXml}</Polygon>`;
        }).join('');
        const geometryXml = adj.polygons.length > 1 ? `<MultiGeometry>${polygonXml}</MultiGeometry>` : polygonXml;
        const kmlOut = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark>
<name>${escapeXml(adj.name)}</name>${geometryXml}
</Placemark></Document></kml>`;
        try {
            await navigator.clipboard.writeText(kmlOut);
            setStatusVariant('ok');
            setStatusText(`Copied ratio-adjusted KML for "${adj.name}" to clipboard.`);
        } catch {
            setStatusVariant('warn');
            setStatusText('Could not access clipboard automatically.');
        }
    };

    const downloadCanvas = (filename: string) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.toBlob((blob) => {
            if (!blob) {
                setStatusVariant('warn');
                setStatusText('PNG export failed: the canvas could not be encoded.');
                return;
            }
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.download = filename;
            link.href = url;
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, 'image/png');
    };

    const handleDownloadSingle = () => {
        if (zones.length === 0 || !zones[currentIdx]) return;
        downloadCanvas(`${sanitizeFilename(zones[currentIdx].name)}.png`);
    };

    const handleDownloadAll = async () => {
        if (zones.length === 0 || isBatchExporting) return;
        setIsBatchExporting(true);
        setProgressPct(0);
        const offCanvas = document.createElement('canvas');
        const usedNames = new Map<string, number>();

        try {
            const zip = new JSZip();
            for (let i = 0; i < zones.length; i++) {
                const zone = zones[i];
                setExportStatus(`Rendering & exporting ${i + 1} of ${zones.length}: ${zone.name}...`);
                await renderZoneForIndex(i, offCanvas, true);
                const blob = await new Promise<Blob | null>((resolve) => offCanvas.toBlob(resolve, 'image/png'));
                if (!blob) throw new Error(`PNG encoding failed for zone "${zone.name}".`);
                const baseName = sanitizeFilename(zone.name);
                const occurrence = (usedNames.get(baseName) ?? 0) + 1;
                usedNames.set(baseName, occurrence);
                const uniqueName = occurrence === 1 ? baseName : `${baseName}_${occurrence}`;
                zip.file(`${uniqueName}_${i + 1}.png`, blob);
                setProgressPct(Math.round(((i + 1) / zones.length) * 100));
            }

            setExportStatus('Compressing ZIP archive...');
            const zipBlob = await zip.generateAsync({ type: 'blob' });
            const url = URL.createObjectURL(zipBlob);
            const link = document.createElement('a');
            link.download = 'kml_polygon_zones.zip';
            link.href = url;
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
            setExportStatus(`Done! Exported all ${zones.length} zones to kml_polygon_zones.zip.`);
        } catch (err) {
            setExportStatus(`Batch error: ${err instanceof Error ? err.message : 'Failed to export ZIP'}`);
        } finally {
            setIsBatchExporting(false);
        }
    };

    const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (activeTab !== 'cutter' || !shotImgRef.current || !canvas) return;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const mx = (e.clientX - rect.left) * scaleX;
        const my = (e.clientY - rect.top) * scaleY;

        draggingPtRef.current = shotPointsRef.current.findIndex(
            (p) => Math.hypot(p.x - mx, p.y - my) < 20 * scaleX
        );
    };

    const handleDownloadShot = () => {
        const img = shotImgRef.current;
        const pts = shotPointsRef.current;
        if (!img || pts.length < 3) return;

        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        pts.forEach((p) => {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
        });

        minX = Math.max(0, Math.min(img.width, minX));
        maxX = Math.max(0, Math.min(img.width, maxX));
        minY = Math.max(0, Math.min(img.height, minY));
        maxY = Math.max(0, Math.min(img.height, maxY));
        if (maxX - minX < 2 || maxY - minY < 2) {
            setStatusVariant('warn');
            setStatusText('The crop area is too small or outside the image.');
            return;
        }
        const w = Math.round(maxX - minX);
        const h = Math.round(maxY - minY);
        if (w * h > 20_000_000) {
            setStatusVariant('warn');
            setStatusText('The crop is too large to export safely.');
            return;
        }
        const out = document.createElement('canvas');
        out.width = w;
        out.height = h;
        const octx = out.getContext('2d');
        if (!octx) return;

        if (shotCropMode === 'polygon') {
            octx.beginPath();
            pts.forEach((p, i) => {
                const px = p.x - minX;
                const py = p.y - minY;
                if (i === 0) octx.moveTo(px, py);
                else octx.lineTo(px, py);
            });
            octx.closePath();
            octx.clip();
        }

        octx.drawImage(img, minX, minY, w, h, 0, 0, w, h);

        if (shotStrokeWidth > 0 && shotCropMode === 'polygon') {
            octx.beginPath();
            pts.forEach((p, i) => {
                const px = p.x - minX;
                const py = p.y - minY;
                if (i === 0) octx.moveTo(px, py);
                else octx.lineTo(px, py);
            });
            octx.closePath();
            octx.strokeStyle = '#facc15';
            octx.lineWidth = shotStrokeWidth;
            octx.stroke();
        }

        out.toBlob((blob) => {
            if (!blob) {
                setStatusVariant('warn');
                setStatusText('Cutout PNG export failed: the image could not be encoded.');
                return;
            }
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            const zName = zones[currentIdx] ? sanitizeFilename(zones[currentIdx].name) : 'cutout';
            link.download = `${zName}_cutout.png`;
            link.href = url;
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, 'image/png');
    };

    const handlePrevZone = () => {
        if (zones.length === 0) return;
        setCurrentIdx((prev) => (prev - 1 + zones.length) % zones.length);
    };

    const handleNextZone = () => {
        if (zones.length === 0) return;
        setCurrentIdx((prev) => (prev + 1) % zones.length);
    };

    const activeZone = zones[currentIdx] ?? null;

    const badgeStyle: React.CSSProperties = {
        fontSize: '11px',
        padding: '4px 8px',
        borderRadius: '12px',
        backgroundColor:
            statusVariant === 'ok'
                ? '#064e3b'
                : statusVariant === 'warn'
                ? '#451a03'
                : '#1f2937',
        color:
            statusVariant === 'ok'
                ? '#6ee7b7'
                : statusVariant === 'warn'
                ? '#fcd34d'
                : '#93c5fd',
        border:
            statusVariant === 'ok'
                ? '1px solid #047857'
                : statusVariant === 'warn'
                ? '1px solid #92400e'
                : '1px solid #374151',
    };

    const sectionStyle: React.CSSProperties = {
        backgroundColor: '#14181f',
        border: '1px solid #2c3340',
        borderRadius: '8px',
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
    };

    const sectionTitleStyle: React.CSSProperties = {
        fontSize: '11px',
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        color: '#8b949e',
    };

    const labelStyle: React.CSSProperties = {
        fontSize: '12px',
        color: '#c9d1d9',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
    };

    const inputStyle: React.CSSProperties = {
        backgroundColor: '#0d1015',
        border: '1px solid #2c3340',
        borderRadius: '6px',
        color: '#e6edf3',
        padding: '6px 8px',
        fontSize: '12px',
        width: '100%',
        boxSizing: 'border-box',
    };

    const buttonBaseStyle: React.CSSProperties = {
        backgroundColor: '#262d38',
        border: '1px solid #2c3340',
        color: '#e6edf3',
        padding: '8px 12px',
        borderRadius: '6px',
        fontSize: '12px',
        fontWeight: 600,
        cursor: 'pointer',
    };

    const primaryButtonStyle: React.CSSProperties = {
        ...buttonBaseStyle,
        backgroundColor: '#3b82f6',
        borderColor: '#3b82f6',
        color: '#ffffff',
    };

    const successButtonStyle: React.CSSProperties = {
        ...buttonBaseStyle,
        backgroundColor: '#10b981',
        borderColor: '#10b981',
        color: '#06281e',
    };

    const warnButtonStyle: React.CSSProperties = {
        ...buttonBaseStyle,
        backgroundColor: 'rgba(245, 158, 11, 0.15)',
        borderColor: '#f59e0b',
        color: '#fcd34d',
    };

    const fileBtnStyle: React.CSSProperties = {
        display: 'inline-block',
        textAlign: 'center',
        backgroundColor: '#262d38',
        border: '1px solid #2c3340',
        color: '#e6edf3',
        padding: '7px 10px',
        borderRadius: '6px',
        fontSize: '12px',
        fontWeight: 600,
        cursor: 'pointer',
        flex: 1,
    };

    const rowStyle: React.CSSProperties = {
        display: 'flex',
        gap: '8px',
        alignItems: 'center',
    };

    return (
        <div
            style={{
                margin: 0,
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                backgroundColor: '#12151a',
                color: '#e6edf3',
                display: 'flex',
                height: '100%',
                width: '100%',
                overflow: 'hidden',
                boxSizing: 'border-box',
            }}
        >
            {/* Sidebar */}
            <div
                style={{
                    width: '390px',
                    flexShrink: 0,
                    backgroundColor: '#1b2028',
                    borderRight: '1px solid #2c3340',
                    display: 'flex',
                    flexDirection: 'column',
                    overflowY: 'auto',
                    padding: '16px',
                    gap: '14px',
                    boxSizing: 'border-box',
                }}
            >
                <div>
                    <h1 style={{ fontSize: '16px', margin: 0, fontWeight: 600 }}>
                        True Road-Free Vector Exporter
                    </h1>
                    <div
                        style={{
                            fontSize: '12px',
                            color: '#8b949e',
                            marginTop: '4px',
                            lineHeight: 1.4,
                        }}
                    >
                        Hybrid scale-aware vector renderer: Natural Earth for regional spans (≥ 1.1°),
                        Overpass road-free water/island vectors for local spans.
                    </div>
                </div>

                <div
                    style={{
                        display: 'flex',
                        gap: '4px',
                        backgroundColor: '#0d1015',
                        padding: '4px',
                        borderRadius: '8px',
                    }}
                >
                    <button
                        type="button"
                        onClick={() => setActiveTab('vector')}
                        style={{
                            flex: 1,
                            padding: '7px 8px',
                            border: 'none',
                            backgroundColor: activeTab === 'vector' ? '#1b2028' : 'transparent',
                            color: activeTab === 'vector' ? '#e6edf3' : '#8b949e',
                            fontSize: '12px',
                            fontWeight: 600,
                            borderRadius: '6px',
                            cursor: 'pointer',
                        }}
                    >
                        1. Vector Map Renderer
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('cutter')}
                        style={{
                            flex: 1,
                            padding: '7px 8px',
                            border: 'none',
                            backgroundColor: activeTab === 'cutter' ? '#1b2028' : 'transparent',
                            color: activeTab === 'cutter' ? '#e6edf3' : '#8b949e',
                            fontSize: '12px',
                            fontWeight: 600,
                            borderRadius: '6px',
                            cursor: 'pointer',
                        }}
                    >
                        2. Screenshot Cutter
                    </button>
                </div>

                {activeTab === 'vector' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div style={sectionStyle}>
                            <div style={sectionTitleStyle}>KML / Polygon Input</div>
                            <textarea
                                value={kmlInput}
                                onChange={(e) => setKmlInput(e.target.value)}
                                placeholder="Paste copied Google Earth feature XML or full KML here..."
                                style={{
                                    width: '100%',
                                    height: '105px',
                                    backgroundColor: '#0d1015',
                                    border: '1px solid #2c3340',
                                    borderRadius: '6px',
                                    color: '#c9d1d9',
                                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                    fontSize: '11px',
                                    padding: '8px',
                                    resize: 'vertical',
                                    boxSizing: 'border-box',
                                }}
                            />
                            <div style={rowStyle}>
                                <button
                                    type="button"
                                    onClick={() => loadKmlText(kmlInput)}
                                    style={{ ...primaryButtonStyle, flex: 1 }}
                                >
                                    Load Pasted KML
                                </button>
                                <label style={fileBtnStyle}>
                                    Open .KML File
                                    <input
                                        type="file"
                                        accept=".kml,.xml"
                                        onChange={handleKmlFileChange}
                                        style={{ display: 'none' }}
                                    />
                                </label>
                            </div>
                        </div>

                        <div style={sectionStyle}>
                            <div style={sectionTitleStyle}>Aspect Ratio &amp; 16:9 Controls</div>
                            <label style={labelStyle}>
                                Output Image Aspect Ratio
                                <select
                                    value={aspectPreset}
                                    onChange={(e) =>
                                        setAspectPreset(e.target.value as AspectRatioPreset)
                                    }
                                    style={inputStyle}
                                >
                                    <option value="auto">Auto-Fit Polygon Bounds</option>
                                    <option value="16:9-1080">16:9 Widescreen (1920 × 1080)</option>
                                    <option value="16:9-1440">16:9 QHD (2560 × 1440)</option>
                                    <option value="4:3">4:3 Standard (1600 × 1200)</option>
                                    <option value="1:1">1:1 Square (1400 × 1400)</option>
                                </select>
                            </label>
                            <label style={labelStyle}>
                                Polygon Ratio Behavior
                                <select
                                    value={polyRatioMode}
                                    onChange={(e) =>
                                        setPolyRatioMode(e.target.value as PolyRatioMode)
                                    }
                                    style={inputStyle}
                                >
                                    <option value="center">
                                        Keep Original Polygon Centered in Frame
                                    </option>
                                    <option value="expand_poly">
                                        Expand Polygon Border Itself to Match Ratio
                                    </option>
                                </select>
                            </label>
                            <button
                                type="button"
                                onClick={() => void handleCopyAdjustedKml()}
                                style={warnButtonStyle}
                            >
                                Copy Ratio-Adjusted KML to Clipboard
                            </button>
                        </div>

                        <div style={sectionStyle}>
                            <div style={sectionTitleStyle}>Map Style &amp; Geometry</div>
                            <label style={labelStyle}>
                                Render Mode
                                <select
                                    value={styleMode}
                                    onChange={(e) => setStyleMode(e.target.value as RenderStyle)}
                                    style={inputStyle}
                                >
                                    <option value="clean_vector">
                                        True Clean Vector (Pastel Land &amp; Water, Zero Roads)
                                    </option>
                                    <option value="clean_vector_grid">
                                        Clean Vector + Subtle Lat/Lon Grid
                                    </option>
                                    <option value="dark_vector">
                                        Dark Vector (Slate Land &amp; Deep Water)
                                    </option>
                                    <option value="esri_aerial">
                                        Satellite Aerial (Esri CORS-Safe)
                                    </option>
                                    <option value="transparent">
                                        Transparent Background (Shape Only)
                                    </option>
                                </select>
                            </label>

                            <div style={rowStyle}>
                                <label style={{ ...labelStyle, flex: 1 }}>
                                    Crop Shape
                                    <select
                                        value={cropMode}
                                        onChange={(e) => setCropMode(e.target.value as CropMode)}
                                        style={inputStyle}
                                    >
                                        <option value="rect">Rectangle View</option>
                                        <option value="polygon">Polygon Cutout (Masked)</option>
                                        <option value="bounds">Polygon Bounds (Unmasked)</option>
                                    </select>
                                </label>
                                <label style={{ ...labelStyle, flex: 1 }}>
                                    Margin Padding (%)
                                    <input
                                        type="number"
                                        value={paddingInput}
                                        min={0}
                                        max={150}
                                        onChange={(e) =>
                                            setPaddingInput(Math.max(0, Math.min(150, Number(e.target.value) || 0)))
                                        }
                                        style={inputStyle}
                                    />
                                </label>
                            </div>
                            {cropMode === 'bounds' && (
                                <div style={{ fontSize: '11px', color: '#8b949e', lineHeight: 1.4 }}>
                                    Exports the tight rectangular bounds of the polygon. The area
                                    inside those bounds remains visible; pixels are not masked to
                                    the polygon outline. Padding and fixed aspect-ratio expansion
                                    are disabled in this mode.
                                </div>
                            )}

                            <div style={rowStyle}>
                                <label style={{ ...labelStyle, flex: 1 }}>
                                    Border Color
                                    <input
                                        type="color"
                                        value={strokeColor}
                                        onChange={(e) => setStrokeColor(e.target.value)}
                                        style={{
                                            ...inputStyle,
                                            padding: '2px',
                                            height: '30px',
                                            cursor: 'pointer',
                                        }}
                                    />
                                </label>
                                <label style={{ ...labelStyle, flex: 1 }}>
                                    Border Width (px)
                                    <input
                                        type="number"
                                        value={strokeWidth}
                                        min={0}
                                        max={30}
                                        onChange={(e) =>
                                            setStrokeWidth(Math.max(0, Math.min(30, Number(e.target.value) || 0)))
                                        }
                                        style={inputStyle}
                                    />
                                </label>
                                <label style={{ ...labelStyle, flex: 1 }}>
                                    Fill Opacity (%)
                                    <input
                                        type="number"
                                        value={fillOpacity}
                                        min={0}
                                        max={100}
                                        onChange={(e) =>
                                            setFillOpacity(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                                        }
                                        style={inputStyle}
                                    />
                                </label>
                            </div>

                            <div style={rowStyle}>
                                <label style={{ ...labelStyle, flex: 1 }}>
                                    Output Width (px)
                                    <input
                                        type="number"
                                        value={outWidth}
                                        min={300}
                                        max={4000}
                                        step={100}
                                        disabled={aspectPreset !== 'auto'}
                                        onChange={(e) =>
                                            setOutWidth(Math.max(300, Math.min(4000, parseInt(e.target.value, 10) || 1200)))
                                        }
                                        style={{
                                            ...inputStyle,
                                            opacity: aspectPreset !== 'auto' ? 0.6 : 1,
                                        }}
                                    />
                                </label>
                                <label style={{ ...labelStyle, flex: 1 }}>
                                    Water/Island Labels
                                    <select
                                        value={labelMode}
                                        onChange={(e) => setLabelMode(e.target.value as LabelMode)}
                                        style={inputStyle}
                                    >
                                        <option value="yes">Show Labels</option>
                                        <option value="no">Hide Labels</option>
                                    </select>
                                </label>
                            </div>

                            <label style={{ ...labelStyle, flexDirection: 'row', alignItems: 'center' }}>
                                <span
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        cursor: 'pointer',
                                    }}
                                >
                                    <input
                                        type="checkbox"
                                        checked={showLabel}
                                        onChange={(e) => setShowLabel(e.target.checked)}
                                        style={{ width: 'auto' }}
                                    />
                                    Draw Zone Title
                                </span>
                            </label>

                            <div style={{ fontSize: '11px', color: '#8b949e', lineHeight: 1.4 }}>
                                Uses Natural Earth 10m vector landmasses + Natural Earth lakes for
                                regional zones (≥ 1.1°) and Overpass road-free water/island vectors
                                for local zones.
                            </div>
                        </div>

                        <div style={sectionStyle}>
                            <div style={sectionTitleStyle}>Export PNGs</div>
                            <div style={rowStyle}>
                                <button
                                    type="button"
                                    onClick={handleDownloadSingle}
                                    style={{ ...primaryButtonStyle, flex: 1 }}
                                >
                                    Download Current PNG
                                </button>
                                <button
                                    type="button"
                                    disabled={isBatchExporting}
                                    onClick={() => void handleDownloadAll()}
                                    style={{
                                        ...successButtonStyle,
                                        flex: 1,
                                        opacity: isBatchExporting ? 0.65 : 1,
                                    }}
                                >
                                    Batch Export All (.ZIP)
                                </button>
                            </div>

                            {(isBatchExporting || progressPct > 0) && (
                                <div
                                    style={{
                                        width: '100%',
                                        height: '6px',
                                        backgroundColor: '#0d1015',
                                        borderRadius: '3px',
                                        overflow: 'hidden',
                                    }}
                                >
                                    <div
                                        style={{
                                            height: '100%',
                                            width: `${progressPct}%`,
                                            backgroundColor: '#10b981',
                                            transition: 'width 0.15s',
                                        }}
                                    />
                                </div>
                            )}

                            <div style={{ fontSize: '11px', color: '#8b949e', lineHeight: 1.4 }}>
                                {exportStatus}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div style={sectionStyle}>
                            <div style={sectionTitleStyle}>Google Earth Screenshot Cutter</div>
                            <div style={{ fontSize: '11px', color: '#8b949e', lineHeight: 1.4 }}>
                                Load a raw screenshot from Google Earth, drag the yellow corner points
                                onto your polygon, and export a clean cutout.
                            </div>
                            <label style={fileBtnStyle}>
                                Choose Screenshot Image
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleShotFileChange}
                                    style={{ display: 'none' }}
                                />
                            </label>
                            <div style={rowStyle}>
                                <label style={{ ...labelStyle, flex: 1 }}>
                                    Cutout Mode
                                    <select
                                        value={shotCropMode}
                                        onChange={(e) =>
                                            setShotCropMode(e.target.value as CropMode)
                                        }
                                        style={inputStyle}
                                    >
                                        <option value="polygon">Exact Polygon Cutout</option>
                                        <option value="rect">Bounding Rectangle</option>
                                    </select>
                                </label>
                                <label style={{ ...labelStyle, flex: 1 }}>
                                    Border Width
                                    <input
                                        type="number"
                                        value={shotStrokeWidth}
                                        min={0}
                                        max={20}
                                        onChange={(e) =>
                                            setShotStrokeWidth(Math.max(0, Math.min(20, Number(e.target.value) || 0)))
                                        }
                                        style={inputStyle}
                                    />
                                </label>
                            </div>
                            <button
                                type="button"
                                onClick={initShotHandles}
                                style={buttonBaseStyle}
                            >
                                Reset Corner Handles to Active KML
                            </button>
                            <button
                                type="button"
                                disabled={!hasShotImg}
                                onClick={handleDownloadShot}
                                style={{
                                    ...successButtonStyle,
                                    opacity: hasShotImg ? 1 : 0.6,
                                }}
                            >
                                Download Cutout PNG
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Main Viewport */}
            <div
                style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    backgroundColor: '#0b0d11',
                    position: 'relative',
                    minWidth: 0,
                }}
            >
                <div
                    style={{
                        height: '48px',
                        backgroundColor: '#1b2028',
                        borderBottom: '1px solid #2c3340',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0 16px',
                        gap: '12px',
                        flexShrink: 0,
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button type="button" onClick={handlePrevZone} style={buttonBaseStyle}>
                            &larr; Prev
                        </button>
                        <select
                            value={currentIdx}
                            onChange={(e) => setCurrentIdx(parseInt(e.target.value, 10))}
                            style={{ ...inputStyle, width: '240px' }}
                        >
                            {zones.map((z, idx) => (
                                <option key={`${z.name}-${idx}`} value={idx}>
                                    {idx + 1}. {z.name} (
                                    {z.spanDeg >= REGIONAL_SCALE_THRESHOLD_DEG
                                        ? 'Regional'
                                        : 'Local'}
                                    )
                                </option>
                            ))}
                        </select>
                        <button type="button" onClick={handleNextZone} style={buttonBaseStyle}>
                            Next &rarr;
                        </button>
                        {activeZone && (
                            <span style={{ fontSize: '11px', color: '#8b949e' }}>
                                Engine: <strong style={{ color: '#e6edf3' }}>{engineLabel}</strong>
                            </span>
                        )}
                    </div>
                    <div style={badgeStyle}>{statusText}</div>
                </div>

                <div
                    style={{
                        flex: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '24px',
                        overflow: 'auto',
                        backgroundImage: 'radial-gradient(#1f242d 1px, transparent 1px)',
                        backgroundSize: '16px 16px',
                        boxSizing: 'border-box',
                    }}
                >
                    <canvas
                        ref={canvasRef}
                        width={1200}
                        height={900}
                        onMouseDown={handleCanvasMouseDown}
                        style={{
                            maxWidth: '100%',
                            maxHeight: '100%',
                            boxShadow: '0 12px 36px rgba(0,0,0,0.65)',
                            borderRadius: '4px',
                            backgroundColor: '#181c24',
                            cursor: activeTab === 'cutter' && hasShotImg ? 'grab' : 'default',
                        }}
                    />
                </div>
            </div>
        </div>
    );
};