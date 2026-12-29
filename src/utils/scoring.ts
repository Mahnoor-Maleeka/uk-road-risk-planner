import type { RiskInputs, RoadData } from '../types';

export function hourToBand(hour: number): string {
  if (hour <= 3) return '00_03';
  if (hour <= 6) return '04_06';
  if (hour <= 9) return '07_09';
  if (hour <= 15) return '10_15';
  if (hour <= 19) return '16_19';
  return '20_23';
}

export function lightGroup(code: string): string {
  if (code === '1') return 'daylight';
  if (code === '4') return 'dark_lit';
  return 'dark_unlit';
}

const FEATURE_NAMES: Record<string, string> = {
  speed_limit: 'Speed limit',
  urban_or_rural_area: 'Area',
  road_type: 'Road type',
  light_conditions: 'Lighting',
  weather_conditions: 'Weather',
  road_surface_conditions: 'Surface',
  junction_detail: 'Junction',
  first_road_class: 'Road class',
  day_group: 'Day type',
  hour_band: 'Time of day',
};

export interface Contribution {
  feature: string;
  featureLabel: string;
  valueLabel: string;
  weight: number;
  deltaFromMean: number;
}

export function scoreScenario(data: RoadData, inputs: RiskInputs) {
  const band = hourToBand(inputs.hour);
  const fullMap: Record<string, string> = {
    speed_limit: inputs.speed_limit,
    urban_or_rural_area: inputs.urban_or_rural_area,
    road_type: inputs.road_type,
    light_conditions: inputs.light_conditions,
    weather_conditions: inputs.weather_conditions,
    road_surface_conditions: inputs.road_surface_conditions,
    junction_detail: inputs.junction_detail,
    first_road_class: inputs.first_road_class,
    day_group: inputs.day_group,
    hour_band: band,
  };

  let logOdds = data.model.intercept;
  const contributions: Contribution[] = [];

  for (const feat of data.model.features) {
    const val = fullMap[feat];
    const w = data.model.weights[`${feat}=${val}`] ?? 0;
    logOdds += w;

    // Compare against the average weight across options for this feature so bars show relative effect
    const opts = data.model.options[feat] ?? [];
    const totalCount = opts.reduce((acc, o) => acc + o.count, 0) || 1;
    const weightedAvg = opts.reduce(
      (acc, o) => acc + (data.model.weights[`${feat}=${o.value}`] ?? 0) * (o.count / totalCount),
      0
    );
    const optLabel = opts.find((o) => o.value === val)?.label ?? val;

    contributions.push({
      feature: feat,
      featureLabel: FEATURE_NAMES[feat] ?? feat,
      valueLabel: optLabel,
      weight: w,
      deltaFromMean: w - weightedAvg,
    });
  }

  const probability = 1 / (1 + Math.exp(-logOdds));
  const multiplier = probability / data.summary.baseSevereRate;

  const sortedDrivers = [...contributions].sort(
    (a, b) => Math.abs(b.deltaFromMean) - Math.abs(a.deltaFromMean)
  );

  const lookupKey = `${inputs.speed_limit}|${lightGroup(inputs.light_conditions)}|${inputs.urban_or_rural_area}`;
  const comparable = data.lookup[lookupKey] ?? null;

  let level: 'Elevated' | 'Moderate' | 'Below average' = 'Moderate';
  if (probability >= 0.32) level = 'Elevated';
  else if (probability < 0.21) level = 'Below average';

  const checklist: string[] = [];
  if (Number(inputs.speed_limit) >= 50) {
    checklist.push('Flag route for speed buffer and longer braking margins on high-speed stretches.');
  }
  if (inputs.light_conditions === '5' || inputs.light_conditions === '6') {
    checklist.push('Unlit darkness selected. Check vehicle lighting, high-visibility kit, and driver fatigue limits.');
  }
  if (inputs.urban_or_rural_area === '2') {
    checklist.push('Rural corridor. Expect slower emergency response times and limited street lighting.');
  }
  if (inputs.road_surface_conditions === '2' || inputs.road_surface_conditions === '4' || inputs.road_surface_conditions === '5') {
    checklist.push('Adverse road surface. Add schedule slack so drivers are not pressured to recover time.');
  }
  if (inputs.hour <= 5) {
    checklist.push('Late-night shift window. Pair lone runs with check-in reminders and rest stops.');
  }
  if (checklist.length === 0) {
    checklist.push('Standard conditions relative to 2024 UK data. Keep routine shift briefings and junction awareness.');
  }

  return {
    probability,
    multiplier,
    level,
    sortedDrivers,
    comparable,
    checklist,
  };
}

export function fmtPct(v: number, digits = 1): string {
  return `${(v * 100).toFixed(digits)}%`;
}
