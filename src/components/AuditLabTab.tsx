import { useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import type { RoadData } from '../types';
import { fmtPct } from '../utils/scoring';

interface Props {
  data: RoadData;
}

export default function AuditLabTab({ data }: Props) {
  const [modelId, setModelId] = useState<'clean_hgb' | 'clean_lr'>('clean_hgb');
  const [showLeaky, setShowLeaky] = useState(false);
  const sweep = data.audit.sweeps[modelId] ?? [];
  const [thresholdIdx, setThresholdIdx] = useState(() => {
    const idx = sweep.findIndex((r) => r.threshold === 0.3);
    return idx >= 0 ? idx : Math.floor(sweep.length / 2);
  });

  const active = sweep[Math.min(thresholdIdx, Math.max(0, sweep.length - 1))];
  const modelsToShow = data.audit.models.filter((m) => (showLeaky ? true : !m.leaky));

  return (
    <div className="space-y-6">
      {/* Threshold Trade-off Explorer */}
      <section className="rounded-2xl border border-[#e4e2dc] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div>
            <h2 className="text-xl font-medium text-[#18181b]">
              Alert threshold trade-off (test set, {data.summary.testRows.toLocaleString()} crashes)
            </h2>
            <p className="text-sm text-[#52525b] mt-1">
              Moving the cutoff changes how many high-risk crashes you catch vs how many alerts a team has to review.
            </p>
          </div>
          <div className="inline-flex rounded-full border border-[#d6d3cb] bg-[#f8f7f4] p-1">
            {[
              { id: 'clean_hgb' as const, label: 'Spatial HistGBM' },
              { id: 'clean_lr' as const, label: 'Clean LogReg' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setModelId(m.id)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  modelId === m.id ? 'bg-[#1e3a34] text-white' : 'text-[#52525b] hover:text-[#18181b]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {active && (
          <>
            <div className="mb-5">
              <div className="flex items-center justify-between mb-2 text-sm">
                <span className="font-medium text-[#27272a]">Flag route if predicted risk is at least:</span>
                <span className="font-semibold text-[#1e3a34] tabular-nums">
                  {fmtPct(active.threshold, 1)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={sweep.length - 1}
                step={1}
                value={thresholdIdx}
                onChange={(e) => setThresholdIdx(Number(e.target.value))}
                className="risk-range w-full"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <MetricBox label="F1-macro" value={active.f1Macro.toFixed(4)} note="Balanced score" />
              <MetricBox
                label="Recall (caught)"
                value={fmtPct(active.recall)}
                note="Severe crashes flagged"
              />
              <MetricBox
                label="Precision"
                value={fmtPct(active.precision)}
                note="Alerts truly severe"
              />
              <MetricBox
                label="Alert volume"
                value={fmtPct(active.alertRate)}
                note="Share of rows flagged"
              />
            </div>
          </>
        )}
      </section>

      {/* Honest vs Leaky comparison */}
      <section className="rounded-2xl border border-[#e4e2dc] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base font-semibold text-[#18181b]">
              Why honest models score around 0.58 F1-macro
            </h3>
            <p className="text-sm text-[#52525b] mt-0.5">
              Toggle the leaky model on to see what happens when post-event columns sneak into training.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowLeaky((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition cursor-pointer ${
              showLeaky
                ? 'border-[#b91c1c] bg-[#fef2f2] text-[#b91c1c]'
                : 'border-[#1e3a34] bg-[#edf4f1] text-[#1e3a34]'
            }`}
          >
            {showLeaky ? (
              <>
                <ShieldAlert className="h-3.5 w-3.5" /> Showing fake leaky model
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5" /> Compare with leaky model
              </>
            )}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-[#e4e2dc] text-left text-xs uppercase tracking-wider text-[#71717a]">
                <th className="py-2.5 pr-4">Model</th>
                <th className="py-2.5 px-3 text-right">F1-macro</th>
                <th className="py-2.5 px-3 text-right">ROC-AUC</th>
                <th className="py-2.5 px-3 text-right">PR-AUC</th>
                <th className="py-2.5 pl-3 text-right">Brier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1efe9]">
              {modelsToShow.map((m) => (
                <tr key={m.id} className={m.leaky ? 'bg-[#fef2f2]/70' : ''}>
                  <td className="py-3 pr-4">
                    <div className={`font-semibold ${m.leaky ? 'text-[#b91c1c]' : 'text-[#18181b]'}`}>
                      {m.name}
                    </div>
                    <div className="text-xs text-[#71717a]">{m.kind}</div>
                  </td>
                  <td className="py-3 px-3 text-right font-semibold tabular-nums">
                    {m.f1Macro.toFixed(4)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">{m.rocAuc.toFixed(4)}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{m.prAuc.toFixed(4)}</td>
                  <td className="py-3 pl-3 text-right tabular-nums text-[#52525b]">
                    {m.brier !== null ? m.brier.toFixed(4) : 'n/a'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Removed columns + hidden proxy */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl border border-[#e4e2dc] bg-white p-6">
          <h3 className="text-base font-semibold text-[#18181b] mb-3">
            6 removed post-event leakage columns
          </h3>
          <div className="divide-y divide-[#f1efe9]">
            {data.audit.removedColumns.map((col) => (
              <div key={col.column} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <div className="font-mono text-xs font-semibold text-[#18181b]">{col.column}</div>
                  <div className="text-xs text-[#52525b]">{col.reason}</div>
                </div>
                <span className="text-xs font-semibold tabular-nums text-[#b91c1c] shrink-0">
                  {col.association}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-[#fde68a] bg-[#fffbeb] p-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#92400e]">
            Hidden proxy finding
          </div>
          <h3 className="mt-1 font-mono text-sm font-semibold text-[#78350f]">
            {data.audit.proxyFinding.column}
          </h3>
          <div className="mt-3 flex gap-4 tabular-nums">
            <div>
              <div className="text-2xl font-semibold text-[#92400e]">
                {data.audit.proxyFinding.rawV.toFixed(2)}
              </div>
              <div className="text-xs text-[#78350f]">Raw Cramer&apos;s V</div>
            </div>
            <div>
              <div className="text-2xl font-semibold text-[#92400e]">
                {data.audit.proxyFinding.cleanV.toFixed(3)}
              </div>
              <div className="text-xs text-[#78350f]">Cleaned Cramer&apos;s V</div>
            </div>
          </div>
          <p className="mt-3 text-sm text-[#78350f] leading-relaxed">
            {data.audit.proxyFinding.detail}
          </p>
        </section>
      </div>
    </div>
  );
}

function MetricBox({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl border border-[#e4e2dc] bg-[#f8f7f4] p-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-[#71717a]">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-[#18181b]">{value}</div>
      <div className="text-xs text-[#52525b] mt-0.5">{note}</div>
    </div>
  );
}
