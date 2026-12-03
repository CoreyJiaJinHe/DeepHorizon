import React, { useCallback, useEffect, useRef, useState } from 'react';

type Coord = [number, number]; // [lon, lat]

interface PolygonGeom {
    outer: Coord[];
    inners: Coord[][];
}

interface ParsedZone {
    name: string;
    polygons: PolygonGeom[];
}

interface GeoBounds {
    minLon: number;
    maxLon: number;
    minLat: number;
    maxLat: number;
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

type RenderStyle =
    | 'clean_vector'
    | 'clean_vector_grid'
    | 'dark_vector'
    | 'esri_aerial'
    | 'transparent';

type CropMode = 'rect' | 'polygon';
type ActiveTab = 'vector' | 'cutter';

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
</Document>
</kml>`;

function parseCoords(coordStr: string | null | undefined): Coord[] {
    if (!coordStr) return [];
    return coordStr
        .trim()
        .split(/\s+/)
        .map((token) => {
            const parts = token.split(',');
            return [parseFloat(parts[0]), parseFloat(parts[1])] as Coord;
        })
        .filter((pt) => !Number.isNaN(pt[0]) && !Number.isNaN(pt[1]));
}

function parseKmlString(rawText: string): ParsedZone[] {
    let text = rawText.trim();
    if (!text) return [];
    if (!text.includes('<kml')) {
        text = `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>${text}</Document></kml>`;
    }
    const parser = new DOMParser();
    const xml = parser.parseFromString(text, 'text/xml');
    const placemarks = Array.from(xml.getElementsByTagName('Placemark'));
    const parsed: ParsedZone[] = [];

    placemarks.forEach((pm, i) => {
        const nameEl = pm.getElementsByTagName('name')[0];
        const name = nameEl?.textContent?.trim() || `Zone ${i + 1}`;
        const polys = Array.from(pm.getElementsByTagName('Polygon'));
        if (polys.length === 0) return;

        const polyGeoms: PolygonGeom[] = polys
            .map((poly) => {
                const outerEl = poly.getElementsByTagName('outerBoundaryIs')[0];
                const outerCoords = outerEl
                    ? parseCoords(outerEl.getElementsByTagName('coordinates')[0]?.textContent)
                    : [];
                const innerEls = Array.from(poly.getElementsByTagName('innerBoundaryIs'));
                const inners = innerEls.map((el) =>
                    parseCoords(el.getElementsByTagName('coordinates')[0]?.textContent)
                );
                return { outer: outerCoords, inners };
            })
            .filter((g) => g.outer.length >= 3);

        if (polyGeoms.length > 0) {
            parsed.push({ name, polygons: polyGeoms });
        }
    });

    return parsed;
}

function lonToX(lon: number): number {
    return (lon + 180) / 360;
}

function latToY(lat: number): number {
    const rad = (lat * Math.PI) / 180;
    return (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2;
}

function getZoneBounds(zone: ParsedZone, padPct: number): GeoBounds {
    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;

    zone.polygons.forEach((p) => {
        p.outer.forEach(([lon, lat]) => {
            if (lon < minLon) minLon = lon;
            if (lon > maxLon) maxLon = lon;
            if (lat < minLat) minLat = lat;
            if (lat > maxLat) maxLat = lat;
        });
    });

    const dLon = maxLon - minLon || 0.01;
    const dLat = maxLat - minLat || 0.01;
    const pad = padPct / 100;

    return {
        minLon: minLon - dLon * pad,
        maxLon: maxLon + dLon * pad,
        minLat: minLat - dLat * pad,
        maxLat: maxLat + dLat * pad,
    };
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

    const [statusText, setStatusText] = useState<string>('Initializing...');
    const [statusVariant, setStatusVariant] = useState<'default' | 'ok' | 'warn'>('default');
    const [exportStatus, setExportStatus] = useState<string>('Ready.');
    const [progressPct, setProgressPct] = useState<number>(0);
    const [isBatchExporting, setIsBatchExporting] = useState<boolean>(false);

    // Screenshot cutter state
    const [shotCropMode, setShotCropMode] = useState<CropMode>('polygon');
    const [shotStrokeWidth, setShotStrokeWidth] = useState<number>(3);
    const [hasShotImg, setHasShotImg] = useState<boolean>(false);

    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const vectorCacheRef = useRef(new Map<string, VectorGeography>());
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
        async (
            ctx: CanvasRenderingContext2D,
            bounds: GeoBounds,
            width: number,
            height: number
        ) => {
            const xMin = lonToX(bounds.minLon);
            const xMax = lonToX(bounds.maxLon);
            const yMin = latToY(bounds.maxLat);
            const yMax = latToY(bounds.minLat);

            const spanX = xMax - xMin;
            let z = Math.floor(Math.log2(width / (256 * spanX)));
            z = Math.max(2, Math.min(17, z));

            const n = Math.pow(2, z);
            const txMin = Math.floor(xMin * n);
            const txMax = Math.floor(xMax * n);
            const tyMin = Math.floor(yMin * n);
            const tyMax = Math.floor(yMax * n);

            const promises: Array<
                Promise<{ img: HTMLImageElement | null; tx: number; ty: number }>
            > = [];
            for (let tx = txMin; tx <= txMax; tx++) {
                for (let ty = tyMin; ty <= tyMax; ty++) {
                    const wrappedX = ((tx % n) + n) % n;
                    if (ty < 0 || ty >= n) continue;
                    promises.push(
                        loadTile(z, wrappedX, ty).then((img) => ({ img, tx, ty }))
                    );
                }
            }

            const tiles = await Promise.all(promises);
            tiles.forEach(({ img, tx, ty }) => {
                if (!img) return;
                const tileX0 = tx / n;
                const tileX1 = (tx + 1) / n;
                const tileY0 = ty / n;
                const tileY1 = (ty + 1) / n;

                const px = ((tileX0 - xMin) / (xMax - xMin)) * width;
                const py = ((tileY0 - yMin) / (yMax - yMin)) * height;
                const pw = ((tileX1 - tileX0) / (xMax - xMin)) * width;
                const ph = ((tileY1 - tileY0) / (yMax - yMin)) * height;

                ctx.drawImage(img, px, py, pw + 0.6, ph + 0.6);
            });
        },
        [loadTile]
    );

    const fetchVectorGeography = useCallback(
        async (bounds: GeoBounds): Promise<VectorGeography> => {
            const latSpan = bounds.maxLat - bounds.minLat;
            const lonSpan = bounds.maxLon - bounds.minLon;
            const s = (bounds.minLat - latSpan * 0.25).toFixed(4);
            const n = (bounds.maxLat + latSpan * 0.25).toFixed(4);
            const w = (bounds.minLon - lonSpan * 0.25).toFixed(4);
            const e = (bounds.maxLon + lonSpan * 0.25).toFixed(4);
            const cacheKey = `${s},${w},${n},${e}`;

            const cached = vectorCacheRef.current.get(cacheKey);
            if (cached) return cached;

            setStatusVariant('warn');
            setStatusText('Fetching vector water & shoreline geometry...');

            const query = `
                [out:json][timeout:25];
                (
                  way["natural"="water"](${s},${w},${n},${e});
                  relation["natural"="water"](${s},${w},${n},${e});
                  way["waterway"="riverbank"](${s},${w},${n},${e});
                  relation["waterway"="riverbank"](${s},${w},${n},${e});
                  way["natural"="coastline"](${s},${w},${n},${e});
                  way["place"="island"](${s},${w},${n},${e});
                  relation["place"="island"](${s},${w},${n},${e});
                  way["landuse"="reservoir"](${s},${w},${n},${e});
                );
                out geom;
            `;

            try {
                const resp = await fetch('https://overpass-api.de/api/interpreter', {
                    method: 'POST',
                    body: 'data=' + encodeURIComponent(query),
                });
                if (!resp.ok) throw new Error('Overpass HTTP ' + resp.status);
                const data = await resp.json();
                const processed = processOverpassElements(data.elements || []);
                vectorCacheRef.current.set(cacheKey, processed);
                return processed;
            } catch (err) {
                console.warn('Overpass fetch failed, falling back to clean landmass:', err);
                setStatusVariant('warn');
                setStatusText('Vector server busy — showing clean landmass');
                return { waterPolys: [], islandPolys: [], coastlines: [] };
            }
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
            const bounds = getZoneBounds(zone, paddingInput);
            const xMin = lonToX(bounds.minLon);
            const xMax = lonToX(bounds.maxLon);
            const yMin = latToY(bounds.maxLat);
            const yMax = latToY(bounds.minLat);

            const aspect = (yMax - yMin) / (xMax - xMin);
            const targetWidth = outWidth || 1200;
            const targetHeight = Math.max(200, Math.round(targetWidth * aspect));

            canvas.width = targetWidth;
            canvas.height = targetHeight;

            const project = ([lon, lat]: Coord): [number, number] => [
                ((lonToX(lon) - xMin) / (xMax - xMin)) * targetWidth,
                ((latToY(lat) - yMin) / (yMax - yMin)) * targetHeight,
            ];

            ctx.clearRect(0, 0, targetWidth, targetHeight);
            ctx.save();

            if (cropMode === 'polygon') {
                ctx.beginPath();
                zone.polygons.forEach((poly) => {
                    poly.outer.forEach((pt, i) => {
                        const [px, py] = project(pt);
                        if (i === 0) ctx.moveTo(px, py);
                        else ctx.lineTo(px, py);
                    });
                    ctx.closePath();
                    poly.inners.forEach((ring) => {
                        ring.forEach((pt, i) => {
                            const [px, py] = project(pt);
                            if (i === 0) ctx.moveTo(px, py);
                            else ctx.lineTo(px, py);
                        });
                        ctx.closePath();
                    });
                });
                ctx.clip('evenodd');
            }

            if (styleMode === 'transparent') {
                setStatusVariant('ok');
                setStatusText('Transparent Vector Ready');
            } else if (styleMode === 'esri_aerial') {
                setStatusVariant('warn');
                setStatusText('Loading Esri aerial tiles...');
                await drawEsriSatellite(ctx, bounds, targetWidth, targetHeight);
                setStatusVariant('ok');
                setStatusText('Satellite Aerial Ready');
            } else {
                const isDark = styleMode === 'dark_vector';
                const landColor = isDark ? '#1e262c' : '#e6f7e8';
                const waterColor = isDark ? '#0f1d2e' : '#9ed7f5';
                const shoreColor = isDark ? '#2c3d4f' : '#7ec4ea';

                ctx.fillStyle = landColor;
                ctx.fillRect(0, 0, targetWidth, targetHeight);

                const geo = await fetchVectorGeography(bounds);

                ctx.fillStyle = waterColor;
                ctx.strokeStyle = shoreColor;
                ctx.lineWidth = 1;

                geo.waterPolys.forEach((wp) => {
                    ctx.beginPath();
                    wp.outers.forEach((ring) => {
                        ring.forEach((pt, i) => {
                            const [px, py] = project(pt);
                            if (i === 0) ctx.moveTo(px, py);
                            else ctx.lineTo(px, py);
                        });
                        ctx.closePath();
                    });
                    wp.inners.forEach((ring) => {
                        ring.forEach((pt, i) => {
                            const [px, py] = project(pt);
                            if (i === 0) ctx.moveTo(px, py);
                            else ctx.lineTo(px, py);
                        });
                        ctx.closePath();
                    });
                    ctx.fill('evenodd');
                    ctx.stroke();
                });

                ctx.fillStyle = landColor;
                geo.islandPolys.forEach((ip) => {
                    ctx.beginPath();
                    ip.outers.forEach((ring) => {
                        ring.forEach((pt, i) => {
                            const [px, py] = project(pt);
                            if (i === 0) ctx.moveTo(px, py);
                            else ctx.lineTo(px, py);
                        });
                        ctx.closePath();
                    });
                    ctx.fill('evenodd');
                    ctx.stroke();
                });

                if (geo.coastlines.length > 0) {
                    ctx.strokeStyle = shoreColor;
                    ctx.lineWidth = 1.5;
                    geo.coastlines.forEach((line) => {
                        ctx.beginPath();
                        line.forEach((pt, i) => {
                            const [px, py] = project(pt);
                            if (i === 0) ctx.moveTo(px, py);
                            else ctx.lineTo(px, py);
                        });
                        ctx.stroke();
                    });
                }

                if (styleMode === 'clean_vector_grid') {
                    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
                    ctx.lineWidth = 1;
                    const step = targetWidth / 8;
                    for (let gx = step; gx < targetWidth; gx += step) {
                        ctx.beginPath();
                        ctx.moveTo(gx, 0);
                        ctx.lineTo(gx, targetHeight);
                        ctx.stroke();
                    }
                    for (let gy = step; gy < targetHeight; gy += step) {
                        ctx.beginPath();
                        ctx.moveTo(0, gy);
                        ctx.lineTo(targetWidth, gy);
                        ctx.stroke();
                    }
                }

                setStatusVariant('ok');
                setStatusText(`Road-Free Vector Ready (${geo.waterPolys.length} waterbodies)`);
            }

            ctx.restore();

            const normalizedFillOpacity = (fillOpacity || 0) / 100;
            zone.polygons.forEach((poly) => {
                ctx.beginPath();
                poly.outer.forEach((pt, i) => {
                    const [px, py] = project(pt);
                    if (i === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                });
                ctx.closePath();

                poly.inners.forEach((ring) => {
                    ring.forEach((pt, i) => {
                        const [px, py] = project(pt);
                        if (i === 0) ctx.moveTo(px, py);
                        else ctx.lineTo(px, py);
                    });
                    ctx.closePath();
                });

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
            drawEsriSatellite,
            fetchVectorGeography,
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

        const bounds = getZoneBounds(zone, 0);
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

        for (let i = 0; i < zones.length; i++) {
            setCurrentIdx(i);
            setExportStatus(
                `Rendering & exporting ${i + 1} of ${zones.length}: ${zones[i].name}...`
            );
            setProgressPct(Math.round(((i + 1) / zones.length) * 100));
            await renderZoneForIndex(i);
            downloadCanvas(`${sanitizeFilename(zones[i].name)}.png`);
            await new Promise((r) => setTimeout(r, 850));
        }

        setExportStatus(`Done! Exported ${zones.length} PNG files.`);
        setIsBatchExporting(false);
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
                        100% vector coastline, waterbody &amp; landmass renderer. Zero roads, zero
                        API keys, zero blocked tile servers.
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
                                        max={20}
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
                                <label
                                    style={{
                                        ...labelStyle,
                                        flex: 1,
                                        justifyContent: 'center',
                                        paddingTop: '16px',
                                    }}
                                >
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
                            </div>

                            <div style={{ fontSize: '11px', color: '#8b949e', lineHeight: 1.4 }}>
                                Fetches real shoreline, river, lake &amp; island vector polygons from
                                OpenStreetMap Overpass API and renders them natively in pastel green
                                (#e6f7e8) &amp; light blue (#9ed7f5) with zero roads.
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
                                    Batch Export All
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
                                    {idx + 1}. {z.name}
                                </option>
                            ))}
                        </select>
                        <button type="button" onClick={handleNextZone} style={buttonBaseStyle}>
                            Next &rarr;
                        </button>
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