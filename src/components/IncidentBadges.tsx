import type { Severity, Status } from '../types';
import { SEVERITY_META, STATUS_META } from '../utils/incidents';

export function SeverityBadge({
  severity,
  compact = false,
}: {
  severity: Severity;
  compact?: boolean;
}) {
  const meta = SEVERITY_META[severity];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border font-semibold whitespace-nowrap"
      style={{
        backgroundColor: meta.bg,
        borderColor: meta.border,
        color: meta.text,
        padding: compact ? '2px 7px' : '3px 9px',
        fontSize: compact ? '10.5px' : '11.5px',
      }}
    >
      <span
        className="h-2 w-2 rounded-full shrink-0"
        style={{ backgroundColor: meta.color }}
      />
      {severity}
    </span>
  );
}

export function StatusBadge({
  status,
  compact = false,
}: {
  status: Status;
  compact?: boolean;
}) {
  const meta = STATUS_META[status];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap"
      style={{
        backgroundColor: meta.bg,
        borderColor: meta.border,
        color: meta.text,
        padding: compact ? '2px 8px' : '4px 10px',
        fontSize: compact ? '10.5px' : '11.5px',
      }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full shrink-0"
        style={{ backgroundColor: meta.dot }}
      />
      {status}
    </span>
  );
}

export function DemoBadge({ label = 'Demo Sample' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded border border-amber-200/90 bg-amber-50/90 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 whitespace-nowrap">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      {label}
    </span>
  );
}
