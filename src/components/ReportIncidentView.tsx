import { useState } from 'react';
import {
  AlertCircle,
  Clock3,
  Compass,
  FileText,
  Flame,
  MapPin,
  Plus,
  RotateCcw,
  ShieldAlert,
  User,
} from 'lucide-react';
import type { Incident, Severity } from '../types';
import { SEVERITY_META, SEVERITY_ORDER } from '../utils/incidents';
import { DemoBadge, SeverityBadge, StatusBadge } from './IncidentBadges';

interface ReportIncidentViewProps {
  onSubmitIncident: (incident: Incident) => void;
  onCancel: () => void;
}

interface FormState {
  location: string;
  latitude: string;
  longitude: string;
  date: string;
  severity: Severity | '';
  reporter: string;
  description: string;
}

type FormErrors = Partial<Record<keyof FormState, string>>;

const SECTOR_PRESETS = [
  { label: 'Doddabetta', location: 'Doddabetta East Ridge', lat: '11.4015', lon: '76.7362' },
  { label: 'Pykara', location: 'Pykara Shola Perimeter', lat: '11.4620', lon: '76.5980' },
  { label: 'Coonoor', location: 'Coonoor Valley Slope', lat: '11.3480', lon: '76.7920' },
  { label: 'Mudumalai', location: 'Mudumalai Buffer Zone', lat: '11.5680', lon: '76.5440' },
];

function getLocalDateTimeValue(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

const INITIAL_FORM: FormState = {
  location: '',
  latitude: '',
  longitude: '',
  date: '',
  severity: '',
  reporter: '',
  description: '',
};

export function ReportIncidentView({
  onSubmitIncident,
  onCancel,
}: ReportIncidentViewProps) {
  const [form, setForm] = useState<FormState>(() => ({
    ...INITIAL_FORM,
    date: getLocalDateTimeValue(),
  }));
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function validate(state: FormState): FormErrors {
    const nextErrors: FormErrors = {};

    if (!state.location.trim()) {
      nextErrors.location = 'Enter a location or sector name.';
    }

    const lat = Number(state.latitude);
    if (!state.latitude.trim() || !Number.isFinite(lat) || lat < -90 || lat > 90) {
      nextErrors.latitude = 'Latitude must be between -90 and 90.';
    }

    const lon = Number(state.longitude);
    if (!state.longitude.trim() || !Number.isFinite(lon) || lon < -180 || lon > 180) {
      nextErrors.longitude = 'Longitude must be between -180 and 180.';
    }

    if (!state.date || Number.isNaN(Date.parse(state.date))) {
      nextErrors.date = 'Select a valid incident date and time.';
    }

    if (!state.severity) {
      nextErrors.severity = 'Select an initial severity classification.';
    }

    if (!state.reporter.trim()) {
      nextErrors.reporter = 'Enter the reporting officer, team, or source.';
    }

    if (state.description.trim().length < 5) {
      nextErrors.description = 'Provide a brief description of observed conditions.';
    }

    return nextErrors;
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitAttempted(true);

    const validationErrors = validate(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const newIncident: Incident = {
      id: `FIR-${Date.now().toString().slice(-6)}`,
      location: form.location.trim(),
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      date: form.date,
      severity: form.severity as Severity,
      status: 'Pending verification',
      description: form.description.trim(),
      reporter: form.reporter.trim(),
    };

    onSubmitIncident(newIncident);
  }

  function handleReset() {
    setForm({ ...INITIAL_FORM, date: getLocalDateTimeValue() });
    setErrors({});
    setSubmitAttempted(false);
  }

  const errorCount = Object.keys(errors).length;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_320px]">
      {/* Main Form Card */}
      <section className="overflow-hidden rounded-xl border border-[#e1e7e2] bg-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf1ee] bg-[#fafbfa] px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#e9f2ec] text-[#28583b]">
              <Flame size={19} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15px] font-semibold text-[#1a2c22]">
                  New Incident Report
                </h2>
                <DemoBadge label="Demo workspace" />
              </div>
              <p className="mt-0.5 text-xs text-[#6c7b71]">
                Submitted reports enter the queue as <strong className="font-semibold text-[#8c6a1b]">Pending verification</strong> and persist locally.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#dbe2dc] bg-white px-3 py-1.5 text-xs font-medium text-[#44564b] hover:bg-[#f2f6f3]"
          >
            <RotateCcw size={13} />
            Clear form
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="divide-y divide-[#edf1ee]">
          {submitAttempted && errorCount > 0 && (
            <div className="mx-6 mt-5 flex items-start gap-2.5 rounded-lg border border-[#f2c6c4] bg-[#fdf2f2] px-4 py-3 text-xs text-[#9c2b28]">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold">
                  Please resolve {errorCount} {errorCount === 1 ? 'field' : 'fields'} before submitting:
                </div>
                <div className="mt-0.5 text-[11px] text-[#b1433f]">
                  {Object.values(errors).join(' ')}
                </div>
              </div>
            </div>
          )}

          {/* Group 1: Location & Spatial Coordinates */}
          <div className="px-6 py-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-md bg-[#eef4f0] text-xs font-bold text-[#28583b]">
                  1
                </span>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#283c30]">
                    Location & Coordinates
                  </h3>
                  <p className="text-[11px] text-[#75847a]">
                    Identify the forest sector and decimal coordinates (WGS 84)
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7c8b81]">
                  Quick fill:
                </span>
                {SECTOR_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      updateField('location', preset.location);
                      updateField('latitude', preset.lat);
                      updateField('longitude', preset.lon);
                    }}
                    className="rounded-md border border-[#dfe6e0] bg-[#f7f9f7] px-2 py-1 text-[10.5px] font-medium text-[#355240] hover:border-[#b7cbbd] hover:bg-[#edf3ee]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block">
                  <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#314338]">
                    <MapPin size={13} className="text-[#5e7a68]" />
                    Location / Sector Name <span className="text-[#c83e3b]">*</span>
                  </span>
                  <input
                    type="text"
                    name="location"
                    value={form.location}
                    onChange={(e) => updateField('location', e.target.value)}
                    placeholder="e.g. Doddabetta Peak, Compartment 4"
                    className={`h-10 w-full rounded-lg border px-3 text-xs text-[#1d3025] placeholder-[#9aa79e] outline-none transition-colors ${
                      errors.location
                        ? 'border-[#d65754] bg-[#fff9f9] focus:border-[#c83e3b]'
                        : 'border-[#d8e0da] bg-white focus:border-[#28583b]'
                    }`}
                  />
                </label>
                {errors.location && (
                  <p className="mt-1 text-[11px] font-medium text-[#b53330]">{errors.location}</p>
                )}
              </div>

              <div>
                <label className="block">
                  <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#314338]">
                    <Compass size={13} className="text-[#5e7a68]" />
                    Latitude <span className="text-[#c83e3b]">*</span>
                  </span>
                  <input
                    type="number"
                    name="latitude"
                    step="any"
                    value={form.latitude}
                    onChange={(e) => updateField('latitude', e.target.value)}
                    placeholder="11.4002"
                    className={`h-10 w-full rounded-lg border px-3 font-mono text-xs text-[#1d3025] placeholder-[#9aa79e] outline-none transition-colors ${
                      errors.latitude
                        ? 'border-[#d65754] bg-[#fff9f9] focus:border-[#c83e3b]'
                        : 'border-[#d8e0da] bg-white focus:border-[#28583b]'
                    }`}
                  />
                </label>
                <p className="mt-1 text-[10.5px] text-[#7c8a80]">
                  Valid range: -90 to 90 (Nilgiris ~11.20 to 11.60)
                </p>
                {errors.latitude && (
                  <p className="mt-0.5 text-[11px] font-medium text-[#b53330]">{errors.latitude}</p>
                )}
              </div>

              <div>
                <label className="block">
                  <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#314338]">
                    <Compass size={13} className="text-[#5e7a68]" />
                    Longitude <span className="text-[#c83e3b]">*</span>
                  </span>
                  <input
                    type="number"
                    name="longitude"
                    step="any"
                    value={form.longitude}
                    onChange={(e) => updateField('longitude', e.target.value)}
                    placeholder="76.7350"
                    className={`h-10 w-full rounded-lg border px-3 font-mono text-xs text-[#1d3025] placeholder-[#9aa79e] outline-none transition-colors ${
                      errors.longitude
                        ? 'border-[#d65754] bg-[#fff9f9] focus:border-[#c83e3b]'
                        : 'border-[#d8e0da] bg-white focus:border-[#28583b]'
                    }`}
                  />
                </label>
                <p className="mt-1 text-[10.5px] text-[#7c8a80]">
                  Valid range: -180 to 180 (Nilgiris ~76.45 to 76.90)
                </p>
                {errors.longitude && (
                  <p className="mt-0.5 text-[11px] font-medium text-[#b53330]">{errors.longitude}</p>
                )}
              </div>
            </div>
          </div>

          {/* Group 2: Classification & Timing */}
          <div className="px-6 py-5">
            <div className="mb-4 flex items-center gap-2">
              <span className="grid h-6 w-6 place-items-center rounded-md bg-[#eef4f0] text-xs font-bold text-[#28583b]">
                2
              </span>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#283c30]">
                  Severity & Timestamp
                </h3>
                <p className="text-[11px] text-[#75847a]">
                  Assess observed fire severity and log observation time
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <span className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#314338]">
                  <ShieldAlert size={13} className="text-[#5e7a68]" />
                  Severity Classification <span className="text-[#c83e3b]">*</span>
                </span>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {SEVERITY_ORDER.map((sev) => {
                    const meta = SEVERITY_META[sev];
                    const selected = form.severity === sev;
                    return (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => updateField('severity', sev)}
                        style={
                          selected
                            ? {
                                backgroundColor: meta.bg,
                                borderColor: meta.color,
                              }
                            : undefined
                        }
                        className={`flex flex-col items-start rounded-lg border p-3 text-left transition-all ${
                          selected
                            ? 'shadow-sm'
                            : 'border-[#dfe6e0] bg-white hover:border-[#c6d2c9] hover:bg-[#fafbfa]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1d3025]">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: meta.color }}
                            />
                            {sev}
                          </span>
                          {selected && (
                            <span
                              className="text-[10px] font-bold uppercase"
                              style={{ color: meta.text }}
                            >
                              Selected
                            </span>
                          )}
                        </div>
                        <span className="mt-1 text-[11px] leading-snug text-[#637268]">
                          {meta.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {errors.severity && (
                  <p className="mt-1.5 text-[11px] font-medium text-[#b53330]">{errors.severity}</p>
                )}
              </div>

              <div className="max-w-sm">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[#314338]">
                    <Clock3 size={13} className="text-[#5e7a68]" />
                    Incident Date & Time <span className="text-[#c83e3b]">*</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => updateField('date', getLocalDateTimeValue())}
                    className="text-[11px] font-semibold text-[#28583b] hover:underline"
                  >
                    Use current time
                  </button>
                </div>
                <input
                  type="datetime-local"
                  name="date"
                  value={form.date}
                  onChange={(e) => updateField('date', e.target.value)}
                  className={`h-10 w-full rounded-lg border px-3 text-xs text-[#1d3025] outline-none transition-colors ${
                    errors.date
                      ? 'border-[#d65754] bg-[#fff9f9] focus:border-[#c83e3b]'
                      : 'border-[#d8e0da] bg-white focus:border-[#28583b]'
                  }`}
                />
                {errors.date && (
                  <p className="mt-1 text-[11px] font-medium text-[#b53330]">{errors.date}</p>
                )}
              </div>
            </div>
          </div>

          {/* Group 3: Reporter & Observations */}
          <div className="px-6 py-5">
            <div className="mb-4 flex items-center gap-2">
              <span className="grid h-6 w-6 place-items-center rounded-md bg-[#eef4f0] text-xs font-bold text-[#28583b]">
                3
              </span>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#283c30]">
                  Reporter & Field Observations
                </h3>
                <p className="text-[11px] text-[#75847a]">
                  Identify the reporting unit and describe visual smoke or fire indicators
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block">
                  <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#314338]">
                    <User size={13} className="text-[#5e7a68]" />
                    Reporter Name / Field Unit <span className="text-[#c83e3b]">*</span>
                  </span>
                  <input
                    type="text"
                    name="reporter"
                    value={form.reporter}
                    onChange={(e) => updateField('reporter', e.target.value)}
                    placeholder="e.g. Field Team A, Range Officer, Community Watch"
                    className={`h-10 w-full rounded-lg border px-3 text-xs text-[#1d3025] placeholder-[#9aa79e] outline-none transition-colors ${
                      errors.reporter
                        ? 'border-[#d65754] bg-[#fff9f9] focus:border-[#c83e3b]'
                        : 'border-[#d8e0da] bg-white focus:border-[#28583b]'
                    }`}
                  />
                </label>
                {errors.reporter && (
                  <p className="mt-1 text-[11px] font-medium text-[#b53330]">{errors.reporter}</p>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[#314338]">
                    <FileText size={13} className="text-[#5e7a68]" />
                    Observation Description <span className="text-[#c83e3b]">*</span>
                  </span>
                  <span className="text-[10.5px] text-[#7c8a80] tabular-nums">
                    {form.description.trim().length} characters
                  </span>
                </div>
                <textarea
                  name="description"
                  rows={4}
                  value={form.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  placeholder="Describe smoke column visibility, terrain/vegetation type, wind direction, or access notes…"
                  className={`w-full rounded-lg border p-3 text-xs leading-relaxed text-[#1d3025] placeholder-[#9aa79e] outline-none transition-colors ${
                    errors.description
                      ? 'border-[#d65754] bg-[#fff9f9] focus:border-[#c83e3b]'
                      : 'border-[#d8e0da] bg-white focus:border-[#28583b]'
                  }`}
                />
                {errors.description && (
                  <p className="mt-1 text-[11px] font-medium text-[#b53330]">
                    {errors.description}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Submit Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#fafbfa] px-6 py-4">
            <span className="text-[11px] text-[#6d7c72]">
              All fields marked <span className="text-[#c83e3b]">*</span> are required for logging.
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="h-9 rounded-lg border border-[#d9e1db] bg-white px-4 text-xs font-semibold text-[#3b4d42] hover:bg-[#f2f6f3]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#28583b] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1f472f]"
              >
                <Plus size={15} />
                Submit incident report
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Right Summary / Guidance Panel */}
      <aside className="space-y-4">
        <section className="rounded-xl border border-[#e1e7e2] bg-white p-5 shadow-sm">
          <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#6d7d73]">
            Live Record Preview
          </div>
          <h3 className="mt-1.5 text-sm font-bold text-[#182b20]">
            {form.location.trim() || 'Unspecified Sector'}
          </h3>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {form.severity ? (
              <SeverityBadge severity={form.severity} compact />
            ) : (
              <span className="rounded-md border border-dashed border-[#d4ddd6] px-2 py-0.5 text-[10.5px] text-[#7c8a80]">
                Severity unset
              </span>
            )}
            <StatusBadge status="Pending verification" compact />
          </div>

          <dl className="mt-4 space-y-2.5 border-t border-[#edf1ee] pt-3.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-[#728278]">Coordinates</dt>
              <dd className="font-mono text-[11px] font-semibold text-[#23362b]">
                {form.latitude && form.longitude
                  ? `${Number(form.latitude).toFixed(4)}, ${Number(form.longitude).toFixed(4)}`
                  : '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#728278]">Reported</dt>
              <dd className="font-medium text-[#23362b] tabular-nums">
                {form.date ? form.date.replace('T', ' ') : '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#728278]">Reporter</dt>
              <dd className="truncate font-medium text-[#23362b]">
                {form.reporter.trim() || '—'}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-[#e1e7e2] bg-[#f8faf8] p-5">
          <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#283c30]">
            Operations Triage Workflow
          </h3>
          <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#55655b]">
            <li className="flex gap-2">
              <span className="font-mono font-bold text-[#28583b]">01</span>
              <span>New reports are assigned a unique <code className="font-mono text-[11px]">FIR-</code> identifier and marked <strong>Pending verification</strong>.</span>
            </li>
            <li className="flex gap-2">
              <span className="font-mono font-bold text-[#28583b]">02</span>
              <span>Reports appear immediately in both the <strong>Incidents</strong> table and the <strong>Fire Monitoring</strong> Leaflet map.</span>
            </li>
            <li className="flex gap-2">
              <span className="font-mono font-bold text-[#28583b]">03</span>
              <span>All records are persisted locally in browser storage (<code className="font-mono text-[11px]">fireline-incidents-v1</code>).</span>
            </li>
          </ol>
        </section>
      </aside>
    </div>
  );
}
