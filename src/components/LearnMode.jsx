import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import MapView from './MapView.jsx';
import { haversine, totalRouteDistance, formatDistance } from '../utils/geo.js';
import { upsertLine } from '../utils/storage.js';

const SLOW_KMH = 3;
const SLOW_TRIGGER_SECONDS = 15;
const TRACK_INTERVAL_MS = 3000;

function nowHM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

export default function LearnMode({ onExit }) {
  const [phase, setPhase] = useState('setup'); // setup | recording | summary
  const [lineCode, setLineCode] = useState('');
  const [directionLabel, setDirectionLabel] = useState('');
  const [departureTime, setDepartureTime] = useState(nowHM());

  const [position, setPosition] = useState(null);
  const [track, setTrack] = useState([]); // [{lat, lon, speed, heading, timestamp}]
  const [stops, setStops] = useState([]); // [{lat, lon, timestamp, name, order, speed}]
  const [elapsed, setElapsed] = useState(0);
  const [showAddStop, setShowAddStop] = useState(false);
  const [stopName, setStopName] = useState('');
  const [suggestion, setSuggestion] = useState(null);

  const startedAtRef = useRef(null);
  const lastTrackAtRef = useRef(0);
  const slowSinceRef = useRef(null);
  const suggestionShownForRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef({});

  // Watch GPS
  useEffect(() => {
    if (phase !== 'recording') return;
    if (!('geolocation' in navigator)) return;
    let watchId = null;
    try {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const { latitude, longitude, accuracy, heading, speed } = pos.coords;
          const point = {
            lat: latitude,
            lon: longitude,
            accuracy,
            heading,
            speed,
            timestamp: Date.now()
          };
          setPosition(point);

          const nowMs = Date.now();
          if (nowMs - lastTrackAtRef.current >= TRACK_INTERVAL_MS) {
            lastTrackAtRef.current = nowMs;
            setTrack((t) => [...t, point]);
          }

          // smart slow-down detector
          const speedKmh = speed != null ? speed * 3.6 : 0;
          if (speedKmh < SLOW_KMH) {
            if (!slowSinceRef.current) slowSinceRef.current = nowMs;
            const slowFor = (nowMs - slowSinceRef.current) / 1000;
            if (
              slowFor >= SLOW_TRIGGER_SECONDS &&
              suggestionShownForRef.current !== slowSinceRef.current
            ) {
              suggestionShownForRef.current = slowSinceRef.current;
              setSuggestion({
                at: slowSinceRef.current,
                seconds: Math.round(slowFor),
                lat: latitude,
                lon: longitude
              });
            }
          } else {
            slowSinceRef.current = null;
          }
        },
        (err) => console.warn('learn geo error', err),
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 }
      );
    } catch (e) { /* ignore */ }
    return () => {
      if (watchId != null) {
        try { navigator.geolocation.clearWatch(watchId); } catch (e) { /* ignore */ }
      }
    };
  }, [phase]);

  // Tick elapsed
  useEffect(() => {
    if (phase !== 'recording') return;
    if (!startedAtRef.current) startedAtRef.current = Date.now();
    const id = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  // Map layers
  const onMapReady = (map) => {
    mapRef.current = map;
    const path = L.polyline([], {
      color: '#ef4444',
      weight: 6,
      opacity: 0.9,
      lineCap: 'round'
    }).addTo(map);
    layersRef.current = { path, stopMarkers: [] };
  };

  // Update map on position/track/stops change
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers.path) return;
    const latlngs = track.map((p) => [p.lat, p.lon]);
    layers.path.setLatLngs(latlngs);
    if (position) {
      try {
        map.setView([position.lat, position.lon], Math.max(map.getZoom(), 16));
      } catch (e) { /* ignore */ }
    }
  }, [track, position]);

  // Add new stop markers
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map) return;
    // remove old
    (layers.stopMarkers || []).forEach((m) => {
      try { map.removeLayer(m); } catch (e) { /* ignore */ }
    });
    layers.stopMarkers = stops.map((s) =>
      L.marker([s.lat, s.lon], {
        icon: L.divIcon({
          className: '',
          html: '<div class="stop-pin-blue"></div>',
          iconSize: [18, 18],
          iconAnchor: [9, 9]
        })
      }).addTo(map)
    );
  }, [stops]);

  const addStop = () => {
    if (!position) {
      alert('GPS non ancora disponibile');
      return;
    }
    setStopName('');
    setShowAddStop(true);
  };

  const confirmAddStop = () => {
    if (!position) return;
    const name = (stopName || `Fermata ${stops.length + 1}`).trim();
    const newStop = {
      lat: position.lat,
      lon: position.lon,
      timestamp: Date.now(),
      name,
      order: stops.length + 1,
      speed: position.speed != null ? position.speed * 3.6 : null
    };
    setStops((s) => [...s, newStop]);
    setShowAddStop(false);
    setSuggestion(null);
    try {
      navigator.vibrate && navigator.vibrate([60, 40, 60]);
    } catch (e) { /* ignore */ }
  };

  const startRecording = () => {
    if (!lineCode.trim()) {
      alert('Inserisci il numero di linea');
      return;
    }
    if (!directionLabel.trim()) {
      alert('Inserisci la direzione');
      return;
    }
    startedAtRef.current = Date.now();
    setTrack([]);
    setStops([]);
    setElapsed(0);
    setPhase('recording');
  };

  const finishRecording = () => {
    if (stops.length < 2) {
      if (!confirm(`Hai registrato solo ${stops.length} fermate. Terminare comunque?`)) return;
    }
    setPhase('summary');
  };

  const totalDist = useMemo(() => totalRouteDistance(track), [track]);

  const buildAndSave = () => {
    // Build a line in the same format as default lines, with 1 direction.
    const dirId = directionLabel
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 20) || 'DIR_1';
    // Times derived from stop timestamps relative to departure
    const depMins = (() => {
      const [h, m] = departureTime.split(':').map(Number);
      return (h || 0) * 60 + (m || 0);
    })();
    const t0 = stops[0]?.timestamp || startedAtRef.current;
    const times = stops.map((s) => {
      const offsetMin = (s.timestamp - t0) / 60000;
      const total = depMins + offsetMin;
      const hh = Math.floor(total / 60) % 24;
      const mm = Math.floor(total % 60);
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    });

    const line = {
      line: lineCode.trim().toUpperCase(),
      description: directionLabel.trim(),
      source: 'learned',
      learnedAt: Date.now(),
      track,
      directions: [
        {
          id: dirId,
          label: directionLabel.trim().toUpperCase(),
          stops: stops.map((s, i) => ({
            id: i + 1,
            name: s.name,
            lat: s.lat,
            lon: s.lon
          })),
          trips: [
            {
              id: `LEARNED_${Date.now()}`,
              type: 'FER',
              days: '123456',
              times
            }
          ]
        }
      ]
    };
    upsertLine(line);
    return line;
  };

  const exportJSON = () => {
    const line = buildAndSave();
    const blob = new Blob([JSON.stringify(line, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${line.line}_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // -------- SETUP PHASE --------
  if (phase === 'setup') {
    return (
      <div className="h-full w-full bg-slate-900 p-4 overflow-y-auto">
        <div className="max-w-md mx-auto">
          <div className="flex items-center gap-2 mb-6">
            <button onClick={onExit} className="text-2xl text-slate-300">←</button>
            <h1 className="text-2xl font-bold">Apprendi nuovo percorso</h1>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Numero linea</label>
              <input
                type="text"
                value={lineCode}
                onChange={(e) => setLineCode(e.target.value)}
                placeholder="es. LS013"
                className="w-full bg-slate-800 rounded-lg p-3 text-white border border-slate-700 focus:outline-none focus:border-arriva-blue"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Direzione</label>
              <input
                type="text"
                value={directionLabel}
                onChange={(e) => setDirectionLabel(e.target.value)}
                placeholder="es. Brescia → Cremona"
                className="w-full bg-slate-800 rounded-lg p-3 text-white border border-slate-700 focus:outline-none focus:border-arriva-blue"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Orario di partenza</label>
              <input
                type="time"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="w-full bg-slate-800 rounded-lg p-3 text-white border border-slate-700 focus:outline-none focus:border-arriva-blue"
              />
            </div>
            <button
              onClick={startRecording}
              className="w-full bg-red-600 hover:bg-red-500 active:scale-[0.99] transition rounded-2xl py-4 text-white text-xl font-bold mt-6"
            >
              ● AVVIA REGISTRAZIONE
            </button>
          </div>
        </div>
      </div>
    );
  }

  // -------- SUMMARY PHASE --------
  if (phase === 'summary') {
    const durationMin = Math.floor(elapsed / 60);
    const durationSec = elapsed % 60;
    return (
      <div className="h-full w-full bg-slate-900 flex flex-col">
        <div className="bg-slate-800 p-4 flex items-center justify-between">
          <h1 className="text-lg font-bold">Riepilogo registrazione</h1>
          <button onClick={onExit} className="text-slate-400">Chiudi</button>
        </div>
        <div className="flex-1 relative">
          <MapView
            className="absolute inset-0"
            initialCenter={position ? [position.lat, position.lon] : [45.5416, 10.2118]}
            initialZoom={13}
            onReady={(map) => {
              mapRef.current = map;
              if (track.length > 1) {
                const latlngs = track.map((p) => [p.lat, p.lon]);
                L.polyline(latlngs, { color: '#1E88E5', weight: 6 }).addTo(map);
                stops.forEach((s) =>
                  L.marker([s.lat, s.lon], {
                    icon: L.divIcon({
                      className: '',
                      html: '<div class="stop-pin-blue"></div>',
                      iconSize: [18, 18],
                      iconAnchor: [9, 9]
                    })
                  }).addTo(map)
                );
                try {
                  map.fitBounds(L.latLngBounds(latlngs).pad(0.1));
                } catch (e) { /* ignore */ }
              }
            }}
          />
        </div>
        <div className="bg-slate-800 p-4 grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="text-2xl font-bold">{durationMin}m {durationSec}s</div>
            <div className="text-xs text-slate-400">durata</div>
          </div>
          <div>
            <div className="text-2xl font-bold">{formatDistance(totalDist)}</div>
            <div className="text-xs text-slate-400">distanza</div>
          </div>
          <div>
            <div className="text-2xl font-bold">{stops.length}</div>
            <div className="text-xs text-slate-400">fermate</div>
          </div>
        </div>
        <div className="p-3 grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              buildAndSave();
              alert('Linea salvata in localStorage');
              onExit();
            }}
            className="bg-emerald-600 rounded-xl py-3 font-bold text-white"
          >
            💾 SALVA
          </button>
          <button
            onClick={exportJSON}
            className="bg-slate-700 rounded-xl py-3 font-bold text-white"
          >
            ⬇ ESPORTA JSON
          </button>
        </div>
      </div>
    );
  }

  // -------- RECORDING PHASE --------
  const elapsedM = Math.floor(elapsed / 60);
  const elapsedS = elapsed % 60;
  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-900">
      <div className="absolute top-0 left-0 right-0 z-[1100] bg-slate-900/95 backdrop-blur shadow-lg">
        <div className="flex items-center justify-between px-3 py-2">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-red-500 blink" />
            <span className="text-white text-xs font-bold">REGISTRAZIONE IN CORSO</span>
          </div>
          <div className="flex items-center gap-3 text-white text-sm font-mono">
            <span>{String(elapsedM).padStart(2, '0')}:{String(elapsedS).padStart(2, '0')}</span>
            <span>· {stops.length} ferm.</span>
          </div>
        </div>
      </div>

      <MapView
        className="absolute inset-0"
        onReady={onMapReady}
        initialCenter={[45.5416, 10.2118]}
        initialZoom={15}
      />

      {/* Suggestion banner */}
      {suggestion && (
        <div className="absolute top-12 left-3 right-3 z-[1200] bg-amber-500 text-slate-900 rounded-xl p-3 shadow-xl flex items-center gap-3">
          <span className="text-2xl">⚠️</span>
          <div className="flex-1 text-sm font-semibold">
            Sei fermo da {suggestion.seconds} secondi. Era una fermata?
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => { setSuggestion(null); addStop(); }}
              className="bg-emerald-700 text-white font-bold px-3 py-1 rounded"
            >
              SÌ
            </button>
            <button
              onClick={() => setSuggestion(null)}
              className="bg-slate-800 text-white font-bold px-3 py-1 rounded"
            >
              NO
            </button>
          </div>
        </div>
      )}

      <div className="absolute left-0 right-0 bottom-0 z-[1100] p-3 space-y-2 bg-gradient-to-t from-slate-900 via-slate-900/90 to-transparent pt-10">
        <button
          onClick={addStop}
          className="w-full bg-arriva-blue hover:bg-blue-600 active:scale-[0.99] rounded-2xl py-5 text-white text-xl font-bold shadow-2xl"
        >
          ➕ AGGIUNGI FERMATA QUI
        </button>
        <button
          onClick={finishRecording}
          className="w-full bg-red-600 hover:bg-red-500 rounded-xl py-3 text-white font-bold"
        >
          ■ TERMINA REGISTRAZIONE
        </button>
      </div>

      {showAddStop && (
        <div className="fixed inset-0 z-[2000] bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-800 rounded-2xl p-4 w-full max-w-md">
            <div className="text-lg font-bold mb-3">Nome fermata</div>
            <input
              autoFocus
              value={stopName}
              onChange={(e) => setStopName(e.target.value)}
              placeholder={`Fermata ${stops.length + 1}`}
              className="w-full bg-slate-900 rounded-lg p-3 text-white border border-slate-700 focus:outline-none focus:border-arriva-blue"
            />
            <div className="grid grid-cols-2 gap-2 mt-4">
              <button
                onClick={() => setShowAddStop(false)}
                className="bg-slate-700 rounded-xl py-3 font-bold"
              >
                Annulla
              </button>
              <button
                onClick={confirmAddStop}
                className="bg-emerald-600 rounded-xl py-3 font-bold"
              >
                Salva
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
