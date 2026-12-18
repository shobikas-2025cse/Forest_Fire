import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Flame,
  Map as MapIcon,
  MapPin,
  Satellite,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Incident, Severity, Status } from '../types';
import type { SatelliteVerification } from '../types/firms';
import {
  SEVERITY_META,
  SEVERITY_ORDER,
  buildIncidentTrend,
  formatCoordinates,
  formatDateShort,
  formatTimeShort,
  isDemoIncident,
  sortByDateDesc,
  type Page,
} from '../utils/incidents';
import { DemoBadge, SeverityBadge, StatusBadge } from './IncidentBadges';

interface DashboardViewProps {
  rows: Incident[];
  onSelectIncident: (incident: Incident) => void;
  onNavigate: (page: Page) => void;
  onFilterIncidents: (status?: Status | 'All statuses', severity?: Severity | 'All severities') => void;
  satelliteCount: number | null;
  verificationRecords: SatelliteVerification[];
}

export function DashboardView({
  rows,
  onSelectIncident,
  onNavigate,
  onFilterIncidents,
  satelliteCount,
  verificationRecords,
}: DashboardViewProps) {
  const [trendRange, setTrendRange] = useState<7 | 14 | 30>(7);
  const [trendMetric, setTrendMetric] = useState<'reported' | 'cumulative'>('reported');

  const stats = useMemo(() => {
    const total = rows.length;
    const active = rows.filter((r) => r.status === 'Active').length;
    const pending = rows.filter((r) => r.status === 'Pending verification').length;
    const resolved = rows.filter((r) => r.status === 'Resolved').length;
    const highPriority = rows.filter(
      (r) => (r.severity === 'Critical' || r.severity === 'High') && r.status !== 'Resolved'
    ).length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    return { total, active, pending, resolved, highPriority, resolutionRate };
  }, [rows]);

  const severityBreakdown = useMemo(() => {
    const total = rows.length;
    return SEVERITY_ORDER.map((severity) => {
      const matching = rows.filter((r) => r.severity === severity);
      const count = matching.length;
      const activeCount = matching.filter((r) => r.status === 'Active').length;
      const percent = total > 0 ? Math.round((count / total) * 100) : 0;
      return { severity, count, activeCount, percent, meta: SEVERITY_META[severity] };
    });
  }, [rows]);

  const trendData = useMemo(() => buildIncidentTrend(rows, trendRange), [rows, trendRange]);
  const recentRows = useMemo(() => sortByDateDesc(rows).slice(0, 6), [rows]);

  return (
    <div className="space-y-5">
      {/* KPI Statistics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Total Incidents"
          value={stats.total}
          icon={<Flame size={17} />}
          accentClass="border-t-[#28583b]"
          iconClass="bg-[#eaf2ec] text-[#28583b]"
          footer={`${stats.highPriority} unresolved Critical / High`}
          onClick={() => onFilterIncidents('All statuses', 'All severities')}
        />
        <StatCard
          label="Active Incidents"
          value={stats.active}
          icon={<Activity size={17} />}
          accentClass="border-t-[#d97228]"
          iconClass="bg-[#fef2e8] text-[#c85d19]"
          footer={
            stats.total > 0
              ? `${Math.round((stats.active / stats.total) * 100)}% of logged incidents`
              : 'No incidents logged'
          }
          highlight={stats.active > 0 ? 'orange' : undefined}
          onClick={() => onFilterIncidents('Active', 'All severities')}
        />
        <StatCard
          label="Pending Verification"
          value={stats.pending}
          icon={<Clock3 size={17} />}
          accentClass="border-t-[#c48f26]"
          iconClass="bg-[#fcf6e6] text-[#9b6f15]"
          footer="Awaiting operations triage"
          onClick={() => onFilterIncidents('Pending verification', 'All severities')}
        />
        <StatCard
          label="Resolved & Cleared"
          value={stats.resolved}
          icon={<CheckCircle2 size={17} />}
          accentClass="border-t-[#34835b]"
          iconClass="bg-[#eaf5ef] text-[#286c49]"
          footer={`${stats.resolutionRate}% containment rate`}
          onClick={() => onFilterIncidents('Resolved', 'All severities')}
        />
        <StatCard label="Satellite Hotspots" value={satelliteCount ?? 0} icon={<Satellite size={17} />} accentClass="border-t-[#b44a2f]" iconClass="bg-[#fff0ea] text-[#b44a2f]" footer={satelliteCount === null ? 'Not retrieved in this session' : 'Thermal anomalies · unconfirmed'} onClick={() => onNavigate('Fire Monitoring')} />
      </div>
      <button type="button" onClick={()=>onNavigate('Satellite Verification')} className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[#efdbd2] bg-[#fffaf8] p-4 text-left shadow-sm hover:bg-[#fff5f0]"><span><b className="text-sm text-[#713c2d]">Satellite-to-field verification</b><small className="mt-1 block text-[11px] text-[#826b62]">Real NASA FIRMS observations are tracked separately from incident totals.</small></span><span className="text-xs font-semibold text-[#713c2d]">{verificationRecords.filter(v=>v.status==='Pending').length} pending · {verificationRecords.filter(v=>v.status==='Confirmed fire').length} confirmed</span></button>

      {/* Trends & Severity Distribution */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Fire Incident Trends */}
        <section className="rounded-xl border border-[#e1e7e2] bg-white p-5 shadow-sm lg:col-span-7 xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-semibold text-[#1a2c22]">
                  Fire Incident Trends
                </h2>
                <DemoBadge label="Demo dataset" />
              </div>
              <p className="mt-1 text-xs text-[#6e7d73]">
                {trendMetric === 'reported'
                  ? 'Daily incident reports aggregated from recorded timestamps'
                  : 'Cumulative incident volume across the selected window'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-[#e1e7e2] bg-[#f6f8f6] p-0.5 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setTrendMetric('reported')}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    trendMetric === 'reported'
                      ? 'bg-white text-[#1d3427] shadow-sm'
                      : 'text-[#66766c] hover:text-[#1d3427]'
                  }`}
                >
                  Daily
                </button>
                <button
                  type="button"
                  onClick={() => setTrendMetric('cumulative')}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    trendMetric === 'cumulative'
                      ? 'bg-white text-[#1d3427] shadow-sm'
                      : 'text-[#66766c] hover:text-[#1d3427]'
                  }`}
                >
                  Cumulative
                </button>
              </div>

              <div className="inline-flex rounded-lg border border-[#e1e7e2] bg-[#f6f8f6] p-0.5 text-[11px] font-medium">
                {([7, 14, 30] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setTrendRange(days)}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      trendRange === days
                        ? 'bg-[#28583b] text-white shadow-sm'
                        : 'text-[#66766c] hover:text-[#1d3427]'
                    }`}
                  >
                    {days}D
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 h-[220px] w-full">
            {trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="firelineTrendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#28583b" stopOpacity={0.24} />
                      <stop offset="95%" stopColor="#28583b" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf1ee" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    interval="preserveStartEnd"
                    minTickGap={22}
                    tick={{ fontSize: 11, fill: '#75847a' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#75847a' }}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const pt = payload[0].payload as (typeof trendData)[number];
                      return (
                        <div className="rounded-lg border border-[#2d4438] bg-[#16271f] px-3 py-2 text-xs text-white shadow-lg">
                          <div className="font-semibold text-[#e6f0ea]">{pt.label}</div>
                          <div className="mt-1 space-y-0.5 text-[11px] text-[#bfd0c5]">
                            <div>
                              {trendMetric === 'reported' ? 'Reported:' : 'Cumulative:'}{' '}
                              <span className="font-semibold tabular-nums text-white">
                                {trendMetric === 'reported' ? pt.reported : pt.cumulative}
                              </span>
                            </div>
                            {pt.reported > 0 && (
                              <div>
                                Active: <span className="tabular-nums text-[#f7b183]">{pt.active}</span> ·
                                Resolved: <span className="tabular-nums text-[#8cd4a8]">{pt.resolved}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey={trendMetric}
                    stroke="#28583b"
                    strokeWidth={2.25}
                    fill="url(#firelineTrendFill)"
                    activeDot={{ r: 4.5, fill: '#28583b', stroke: '#ffffff', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="grid h-full place-items-center text-xs text-[#7c8a80]">
                No incident timestamps available to chart.
              </div>
            )}
          </div>
        </section>

        {/* Severity Distribution */}
        <section className="flex flex-col justify-between rounded-xl border border-[#e1e7e2] bg-white p-5 shadow-sm lg:col-span-5 xl:col-span-4">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1a2c22]">
                  Severity Distribution
                </h2>
                <p className="mt-1 text-xs text-[#6e7d73]">
                  Breakdown across all {rows.length} recorded incidents
                </p>
              </div>
              {stats.highPriority > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#f4c7c6] bg-[#fdf2f2] px-2 py-1 text-[10px] font-semibold text-[#9f2a27]">
                  <AlertTriangle size={12} />
                  {stats.highPriority} priority
                </span>
              )}
            </div>

            {/* Proportional Stacked Bar */}
            <div
              className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-[#eef2ef]"
              role="img"
              aria-label="Severity proportion bar"
            >
              {severityBreakdown.map((item) =>
                item.count > 0 ? (
                  <div
                    key={item.severity}
                    style={{
                      width: `${(item.count / rows.length) * 100}%`,
                      backgroundColor: item.meta.color,
                    }}
                    title={`${item.severity}: ${item.count} (${item.percent}%)`}
                    className="h-full border-r border-white/70 last:border-r-0 transition-all duration-300"
                  />
                ) : null
              )}
            </div>

            {/* Individual Severity Rows */}
            <div className="mt-5 space-y-3.5">
              {severityBreakdown.map((item) => (
                <button
                  key={item.severity}
                  type="button"
                  onClick={() => onFilterIncidents('All statuses', item.severity)}
                  className="group block w-full rounded-lg border border-transparent p-2 -mx-2 text-left transition-colors hover:border-[#e3e9e4] hover:bg-[#f9fbf9]"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.meta.color }}
                      />
                      <span className="font-semibold text-[#26382d] group-hover:text-[#1b432b]">
                        {item.severity}
                      </span>
                      {item.activeCount > 0 && (
                        <span className="rounded bg-[#fdf2ee] px-1.5 py-0.5 text-[10px] font-medium text-[#ab4924]">
                          {item.activeCount} active
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="text-[11px] text-[#7a897f]">{item.percent}%</span>
                      <span className="min-w-[18px] text-right text-[13px] font-bold text-[#1f3126]">
                        {item.count}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#eff3f0]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: rows.length > 0 && item.count > 0 ? `${Math.max(4, item.percent)}%` : '0%',
                        backgroundColor: item.meta.color,
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#edf1ee] pt-3.5 text-[11px] text-[#6d7c72]">
            <span>Click any severity tier to filter log</span>
            <button
              type="button"
              onClick={() => onNavigate('Fire Monitoring')}
              className="inline-flex items-center gap-1 font-semibold text-[#28583b] hover:underline"
            >
              <MapIcon size={13} />
              Spatial view
            </button>
          </div>
        </section>
      </div>

      {/* Recent Incident Activity */}
      <section className="rounded-xl border border-[#e1e7e2] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ee] px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1a2c22]">Recent Incident Activity</h2>
            <p className="mt-0.5 text-xs text-[#6e7d73]">
              Most recent field and demonstration reports across Nilgiris Division
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('Incidents')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce4de] bg-[#f7f9f7] px-3 py-1.5 text-xs font-semibold text-[#28583b] transition-colors hover:bg-[#edf3ee]"
          >
            View all {rows.length} incidents
            <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#edf1ee] bg-[#fafbfa] text-[10px] font-bold uppercase tracking-[0.08em] text-[#7c8a80]">
                <th className="px-5 py-3">Incident</th>
                <th className="px-4 py-3">Location & Coordinates</th>
                <th className="px-4 py-3">Reported</th>
                <th className="px-4 py-3">Reporter</th>
                <th className="px-4 py-3">Severity</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f3f1]">
              {recentRows.map((incident) => (
                <tr
                  key={incident.id}
                  onClick={() => onSelectIncident(incident)}
                  className="cursor-pointer transition-colors hover:bg-[#f7faf8]"
                >
                  <td className="px-5 py-3.5 align-top">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#1e3327]">
                        {incident.id}
                      </span>
                      {isDemoIncident(incident.id) && <DemoBadge label="Demo" />}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <div className="flex items-start gap-1.5">
                      <MapPin size={14} className="mt-0.5 shrink-0 text-[#6e8777]" />
                      <div>
                        <div className="text-xs font-semibold text-[#23362b]">
                          {incident.location}
                        </div>
                        <div className="mt-0.5 font-mono text-[10.5px] text-[#7d8b81]">
                          {formatCoordinates(incident.latitude, incident.longitude)}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <div className="text-xs font-medium text-[#304237] tabular-nums">
                      {formatDateShort(incident.date)}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#808e84] tabular-nums">
                      {formatTimeShort(incident.date)}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top text-xs text-[#4b5b51]">
                    {incident.reporter}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <SeverityBadge severity={incident.severity} compact />
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <StatusBadge status={incident.status} compact />
                  </td>
                  <td className="px-5 py-3.5 text-right align-top">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectIncident(incident);
                      }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#e3e8e4] bg-white text-[#53665a] hover:border-[#b7cbbd] hover:text-[#28583b]"
                      aria-label={`Open ${incident.id} details`}
                    >
                      <ArrowUpRight size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {recentRows.length === 0 && (
            <div className="py-12 text-center text-xs text-[#7c8a80]">
              No incidents recorded yet. Submit a report to populate operations activity.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  accentClass: string;
  iconClass: string;
  footer: string;
  highlight?: 'orange';
  onClick: () => void;
}

function StatCard({
  label,
  value,
  icon,
  accentClass,
  iconClass,
  footer,
  highlight,
  onClick,
}: StatCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex flex-col justify-between rounded-xl border border-[#e1e7e2] border-t-[3px] ${accentClass} bg-white p-[18px] text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#c8d4cb] hover:shadow-md`}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[#66756b]">
          {label}
        </span>
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${iconClass}`}>
          {icon}
        </span>
      </div>
      <div className="mt-3 flex items-baseline justify-between">
        <strong
          className={`text-[30px] font-bold leading-none tracking-tight tabular-nums ${
            highlight === 'orange' ? 'text-[#b54c19]' : 'text-[#1b2e23]'
          }`}
        >
          {value.toString().padStart(2, '0')}
        </strong>
        <ArrowUpRight
          size={15}
          className="text-[#99a69d] opacity-0 transition-opacity group-hover:opacity-100"
        />
      </div>
      <div className="mt-2.5 text-[11px] text-[#738278]">{footer}</div>
    </button>
  );
}
