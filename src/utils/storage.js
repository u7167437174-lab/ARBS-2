// localStorage helpers for lines, calibrations, reports

const KEYS = {
  LINES: 'arriva_lines_v1',
  CALIBRATIONS: 'arriva_calibrations_v1',
  REPORTS: 'arriva_reports_v1',
  SETTINGS: 'arriva_settings_v1',
  LAST_USED: 'arriva_last_used_v1'
};

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.warn('storage read failed', key, e);
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('storage write failed', key, e);
  }
}

export function getLines() {
  return safeRead(KEYS.LINES, []);
}

export function saveLines(lines) {
  safeWrite(KEYS.LINES, lines);
}

export function upsertLine(line) {
  const lines = getLines();
  const idx = lines.findIndex((l) => l.line === line.line);
  if (idx >= 0) lines[idx] = line;
  else lines.push(line);
  saveLines(lines);
}

export function deleteLine(lineCode) {
  saveLines(getLines().filter((l) => l.line !== lineCode));
}

export function getCalibrations() {
  return safeRead(KEYS.CALIBRATIONS, {});
}

export function setCalibration(lineCode, directionId, stopId, lat, lon) {
  const cal = getCalibrations();
  const key = `${lineCode}::${directionId}::${stopId}`;
  cal[key] = { lat, lon, savedAt: Date.now() };
  safeWrite(KEYS.CALIBRATIONS, cal);
}

export function applyCalibrations(line) {
  const cal = getCalibrations();
  if (!line || !line.directions) return line;
  return {
    ...line,
    directions: line.directions.map((d) => ({
      ...d,
      stops: d.stops.map((s) => {
        const k = `${line.line}::${d.id}::${s.id}`;
        return cal[k] ? { ...s, lat: cal[k].lat, lon: cal[k].lon, calibrated: true } : s;
      })
    }))
  };
}

export function getReports() {
  return safeRead(KEYS.REPORTS, []);
}

export function addReport(report) {
  const list = getReports();
  list.unshift(report);
  safeWrite(KEYS.REPORTS, list);
}

export function getSettings() {
  return safeRead(KEYS.SETTINGS, { muted: false });
}

export function setSettings(s) {
  safeWrite(KEYS.SETTINGS, s);
}

export function markUsed(lineCode) {
  const m = safeRead(KEYS.LAST_USED, {});
  m[lineCode] = Date.now();
  safeWrite(KEYS.LAST_USED, m);
}

export function getLastUsed() {
  return safeRead(KEYS.LAST_USED, {});
}
