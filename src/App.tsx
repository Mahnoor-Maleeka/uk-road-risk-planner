import { useState } from 'react';
import { BarChart3, Gauge, Map, ShieldCheck, ExternalLink } from 'lucide-react';
import rawData from './data/roadData.json';
import type { RiskInputs, RoadData } from './types';
import ScorerTab from './components/ScorerTab';
import MapTab from './components/MapTab';
import PatternsTab from './components/PatternsTab';
import AuditLabTab from './components/AuditLabTab';
import { fmtPct } from './utils/scoring';

const data = rawData as RoadData;

type TabId = 'scorer' | 'map' | 'patterns' | 'audit';

const DEFAULT_INPUTS: RiskInputs = {
  speed_limit: '70',
  urban_or_rural_area: '2',
  road_type: '3',
  light_conditions: '4',
  weather_conditions: '2',
  road_surface_conditions: '2',
  junction_detail: '0',
  first_road_class: '1',
  day_group: 'weekday',
  hour: 19,
};

export default function App() {
  const [tab, setTab] = useState<TabId>('scorer');
  const [inputs, setInputs] = useState<RiskInputs>(DEFAULT_INPUTS);

  const tabs: Array<{ id: TabId; label: string; icon: typeof Gauge }> = [
    { id: 'scorer', label: 'Risk Scorer', icon: Gauge },
    { id: 'map', label: 'UK Hotspot Map', icon: Map },
    { id: 'patterns', label: 'Time & Factors', icon: BarChart3 },
    { id: 'audit', label: 'Model & Leakage Lab', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f7f4] text-[#18181b]">
      {/* Header */}
      <header className="border-b border-[#e4e2dc] bg-white">
        <div className="mx-auto max-w-6xl px-5 py-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#1e3a34]">
                UK DfT STATS19 · 2024 Open Data
              </div>
              <h1 className="mt-1 text-3xl sm:text-4xl font-medium tracking-tight text-[#18181b]">
                UK Road Risk &amp; Dispatch Planner
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-[#52525b]">
                An honest pre-crash severity scorer, spatial hotspot map, and leakage audit built from{' '}
                <strong className="tabular-nums text-[#18181b]">
                  {data.summary.totalCollisions.toLocaleString()}
                </strong>{' '}
                real UK collisions.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium">
              <a
                href="https://mahnoor-maleeka.github.io/"
                className="rounded-full border border-[#d6d3cb] px-3.5 py-1.5 text-[#18181b] hover:border-[#1e3a34] transition"
              >
                Portfolio
              </a>
              <a
                href="https://github.com/Mahnoor-Maleeka/uk-road-risk-planner"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-[#1e3a34] px-3.5 py-1.5 text-white hover:bg-[#162b26] transition"
              >
                Source <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* Summary KPI strip */}
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#f1efe9]">
            <Kpi label="2024 UK collisions" value={data.summary.totalCollisions.toLocaleString()} />
            <Kpi
              label="Serious or fatal"
              value={fmtPct(data.summary.baseSevereRate)}
              sub={`${(data.summary.fatalCount + data.summary.seriousCount).toLocaleString()} crashes`}
            />
            <Kpi
              label="Honest Spatial ROC-AUC"
              value={
                data.audit.models.find((m) => m.id === 'clean_hgb')?.rocAuc.toFixed(3) ?? '0.628'
              }
              sub="No leakage columns"
            />
            <Kpi
              label="Leakage columns removed"
              value="6 + 1 proxy"
              sub="Post-event outcomes excluded"
            />
          </div>

          {/* Tab Navigation */}
          <nav className="mt-5 flex gap-1 overflow-x-auto pb-0.5" aria-label="Sections">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-[#1e3a34] text-white'
                      : 'text-[#52525b] hover:bg-[#f1efe9] hover:text-[#18181b]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-7">
        {tab === 'scorer' && <ScorerTab data={data} inputs={inputs} onChange={setInputs} />}
        {tab === 'map' && <MapTab data={data} />}
        {tab === 'patterns' && <PatternsTab data={data} />}
        {tab === 'audit' && <AuditLabTab data={data} />}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#e4e2dc] bg-white">
        <div className="mx-auto max-w-6xl px-5 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#71717a]">
          <span>
            Built by Mahnoor Maleeka Shahzad · Data: UK Department for Transport STATS19 (Open Government Licence v3)
          </span>
          <a
            href={data.summary.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-[#18181b]"
          >
            Official CSV dataset
          </a>
        </div>
      </footer>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#71717a]">{label}</div>
      <div className="text-xl font-semibold tabular-nums text-[#18181b]">{value}</div>
      {sub && <div className="text-xs text-[#71717a] tabular-nums">{sub}</div>}
    </div>
  );
}
