import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import MapView from './MapView.jsx';
import StopsBottomSheet from './StopsBottomSheet.jsx';
import ReportModal from './ReportModal.jsx';
import { haversine, formatDistance } from '../utils/geo.js';
import { speak, setMuted, isMuted } from '../utils/speech.js';
import {
  applyCalibrations,
  setCalibration,
  addReport,
  markUsed,
  getSettings,
  setSettings as saveSettings
} from '../utils/storage.js';
import {
  pickActiveTrip,
  computeDelay,
  formatDelay,
  nowHHMM,
  hhmmToMinutes,
  minutesNow
} from '../utils/time.js';

const ANNOUNCE_500 = 500;
const ANNOUNCE_100 = 100;
const STOP_ENTER_RADIUS = 50;

export default function Navigation({ line: rawLine, direction: rawDirection, onExit }) {
  const line = useMemo(() => applyCalibrations(rawLine), [rawLine]);
  const direction = useMemo(
    () => line.directions.find((d) => d.id === rawDirection.id) || line.directions[0],
    [line, rawDirection]
  );
  const stops = direction.stops;

  const [position, setPosition] = useState(null); // {lat, lon, accuracy, heading}
  const [heading, setHeading] = useState(null);
  const [nextIndex, setNextIndex] = useState(0);
  const [tripStarted, setTripStarted] = useState(false);
  const [delayMin, setDelayMin] = useState(null);
  const [muted, setMutedState] = useState(getSettings().muted);
  const [now, setNow] = useState(new Date());
  const [showReport, setShowReport] = useState(false);
  const [followGps, setFollowGps] = useState(true);
  const [trip, setTrip] = useState(() => pickActiveTrip(direction));
  const [toast, setToast] = useState(null);

  const mapRef = useRef(null);
  const layersRef = useRef({});
  const announcedRef = useRef({}); // {stopIdx: { d500: true, d100: true }}
  const lastDelayRef = useRef(null);

  useEffect(() => {
    setMuted(muted);
    saveSettings({ muted });
  }, [muted]);

  useEffect(() => {
    markUsed(line.line);
  }, [line.line]);

  // tick clock
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Re-pick active trip when clock rolls over significantly
  useEffect(() => {
    if (!tripStarted) {
      setTrip(pickActiveTrip(direction, now));
    }
  }, [now, direction, tripStarted]);

  // Geolocation watch
  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setToast({ text: 'GPS non disponibile su questo dispositivo', type: 'error' });
      return;
    }
    let watchId = null;
    try {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const { latitude, longitude, accuracy, heading: gpsHeading, speed } = pos.coords;
          setPosition({ lat: latitude, lon: longitude, accuracy, heading: gpsHeading, speed });
          if (gpsHeading != null && !isNaN(gpsHeading)) setHeading(gpsHeading);
        },
        (err) => {
          console.warn('geo error', err);
          setToast({ text: 'Errore GPS: ' + err.message, type: 'error' });
        },
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 }
      );
    } catch (e) {
      console.warn('geo watch failed', e);
    }
    return () => {
      if (watchId != null) {
        try { navigator.geolocation.clearWatch(watchId); } catch (e) { /* ignore */ }
      }
    };
  }, []);

  // Device orientation for compass-based heading fallback
  useEffect(() => {
    let handler = null;
    const attach = () => {
      handler = (e) => {
        const h = e.webkitCompassHeading != null ? e.webkitCompassHeading : (360 - (e.alpha || 0));
        if (h != null && !isNaN(h)) setHeading(h);
      };
      window.addEventListener('deviceorientationabsolute', handler, true);
      window.addEventListener('deviceorientation', handler, true);
    };
    try {
      // iOS 13+ requires permission
      if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
        // Don't request automatically; will rely on GPS heading
        attach();
      } else {
        attach();
      }
    } catch (e) { /* ignore */ }
    return () => {
      if (handler) {
        try {
          window.removeEventListener('deviceorientationabsolute', handler, true);
          window.removeEventListener('deviceorientation', handler, true);
        } catch (e) { /* ignore */ }
      }
    };
  }, []);

  // Build map static layers once map is ready
  const onMapReady = (map) => {
    mapRef.current = map;

    const latlngs = stops.map((s) => [s.lat, s.lon]);
    // White outline polyline behind
    const outline = L.polyline(latlngs, {
      color: '#ffffff',
      weight: 12,
      opacity: 0.9,
      lineCap: 'round',
      lineJoin: 'round'
    }).addTo(map);
    const main = L.polyline(latlngs, {
      color: '#1E88E5',
      weight: 8,
      opacity: 1,
      lineCap: 'round',
      lineJoin: 'round'
    }).addTo(map);

    // Faded grey for upcoming
    const upcoming = L.polyline([], {
      color: '#94a3b8',
      weight: 4,
      opacity: 0.6,
      dashArray: '6,8'
    }).addTo(map);

    // Stop markers
    const stopMarkers = stops.map((s, i) =>
      L.marker([s.lat, s.lon], {
        icon: L.divIcon({
          className: '',
          html: `<div class="${i === 0 ? 'stop-pin-blue' : 'stop-pin-blue'}"></div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9]
        })
      }).addTo(map)
    );

    // Next stop highlight (red pin)
    const nextPin = L.marker([stops[0].lat, stops[0].lon], {
      icon: L.divIcon({
        className: '',
        html: '<div class="stop-pin"></div>',
        iconSize: [22, 30],
        iconAnchor: [11, 28]
      })
    }).addTo(map);

    // GPS arrow + accuracy circle
    const gpsArrow = L.marker([stops[0].lat, stops[0].lon], {
      icon: L.divIcon({
        className: '',
        html: '<div class="gps-arrow"><div class="gps-arrow-inner" style="transform:rotate(0deg)"></div></div>',
        iconSize: [36, 36],
        iconAnchor: [18, 18]
      }),
      interactive: false,
      keyboard: false
    });
    const accCircle = L.circle([stops[0].lat, stops[0].lon], {
      radius: 0,
      color: '#1E88E5',
      fillColor: '#1E88E5',
      fillOpacity: 0.15,
      weight: 1,
      interactive: false
    });

    layersRef.current = {
      outline,
      main,
      upcoming,
      stopMarkers,
      nextPin,
      gpsArrow,
      accCircle
    };

    // Fit to route initially
    try {
      map.fitBounds(L.latLngBounds(latlngs).pad(0.1));
    } catch (e) { /* ignore */ }
  };

  // Update map layers on position / nextIndex change
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers.gpsArrow) return;

    if (position) {
      const ll = [position.lat, position.lon];
      if (!map.hasLayer(layers.gpsArrow)) layers.gpsArrow.addTo(map);
      if (!map.hasLayer(layers.accCircle)) layers.accCircle.addTo(map);
      layers.gpsArrow.setLatLng(ll);
      layers.accCircle.setLatLng(ll);
      layers.accCircle.setRadius(position.accuracy || 0);

      // rotate inner arrow
      const rot = heading != null ? heading : 0;
      const el = layers.gpsArrow.getElement();
      if (el) {
        const inner = el.querySelector('.gps-arrow-inner');
        if (inner) inner.style.transform = `rotate(${rot}deg)`;
      }

      if (followGps) {
        try {
          map.setView(ll, 17, { animate: true });
          // rotate map by counter-rotating tile pane (visual rotation only)
          const pane = map.getPane('mapPane');
          if (pane) pane.style.transform = `${pane.style.transform.replace(/rotate\([^)]*\)/, '')} rotate(${-rot}deg)`;
        } catch (e) { /* ignore */ }
      }
    }

    // Update next pin
    if (stops[nextIndex]) {
      layers.nextPin.setLatLng([stops[nextIndex].lat, stops[nextIndex].lon]);
    }
    // Upcoming faded polyline
    const upcomingLatLngs = stops.slice(nextIndex).map((s) => [s.lat, s.lon]);
    layers.upcoming.setLatLngs(upcomingLatLngs);
  }, [position, heading, nextIndex, followGps, stops]);

  // Auto-advance nextIndex when within radius and announce
  useEffect(() => {
    if (!position || nextIndex >= stops.length) return;
    const target = stops[nextIndex];
    const d = haversine(position.lat, position.lon, target.lat, target.lon);

    const ann = announcedRef.current[nextIndex] || {};
    if (d < ANNOUNCE_500 && d > ANNOUNCE_100 && !ann.d500) {
      speak(`Tra 500 metri, fermata ${target.name}`);
      ann.d500 = true;
      announcedRef.current[nextIndex] = ann;
    }
    if (d < ANNOUNCE_100 && d > STOP_ENTER_RADIUS && !ann.d100) {
      speak(`Fermata in arrivo, ${target.name}`);
      ann.d100 = true;
      announcedRef.current[nextIndex] = ann;
    }
    if (d < STOP_ENTER_RADIUS) {
      // auto-complete
      setNextIndex((i) => Math.min(i + 1, stops.length));
    }
  }, [position, nextIndex, stops]);

  // Compute delay
  useEffect(() => {
    if (!tripStarted || !trip || !position || nextIndex >= stops.length) return;
    const next = stops[nextIndex];
    const prev = nextIndex > 0 ? stops[nextIndex - 1] : null;
    const distToNext = haversine(position.lat, position.lon, next.lat, next.lon);
    const segLen = prev ? haversine(prev.lat, prev.lon, next.lat, next.lon) : distToNext;
    const d = computeDelay(trip, nextIndex, distToNext, segLen);
    if (d != null) {
      setDelayMin(d);
      const rounded = Math.round(d);
      const lastRounded = lastDelayRef.current != null ? Math.round(lastDelayRef.current) : null;
      if (lastRounded == null || Math.abs(rounded - lastRounded) >= 2) {
        lastDelayRef.current = d;
        if (Math.abs(rounded) >= 2) {
          if (rounded > 0) speak(`Attenzione, ritardo di ${rounded} minuti`);
          else speak(`Attenzione, anticipo di ${Math.abs(rounded)} minuti`);
        }
      }
    }
  }, [position, nextIndex, trip, tripStarted, stops]);

  const handleLongPressStop = (idx) => {
    if (!position) {
      setToast({ text: 'GPS non disponibile per la calibrazione', type: 'error' });
      return;
    }
    if (!confirm(`Calibrare "${stops[idx].name}" alla posizione attuale?`)) return;
    setCalibration(line.line, direction.id, stops[idx].id, position.lat, position.lon);
    setToast({ text: 'Posizione calibrata ✓', type: 'ok' });
    // Reload page-level data: easiest is to mutate the in-memory stop reference
    stops[idx].lat = position.lat;
    stops[idx].lon = position.lon;
    stops[idx].calibrated = true;
  };

  const handleReportSelect = (option) => {
    addReport({
      lineCode: line.line,
      directionId: direction.id,
      type: option.id,
      label: option.label,
      timestamp: Date.now(),
      lat: position?.lat,
      lon: position?.lon
    });
    setShowReport(false);
    setToast({ text: 'Segnalazione salvata', type: 'ok' });
  };

  // Auto-clear toast
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(id);
  }, [toast]);

  const startTime = trip?.times?.find((t) => t) || '--:--';
  const endTime = trip?.times?.slice().reverse().find((t) => t) || '--:--';
  const delayInfo = formatDelay(tripStarted ? delayMin : null);
  const nextStop = stops[nextIndex];
  const distToNext = nextStop && position
    ? haversine(position.lat, position.lon, nextStop.lat, nextStop.lon)
    : null;
  const schedNext = trip?.times?.[nextIndex];

  return (
    <div className="relative h-full w-full bg-arriva-dark overflow-hidden">
      {/* Top bar */}
      <div className="absolute top-0 left-0 right-0 z-[1100] bg-slate-900/90 backdrop-blur shadow-lg">
        <div className="flex items-center justify-between px-3 py-2 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {tripStarted ? (
              <button
                onClick={() => {
                  if (confirm('Terminare la corsa?')) {
                    setTripStarted(false);
                    setDelayMin(null);
                    onExit();
                  }
                }}
                className="bg-red-600 text-white text-xs font-bold px-2 py-1 rounded"
              >
                ■ TERMINA
              </button>
            ) : (
              <button
                onClick={onExit}
                className="text-slate-300 text-xl px-1"
                aria-label="Indietro"
              >
                ←
              </button>
            )}
            <div className="flex flex-col min-w-0">
              <div className="text-arriva-blue font-black text-sm leading-none">{line.line}</div>
              <div className="text-slate-300 text-[11px] leading-tight truncate">
                {startTime} → {endTime}
              </div>
            </div>
          </div>

          <div
            className={`px-2 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${
              delayInfo.color === 'green'
                ? 'bg-emerald-600 text-white'
                : delayInfo.color === 'red'
                ? 'bg-red-600 text-white'
                : delayInfo.color === 'blue'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-700 text-slate-300'
            }`}
          >
            {delayInfo.text}
          </div>

          <div className="flex items-center gap-2">
            <div className="text-white text-sm font-mono">{nowHHMM(now)}</div>
            <button
              onClick={() => {
                const v = !muted;
                setMutedState(v);
              }}
              className="text-xl"
              aria-label="Mute"
            >
              {muted ? '🔇' : '🔊'}
            </button>
          </div>
        </div>
      </div>

      {/* Map */}
      <MapView
        className="absolute inset-0"
        onReady={onMapReady}
        onUserPan={() => setFollowGps(false)}
        initialCenter={[stops[0].lat, stops[0].lon]}
        initialZoom={13}
      />

      {/* Floating next-stop card */}
      {nextStop && (
        <div className="absolute left-3 right-3 top-16 z-[1050] pointer-events-none">
          <div className="bg-slate-900/85 backdrop-blur rounded-xl px-4 py-3 shadow-xl border border-slate-700/50">
            <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
              Prossima fermata
            </div>
            <div className="text-white text-lg font-bold leading-tight">{nextStop.name}</div>
            <div className="flex justify-between items-center mt-1">
              <div className="text-slate-300 text-sm font-mono">
                {formatDistance(distToNext)}
              </div>
              {schedNext && (
                <div className="text-slate-300 text-sm font-mono">{schedNext}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Recenter button */}
      {!followGps && (
        <button
          onClick={() => {
            setFollowGps(true);
            if (position && mapRef.current) {
              try {
                mapRef.current.setView([position.lat, position.lon], 17);
              } catch (e) { /* ignore */ }
            }
          }}
          className="absolute right-3 top-32 z-[1050] bg-white text-slate-900 w-12 h-12 rounded-full shadow-xl flex items-center justify-center text-2xl"
          aria-label="Ricentra"
        >
          📍
        </button>
      )}

      {/* SEGNALA PROBLEMA floating button */}
      <button
        onClick={() => setShowReport(true)}
        className="absolute left-3 z-[1050] bg-red-600 hover:bg-red-500 text-white font-bold px-3 py-2 rounded-xl shadow-xl text-xs"
        style={{ bottom: 'calc(28vh + 16px)' }}
      >
        ⚠️ SEGNALA
      </button>

      {/* Toast */}
      {toast && (
        <div
          className={`absolute top-20 left-1/2 -translate-x-1/2 z-[1300] px-4 py-2 rounded-xl shadow-xl text-sm font-semibold ${
            toast.type === 'error' ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* AVVIA CORSA */}
      {!tripStarted && (
        <div className="absolute left-0 right-0 z-[1100]" style={{ bottom: 'calc(28vh + 8px)' }}>
          <div className="px-3">
            <button
              onClick={() => {
                setTripStarted(true);
                lastDelayRef.current = null;
                announcedRef.current = {};
                speak(`Corsa avviata, linea ${line.line}`);
              }}
              className="w-full bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] transition rounded-2xl py-4 text-white text-xl font-bold shadow-2xl"
            >
              ▶ AVVIA CORSA
            </button>
          </div>
        </div>
      )}

      {/* Bottom sheet */}
      <StopsBottomSheet
        stops={stops}
        nextIndex={nextIndex}
        trip={trip}
        onLongPressStop={handleLongPressStop}
      />

      {showReport && (
        <ReportModal
          onClose={() => setShowReport(false)}
          onSelect={handleReportSelect}
        />
      )}
    </div>
  );
}
