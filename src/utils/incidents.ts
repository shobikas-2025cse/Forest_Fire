import { demoIncidents } from '../data/incidents';
import type { Incident, Severity, Status } from '../types';

export type Page = 'Dashboard' | 'Fire Monitoring' | 'Incidents' | 'Report Incident' | 'Satellite Verification' | 'Environmental Intelligence';

export const SEVERITY_ORDER: Severity[] = ['Critical', 'High', 'Medium', 'Low'];
export const STATUS_OPTIONS: Status[] = ['Pending verification', 'Active', 'Resolved'];

export interface SeverityMeta {
  color: string;
  bg: string;
  border: string;
  text: string;
  ring: string;
  description: string;
}

export const SEVERITY_META: Record<Severity, SeverityMeta> = {
  Critical: {
    color: '#c83e3b',
    bg: '#fdf2f2',
    border: '#f4c7c6',
    text: '#9f2a27',
    ring: 'rgba(200, 62, 59, 0.24)',
    description: 'Rapid spread, high fuel load, or immediate threat to ridge/infrastructure',
  },
  High: {
    color: '#d97228',
    bg: '#fef5ed',
    border: '#f5d2b3',
    text: '#a34d12',
    ring: 'rgba(217, 114, 40, 0.22)',
    description: 'Active smoke or flame front requiring priority field verification',
  },
  Medium: {
    color: '#c48f26',
    bg: '#fdf8eb',
    border: '#efe0b4',
    text: '#886112',
    ring: 'rgba(196, 143, 38, 0.20)',
    description: 'Localized ground vegetation or brush activity under observation',
  },
  Low: {
    color: '#34835b',
    bg: '#eef7f2',
    border: '#c3e2d1',
    text: '#235e40',
    ring: 'rgba(52, 131, 91, 0.18)',
    description: 'Minor or contained spot report with minimal spread indicators',
  },
};

export interface StatusMeta {
  bg: string;
  border: string;
  text: string;
  dot: string;
  shortLabel: string;
}

export const STATUS_META: Record<Status, StatusMeta> = {
  Active: {
    bg: '#fdf2ee',
    border: '#f2cdc0',
    text: '#ab4924',
    dot: '#d25d32',
    shortLabel: 'Active',
  },
  'Pending verification': {
    bg: '#fbf7ea',
    border: '#ebdcb0',
    text: '#8c6a1b',
    dot: '#c69930',
    shortLabel: 'Pending',
  },
  Resolved: {
    bg: '#edf6f0',
    border: '#c4e0cd',
    text: '#286442',
    dot: '#3a885c',
    shortLabel: 'Resolved',
  },
};

const demoIds = new Set(demoIncidents.map((item) => item.id));

export function isDemoIncident(id: string): boolean {
  return demoIds.has(id);
}

export function formatCoordinates(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lon).toFixed(4)}° ${lonDir}`;
}

export function formatDateShort(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatTimeShort(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTimeFull(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function sortByDateDesc(rows: Incident[]): Incident[] {
  return [...rows].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

export interface TrendPoint {
  dayKey: string;
  label: string;
  reported: number;
  active: number;
  resolved: number;
  cumulative: number;
}

/**
 * Aggregates real reported incidents by calendar date over a continuous day window.
 * Anchors the window end on the latest incident date (or today if newer) so demonstration
 * and newly submitted reports always plot accurately without synthetic values.
 */
export function buildIncidentTrend(rows: Incident[], rangeDays: 7 | 14 | 30): TrendPoint[] {
  if (rows.length === 0) return [];

  const parsedDates = rows
    .map((r) => new Date(r.date))
    .filter((d) => !Number.isNaN(d.getTime()))
    .map((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime());

  if (parsedDates.length === 0) return [];

  const maxTimestamp = Math.max(...parsedDates);
  const endDate = new Date(maxTimestamp);
  endDate.setHours(0, 0, 0, 0);

  const byDay = new Map<string, { reported: number; active: number; resolved: number }>();
  for (const row of rows) {
    const d = new Date(row.date);
    if (Number.isNaN(d.getTime())) continue;
    const key = toDayKey(d);
    const entry = byDay.get(key) ?? { reported: 0, active: 0, resolved: 0 };
    entry.reported += 1;
    if (row.status === 'Active') entry.active += 1;
    if (row.status === 'Resolved') entry.resolved += 1;
    byDay.set(key, entry);
  }

  const startDate = new Date(endDate);
  startDate.setDate(endDate.getDate() - (rangeDays - 1));
  const startKey = toDayKey(startDate);

  let priorCumulative = 0;
  for (const [key, entry] of byDay.entries()) {
    if (key < startKey) {
      priorCumulative += entry.reported;
    }
  }

  const points: TrendPoint[] = [];
  let runningTotal = priorCumulative;

  for (let offset = rangeDays - 1; offset >= 0; offset -= 1) {
    const current = new Date(endDate);
    current.setDate(endDate.getDate() - offset);
    const key = toDayKey(current);
    const entry = byDay.get(key) ?? { reported: 0, active: 0, resolved: 0 };
    runningTotal += entry.reported;

    points.push({
      dayKey: key,
      label: current.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      reported: entry.reported,
      active: entry.active,
      resolved: entry.resolved,
      cumulative: runningTotal,
    });
  }

  return points;
}

function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
