import { useMemo, useState } from 'react';
import { Menu, Plus } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { FireMonitoringView } from './components/FireMonitoringView';
import { IncidentDetailModal } from './components/IncidentDetailModal';
import { IncidentsView } from './components/IncidentsView';
import { ReportIncidentView } from './components/ReportIncidentView';
import { Sidebar } from './components/Sidebar';
import { loadIncidents, saveIncidents } from './services/storage';
import type { Incident, Severity, Status } from './types';
import type { FirmsResponse } from './types/firms';
import type { FirmsDetection, SatelliteVerification, VerificationStatus } from './types/firms';
import { SatelliteVerificationView } from './components/SatelliteVerificationView';
import { createIncidentFromVerification, loadVerifications, saveVerifications, syncObservations, updateVerification } from './services/verification';
import type { Page } from './utils/incidents';
import { EnvironmentalIntelligenceView } from './components/EnvironmentalIntelligenceView';
import type { EnvironmentalLocation } from './types/environmental';

const PAGE_DESCRIPTIONS: Record<Page, string> = {
  Dashboard:
    'Operational summary of demonstration fire incident reports, severity breakdown, and recent activity.',
  'Fire Monitoring':
    'Interactive spatial monitoring across the Nilgiris sector. Select any marker to inspect or triage.',
  Incidents:
    'Search, filter, sort, and update verification status across logged forest fire reports.',
  'Report Incident':
    'Log a new fire observation into the local demonstration dataset for operations review.',
  'Satellite Verification': 'Review current NASA observations and record field verification.',
  'Environmental Intelligence': 'Inspect available environmental context for a selected location.',
};

export default function App() {
  const [rows, setRows] = useState<Incident[]>(loadIncidents);
  const [page, setPage] = useState<Page>('Dashboard');
  const [selected, setSelected] = useState<Incident | null>(null);
  const [focusedMapId, setFocusedMapId] = useState<string | null>(null);
  const [focusedObservation,setFocusedObservation]=useState<[number,number]|null>(null);
  const [environmentLocation,setEnvironmentLocation]=useState<EnvironmentalLocation>({latitude:11.38,longitude:76.68,label:'Nilgiris reference location'});
  const [environmentPickMode,setEnvironmentPickMode]=useState(false);
  const [firmsData, setFirmsData] = useState<FirmsResponse | null>(null);
  const [verificationRecords,setVerificationRecords]=useState<SatelliteVerification[]>(loadVerifications);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [severityFilter, setSeverityFilter] = useState('All severities');

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [submissionBanner, setSubmissionBanner] = useState('');

  const counts = useMemo(() => {
    const active = rows.filter((x) => x.status === 'Active').length;
    const pending = rows.filter((x) => x.status === 'Pending verification').length;
    return { active, pending, total: rows.length };
  }, [rows]);

  function persist(next: Incident[]) {
    setRows(next);
    saveIncidents(next);
  }

  function handleStatusChange(target: Incident, nextStatus: Status) {
    const updated = rows.map((item) =>
      item.id === target.id ? { ...item, status: nextStatus } : item
    );
    persist(updated);
    if (selected?.id === target.id) {
      setSelected({ ...selected, status: nextStatus });
    }
  }

  function handleSubmitIncident(newIncident: Incident) {
    persist([newIncident, ...rows]);
    setFocusedMapId(newIncident.id);
    setStatusFilter('All statuses');
    setSeverityFilter('All severities');
    setQuery('');
    setSubmissionBanner(
      `${newIncident.id} (${newIncident.location}) logged as Pending verification and saved to LocalStorage.`
    );
    setPage('Incidents');
  }

  function handleFilterAndOpenIncidents(
    nextStatus: Status | 'All statuses' = 'All statuses',
    nextSeverity: Severity | 'All severities' = 'All severities'
  ) {
    setStatusFilter(nextStatus);
    setSeverityFilter(nextSeverity);
    setPage('Incidents');
  }

  function handleViewOnMap(incident: Incident) {
    setFocusedMapId(incident.id);
    setSelected(null);
    setPage('Fire Monitoring');
  }
  function handleFirmsData(data:FirmsResponse){setFirmsData(data);setVerificationRecords(current=>{const next=syncObservations(current,data.detections);saveVerifications(next);return next;});}
  function handleVerification(row:SatelliteVerification){const next=updateVerification(verificationRecords,row.observationId,{status:row.status as VerificationStatus,notes:row.notes,observer:row.observer,observedSeverity:row.observedSeverity});const withTimestamp=next.map(v=>v.observationId===row.observationId?{...v,verifiedAt:row.verifiedAt}:v);setVerificationRecords(withTimestamp);saveVerifications(withTimestamp);}
  function handleCreateFromObservation(id:string){const created=createIncidentFromVerification(verificationRecords,id,`FIR-${Date.now().toString().slice(-8)}`);if(!created.incident)return;const nextRows=[created.incident,...rows];persist(nextRows);setVerificationRecords(created.verifications);saveVerifications(created.verifications);setSubmissionBanner(`Incident ${created.incident.id} created from NASA observation ${id}.`);setPage('Incidents');}
  function handleLocateObservation(d:FirmsDetection){setFocusedObservation([d.latitude,d.longitude]);setFocusedMapId(null);setPage('Fire Monitoring');}

  return (
    <div className="min-h-screen bg-[#f4f6f4] text-[#1c2d23]">
      <Sidebar
        page={page}
        onNavigate={(nextPage) => {
          setPage(nextPage);
          if (nextPage !== 'Incidents') {
            setSubmissionBanner('');
          }
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeCount={counts.active}
        pendingCount={counts.pending}
        totalCount={counts.total}
      />

      <div className="min-h-screen md:pl-[264px]">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-[300] flex h-14 items-center justify-between gap-4 border-b border-[#e1e7e2] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[#e1e7e2] bg-white p-1.5 text-[#304237] hover:bg-[#f2f6f3] md:hidden"
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>

            <div className="flex items-center gap-2 text-xs text-[#738278]">
              <span>Operations</span>
              <span className="text-[#c5cec7]">/</span>
              <span className="font-semibold text-[#1e3226]">{page}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {counts.active > 0 && (
              <button
                type="button"
                onClick={() => handleFilterAndOpenIncidents('Active', 'All severities')}
                className="hidden items-center gap-1.5 rounded-full border border-[#f2cdc0] bg-[#fdf2ee] px-2.5 py-1 text-[11px] font-semibold text-[#ab4924] transition-colors hover:bg-[#fbe8e1] sm:inline-flex"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#d25d32]" />
                {counts.active} active
              </button>
            )}

            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-amber-800">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Demo Data
            </span>

            <div
              className="grid h-8 w-8 place-items-center rounded-full bg-[#e6efe9] text-[11px] font-bold text-[#28583b] ring-1 ring-[#d1e0d6]"
              title="Forest Operations · Nilgiris Division"
            >
              FO
            </div>
          </div>
        </header>

        {/* Main Page Content */}
        <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#66776c]">
                <span>NILGIRIS DIVISION</span>
                <span className="text-[#c59b3c]">•</span>
                <span>2026 FIRE SEASON</span>
              </div>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#16291e] sm:text-[26px]">
                {page}
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-[#69786e] sm:text-[13px]">
                {PAGE_DESCRIPTIONS[page]}
              </p>
            </div>

            {page !== 'Report Incident' && (
              <button
                type="button"
                onClick={() => {
                  setSubmissionBanner('');
                  setPage('Report Incident');
                }}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#28583b] px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1f472f]"
              >
                <Plus size={16} />
                Report incident
              </button>
            )}
          </div>

          {page === 'Dashboard' && (
            <DashboardView
              rows={rows}
              satelliteCount={firmsData?.detections.length ?? null}
              verificationRecords={verificationRecords}
              onSelectIncident={setSelected}
              onNavigate={setPage}
              onFilterIncidents={handleFilterAndOpenIncidents}
            />
          )}

          {page === 'Fire Monitoring' && (
            <FireMonitoringView
              rows={rows}
              focusedId={focusedMapId}
              onFocusIncident={setFocusedMapId}
              onOpenModal={setSelected}
              onStatusChange={handleStatusChange}
              firmsData={firmsData}
              onFirmsData={handleFirmsData}
              focusedObservation={focusedObservation}
              environmentPickMode={environmentPickMode}
              onEnvironmentLocation={(coords)=>{setEnvironmentLocation({latitude:coords[0],longitude:coords[1],label:'Selected map location'});setEnvironmentPickMode(false);setPage('Environmental Intelligence');}}
            />
          )}

          {page === 'Incidents' && (
            <IncidentsView
              rows={rows}
              query={query}
              onQueryChange={setQuery}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              severityFilter={severityFilter}
              onSeverityFilterChange={setSeverityFilter}
              onSelectIncident={setSelected}
              onLocateOnMap={handleViewOnMap}
              onStatusChange={handleStatusChange}
              submissionBanner={submissionBanner}
              onDismissBanner={() => setSubmissionBanner('')}
            />
          )}

          {page==='Satellite Verification'&&<SatelliteVerificationView detections={firmsData?.detections??[]} records={verificationRecords} onSave={handleVerification} onCreateIncident={handleCreateFromObservation} onLocate={handleLocateObservation}/>}

          {page==='Environmental Intelligence'&&<EnvironmentalIntelligenceView location={environmentLocation} onPickOnMap={()=>{setEnvironmentPickMode(true);setPage('Fire Monitoring');}}/>}

          {page === 'Report Incident' && (
            <ReportIncidentView
              onSubmitIncident={handleSubmitIncident}
              onCancel={() => setPage('Dashboard')}
            />
          )}
        </main>
      </div>

      <IncidentDetailModal
        incident={selected}
        onClose={() => setSelected(null)}
        onStatusChange={handleStatusChange}
        onViewOnMap={handleViewOnMap}
      />
    </div>
  );
}
