import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import {
  Check,
  Compass,
  Copy,
  Crosshair,
  ExternalLink,
  Layers,
  MapPin,
  Maximize2,
  RotateCcw,
  User,
  Clock3,
  Satellite,
  RefreshCw,
} from 'lucide-react';
import type { Incident, Severity, Status } from '../types';
import type { FirmsDetection, FirmsResponse } from '../types/firms';
import { fetchFirms } from '../services/firms';
import {
  SEVERITY_META,
  SEVERITY_ORDER,
  STATUS_OPTIONS,
  formatCoordinates,
  formatDateTimeFull,
  isDemoIncident,
  sortByDateDesc,
} from '../utils/incidents';
import { DemoBadge, SeverityBadge, StatusBadge } from './IncidentBadges';

interface FireMonitoringViewProps {
  rows: Incident[];
  focusedId: string | null;
  onFocusIncident: (id: string | null) => void;
  onOpenModal: (incident: Incident) => void;
  onStatusChange: (incident: Incident, status: Status) => void;
  firmsData: FirmsResponse | null;
  onFirmsData: (data: FirmsResponse) => void;
  focusedObservation: [number,number] | null;
  environmentPickMode: boolean;
  onEnvironmentLocation: (location:[number,number])=>void;
}

function createSatelliteIcon(): L.DivIcon { return L.divIcon({className:'',html:'<span class="firms-hotspot-marker"></span>',iconSize:[18,18],iconAnchor:[9,9]}); }
function EnvironmentMapPicker({enabled,onPick}:{enabled:boolean;onPick:(location:[number,number])=>void}){useMapEvents({click(event){if(enabled)onPick([event.latlng.lat,event.latlng.lng]);}});return null;}
function SatelliteDetails({detection:d}:{detection:FirmsDetection}) { const fields:[string,string|number|undefined][]=[['Latitude',d.latitude],['Longitude',d.longitude],['Acquisition date',d.acq_date],['Acquisition time',d.acq_time],['Satellite',d.satellite],['Instrument',d.instrument],['Confidence',d.confidence],['Brightness temperature (T4)',d.bright_ti4],['Brightness temperature (T5)',d.bright_ti5],['Fire radiative power (MW)',d.frp]];return <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">{fields.filter(([,v])=>v!==undefined).map(([k,v])=><div key={k}><dt className="text-[9px] text-[#78837d]">{k}</dt><dd className="m-0 font-medium">{v}</dd></div>)}</dl>; }

type BaseMapLayer = 'standard' | 'topo' | 'light';

const BASE_LAYERS: Record<
  BaseMapLayer,
  { label: string; url: string; attribution: string }
> = {
  standard: {
    label: 'Standard Map',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
  topo: {
    label: 'Topographic',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution:
      'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, SRTM | Style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a>',
  },
  light: {
    label: 'Clean Light',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  },
};

const DEFAULT_CENTER: [number, number] = [11.38, 76.68];
const DEFAULT_ZOOM = 11;

function createIncidentIcon(incident: Incident, isFocused: boolean): L.DivIcon {
  const meta = SEVERITY_META[incident.severity];
  const isActiveUrgent =
    incident.status === 'Active' &&
    (incident.severity === 'Critical' || incident.severity === 'High');
  const isResolved = incident.status === 'Resolved';
  const size = isFocused ? 28 : 22;

  const pulseHtml = isActiveUrgent
    ? `<span class="fireline-marker-pulse" style="background:${meta.ring};border:1.5px solid ${meta.color};"></span>`
    : '';

  const selectedRing = isFocused
    ? `<span class="fireline-marker-selected" style="border-color:${meta.color};"></span>`
    : '';

  return L.divIcon({
    className: 'fireline-div-icon',
    html: `
      <div class="fireline-marker-wrap ${isResolved ? 'is-resolved' : ''}" style="width:${size}px;height:${size}px;">
        ${pulseHtml}
        ${selectedRing}
        <span class="fireline-marker-core" style="background:${meta.color};">
          <span class="fireline-marker-inner"></span>
        </span>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 4)],
  });
}

function MapViewportController({
  focusedIncident,
  fitTrigger,
  resetTrigger,
  visibleIncidents,
  focusedObservation,
}: {
  focusedIncident: Incident | null;
  fitTrigger: number;
  resetTrigger: number;
  visibleIncidents: Incident[];
  focusedObservation: [number,number] | null;
}) {
  const map = useMap();
  useEffect(()=>{if(focusedObservation)map.flyTo(focusedObservation,14,{duration:.6});},[focusedObservation,map]);

  useEffect(() => {
    if (focusedIncident) {
      map.flyTo([focusedIncident.latitude, focusedIncident.longitude], Math.max(map.getZoom(), 13), {
        duration: 0.65,
      });
    }
  }, [focusedIncident, map]);

  useEffect(() => {
    if (fitTrigger === 0 || visibleIncidents.length === 0) return;
    if (visibleIncidents.length === 1) {
      const only = visibleIncidents[0];
      map.flyTo([only.latitude, only.longitude], 13, { duration: 0.55 });
      return;
    }
    const bounds = L.latLngBounds(
      visibleIncidents.map((i) => [i.latitude, i.longitude] as [number, number])
    );
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13 });
  }, [fitTrigger, map, visibleIncidents]);

  useEffect(() => {
    if (resetTrigger === 0) return;
    map.flyTo(DEFAULT_CENTER, DEFAULT_ZOOM, { duration: 0.55 });
  }, [resetTrigger, map]);

  return null;
}

export function FireMonitoringView({
  rows,
  focusedId,
  onFocusIncident,
  onOpenModal,
  onStatusChange,
  firmsData,
  onFirmsData,
  focusedObservation,
  environmentPickMode,
  onEnvironmentLocation,
}: FireMonitoringViewProps) {
  const [baseLayer, setBaseLayer] = useState<BaseMapLayer>('standard');
  const [statusFilter, setStatusFilter] = useState<Status | 'All'>('All');
  const [severityFilter, setSeverityFilter] = useState<Severity | 'All'>('All');
  const [fitTrigger, setFitTrigger] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [satelliteEnabled,setSatelliteEnabled]=useState(true);const [satelliteSource,setSatelliteSource]=useState('All sources');const [days,setDays]=useState(1);const [loading,setLoading]=useState(false);const [fetchError,setFetchError]=useState('');const [lastSuccess,setLastSuccess]=useState<string|null>(null);
  async function refreshFirms(){setLoading(true);setFetchError('');try{const data=await fetchFirms(days);onFirmsData(data);setLastSuccess(data.retrievedAt);}catch(error){setFetchError(error instanceof Error?error.message:'NASA FIRMS retrieval failed.')}finally{setLoading(false)}}
  useEffect(()=>{void refreshFirms();},[days]);
  const visibleDetections=useMemo(()=>firmsData?.detections.filter(d=>satelliteSource==='All sources'||d.source===satelliteSource)??[],[firmsData,satelliteSource]);

  const sortedRows = useMemo(() => sortByDateDesc(rows), [rows]);

  const visibleRows = useMemo(() => {
    return sortedRows.filter((item) => {
      const statusOk = statusFilter === 'All' || item.status === statusFilter;
      const severityOk = severityFilter === 'All' || item.severity === severityFilter;
      return statusOk && severityOk;
    });
  }, [sortedRows, statusFilter, severityFilter]);

  const focusedIncident = useMemo(() => {
    if (focusedId) {
      return rows.find((r) => r.id === focusedId) ?? visibleRows[0] ?? null;
    }
    return visibleRows[0] ?? null;
  }, [focusedId, rows, visibleRows]);

  function handleCopyCoords(incident: Incident) {
    const coordText = `${incident.latitude.toFixed(4)}, ${incident.longitude.toFixed(4)}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(coordText).catch(() => {});
    }
    setCopiedId(incident.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === incident.id ? null : prev)), 1800);
  }

  const layerConfig = BASE_LAYERS[baseLayer];

  return (
    <div className="space-y-4">
      {/* Map Filter & Layer Control Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e1e7e2] bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#6d7c72]">
            Status
          </span>
          {(['All', ...STATUS_OPTIONS] as const).map((status) => {
            const selected = statusFilter === status;
            const count =
              status === 'All'
                ? rows.length
                : rows.filter((r) => r.status === status).length;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  selected
                    ? 'border-[#28583b] bg-[#28583b] text-white'
                    : 'border-[#dfe6e0] bg-[#f8faf8] text-[#45564b] hover:bg-[#eef3ef]'
                }`}
              >
                <span>{status === 'Pending verification' ? 'Pending' : status}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    selected ? 'bg-white/20 text-white' : 'bg-[#e6ece7] text-[#35473c]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-[#54645a]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6d7c72]">
              Severity
            </span>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as Severity | 'All')}
              className="h-8 rounded-lg border border-[#dbe2dc] bg-white px-2.5 text-xs font-medium text-[#293c31] outline-none focus:border-[#28583b]"
            >
              <option value="All">All severities</option>
              {SEVERITY_ORDER.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </select>
          </label>

          <div className="h-5 w-px bg-[#e3e9e4] hidden sm:block" />

          <div className="inline-flex items-center gap-1 rounded-lg border border-[#dbe2dc] bg-[#f8faf8] p-0.5">
            <Layers size={13} className="ml-2 mr-1 text-[#68796e]" />
            {(['standard', 'topo', 'light'] as BaseMapLayer[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setBaseLayer(key)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  baseLayer === key
                    ? 'bg-white text-[#1f3428] shadow-sm'
                    : 'text-[#627268] hover:text-[#1f3428]'
                }`}
              >
                {BASE_LAYERS[key].label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-3 rounded-xl border border-[#f0d8ce] bg-[#fffaf8] px-4 py-3 shadow-sm"><div className="mr-auto"><div className="flex items-center gap-2 text-xs font-bold text-[#813e2d]"><Satellite size={15}/>NASA FIRMS satellite-observed hotspots</div><p className="mt-1 text-[10px] text-[#806a62]">Thermal anomalies only; not confirmed forest fires.</p></div><label className="text-[10px]">Source <select value={satelliteSource} onChange={e=>setSatelliteSource(e.target.value)} className="rounded border p-1.5"><option>All sources</option><option>VIIRS_SNPP_NRT</option><option>VIIRS_NOAA20_NRT</option><option>VIIRS_NOAA21_NRT</option></select></label><label className="text-[10px]">Period <select value={days} onChange={e=>setDays(Number(e.target.value))} className="rounded border p-1.5">{[1,2,3,4,5].map(d=><option key={d} value={d}>{d} day{d>1?'s':''}</option>)}</select></label><button onClick={()=>void refreshFirms()} disabled={loading} className="inline-flex items-center gap-1 rounded-md bg-[#8b422e] px-2.5 py-2 text-[10px] text-white disabled:opacity-60"><RefreshCw size={12} className={loading?'animate-spin':''}/>{loading?'Retrieving…':'Refresh'}</button><button role="switch" aria-checked={satelliteEnabled} onClick={()=>setSatelliteEnabled(v=>!v)} className="rounded-full bg-[#8b422e] px-2.5 py-1.5 text-[10px] text-white">{satelliteEnabled?'Layer on':'Layer off'}</button><div className="w-full text-[10px] text-[#806a62]">{fetchError?<span className="text-red-700">{fetchError}{firmsData?' · showing previous successful retrieval':''}</span>:firmsData?`${visibleDetections.length} detections retrieved · Last successful retrieval ${lastSuccess?new Date(lastSuccess).toLocaleString():new Date(firmsData.retrievedAt).toLocaleString()}`:'No observations retrieved yet.'}</div></section>

      {environmentPickMode&&<div role="status" className="rounded-lg border border-[#bfd4c4] bg-[#edf5ef] px-4 py-3 text-xs font-medium text-[#31543b]">Environmental location selection is active. Click a point on the map to inspect its available conditions.</div>}

      {/* Main Spatial Workspace: Central Map + Docked Incident Information Panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
        {/* Central Interactive Leaflet Map */}
        <section className="relative flex flex-col overflow-hidden rounded-xl border border-[#dce3dd] bg-white shadow-sm">
          {/* Map Top Overlay Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf1ee] bg-[#fafbfa] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Compass size={15} className="text-[#28583b]" />
              <span className="text-xs font-semibold text-[#1e3226]">
                Nilgiris Operations Sector
              </span>
              <span className="text-[#c5cec7]">·</span>
              <span className="text-xs text-[#6a796f] tabular-nums">
                Showing {visibleRows.length} of {rows.length} markers
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFitTrigger((n) => n + 1)}
                disabled={visibleRows.length === 0}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#dbe2dc] bg-white px-2.5 py-1 text-[11px] font-medium text-[#32463a] transition-colors hover:bg-[#f2f6f3] disabled:opacity-45"
                title="Fit map to visible incidents"
              >
                <Maximize2 size={12} />
                Fit markers
              </button>
              <button
                type="button"
                onClick={() => setResetTrigger((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#dbe2dc] bg-white px-2.5 py-1 text-[11px] font-medium text-[#32463a] transition-colors hover:bg-[#f2f6f3]"
                title="Reset view to Nilgiris Division"
              >
                <RotateCcw size={12} />
                Reset view
              </button>
            </div>
          </div>

          {/* Map Canvas */}
          <div className="relative h-[500px] w-full lg:h-[calc(100vh-285px)] lg:min-h-[540px]">
            <MapContainer
              center={DEFAULT_CENTER}
              zoom={DEFAULT_ZOOM}
              scrollWheelZoom
              className="h-full w-full z-[1]"
            >
              <TileLayer
                key={baseLayer}
                attribution={layerConfig.attribution}
                url={layerConfig.url}
              />
              <EnvironmentMapPicker enabled={environmentPickMode} onPick={onEnvironmentLocation}/>
              <MapViewportController
                focusedIncident={focusedIncident}
                fitTrigger={fitTrigger}
                resetTrigger={resetTrigger}
                visibleIncidents={visibleRows}
                focusedObservation={focusedObservation}
              />
              {satelliteEnabled&&visibleDetections.map((d,index)=><Marker key={`firms-${d.source}-${d.acq_date}-${d.acq_time}-${d.latitude}-${d.longitude}-${index}`} position={[d.latitude,d.longitude]} icon={createSatelliteIcon()}><Popup><b className="text-[#8b422e]">Satellite-observed hotspot</b><p className="m-0 text-[10px] text-[#8b422e]">Thermal anomaly · not a confirmed fire</p><SatelliteDetails detection={d}/></Popup></Marker>)}
              {visibleRows.map((incident) => {
                const isFocused = focusedIncident?.id === incident.id;
                return (
                  <Marker
                    key={incident.id}
                    position={[incident.latitude, incident.longitude]}
                    icon={createIncidentIcon(incident, isFocused)}
                    eventHandlers={{
                      click: () => onFocusIncident(incident.id),
                    }}
                  >
                    <Popup>
                      <div className="min-w-[205px] space-y-2 py-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#1e3327]">
                            {incident.id}
                          </span>
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: SEVERITY_META[incident.severity].bg,
                              color: SEVERITY_META[incident.severity].text,
                            }}
                          >
                            {incident.severity}
                          </span>
                        </div>
                        <div className="text-[13px] font-semibold leading-snug text-[#1b2e23]">
                          {incident.location}
                        </div>
                        <p className="m-0 text-[11.5px] leading-relaxed text-[#5c6b61]">
                          {incident.description}
                        </p>
                        <div className="flex items-center justify-between border-t border-[#edf1ee] pt-2 text-[11px]">
                          <span className="font-medium text-[#4f6055]">{incident.status}</span>
                          <button
                            type="button"
                            onClick={() => onOpenModal(incident)}
                            className="font-semibold text-[#28583b] hover:underline"
                          >
                            Inspect dossier →
                          </button>
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>

            {/* Floating Map Legend */}
            <div className="pointer-events-auto absolute bottom-3 left-3 z-[400] rounded-lg border border-[#d6dfd8] bg-white/95 px-3 py-2 shadow-md backdrop-blur-sm">
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#3b4c41]">
                {SEVERITY_ORDER.map((sev) => (
                  <span key={sev} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-white shadow-sm"
                      style={{ backgroundColor: SEVERITY_META[sev].color }}
                    />
                    {sev}
                  </span>
                ))}
                <span className="hidden text-[#c4cdc7] sm:inline">|</span>
                <span className="hidden items-center gap-1.5 text-[10.5px] text-[#66766c] sm:inline-flex">
                  <span className="h-2.5 w-2.5 rounded-full border border-[#d97228] bg-[#d97228]/20" />
                  Pulsing = Active Critical/High
                </span>
              </div>
            </div>
          </div>

          {/* Map Footer Notice */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#edf1ee] bg-[#fafbfa] px-4 py-2.5 text-[11px] text-[#69786e]">
            <div className="flex items-center gap-1.5">
              <MapPin size={13} className="text-[#28583b]" />
              <span>
                Markers reflect demonstration & locally reported incidents only — not live satellite/sensor telemetry.
              </span>
            </div>
            <span className="font-mono text-[10.5px] text-[#7f8e84]">
              EPSG:4326 · WGS 84
            </span>
          </div>
        </section>

        {/* Clean Incident Information Panel */}
        <aside className="flex flex-col overflow-hidden rounded-xl border border-[#e1e7e2] bg-white shadow-sm lg:h-[calc(100vh-226px)] lg:min-h-[598px]">
          <div className="border-b border-[#edf1ee] bg-[#fafbfa] px-4 py-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-[0.09em] text-[#55655b]">
                Incident Inspector
              </h2>
              <DemoBadge label="Demo Data" />
            </div>
          </div>

          {focusedIncident ? (
            <div className="border-b border-[#edf1ee] p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-[#1e3327]">
                      {focusedIncident.id}
                    </span>
                    {isDemoIncident(focusedIncident.id) && <DemoBadge label="Sample" />}
                  </div>
                  <h3 className="mt-1 text-[16px] font-bold leading-snug text-[#182b20]">
                    {focusedIncident.location}
                  </h3>
                </div>
                <SeverityBadge severity={focusedIncident.severity} compact />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={focusedIncident.status} compact />
                <button
                  type="button"
                  onClick={() => handleCopyCoords(focusedIncident)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#e2e8e3] bg-[#f8faf8] px-2 py-0.5 font-mono text-[10.5px] text-[#4c5d52] hover:bg-[#edf2ee]"
                  title="Copy coordinates"
                >
                  {copiedId === focusedIncident.id ? (
                    <>
                      <Check size={11} className="text-[#28583b]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy size={11} />
                      {formatCoordinates(focusedIncident.latitude, focusedIncident.longitude)}
                    </>
                  )}
                </button>
              </div>

              <p className="rounded-lg border border-[#edf1ee] bg-[#f9fbf9] p-3 text-xs leading-relaxed text-[#46564c]">
                {focusedIncident.description}
              </p>

              <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                <div className="rounded-lg border border-[#edf1ee] px-2.5 py-2">
                  <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#7c8b81]">
                    <User size={11} />
                    Reporter
                  </div>
                  <div className="mt-0.5 truncate font-semibold text-[#23362b]">
                    {focusedIncident.reporter}
                  </div>
                </div>
                <div className="rounded-lg border border-[#edf1ee] px-2.5 py-2">
                  <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#7c8b81]">
                    <Clock3 size={11} />
                    Reported
                  </div>
                  <div className="mt-0.5 truncate font-semibold text-[#23362b] tabular-nums">
                    {formatDateTimeFull(focusedIncident.date)}
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-0.5">
                <label className="block">
                  <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#6d7c72]">
                    Update operational status
                  </span>
                  <select
                    value={focusedIncident.status}
                    onChange={(e) =>
                      onStatusChange(focusedIncident, e.target.value as Status)
                    }
                    className="mt-1 h-9 w-full rounded-lg border border-[#d7e0d9] bg-white px-2.5 text-xs font-medium text-[#22352a] outline-none focus:border-[#28583b]"
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onFocusIncident(focusedIncident.id)}
                    className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[#d7e0d9] bg-white text-xs font-semibold text-[#2c4436] hover:bg-[#f4f7f4]"
                  >
                    <Crosshair size={13} />
                    Center
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenModal(focusedIncident)}
                    className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[#28583b] text-xs font-semibold text-white hover:bg-[#1f472f]"
                  >
                    <ExternalLink size={13} />
                    Full detail
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="border-b border-[#edf1ee] p-6 text-center text-xs text-[#7c8a80]">
              No markers match the active filters. Adjust Status or Severity filters to inspect incidents.
            </div>
          )}

          {/* Quick Marker Queue */}
          <div className="flex items-center justify-between bg-[#fafbfa] px-4 py-2 text-[10px] font-bold uppercase tracking-[0.08em] text-[#6d7c72]">
            <span>Visible Markers ({visibleRows.length})</span>
            <span>Select to pan</span>
          </div>

          <div className="flex-1 divide-y divide-[#f0f3f1] overflow-y-auto">
            {visibleRows.map((incident) => {
              const isSelected = focusedIncident?.id === incident.id;
              return (
                <button
                  key={incident.id}
                  type="button"
                  onClick={() => onFocusIncident(incident.id)}
                  className={`flex w-full items-start justify-between gap-2.5 px-4 py-3 text-left transition-colors ${
                    isSelected
                      ? 'border-l-[3px] border-l-[#28583b] bg-[#f2f7f3]'
                      : 'hover:bg-[#f8faf8]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: SEVERITY_META[incident.severity].color }}
                      />
                      <span className="font-mono text-[11px] font-bold text-[#1f3428]">
                        {incident.id}
                      </span>
                      <span className="text-[10.5px] text-[#7a897f]">· {incident.severity}</span>
                    </div>
                    <div className="mt-0.5 truncate text-xs font-semibold text-[#24372c]">
                      {incident.location}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[#6d7c72]">
                      {incident.reporter}
                    </div>
                  </div>
                  <StatusBadge status={incident.status} compact />
                </button>
              );
            })}
            {visibleRows.length === 0 && (
              <div className="p-6 text-center text-xs text-[#7c8a80]">
                No incidents match current filters.
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
