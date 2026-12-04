import type { MapNode, MapBridge } from '@deephorizon/shared';
import React, { useEffect, useRef, useState } from 'react';

interface StageMapViewerProps {
    nodes?: MapNode[];
    bridges?: MapBridge[];
    bgImageUrl?: string | null;
    initialScale?: number;
    visitedNodeIds?: string[];
    currentNodeId?: string | null;
    renderCurrentMarker?: (node: MapNode) => React.ReactNode;
}

export function StageMapViewer({
    nodes = [],
    bridges = [],
    bgImageUrl = null,
    initialScale = 1,
    visitedNodeIds = [],
    currentNodeId = null,
    renderCurrentMarker,
}: StageMapViewerProps) {
    const [bgImageSize, setBgImageSize] = useState<{ width: number; height: number } | null>(null);
    const [viewScale, setViewScale] = useState<number>(initialScale);

    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!bgImageUrl) {
            setBgImageSize(null);
            return;
        }

        let cancelled = false;
        const img = new Image();
        img.onload = () => {
            if (cancelled) return;
            const naturalW = img.naturalWidth || 1000;
            const naturalH = img.naturalHeight || 400;
            setBgImageSize({ width: naturalW, height: naturalH });

            const containerW = containerRef.current?.clientWidth || naturalW;
            if (containerW > 0 && naturalW > containerW && initialScale === 1) {
                setViewScale(Math.max(0.2, Math.min(3, Number((containerW / naturalW).toFixed(2)))));
            }
        };
        img.src = bgImageUrl;

        return () => {
            cancelled = true;
        };
    }, [bgImageUrl, initialScale]);

    const safeNodes = Array.isArray(nodes) ? nodes : [];
    const safeBridges = Array.isArray(bridges) ? bridges : [];
    const visitedSet = new Set(Array.isArray(visitedNodeIds) ? visitedNodeIds : []);
    const currentNode = safeNodes.find((n) => n.id === currentNodeId) ?? null;

    const baseWidth = bgImageSize ? bgImageSize.width : 1000;
    const baseHeight = bgImageSize ? bgImageSize.height : 400;
    const scaledWidth = Math.max(120, Math.round(baseWidth * viewScale));
    const scaledHeight = Math.max(120, Math.round(baseHeight * viewScale));

    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                backgroundColor: '#1f2937',
                border: '1px solid #374151',
                borderRadius: '6px',
                padding: '0.85rem',
                color: '#f3f4f6',
            }}
        >
            {/* Scale Controls */}
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '12px',
                    color: '#d1d5db',
                    flexWrap: 'wrap',
                }}
            >
                <span>Scale:</span>
                <button
                    type="button"
                    onClick={() => setViewScale((s) => Math.max(0.2, Number((s - 0.1).toFixed(2))))}
                    style={{
                        backgroundColor: '#374151',
                        color: '#f3f4f6',
                        border: '1px solid #4b5563',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontSize: '12px',
                        cursor: 'pointer',
                    }}
                >
                    -
                </button>
                <input
                    type="range"
                    min={0.2}
                    max={3}
                    step={0.05}
                    value={viewScale}
                    onChange={(e) => setViewScale(parseFloat(e.target.value) || 1)}
                    style={{ width: '140px', cursor: 'pointer' }}
                />
                <button
                    type="button"
                    onClick={() => setViewScale((s) => Math.min(3, Number((s + 0.1).toFixed(2))))}
                    style={{
                        backgroundColor: '#374151',
                        color: '#f3f4f6',
                        border: '1px solid #4b5563',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontSize: '12px',
                        cursor: 'pointer',
                    }}
                >
                    +
                </button>
                <button
                    type="button"
                    onClick={() => setViewScale(1)}
                    style={{
                        backgroundColor: '#374151',
                        color: '#f3f4f6',
                        border: '1px solid #4b5563',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontSize: '12px',
                        cursor: 'pointer',
                    }}
                >
                    100%
                </button>
                <span style={{ color: '#9ca3af' }}>
                    {Math.round(viewScale * 100)}% ({scaledWidth} × {scaledHeight}px)
                </span>
                <span style={{ marginLeft: 'auto', color: '#9ca3af' }}>
                    Visited: {visitedSet.size}
                </span>
            </div>

            {/* Viewport Container */}
            <div
                ref={containerRef}
                style={{
                    position: 'relative',
                    width: '100%',
                    maxHeight: '1200px',
                    backgroundColor: '#111827',
                    border: '1px solid #4b5563',
                    borderRadius: '4px',
                    overflow: 'auto',
                }}
            >
                <div
                    style={{
                        position: 'relative',
                        width: `${scaledWidth}px`,
                        height: `${scaledHeight}px`,
                    }}
                >
                    <div
                        style={{
                            position: 'relative',
                            width: `${baseWidth}px`,
                            height: `${baseHeight}px`,
                            transform: `scale(${viewScale})`,
                            transformOrigin: 'top left',
                        }}
                    >
                        {bgImageUrl && (
                            <img
                                src={bgImageUrl}
                                alt="Stage map"
                                draggable={false}
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: `${baseWidth}px`,
                                    height: `${baseHeight}px`,
                                    maxWidth: 'none',
                                    pointerEvents: 'none',
                                    userSelect: 'none',
                                    zIndex: 0,
                                }}
                            />
                        )}

                        <svg
                            style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                width: `${baseWidth}px`,
                                height: `${baseHeight}px`,
                                pointerEvents: 'none',
                                zIndex: 5,
                            }}
                        >
                            <defs>
                                <marker
                                    id="viewer-arrow"
                                    viewBox="0 0 10 10"
                                    refX="20"
                                    refY="5"
                                    markerWidth="6"
                                    markerHeight="6"
                                    orient="auto-start-reverse"
                                >
                                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#9ca3af" />
                                </marker>
                            </defs>
                            {safeBridges.map((bridge, idx) => {
                                const fromNode = safeNodes.find((n) => n.id === bridge.from);
                                const toNode = safeNodes.find((n) => n.id === bridge.to);
                                if (!fromNode || !toNode) return null;

                                const isTraversed =
                                    visitedSet.has(bridge.from) && visitedSet.has(bridge.to);

                                return (
                                    <line
                                        key={`${bridge.from}-${bridge.to}-${idx}`}
                                        x1={fromNode.x}
                                        y1={fromNode.y}
                                        x2={toNode.x}
                                        y2={toNode.y}
                                        stroke={isTraversed ? '#34d399' : '#9ca3af'}
                                        strokeWidth="3"
                                        markerEnd="url(#viewer-arrow)"
                                    />
                                );
                            })}
                        </svg>

                        {safeNodes.map((node) => {
                            const isVisited = visitedSet.has(node.id);
                            const isCurrent = currentNodeId === node.id;

                            return (
                                <div
                                    key={node.id}
                                    data-node-id={node.id}
                                    data-node-index={node.nodeIndex}
                                    data-visited={isVisited ? 'true' : 'false'}
                                    data-current={isCurrent ? 'true' : 'false'}
                                    style={{
                                        position: 'absolute',
                                        left: `${node.x - 24}px`,
                                        top: `${node.y - 24}px`,
                                        width: '48px',
                                        height: '48px',
                                        borderRadius: '50%',
                                        backgroundColor: isCurrent
                                            ? '#2563eb'
                                            : isVisited
                                            ? '#065f46'
                                            : '#374151',
                                        border: `2px solid ${
                                            isCurrent ? '#93c5fd' : isVisited ? '#34d399' : '#6b7280'
                                        }`,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: '#ffffff',
                                        fontSize: '12px',
                                        fontWeight: 'bold',
                                        userSelect: 'none',
                                        zIndex: isCurrent ? 12 : 10,
                                    }}
                                >
                                    {node.nodeIndex}
                                </div>
                            );
                        })}

                        {currentNode && (
                            <div
                                data-current-position-marker="true"
                                style={{
                                    position: 'absolute',
                                    left: `${currentNode.x}px`,
                                    top: `${currentNode.y - 34}px`,
                                    transform: 'translate(-50%, -100%)',
                                    pointerEvents: 'none',
                                    userSelect: 'none',
                                    zIndex: 20,
                                }}
                            >
                                {renderCurrentMarker ? (
                                    renderCurrentMarker(currentNode)
                                ) : (
                                    <div
                                        style={{
                                            width: '18px',
                                            height: '18px',
                                            borderRadius: '50%',
                                            backgroundColor: '#facc15',
                                            border: '3px solid #111827',
                                            boxShadow: '0 2px 6px rgba(0, 0, 0, 0.6)',
                                        }}
                                    />
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}