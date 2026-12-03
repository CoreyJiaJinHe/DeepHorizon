import React, { useCallback, useEffect, useRef, useState } from 'react';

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

interface JsZipInstance {
    file: (name: string, data: Blob | string) => void;
    generateAsync: (opts: { type: 'blob' }) => Promise<Blob>;
}

type RenderStyle =
    | 'clean_vector'
    | 'clean_vector_grid'
    | 'dark_vector'
    | 'esri_aerial'
    | 'transparent';

type CropMode = 'rect' | 'polygon';
type ActiveTab = 'vector' | 'cutter';
type LabelMode = 'yes' | 'no';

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

function ensureExternalScript(id: string, src: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const existing = document.getElementById(id) as HTMLScriptElement | null;
        if (existing) {
            if (existing.dataset.loaded === 'true') {
                resolve();
                return;
            }
            existing.addEventListener('load', () => resolve(), { once: true });
            existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), {
                once: true,
            });
            return;
        }

        const script = document.createElement('script');
        script.id = id;
        script.src = src;
        script.async = true;
        script.onload = () => {
            script.dataset.loaded = 'true';
            resolve();
        };
        script.onerror = () => reject(new Error(`Failed to load ${src}`));
        document.head.appendChild(script);
    });
}

async function ensureTopojsonClient(): Promise<{
    feature: (topology: TopoTopology, object: TopoGeometry) => TopoFeatureCollection;
}> {
    const win = window as unknown as {
        topojson?: {
            feature: (topology: TopoTopology, object: TopoGeometry) => TopoFeatureCollection;
        };
    };
    if (win.topojson?.feature) return win.topojson;

    await ensureExternalScript(
        'topojson-client-cdn',
        'https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js'
    );
    if (!win.topojson?.feature) {
        throw new Error('topojson-client unavailable');
    }
    return win.topojson;
}

async function ensureJsZip(): Promise<new () => JsZipInstance> {
    const win = window as unknown as {
        JSZip?: new () => JsZipInstance;
    };
    if (win.JSZip) return win.JSZip;

    await ensureExternalScript(
        'jszip-cdn',
        'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'
    );
    if (!win.JSZip) {
        throw new Error('JSZip unavailable');
    }
    return win.JSZip;
}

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
    return coordStr
        .trim()
        .split(/\s+/)
        .map((token) => {
            const parts = token.split(',').map(Number);
            return parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])
                ? ([parts[0], parts[1]] as Coord)
                : null;
        })
        .filter((pt): pt is Coord => pt !== null);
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

function parseKmlString(rawText: string): ParsedZone[] {
    const cleaned = sanitizeKmlString(rawText);
    if (!cleaned) return [];
    const parser = new DOMParser();
    const xml = parser.parseFromString(cleaned, 'text/xml');
    if (xml.querySelector('parsererror')) return [];

    const placemarks = Array.from(xml.getElementsByTagName('Placemark'));
    const parsed: ParsedZone[] = [];

    placemarks.forEach((pm, i) => {
        const nameEl = pm.getElementsByTagName('name')[0];
        const baseName = nameEl?.textContent?.trim() || `Zone ${i + 1}`;
        const polys = Array.from(pm.getElementsByTagName('Polygon'));

        polys.forEach((poly, pIdx) => {
            const outerEl = poly.getElementsByTagName('outerBoundaryIs')[0];
            const outerCoords = outerEl
                ? parseCoords(outerEl.getElementsByTagName('coordinates')[0]?.textContent)
                : [];
            if (outerCoords.length < 3) return;

            const innerEls = Array.from(poly.getElementsByTagName('innerBoundaryIs'));
            const inners = innerEls.map((el) =>
                parseCoords(el.getElementsByTagName('coordinates')[0]?.textContent)
            );

            const bbox = computeCoordsBounds(outerCoords);
            const spanDeg = Math.max(bbox.maxLon - bbox.minLon, bbox.maxLat - bbox.minLat);

            parsed.push({
                name: polys.length > 1 ? `${baseName} (${pIdx + 1})` : baseName,
                polygons: [{ outer: outerCoords, inners }],
                coords: outerCoords,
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

function computeViewport(zone: ParsedZone, padPct: number, outWidth: number): ViewportProjection {
    const { minLon, maxLon, minLat, maxLat } = zone.bbox;
    const x0 = lonToX(minLon);
    const x1 = lonToX(maxLon);
    const y0 = latToY(maxLat);
    const y1 = latToY(minLat);

    const dx = Math.max(x1 - x0, 1e-6);
    const dy = Math.max(y1 - y0, 1e-6);
    const padX = dx * (padPct / 100);
    const padY = dy * (padPct / 100);

    const vx0 = x0 - padX;
    const vx1 = x1 + padX;
    const vy0 = y0 - padY;
    const vy1 = y1 + padY;

    const aspect = (vy1 - vy0) / (vx1 - vx0);
    const width = outWidth;
    const height = Math.max(200, Math.round(outWidth * aspect));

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
    const [paddingInput, setPaddingInput] = useState<number>(12);
    const [strokeColor, setStrokeColor] = useState<string>('#facc15');
    const [strokeWidth, setStrokeWidth] = useState<number>(6);
    const [fillOpacity, setFillOpacity] = useState<number>(0);
    const [outWidth, setOutWidth] = useState<number>(1200);
    const [showLabel, setShowLabel] = useState<boolean>(false);
    const [labelMode, setLabelMode] = useState<LabelMode>('yes');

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
    const naturalEarthCacheRef = useRef<TopoFeatureCollection | null>(null);
    const tileCacheRef = useRef(new Map<string, Promise<HTMLImageElement | null>>());
    const shotImgRef = useRef<HTMLImageElement | null>(null);
    const shotPointsRef = useRef<ShotPoint[]>([]);
    const draggingPtRef = useRef<number>(-1);

    const loadTile = useCallback(
        (z: number, x: number, y: number): Promise<HTMLImageElement | null> => {
            const key = `${z}/${y}/${x}`;
            const cached = tileCacheRef.current.get(key);
            if (cached) return cached;

            const promise = new Promise<HTMLImageElement | null>((resolve) => {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.onload = () => resolve(img);
                img.onerror = () => resolve(null);
                img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
            });

            tileCacheRef.current.set(key, promise);
            return promise;
        },
        []
    );

    const drawEsriSatellite = useCallback(
        async (ctx: CanvasRenderingContext2D, vp: ViewportProjection) => {
            const mercSpanX = vp.vx1 - vp.vx0;
            const targetTiles = vp.width / 256;
            const zoom = Math.max(2, Math.min(17, Math.round(Math.log2(targetTiles / mercSpanX))));
            const numTiles = Math.pow(2, zoom);

            const minTx = Math.floor(vp.vx0 * numTiles);
            const maxTx = Math.floor(vp.vx1 * numTiles);
            const minTy = Math.max(0, Math.floor(vp.vy0 * numTiles));
            const maxTy = Math.min(numTiles - 1, Math.floor(vp.vy1 * numTiles));

            const promises: Array<Promise<void>> = [];
            for (let tx = minTx; tx <= maxTx; tx++) {
                for (let ty = minTy; ty <= maxTy; ty++) {
                    const wrappedTx = ((tx % numTiles) + numTiles) % numTiles;
                    const url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${wrappedTx}`;
                    promises.push(
                        new Promise<void>((resolve) => {
                            const img = new Image();
                            img.crossOrigin = 'anonymous';
                            img.onload = () => {
                                const tileX0 = tx / numTiles;
                                const tileY0 = ty / numTiles;
                                const tileSizeMerc = 1 / numTiles;

                                const dx = ((tileX0 - vp.vx0) / (vp.vx1 - vp.vx0)) * vp.width;
                                const dy = ((tileY0 - vp.vy0) / (vp.vy1 - vp.vy0)) * vp.height;
                                const dw = (tileSizeMerc / (vp.vx1 - vp.vx0)) * vp.width;
                                const dh = (tileSizeMerc / (vp.vy1 - vp.vy0)) * vp.height;

                                ctx.drawImage(img, dx, dy, dw + 0.6, dh + 0.6);
                                resolve();
                            };
                            img.onerror = () => resolve();
                            img.src = url;
                        })
                    );
                }
            }
            await Promise.all(promises);
        },
        []
    );

    const getNaturalEarthLand = useCallback(async (): Promise<TopoFeatureCollection> => {
        if (naturalEarthCacheRef.current) return naturalEarthCacheRef.current;

        setStatusVariant('warn');
        setStatusText('Loading Natural Earth regional vector land/coastline data...');

        const topojsonLib = await ensureTopojsonClient();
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
                const geo = topojsonLib.feature(topo, landObj);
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

    const getOverpassLocalElements = useCallback(
        async (bbox: GeoBounds): Promise<OverpassElement[] | null> => {
            const key = `${bbox.minLat.toFixed(2)},${bbox.minLon.toFixed(2)},${bbox.maxLat.toFixed(2)},${bbox.maxLon.toFixed(2)}`;
            if (rawOverpassCacheRef.current.has(key)) {
                return rawOverpassCacheRef.current.get(key) ?? null;
            }

            setStatusVariant('warn');
            setStatusText('Fetching high-detail road-free water & island geometry...');

            const b = `${bbox.minLat},${bbox.minLon},${bbox.maxLat},${bbox.maxLon}`;
            const query = `[out:json][timeout:25];(
                way["natural"="water"](${b});
                relation["natural"="water"](${b});
                way["waterway"="riverbank"](${b});
                relation["waterway"="riverbank"](${b});
                way["natural"="coastline"](${b});
                way["place"="island"](${b});
                relation["place"="island"](${b});
                way["landuse"="reservoir"](${b});
            );out geom;`;

            const endpoints = [
                'https://overpass-api.de/api/interpreter',
                'https://overpass.kumi.systems/api/interpreter',
            ];

            for (const ep of endpoints) {
                try {
                    const resp = await fetch(ep, {
                        method: 'POST',
                        body: 'data=' + encodeURIComponent(query),
                    });
                    if (!resp.ok) continue;
                    const data = (await resp.json()) as { elements?: OverpassElement[] };
                    const elements = data.elements || [];
                    rawOverpassCacheRef.current.set(key, elements);
                    vectorCacheRef.current.set(key, processOverpassElements(elements));
                    return elements;
                } catch (err) {
                    console.warn('Overpass endpoint failed:', ep, err);
                }
            }

            rawOverpassCacheRef.current.set(key, null);
            return null;
        },
        []
    );

    const renderZoneForIndex = useCallback(
        async (idx: number) => {
            const canvas = canvasRef.current;
            if (!canvas || zones.length === 0 || !zones[idx]) return;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            const zone = zones[idx];
            const vp = computeViewport(zone, paddingInput, outWidth || 1200);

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

            const isRegional = zone.spanDeg >= REGIONAL_SCALE_THRESHOLD_DEG;
            const showVectorLabels = labelMode === 'yes';

            if (styleMode === 'transparent') {
                setEngineLabel('Transparent Vector');
                setStatusVariant('ok');
                setStatusText(`Rendered ${zone.name} (${vp.width} × ${vp.height} px)`);
            } else if (styleMode === 'esri_aerial') {
                setEngineLabel('Esri World Imagery (CORS-Safe Tiles)');
                setStatusVariant('warn');
                setStatusText('Loading Esri aerial tiles...');
                await drawEsriSatellite(ctx, vp);
                setStatusVariant('ok');
                setStatusText(`Rendered ${zone.name} (${vp.width} × ${vp.height} px)`);
            } else {
                const isDark = styleMode === 'dark_vector';
                const landColor = isDark ? '#1e262c' : '#e6f7e8';
                const waterColor = isDark ? '#0f1d2e' : '#9ed7f5';
                const shoreColor = isDark ? '#2c3d4f' : '#7ec4ea';

                if (isRegional) {
                    setEngineLabel('Natural Earth 10m Vector (Regional)');
                    ctx.fillStyle = waterColor;
                    ctx.fillRect(0, 0, vp.width, vp.height);

                    try {
                        const landGeo = await getNaturalEarthLand();
                        ctx.fillStyle = landColor;
                        drawNaturalEarthLandmass(ctx, landGeo, vp);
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
                    if (elements) {
                        const geo = processOverpassElements(elements);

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
                            ctx.fillStyle = waterColor;
                            ctx.fillRect(0, 0, vp.width, vp.height);
                            ctx.fillStyle = landColor;
                            drawNaturalEarthLandmass(ctx, landGeo, vp);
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
        const zone = zones[currentIdx];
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
    }, [zones, currentIdx, renderShotEditor]);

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
    }, [loadKmlText]);

    useEffect(() => {
        if (activeTab === 'vector') {
            void renderZoneForIndex(currentIdx);
        } else {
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
                x: (e.clientX - rect.left) * scaleX,
                y: (e.clientY - rect.top) * scaleY,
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
        const reader = new FileReader();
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
        const reader = new FileReader();
        reader.onload = (ev) => {
            const src = typeof ev.target?.result === 'string' ? ev.target.result : '';
            if (!src) return;
            const img = new Image();
            img.onload = () => {
                shotImgRef.current = img;
                setHasShotImg(true);
                initShotHandles();
            };
            img.src = src;
        };
        reader.readAsDataURL(file);
    };

    const downloadCanvas = (filename: string) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const link = document.createElement('a');
        link.download = filename;
        link.href = canvas.toDataURL('image/png');
        link.click();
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

        try {
            const JSZipCtor = await ensureJsZip();
            const zip = new JSZipCtor();

            for (let i = 0; i < zones.length; i++) {
                const z = zones[i];
                setCurrentIdx(i);
                setExportStatus(`Rendering & exporting ${i + 1} of ${zones.length}: ${z.name}...`);
                setProgressPct(Math.round(((i + 1) / zones.length) * 100));

                await renderZoneForIndex(i);
                const sourceCanvas = canvasRef.current ?? offCanvas;
                const blob = await new Promise<Blob | null>((res) =>
                    sourceCanvas.toBlob((b) => res(b), 'image/png')
                );
                if (blob) {
                    zip.file(`${sanitizeFilename(z.name)}.png`, blob);
                }
                await new Promise((r) => setTimeout(r, 250));
            }

            setExportStatus('Compressing ZIP archive...');
            const zipBlob = await zip.generateAsync({ type: 'blob' });
            const link = document.createElement('a');
            link.download = 'kml_polygon_zones.zip';
            link.href = URL.createObjectURL(zipBlob);
            link.click();
            setExportStatus(`Done! Exported all ${zones.length} zones to kml_polygon_zones.zip.`);
        } catch (err) {
            setExportStatus(
                `Batch error: ${err instanceof Error ? err.message : 'Failed to export ZIP'}`
            );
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

        const w = Math.max(10, Math.round(maxX - minX));
        const h = Math.max(10, Math.round(maxY - minY));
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

        const link = document.createElement('a');
        const zName = zones[currentIdx] ? sanitizeFilename(zones[currentIdx].name) : 'cutout';
        link.download = `${zName}_cutout.png`;
        link.href = out.toDataURL('image/png');
        link.click();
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
                                            setPaddingInput(parseFloat(e.target.value) || 0)
                                        }
                                        style={inputStyle}
                                    />
                                </label>
                            </div>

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
                                            setStrokeWidth(parseFloat(e.target.value) || 0)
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
                                            setFillOpacity(parseFloat(e.target.value) || 0)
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
                                        onChange={(e) =>
                                            setOutWidth(parseInt(e.target.value, 10) || 1200)
                                        }
                                        style={inputStyle}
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
                                Uses Natural Earth vector landmasses for regional zones (≥ 1.1°) and
                                Overpass road-free water/island vectors for local zones.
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
                                            setShotStrokeWidth(parseFloat(e.target.value) || 0)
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