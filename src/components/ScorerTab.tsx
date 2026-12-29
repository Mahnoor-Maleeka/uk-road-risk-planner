import { AlertTriangle, CheckCircle2, Info, RotateCcw } from 'lucide-react';
import type { RiskInputs, RoadData } from '../types';
import { fmtPct, scoreScenario } from '../utils/scoring';

interface Props {
  data: RoadData;
  inputs: RiskInputs;
  onChange: (next: RiskInputs) => void;
}

const PRESETS: Array<{ label: string; note: string; values: RiskInputs }> = [
  {
    label: 'Rural 60 mph unlit night',
    note: 'Highest risk profile',
    values: {
      speed_limit: '60',
      urban_or_rural_area: '2',
      road_type: '6',
      light_conditions: '6',
      weather_conditions: '2',
      road_surface_conditions: '2',
      junction_detail: '0',
      first_road_class: '3',
      day_group: 'weekend',
      hour: 2,
    },
  },
  {
    label: 'City 20 mph daylight',
    note: 'Lower severity profile',
    values: {
      speed_limit: '20',
      urban_or_rural_area: '1',
      road_type: '6',
      light_conditions: '1',
      weather_conditions: '1',
      road_surface_conditions: '1',
      junction_detail: '1',
      first_road_class: '6',
      day_group: 'weekday',
      hour: 11,
    },
  },
  {
    label: 'Wet motorway evening',
    note: 'Freight shift profile',
    values: {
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
    },
  },
];

export default function ScorerTab({ data, inputs, onChange }: Props) {
  const result = scoreScenario(data, inputs);
  const opts = data.model.options;

  const set = <K extends keyof RiskInputs>(key: K, value: RiskInputs[K]) => {
    onChange({ ...inputs, [key]: value });
  };

  const levelColor =
    result.level === 'Elevated'
      ? 'text-[#b91c1c] bg-[#fef2f2] border-[#fecaca]'
      : result.level === 'Below average'
        ? 'text-[#1e3a34] bg-[#edf4f1] border-[#c6dbd3]'
        : 'text-[#92400e] bg-[#fffbeb] border-[#fde68a]';

  const barColor =
    result.level === 'Elevated'
      ? 'bg-[#b91c1c]'
      : result.level === 'Below average'
        ? 'bg-[#1e3a34]'
        : 'bg-[#b45309]';

  const maxAbs = Math.max(
    0.15,
    ...result.sortedDrivers.slice(0, 7).map((d) => Math.abs(d.deltaFromMean))
  );

  const hourStr = `${String(inputs.hour).padStart(2, '0')}:00`;

  return (
    <div className="space-y-6">
      {/* Quick real-world presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#71717a] mr-1">
          Try a shift scenario:
        </span>
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => onChange(p.values)}
            className="rounded-full border border-[#d6d3cb] bg-white px-3.5 py-1.5 text-sm font-medium text-[#18181b] hover:border-[#1e3a34] hover:bg-[#f2f6f4] transition cursor-pointer"
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange(PRESETS[2].values)}
          className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-[#52525b] hover:text-[#18181b] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls */}
        <section className="lg:col-span-7 rounded-2xl border border-[#e4e2dc] bg-white p-6 space-y-5">
          <div>
            <h2 className="text-xl font-medium text-[#18181b]">Route and shift conditions</h2>
            <p className="mt-1 text-sm text-[#52525b]">
              Only pre-crash details known before dispatch are used. No post-event columns.
            </p>
          </div>

          {/* Speed pills */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#52525b] mb-2">
              Speed limit
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {(opts.speed_limit ?? []).map((o) => {
                const active = inputs.speed_limit === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => set('speed_limit', o.value)}
                    className={`rounded-lg border py-2 text-sm font-semibold tabular-nums transition cursor-pointer ${
                      active
                        ? 'border-[#1e3a34] bg-[#1e3a34] text-white'
                        : 'border-[#e4e2dc] bg-[#fafaf8] text-[#18181b] hover:border-[#1e3a34]'
                    }`}
                  >
                    {o.value} mph
                  </button>
                );
              })}
            </div>
          </div>

          {/* Area + Day toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#52525b] mb-2">
                Area type
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(opts.urban_or_rural_area ?? []).map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => set('urban_or_rural_area', o.value)}
                    className={`rounded-lg border py-2 text-sm font-medium transition cursor-pointer ${
                      inputs.urban_or_rural_area === o.value
                        ? 'border-[#1e3a34] bg-[#1e3a34] text-white'
                        : 'border-[#e4e2dc] bg-[#fafaf8] text-[#18181b] hover:border-[#1e3a34]'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#52525b] mb-2">
                Day of week
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: 'weekday', label: 'Weekday' },
                  { value: 'weekend', label: 'Weekend' },
                ].map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => set('day_group', o.value)}
                    className={`rounded-lg border py-2 text-sm font-medium transition cursor-pointer ${
                      inputs.day_group === o.value
                        ? 'border-[#1e3a34] bg-[#1e3a34] text-white'
                        : 'border-[#e4e2dc] bg-[#fafaf8] text-[#18181b] hover:border-[#1e3a34]'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Hour slider */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#52525b]">
                Time of day
              </label>
              <span className="text-sm font-semibold tabular-nums text-[#1e3a34]">{hourStr}</span>
            </div>
            <input
              type="range"
              min={0}
              max={23}
              step={1}
              value={inputs.hour}
              onChange={(e) => set('hour', Number(e.target.value))}
              className="risk-range w-full"
            />
            <div className="flex justify-between text-[11px] text-[#71717a] mt-1 tabular-nums">
              <span>00:00</span>
              <span>06:00</span>
              <span>12:00</span>
              <span>18:00</span>
              <span>23:00</span>
            </div>
          </div>

          {/* Dropdown selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Lighting"
              value={inputs.light_conditions}
              options={opts.light_conditions ?? []}
              onChange={(v) => set('light_conditions', v)}
            />
            <SelectField
              label="Weather"
              value={inputs.weather_conditions}
              options={opts.weather_conditions ?? []}
              onChange={(v) => set('weather_conditions', v)}
            />
            <SelectField
              label="Road surface"
              value={inputs.road_surface_conditions}
              options={opts.road_surface_conditions ?? []}
              onChange={(v) => set('road_surface_conditions', v)}
            />
            <SelectField
              label="Road type"
              value={inputs.road_type}
              options={opts.road_type ?? []}
              onChange={(v) => set('road_type', v)}
            />
            <SelectField
              label="Road class"
              value={inputs.first_road_class}
              options={opts.first_road_class ?? []}
              onChange={(v) => set('first_road_class', v)}
            />
            <SelectField
              label="Junction"
              value={inputs.junction_detail}
              options={opts.junction_detail ?? []}
              onChange={(v) => set('junction_detail', v)}
            />
          </div>
        </section>

        {/* Score Output */}
        <section className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-[#e4e2dc] bg-white p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#71717a]">
                  Estimated serious or fatal share
                </p>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <span className="text-5xl font-semibold tracking-tight tabular-nums text-[#18181b]">
                    {fmtPct(result.probability)}
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-[#52525b]">
                    {result.multiplier.toFixed(2)}x UK avg
                  </span>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${levelColor}`}
              >
                {result.level === 'Elevated' ? (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {result.level}
              </span>
            </div>

            {/* Gauge bar with UK baseline marker */}
            <div className="mt-5">
              <div className="relative h-3 rounded-full bg-[#efede8] overflow-visible">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${Math.min(100, (result.probability / 0.6) * 100)}%` }}
                />
                <div
                  className="absolute top-[-4px] bottom-[-4px] w-[2px] bg-[#18181b]"
                  style={{ left: `${(data.summary.baseSevereRate / 0.6) * 100}%` }}
                  title="2024 UK average: 24.8%"
                />
              </div>
              <div className="mt-2 flex justify-between text-[11px] text-[#71717a] tabular-nums">
                <span>0%</span>
                <span>UK avg {fmtPct(data.summary.baseSevereRate)}</span>
                <span>60%</span>
              </div>
            </div>

            {result.comparable && (
              <div className="mt-5 flex gap-2.5 rounded-xl bg-[#f8f7f4] border border-[#eceae3] p-3.5 text-sm text-[#3f3f46]">
                <Info className="h-4 w-4 text-[#1e3a34] shrink-0 mt-0.5" />
                <p>
                  In 2024, <strong className="tabular-nums">{result.comparable.count.toLocaleString()}</strong> real UK collisions happened under matching speed, lighting, and area type, and{' '}
                  <strong className="tabular-nums">{fmtPct(result.comparable.severeRate)}</strong> were serious or fatal.
                </p>
              </div>
            )}
          </div>

          {/* Factor contributions */}
          <div className="rounded-2xl border border-[#e4e2dc] bg-white p-6">
            <h3 className="text-sm font-semibold text-[#18181b]">What is moving this score</h3>
            <p className="text-xs text-[#71717a] mt-0.5 mb-4">
              Log-odds shift compared to the average 2024 UK collision
            </p>
            <div className="space-y-2.5">
              {result.sortedDrivers.slice(0, 7).map((d) => {
                const up = d.deltaFromMean >= 0;
                const widthPct = Math.min(100, (Math.abs(d.deltaFromMean) / maxAbs) * 100);
                return (
                  <div key={d.feature} className="space-y-1">
                    <div className="flex justify-between text-xs gap-2">
                      <span className="text-[#27272a] truncate">
                        <strong className="font-semibold">{d.featureLabel}:</strong> {d.valueLabel}
                      </span>
                      <span
                        className={`font-semibold tabular-nums shrink-0 ${
                          up ? 'text-[#b91c1c]' : 'text-[#1e3a34]'
                        }`}
                      >
                        {up ? '+' : ''}
                        {d.deltaFromMean.toFixed(2)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#f1efe9] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          up ? 'bg-[#dc2626]' : 'bg-[#2a6254]'
                        }`}
                        style={{ width: `${Math.max(4, widthPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dispatch checklist */}
          <div className="rounded-2xl border border-[#e4e2dc] bg-[#1e3a34] p-5 text-[#f4f7f5]">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#b7d3c8]">
              Practical dispatch notes
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#eef3f0]">
              {result.checklist.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="text-[#f2c94c] font-bold">*</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold uppercase tracking-wider text-[#52525b] mb-1.5">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-[#e4e2dc] bg-[#fafaf8] px-3 py-2 text-sm text-[#18181b] focus:border-[#1e3a34] focus:bg-white focus:outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
