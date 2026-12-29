import { useMemo, useState } from 'react';
import type { FactorStat, HeatmapCell, RoadData } from '../types';
import { fmtPct } from '../utils/scoring';

interface Props {
  data: RoadData;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function heatColor(rate: number): string {
  if (rate >= 0.34) return '#991b1b';
  if (rate >= 0.3) return '#dc2626';
  if (rate >= 0.27) return '#ea580c';
  if (rate >= 0.24) return '#f59e0b';
  if (rate >= 0.21) return '#a7cbbd';
  return '#1e3a34';
}

function heatText(rate: number): string {
  return rate >= 0.24 && rate < 0.27 ? '#18181b' : '#ffffff';
}

export default function PatternsTab({ data }: Props) {
  const [activeCell, setActiveCell] = useState<HeatmapCell | null>(() => {
    return (
      data.heatmap.reduce((best, c) => (c.severeRate > best.severeRate ? c : best), data.heatmap[0]) ??
      null
    );
  });

  const grid = useMemo(() => {
    const map = new Map<string, HeatmapCell>();
    for (const c of data.heatmap) map.set(`${c.dayIdx}-${c.hour}`, c);
    return map;
  }, [data.heatmap]);

  return (
    <div className="space-y-6">
      {/* 7x24 Heatmap */}
      <section className="rounded-2xl border border-[#e4e2dc] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div>
            <h2 className="text-xl font-medium text-[#18181b]">
              Serious and fatal crash rate by hour and day
            </h2>
            <p className="text-sm text-[#52525b] mt-1">
              Overnight hours carry noticeably higher severity even when total traffic is lower.
            </p>
          </div>
          {activeCell && (
            <div className="rounded-xl border border-[#e4e2dc] bg-[#f8f7f4] px-4 py-2.5 text-sm tabular-nums">
              <div className="font-semibold text-[#18181b]">
                {activeCell.day} {String(activeCell.hour).padStart(2, '0')}:00 to{' '}
                {String(activeCell.hour).padStart(2, '0')}:59
              </div>
              <div className="text-xs text-[#52525b] mt-0.5">
                {fmtPct(activeCell.severeRate)} serious or fatal across {activeCell.count.toLocaleString()} crashes
              </div>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 mb-1 text-[10px] text-[#71717a] tabular-nums">
              <div />
              {Array.from({ length: 24 }, (_, h) => (
                <div key={h} className="text-center">
                  {h % 2 === 0 ? String(h).padStart(2, '0') : ''}
                </div>
              ))}
            </div>
            {DAYS.map((day, dIdx) => (
              <div
                key={day}
                className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 mb-1 items-center"
              >
                <div className="text-xs font-medium text-[#52525b]">{day}</div>
                {Array.from({ length: 24 }, (_, h) => {
                  const cell = grid.get(`${dIdx}-${h}`);
                  if (!cell) return <div key={h} className="h-7 rounded bg-[#f1efe9]" />;
                  const selected =
                    activeCell?.dayIdx === cell.dayIdx && activeCell?.hour === cell.hour;
                  return (
                    <button
                      key={h}
                      type="button"
                      onMouseEnter={() => setActiveCell(cell)}
                      onClick={() => setActiveCell(cell)}
                      title={`${day} ${String(h).padStart(2, '0')}:00 · ${fmtPct(cell.severeRate)} (${cell.count} crashes)`}
                      style={{
                        backgroundColor: heatColor(cell.severeRate),
                        color: heatText(cell.severeRate),
                      }}
                      className={`h-7 rounded text-[9px] font-semibold tabular-nums transition cursor-pointer ${
                        selected ? 'ring-2 ring-[#18181b] ring-offset-1' : 'hover:opacity-90'
                      }`}
                    >
                      {Math.round(cell.severeRate * 100)}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-[#52525b]">
          <span>Lower severity</span>
          <div className="flex gap-1">
            {[0.19, 0.22, 0.25, 0.28, 0.31, 0.36].map((r) => (
              <span
                key={r}
                className="inline-block h-3.5 w-7 rounded-sm"
                style={{ backgroundColor: heatColor(r) }}
              />
            ))}
          </div>
          <span>Higher severity (34%+)</span>
        </div>
      </section>

      {/* Factor comparison cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <FactorCard
          title="By speed limit"
          subtitle="Severe or fatal share across the 2024 UK dataset"
          rows={data.factors.speed}
          baseRate={data.summary.baseSevereRate}
        />
        <FactorCard
          title="By lighting condition"
          subtitle="Unlit darkness pushes severity sharply upward"
          rows={data.factors.light}
          baseRate={data.summary.baseSevereRate}
        />
        <FactorCard
          title="By road type"
          subtitle="Single carriageways carry higher severe rates than roundabouts"
          rows={data.factors.roadType}
          baseRate={data.summary.baseSevereRate}
        />
        <FactorCard
          title="By weather condition"
          subtitle="Dry roads still dominate volume; fine weather often has higher speed"
          rows={data.factors.weather}
          baseRate={data.summary.baseSevereRate}
        />
      </div>
    </div>
  );
}

function FactorCard({
  title,
  subtitle,
  rows,
  baseRate,
}: {
  title: string;
  subtitle: string;
  rows: FactorStat[];
  baseRate: number;
}) {
  const maxRate = Math.max(0.4, ...rows.map((r) => r.severeRate));
  return (
    <section className="rounded-2xl border border-[#e4e2dc] bg-white p-6">
      <h3 className="text-base font-semibold text-[#18181b]">{title}</h3>
      <p className="text-xs text-[#71717a] mt-0.5 mb-4">{subtitle}</p>
      <div className="space-y-3">
        {rows.map((r) => {
          const above = r.severeRate >= baseRate;
          return (
            <div key={r.code} className="space-y-1">
              <div className="flex justify-between gap-2 text-xs">
                <span className="text-[#18181b] font-medium truncate">
                  {r.label}{' '}
                  <span className="text-[#71717a] font-normal tabular-nums">
                    ({r.count.toLocaleString()})
                  </span>
                </span>
                <span
                  className={`font-semibold tabular-nums shrink-0 ${
                    above ? 'text-[#b91c1c]' : 'text-[#1e3a34]'
                  }`}
                >
                  {fmtPct(r.severeRate)}
                </span>
              </div>
              <div className="relative h-2.5 rounded-full bg-[#f1efe9] overflow-hidden">
                <div
                  className={`h-full rounded-full ${above ? 'bg-[#c2410c]' : 'bg-[#1e3a34]'}`}
                  style={{ width: `${(r.severeRate / maxRate) * 100}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-[1.5px] bg-[#18181b]/70"
                  style={{ left: `${(baseRate / maxRate) * 100}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
