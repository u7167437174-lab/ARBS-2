import { useEffect, useRef, useState } from 'react';

export default function StopsBottomSheet({
  stops,
  nextIndex,
  trip,
  onLongPressStop
}) {
  const [expanded, setExpanded] = useState(false);
  const startY = useRef(null);
  const longPressTimer = useRef(null);

  const onTouchStart = (e) => {
    startY.current = e.touches[0].clientY;
  };
  const onTouchEnd = (e) => {
    if (startY.current == null) return;
    const dy = e.changedTouches[0].clientY - startY.current;
    if (dy < -40) setExpanded(true);
    else if (dy > 40) setExpanded(false);
    startY.current = null;
  };

  const startLongPress = (idx) => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    longPressTimer.current = setTimeout(() => {
      onLongPressStop && onLongPressStop(idx);
    }, 700);
  };
  const cancelLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  useEffect(() => () => cancelLongPress(), []);

  const visibleStops = expanded ? stops : stops.slice(nextIndex, nextIndex + 2);

  return (
    <div
      className={`absolute left-0 right-0 bottom-0 z-[1000] bg-slate-900/95 backdrop-blur rounded-t-2xl shadow-2xl bottom-sheet`}
      style={{ maxHeight: expanded ? '60vh' : '28vh' }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="flex flex-col">
        <button
          className="py-2 flex items-center justify-center"
          onClick={() => setExpanded((v) => !v)}
        >
          <div className="w-12 h-1.5 bg-slate-600 rounded-full" />
        </button>
        <div className="px-4 pb-2 flex items-center justify-between">
          <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
            {expanded ? 'Tutte le fermate' : 'Prossime fermate'}
          </div>
          <div className="text-xs text-slate-500">
            {nextIndex} / {stops.length}
          </div>
        </div>
        <div
          className="overflow-y-auto px-2 pb-4"
          style={{ maxHeight: expanded ? '50vh' : '22vh' }}
        >
          {visibleStops.map((stop, i) => {
            const realIdx = expanded ? i : nextIndex + i;
            const done = realIdx < nextIndex;
            const current = realIdx === nextIndex;
            const sched = trip?.times?.[realIdx];
            return (
              <div
                key={stop.id + '-' + realIdx}
                className={`flex items-center gap-3 px-3 py-3 rounded-xl ${
                  current ? 'bg-blue-900/40 border border-blue-500/40' : ''
                }`}
                onTouchStart={() => startLongPress(realIdx)}
                onTouchEnd={cancelLongPress}
                onTouchMove={cancelLongPress}
                onMouseDown={() => startLongPress(realIdx)}
                onMouseUp={cancelLongPress}
                onMouseLeave={cancelLongPress}
              >
                <div className="flex flex-col items-center">
                  <div
                    className={`w-3 h-3 rounded-full ${
                      done ? 'bg-slate-600' : current ? 'bg-blue-500' : 'bg-slate-400'
                    }`}
                  />
                  {i < visibleStops.length - 1 && (
                    <div className="w-0.5 h-6 bg-slate-700 mt-1" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div
                    className={`text-sm ${
                      done
                        ? 'line-through text-slate-500'
                        : current
                        ? 'text-white font-bold'
                        : 'text-slate-200'
                    }`}
                  >
                    {stop.name}
                    {stop.calibrated && (
                      <span className="ml-1 text-[10px] text-emerald-400">✓ cal</span>
                    )}
                  </div>
                </div>
                {sched && (
                  <div className={`text-xs ${done ? 'text-slate-600' : 'text-slate-300'}`}>
                    {sched}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
