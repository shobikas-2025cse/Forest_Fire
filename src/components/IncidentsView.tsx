import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type { Incident, Severity, Status } from '../types';
import {
  SEVERITY_META,
  SEVERITY_ORDER,
  STATUS_META,
  STATUS_OPTIONS,
  formatCoordinates,
  formatDateShort,
  formatTimeShort,
  isDemoIncident,
} from '../utils/incidents';
import { DemoBadge, SeverityBadge } from './IncidentBadges';

interface IncidentsViewProps {
  rows: Incident[];
  query: string;
  onQueryChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  severityFilter: string;
  onSeverityFilterChange: (val: string) => void;
  onSelectIncident: (incident: Incident) => void;
  onLocateOnMap: (incident: Incident) => void;
  onStatusChange: (incident: Incident, status: Status) => void;
  submissionBanner: string;
  onDismissBanner: () => void;
}

type SortField = 'date' | 'severity' | 'status' | 'location';
type SortDir = 'asc' | 'desc';

const SEVERITY_RANK: Record<Severity, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

const STATUS_RANK: Record<Status, number> = {
  Active: 3,
  'Pending verification': 2,
  Resolved: 1,
};

export function IncidentsView({
  rows,
  query,
  onQueryChange,
  statusFilter,
  onStatusFilterChange,
  severityFilter,
  onSeverityFilterChange,
  onSelectIncident,
  onLocateOnMap,
  onStatusChange,
  submissionBanner,
  onDismissBanner,
}: IncidentsViewProps) {
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const statusCounts = useMemo(() => {
    return {
      all: rows.length,
      Active: rows.filter((r) => r.status === 'Active').length,
      'Pending verification': rows.filter((r) => r.status === 'Pending verification').length,
      Resolved: rows.filter((r) => r.status === 'Resolved').length,
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((i) => {
      const matchesQuery =
        !q ||
        `${i.id} ${i.location} ${i.reporter} ${i.description}`.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All statuses' || i.status === statusFilter;
      const matchesSeverity =
        severityFilter === 'All severities' || i.severity === severityFilter;
      return matchesQuery && matchesStatus && matchesSeverity;
    });

    const factor = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortField === 'date') {
        return (Date.parse(a.date) - Date.parse(b.date)) * factor;
      }
      if (sortField === 'severity') {
        return (SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]) * factor;
      }
      if (sortField === 'status') {
        return (STATUS_RANK[a.status] - STATUS_RANK[b.status]) * factor;
      }
      return a.location.localeCompare(b.location) * factor;
    });
  }, [rows, query, statusFilter, severityFilter, sortField, sortDir]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    statusFilter !== 'All statuses' ||
    severityFilter !== 'All severities';

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDir(field === 'location' ? 'asc' : 'desc');
    }
  }

  function resetFilters() {
    onQueryChange('');
    onStatusFilterChange('All statuses');
    onSeverityFilterChange('All severities');
  }

  return (
    <div className="space-y-4">
      {submissionBanner && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#b9dec6] bg-[#ebf6ef] px-4 py-3 text-xs text-[#1f5637] shadow-sm">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 size={16} className="shrink-0 text-[#286c49]" />
            <span>{submissionBanner}</span>
          </div>
          <button
            type="button"
            onClick={onDismissBanner}
            className="rounded p-1 text-[#3b6f52] hover:bg-[#dceee2]"
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-[#e1e7e2] bg-white shadow-sm">
        {/* Status Quick Tabs + Result Count */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ee] bg-[#fafbfa] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All statuses', ...STATUS_OPTIONS] as const).map((status) => {
              const active = statusFilter === status;
              const count =
                status === 'All statuses' ? statusCounts.all : statusCounts[status];
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => onStatusFilterChange(status)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#28583b] bg-[#28583b] text-white shadow-sm'
                      : 'border-[#dfe6e0] bg-white text-[#46574c] hover:bg-[#f2f6f3]'
                  }`}
                >
                  <span>{status === 'All statuses' ? 'All' : status}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-[#edf2ee] text-[#35473c]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-[#69786e]">
            <span className="tabular-nums font-medium">
              Showing {filtered.length} of {rows.length} incidents
            </span>
          </div>
        </div>

        {/* Search & Severity Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 border-b border-[#edf1ee] px-5 py-3.5">
          <label className="relative flex min-w-[240px] flex-1 items-center">
            <Search size={15} className="pointer-events-none absolute left-3 text-[#829187]" />
            <input
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search by ID, location, reporter, or description…"
              className="h-9 w-full rounded-lg border border-[#dbe2dc] bg-[#fcfdfc] pl-9 pr-8 text-xs text-[#1f3227] placeholder-[#95a299] outline-none transition-colors focus:border-[#28583b] focus:bg-white"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                className="absolute right-2 rounded p-1 text-[#829187] hover:bg-[#eef2ef] hover:text-[#283a2f]"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </label>

          <select
            value={severityFilter}
            onChange={(e) => onSeverityFilterChange(e.target.value)}
            aria-label="Filter by severity"
            className="h-9 rounded-lg border border-[#dbe2dc] bg-white px-3 text-xs font-medium text-[#2c3f33] outline-none focus:border-[#28583b]"
          >
            <option value="All severities">All severities</option>
            {SEVERITY_ORDER.map((sev) => (
              <option key={sev} value={sev}>
                {sev} severity
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#dbe2dc] bg-[#f7f9f7] px-3 text-xs font-medium text-[#3c5043] hover:bg-[#edf2ee]"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          )}
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#edf1ee] bg-[#fafbfa] text-[10px] font-bold uppercase tracking-[0.08em] text-[#7a897f]">
                <th className="px-5 py-3">Incident</th>
                <th className="px-4 py-3">
                  <SortButton
                    label="Location & Summary"
                    active={sortField === 'location'}
                    dir={sortDir}
                    onClick={() => toggleSort('location')}
                  />
                </th>
                <th className="px-4 py-3">
                  <SortButton
                    label="Reported"
                    active={sortField === 'date'}
                    dir={sortDir}
                    onClick={() => toggleSort('date')}
                  />
                </th>
                <th className="px-4 py-3">Reporter</th>
                <th className="px-4 py-3">
                  <SortButton
                    label="Severity"
                    active={sortField === 'severity'}
                    dir={sortDir}
                    onClick={() => toggleSort('severity')}
                  />
                </th>
                <th className="px-4 py-3">
                  <SortButton
                    label="Status"
                    active={sortField === 'status'}
                    dir={sortDir}
                    onClick={() => toggleSort('status')}
                  />
                </th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f3f1]">
              {filtered.map((incident) => {
                const statusMeta = STATUS_META[incident.status];
                const sevMeta = SEVERITY_META[incident.severity];
                return (
                  <tr
                    key={incident.id}
                    onClick={() => onSelectIncident(incident)}
                    className="group cursor-pointer transition-colors hover:bg-[#f7faf8]"
                  >
                    <td className="px-5 py-3.5 align-top">
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#1e3327]"
                          style={{
                            borderLeft: `3px solid ${sevMeta.color}`,
                            paddingLeft: '8px',
                          }}
                        >
                          {incident.id}
                        </span>
                        {isDemoIncident(incident.id) && (
                          <div className="pl-2.5">
                            <DemoBadge label="Demo" />
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="max-w-[300px] px-4 py-3.5 align-top">
                      <div className="flex items-start gap-1.5">
                        <MapPin size={14} className="mt-0.5 shrink-0 text-[#6e8777]" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#1f3227]">
                            {incident.location}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-[#6d7c72]">
                            {incident.description}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-[#89978d]">
                            {formatCoordinates(incident.latitude, incident.longitude)}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <div className="text-xs font-medium text-[#2d3f34] tabular-nums">
                        {formatDateShort(incident.date)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#7f8e84] tabular-nums">
                        {formatTimeShort(incident.date)}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top text-xs text-[#435449]">
                      {incident.reporter}
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <SeverityBadge severity={incident.severity} compact />
                    </td>

                    <td
                      className="px-4 py-3.5 align-top"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        value={incident.status}
                        onChange={(e) =>
                          onStatusChange(incident, e.target.value as Status)
                        }
                        aria-label={`Change status for ${incident.id}`}
                        style={{
                          backgroundColor: statusMeta.bg,
                          borderColor: statusMeta.border,
                          color: statusMeta.text,
                        }}
                        className="h-8 rounded-full border px-3 text-[11px] font-semibold outline-none transition-shadow focus:ring-2 focus:ring-[#28583b]/20 cursor-pointer"
                      >
                        {STATUS_OPTIONS.map((status) => (
                          <option
                            key={status}
                            value={status}
                            className="bg-white text-[#1f3227]"
                          >
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td
                      className="px-5 py-3.5 text-right align-top whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onLocateOnMap(incident)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-[#dfe6e0] bg-white px-2 text-[11px] font-medium text-[#354b3e] hover:border-[#b7cbbd] hover:bg-[#f3f7f4]"
                          title="Locate on Fire Monitoring map"
                        >
                          <MapIcon size={12} />
                          Map
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectIncident(incident)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#dfe6e0] bg-white text-[#4f6356] hover:border-[#b7cbbd] hover:text-[#28583b]"
                          title="View full dossier"
                          aria-label={`Inspect ${incident.id}`}
                        >
                          <ArrowUpRight size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
              <div className="grid h-10 w-10 place-items-center rounded-full bg-[#f1f5f2] text-[#6d7d72]">
                <ClipboardList size={19} />
              </div>
              <div className="text-sm font-semibold text-[#2a3c31]">
                No matching incidents
              </div>
              <p className="max-w-xs text-xs text-[#738278]">
                No reports match your current search or filter criteria.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-[#d7e0d9] bg-white px-3 py-1.5 text-xs font-semibold text-[#28583b] hover:bg-[#f4f7f4]"
                >
                  <RotateCcw size={12} />
                  Clear all filters
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function SortButton({
  label,
  active,
  dir,
  onClick,
}: {
  label: string;
  active: boolean;
  dir: SortDir;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 uppercase tracking-[0.08em] transition-colors ${
        active ? 'text-[#28583b]' : 'text-[#7a897f] hover:text-[#304237]'
      }`}
    >
      <span>{label}</span>
      <ArrowDownUp size={11} className={active ? 'opacity-100' : 'opacity-50'} />
      {active && <span className="text-[9px]">{dir === 'asc' ? '↑' : '↓'}</span>}
    </button>
  );
}
