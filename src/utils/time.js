// Time helpers: parse HH:MM, compute delays vs. schedule.

export function nowHHMM(d = new Date()) {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function hhmmToMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

export function minutesNow(d = new Date()) {
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
}

// Returns delay in minutes (positive = late, negative = early).
// nextStopIndex = index of stop the bus is approaching.
export function computeDelay(trip, nextStopIndex, distToNext, distBetweenPrevAndNext) {
  if (!trip || !trip.times) return null;
  const sched = trip.times[nextStopIndex];
  if (!sched) return null;
  const schedMin = hhmmToMinutes(sched);
  if (schedMin == null) return null;
  // Estimate ETA minutes from now based on remaining fraction.
  let frac = 0;
  if (distBetweenPrevAndNext > 0 && distToNext != null) {
    frac = Math.max(0, Math.min(1, distToNext / distBetweenPrevAndNext));
  }
  // Assume bus continues at 30 km/h average if no segment data
  const etaMinFromNow = (distToNext || 0) / 1000 / 30 * 60;
  const arrivalMin = minutesNow() + etaMinFromNow;
  return arrivalMin - schedMin;
}

export function formatDelay(delayMin) {
  if (delayMin == null || isNaN(delayMin)) return { text: '—', color: 'gray' };
  const m = Math.round(delayMin);
  if (Math.abs(m) <= 1) return { text: 'IN ORARIO', color: 'green' };
  if (m > 0) return { text: `RITARDO +${m} min`, color: 'red' };
  return { text: `ANTICIPO ${m} min`, color: 'blue' };
}

// Pick currently-relevant trip = the one whose first stop time is closest to now (past or near).
export function pickActiveTrip(direction, refDate = new Date()) {
  if (!direction || !direction.trips || !direction.trips.length) return null;
  const now = minutesNow(refDate);
  let best = null;
  let bestScore = Infinity;
  for (const trip of direction.trips) {
    const start = hhmmToMinutes(trip.times.find((t) => t));
    if (start == null) continue;
    const score = Math.abs(start - now);
    if (score < bestScore) {
      bestScore = score;
      best = trip;
    }
  }
  return best;
}
