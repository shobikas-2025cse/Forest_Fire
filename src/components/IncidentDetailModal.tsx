import { useEffect, useState } from 'react';
import {
  Check,
  Clock3,
  Compass,
  Copy,
  FileText,
  Map as MapIcon,
  User,
  X,
} from 'lucide-react';
import type { Incident, Status } from '../types';
import {
  STATUS_META,
  STATUS_OPTIONS,
  formatCoordinates,
  formatDateTimeFull,
  isDemoIncident,
} from '../utils/incidents';
import { DemoBadge, SeverityBadge, StatusBadge } from './IncidentBadges';

interface IncidentDetailModalProps {
  incident: Incident | null;
  onClose: () => void;
  onStatusChange: (incident: Incident, status: Status) => void;
  onViewOnMap: (incident: Incident) => void;
}

export function IncidentDetailModal({
  incident,
  onClose,
  onStatusChange,
  onViewOnMap,
}: IncidentDetailModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!incident) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [incident, onClose]);

  if (!incident) return null;

  const isDemo = isDemoIncident(incident.id);

  function copyCoordinates() {
    if (!incident) return;
    const text = `${incident.latitude.toFixed(4)}, ${incident.longitude.toFixed(4)}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      className="fixed inset-0 z-[1000] grid place-items-center bg-[#0f2219]/65 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="incident-detail-title"
    >
      <section
        className="w-full max-w-[540px] overflow-hidden rounded-2xl border border-[#dce4de] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#edf1ee] bg-[#fafbfa] px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold tracking-wide text-[#28583b]">
                {incident.id}
              </span>
              {isDemo && <DemoBadge label="Demonstration sample" />}
            </div>
            <h2
              id="incident-detail-title"
              className="mt-1.5 text-xl font-bold tracking-tight text-[#17291f]"
            >
              {incident.location}
            </h2>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <SeverityBadge severity={incident.severity} />
              <StatusBadge status={incident.status} />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#e1e7e2] bg-white p-1.5 text-[#66766c] hover:bg-[#f2f5f3] hover:text-[#1d2e24]"
            aria-label="Close incident detail"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 px-6 py-5">
          {/* Observation Description */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.09em] text-[#6d7d73]">
              <FileText size={12} />
              Field Observation
            </div>
            <p className="rounded-xl border border-[#e9efea] bg-[#f8faf8] p-3.5 text-xs leading-relaxed text-[#394a40]">
              {incident.description}
            </p>
          </div>

          {/* Telemetry Metadata Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#edf1ee] px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#78887e]">
                <Clock3 size={12} />
                Reported Timestamp
              </div>
              <div className="mt-1 text-xs font-semibold text-[#1f3227] tabular-nums">
                {formatDateTimeFull(incident.date)}
              </div>
            </div>

            <div className="rounded-xl border border-[#edf1ee] px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#78887e]">
                <User size={12} />
                Reporting Source
              </div>
              <div className="mt-1 text-xs font-semibold text-[#1f3227]">
                {incident.reporter}
              </div>
            </div>

            <div className="rounded-xl border border-[#edf1ee] px-3.5 py-2.5 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#78887e]">
                  <Compass size={12} />
                  Coordinates (WGS 84)
                </div>
                <button
                  type="button"
                  onClick={copyCoordinates}
                  className="inline-flex items-center gap-1 rounded border border-[#dce3dd] bg-[#f7f9f7] px-2 py-0.5 text-[10.5px] font-medium text-[#375141] hover:bg-[#edf2ee]"
                >
                  {copied ? (
                    <>
                      <Check size={11} className="text-[#28583b]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy size={11} />
                      Copy decimal
                    </>
                  )}
                </button>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs font-semibold text-[#1f3227]">
                <span>{formatCoordinates(incident.latitude, incident.longitude)}</span>
                <span className="text-[#b8c3bc]">·</span>
                <span className="text-[11px] font-normal text-[#6d7c72]">
                  {incident.latitude.toFixed(4)}, {incident.longitude.toFixed(4)}
                </span>
              </div>
            </div>
          </div>

          {/* Operational Status Controls */}
          <div>
            <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.09em] text-[#6d7d73]">
              Update Operational Status
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {STATUS_OPTIONS.map((statusOption) => {
                const isSelected = incident.status === statusOption;
                const meta = STATUS_META[statusOption];
                return (
                  <button
                    key={statusOption}
                    type="button"
                    onClick={() => onStatusChange(incident, statusOption)}
                    style={
                      isSelected
                        ? {
                            backgroundColor: meta.bg,
                            borderColor: meta.dot,
                            color: meta.text,
                          }
                        : undefined
                    }
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'shadow-sm'
                        : 'border-[#dfe6e0] bg-white text-[#4b5c51] hover:bg-[#f6f9f6]'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: meta.dot }}
                    />
                    <span>{statusOption}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#edf1ee] bg-[#fafbfa] px-6 py-4">
          <span className="text-[11px] text-[#738278]">
            {isDemo
              ? 'Demonstration record · changes saved locally'
              : 'User-submitted record · persisted in LocalStorage'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-[#d9e1db] bg-white px-4 text-xs font-semibold text-[#3c4d42] hover:bg-[#f2f6f3]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => onViewOnMap(incident)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#28583b] px-4 text-xs font-semibold text-white hover:bg-[#1f472f]"
            >
              <MapIcon size={14} />
              View on map
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
