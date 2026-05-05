import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { isSunset } from '../utils/geo.js';

// Reusable Leaflet map wrapper. Imperative ref API exposed via callback `onReady`.
export default function MapView({
  onReady,
  className = '',
  initialCenter = [45.5416, 10.2118],
  initialZoom = 13,
  onUserPan
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: true,
      dragging: true,
      touchZoom: true,
      pinchZoom: true,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      boxZoom: false,
      keyboard: false,
      tap: true
    }).setView(initialCenter, initialZoom);

    const dark = isSunset();
    const url = dark
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
    const tile = L.tileLayer(url, {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 20
    });
    tile.addTo(map);
    tileLayerRef.current = tile;

    mapRef.current = map;

    // Detect manual drag
    let userInteracted = false;
    const onDragStart = () => {
      userInteracted = true;
      onUserPan && onUserPan(true);
    };
    map.on('dragstart', onDragStart);
    map.on('zoomstart', (e) => {
      // Only treat as user pan if it wasn't programmatic
      if (e.target._zoomAnimated && userInteracted) onUserPan && onUserPan(true);
    });

    onReady && onReady(map);

    return () => {
      try {
        map.remove();
      } catch (e) { /* ignore */ }
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={containerRef} className={className} />;
}
