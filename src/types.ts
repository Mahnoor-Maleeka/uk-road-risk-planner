export interface OptionItem {
  value: string;
  label: string;
  count: number;
}

export interface SweepRow {
  threshold: number;
  precision: number;
  recall: number;
  f1Macro: number;
  alertRate: number;
}

export interface ModelRow {
  id: string;
  name: string;
  kind: string;
  rocAuc: number;
  prAuc: number;
  f1Macro: number;
  bestThreshold?: number;
  brier: number | null;
  leaky: boolean;
}

export interface HotspotCluster {
  lat: number;
  lon: number;
  count: number;
  severeCount: number;
  severeRate: number;
  meanSpeed: number;
  darkShare: number;
  ruralShare: number;
  road: string;
}

export interface RoadCorridor {
  road: string;
  count: number;
  severeCount: number;
  severeRate: number;
  meanSpeed: number;
  darkShare: number;
  lat: number;
  lon: number;
}

export interface HeatmapCell {
  dayIdx: number;
  day: string;
  hour: number;
  count: number;
  severeRate: number;
}

export interface FactorStat {
  code: string;
  label: string;
  count: number;
  severeRate: number;
}

export interface RoadData {
  summary: {
    totalCollisions: number;
    trainRows: number;
    testRows: number;
    fatalCount: number;
    seriousCount: number;
    slightCount: number;
    baseSevereRate: number;
    datasetYear: number;
    sourceUrl: string;
  };
  model: {
    name: string;
    intercept: number;
    features: string[];
    weights: Record<string, number>;
    options: Record<string, OptionItem[]>;
  };
  lookup: Record<string, { count: number; severeRate: number }>;
  audit: {
    models: ModelRow[];
    sweeps: Record<string, SweepRow[]>;
    removedColumns: Array<{
      column: string;
      association: string;
      reason: string;
    }>;
    proxyFinding: {
      column: string;
      rawV: number;
      cleanV: number;
      detail: string;
    };
  };
  hotspots: HotspotCluster[];
  corridors: RoadCorridor[];
  heatmap: HeatmapCell[];
  factors: {
    speed: FactorStat[];
    light: FactorStat[];
    weather: FactorStat[];
    roadType: FactorStat[];
    area: FactorStat[];
  };
}

export interface RiskInputs {
  speed_limit: string;
  urban_or_rural_area: string;
  road_type: string;
  light_conditions: string;
  weather_conditions: string;
  road_surface_conditions: string;
  junction_detail: string;
  first_road_class: string;
  day_group: string;
  hour: number;
}
