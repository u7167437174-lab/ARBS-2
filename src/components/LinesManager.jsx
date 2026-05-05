import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import MapView from './MapView.jsx';
import {
  getLines,
  deleteLine,
  upsertLine,
  getLastUsed,
  applyCalibrations
} from '../utils/storage.js';

function fmtRelative(ts) {
  if (!ts) return 'mai';
  const diff = Date.now() - ts;
  const d = Math.floor(diff / 86400000);
  if (d === 0) return 'oggi';
  if (d === 1) return 'ieri';
  if (d < 7) return `${d} giorni fa`;
  return new Date(ts).toLocaleDateString('it-IT');
}

export default function LinesManager({ mode = 'manage', onBack, onPick }) {
  const [lines, setLines] = useState([]);
  const [preview, setPreview] = useState(null); // {line, direction}
  const fileInputRef = useRef(null);
  const lastUsed = getLastUsed();

  const reload = () => setLines(getLines());

  useEffect(() => {
    reload();
  }, []);

  const handleDelete = (lineCode) => {
    if (!confirm(`Eliminare la linea ${lineCode}?`)) return;
    deleteLine(lineCode);
    reload();
    if (preview && preview.line.line === lineCode) setPreview(null);
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (!data.line || !Array.isArray(data.directions)) {
          alert('JSON non valido: manca "line" o "directions"');
          return;
        }
        upsertLine(data);
        reload();
        alert(`Linea ${data.line} importata`);
      } catch (err) {
        alert('Errore parsing JSON: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // ---------------- PREVIEW ----------------
  if (preview) {
    const calibrated = applyCalibrations(preview.line);
    const dir = calibrated.directions.find((d) => d.id === preview.direction.id) || calibrated.directions[0];
    return (
      <div className="h-full w-full flex flex-col bg-slate-900">
        <div className="bg-slate-800 p-3 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <button onClick={() => setPreview(null)} className="text-slate-300 text-2xl">←</button>
            <div className="min-w-0">
              <div className="text-arriva-blue font-bold text-sm">{calibrated.line}</div>
              <div className="text-white text-xs truncate">{dir.label}</div>
            </div>
          </div>
          {mode === 'pick' && (
            <button
              onClick={() => onPick(calibrated, dir)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-2 rounded-lg text-sm"
            >
              ▶ AVVIA
            </button>
          )}
        </div>
        <div className="flex-1 relative">
          <MapView
            className="absolute inset-0"
            initialCenter={[dir.stops[0].lat, dir.stops[0].lon]}
            initialZoom={12}
            onReady={(map) => {
              const latlngs = dir.stops.map((s) => [s.lat, s.lon]);
              L.polyline(latlngs, { color: '#1E88E5', weight: 6 }).addTo(map);
              dir.stops.forEach((s) =>
                L.marker([s.lat, s.lon], {
                  icon: L.divIcon({
                    className: '',
                    html: '<div class="stop-pin-blue"></div>',
                    iconSize: [18, 18],
                    iconAnchor: [9, 9]
                  })
                })
                  .bindTooltip(s.name)
                  .addTo(map)
              );
              try {
                map.fitBounds(L.latLngBounds(latlngs).pad(0.15));
              } catch (e) { /* ignore */ }
            }}
          />
        </div>
        {calibrated.directions.length > 1 && (
          <div className="bg-slate-800 p-2 flex gap-2 overflow-x-auto">
            {calibrated.directions.map((d) => (
              <button
                key={d.id}
                onClick={() => setPreview({ line: calibrated, direction: d })}
                className={`px-3 py-2 rounded-lg whitespace-nowrap text-xs font-bold ${
                  d.id === dir.id
                    ? 'bg-arriva-blue text-white'
                    : 'bg-slate-700 text-slate-200'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ---------------- LIST ----------------
  return (
    <div className="h-full w-full flex flex-col bg-slate-900">
      <div className="bg-slate-800 p-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className="text-slate-300 text-2xl">←</button>
          <h1 className="text-lg font-bold">
            {mode === 'pick' ? 'Scegli una linea' : 'Linee salvate'}
          </h1>
        </div>
        <button
          onClick={() => fileInputRef.current?.click()}
          className="bg-slate-700 text-white font-bold px-3 py-2 rounded-lg text-xs"
        >
          ⬆ IMPORTA
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleImport}
          className="hidden"
        />
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {lines.length === 0 && (
          <div className="text-center text-slate-400 py-12">
            Nessuna linea salvata.<br />
            Usa <span className="text-emerald-400 font-bold">APPRENDI</span> o importa un JSON.
          </div>
        )}
        {lines.map((line) => (
          <div
            key={line.line}
            className="bg-slate-800 rounded-xl p-3 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <div className="text-arriva-blue font-black">{line.line}</div>
                <div className="text-white text-sm truncate">{line.description}</div>
                <div className="text-slate-400 text-xs mt-1">
                  {line.directions?.length || 0} direzioni ·{' '}
                  {line.directions?.reduce((sum, d) => sum + (d.stops?.length || 0), 0)} fermate ·{' '}
                  ultimo uso: {fmtRelative(lastUsed[line.line])}
                  {line.source === 'learned' && (
                    <span className="ml-2 px-1.5 py-0.5 bg-emerald-700 rounded text-emerald-100 font-bold text-[10px]">
                      LEARNED
                    </span>
                  )}
                </div>
              </div>
              {mode === 'manage' && (
                <button
                  onClick={() => handleDelete(line.line)}
                  className="text-red-400 px-2 py-1 text-lg"
                  aria-label="Elimina"
                >
                  🗑
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {line.directions?.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setPreview({ line, direction: d })}
                  className="bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold px-3 py-2 rounded-lg flex-1 min-w-[140px]"
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
