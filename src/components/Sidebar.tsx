import {
  Activity,
  ClipboardList,
  Flame,
  Map as MapIcon,
  Plus,
  ShieldCheck,
  Satellite,
  CloudRain,
  X,
} from 'lucide-react';
import type { Page } from '../utils/incidents';

interface SidebarProps {
  page: Page;
  onNavigate: (page: Page) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeCount: number;
  pendingCount: number;
  totalCount: number;
}

const NAV_ITEMS: { name: Page; label: string; icon: typeof Activity; description: string }[] = [
  { name: 'Dashboard', label: 'Dashboard', icon: Activity, description: 'Operations overview' },
  { name: 'Fire Monitoring', label: 'Fire Monitoring', icon: MapIcon, description: 'Spatial GIS view' },
  { name: 'Incidents', label: 'Incidents', icon: ClipboardList, description: 'Log & triage' },
  { name: 'Satellite Verification', label: 'Satellite Verification', icon: Satellite, description: 'Field confirmation queue' },
  { name: 'Environmental Intelligence', label: 'Environmental Intelligence', icon: CloudRain, description: 'Weather & terrain context' },
  { name: 'Report Incident', label: 'Report Incident', icon: Plus, description: 'Submit field report' },
];

export function Sidebar({
  page,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  activeCount,
  pendingCount,
  totalCount,
}: SidebarProps) {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[450] bg-[#0d1f17]/60 backdrop-blur-[2px] md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-[500] flex w-[264px] flex-col border-r border-[#1f3b2e] bg-[#11261d] text-[#e6efe9] transition-transform duration-200 ease-out md:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#27513b] text-[#b9dec5] shadow-inner ring-1 ring-white/10">
            <Flame size={19} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-bold tracking-[0.12em] text-[#f3f7f4]">
              THE FIRELINE
            </div>
            <div className="mt-0.5 text-[10px] font-medium tracking-[0.1em] text-[#8da898]">
              FOREST OPERATIONS
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-1.5 text-[#9eb5a6] hover:bg-white/10 hover:text-white md:hidden"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto px-3.5 py-5">
          <div className="px-3 pb-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#789383]">
            Command Workspace
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = page === item.name;
              const badge =
                item.name === 'Fire Monitoring' && activeCount > 0
                  ? activeCount
                  : item.name === 'Incidents'
                  ? totalCount
                  : null;

              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => {
                    onNavigate(item.name);
                    onCloseMobile();
                  }}
                  className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                    isActive
                      ? 'bg-[#224434] text-white shadow-sm ring-1 ring-white/10'
                      : 'text-[#aec1b5] hover:bg-white/[0.06] hover:text-[#eef5f0]'
                  }`}
                >
                  <Icon
                    size={17}
                    className={isActive ? 'text-[#9bd4af]' : 'text-[#849f8f] group-hover:text-[#b7d1c1]'}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium leading-tight">{item.label}</div>
                    <div
                      className={`mt-0.5 text-[10px] leading-tight ${
                        isActive ? 'text-[#9db8a7]' : 'text-[#6e8879]'
                      }`}
                    >
                      {item.description}
                    </div>
                  </div>
                  {badge !== null && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                        item.name === 'Fire Monitoring' && activeCount > 0
                          ? 'bg-[#d97228]/25 text-[#f7b88b] ring-1 ring-[#d97228]/40'
                          : isActive
                          ? 'bg-white/15 text-white'
                          : 'bg-white/10 text-[#b7cabd]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Operational Readiness Snapshot */}
          <div className="mt-6 rounded-lg border border-white/10 bg-[#0d1e17]/75 p-3">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.1em] text-[#839c8d]">
              <span>Division Queue</span>
              <span className="tabular-nums text-[#b5cabd]">{totalCount} total</span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <div className="rounded-md bg-white/[0.04] px-2.5 py-2">
                <div className="text-[10px] text-[#8da596]">Active</div>
                <div className="mt-0.5 text-base font-bold tabular-nums text-[#f2a878]">
                  {activeCount}
                </div>
              </div>
              <div className="rounded-md bg-white/[0.04] px-2.5 py-2">
                <div className="text-[10px] text-[#8da596]">Pending</div>
                <div className="mt-0.5 text-base font-bold tabular-nums text-[#ecc76e]">
                  {pendingCount}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-white/10 px-4 py-4">
          <div className="rounded-lg border border-amber-400/20 bg-amber-500/10 p-3">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.09em] text-amber-200">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Demonstration Mode
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#b2c4b9]">
              Preloaded incidents are sample records for prototype demonstration, persisted locally in your browser.
            </p>
          </div>

          <div className="mt-3.5 flex items-center gap-2.5 px-1">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#2a4c3a] text-[11px] font-bold text-[#d4e7da] ring-1 ring-white/10">
              FO
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12px] font-semibold text-[#eef4f0]">
                Forest Operations
              </div>
              <div className="truncate text-[10px] text-[#8ba495]">
                Nilgiris Division · 2026
              </div>
            </div>
            <ShieldCheck size={15} className="shrink-0 text-[#7eb38f]" />
          </div>
        </div>
      </aside>
    </>
  );
}
