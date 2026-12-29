import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { MapPin } from 'lucide-react';
import type { RoadData } from '../types';
import { fmtPct } from '../utils/scoring';

interface Props {
  data: RoadData;
}

type FilterMode = 'all' | 'high' | 'rural' | 'dark';

function rateColor(rate: number): string {
  if (rate >= 0.3) return '#b91c1c';
  if (rate >= 0.22) return '#d97706';
  return '#1e3a34';
}

export default function MapTab({ data }: Props) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [selectedRoad, setSelectedRoad] = useState<string | null>(null);
  const mapEl = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  const visibleClusters = useMemo(() => {
    return data.hotspots.filter((c) => {
      if (filter === 'high') return c.severeRate >= 0.3;
      if (filter === 'rural') return c.ruralShare >= 0.35 || c.meanSpeed >= 40;
      if (filter === 'dark') return c.darkShare >= 0.32;
      return true;
    });
  }, [data.hotspots, filter]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    const map = L.map(mapEl.current, {
      center: [52.9, -1.5],
      zoom: 6,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 18,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Re-draw markers when filter changes
  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();

    for (const c of visibleClusters) {
      const color = rateColor(c.severeRate);
      const radius = Math.min(20, Math.max(5, Math.sqrt(c.count) * 0.72));
      const marker = L.circleMarker([c.lat, c.lon], {
        radius,
        color,
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.42,
      });

      marker.bindPopup(
        `<div style="font-size:13px;line-height:1.45;min-width:170px">
          <div style="font-weight:700;color:#18181b;margin-bottom:4px">${c.road} cluster</div>
          <div>Total crashes: <b>${c.count.toLocaleString()}</b></div>
          <div>Serious/fatal: <b>${c.severeCount}</b> (${fmtPct(c.severeRate)})</div>
          <div>Mean speed limit: <b>${c.meanSpeed} mph</b></div>
          <div>Darkness share: <b>${fmtPct(c.darkShare, 0)}</b></div>
        </div>`
      );
      marker.addTo(group);
    }
  }, [visibleClusters]);

  const focusCorridor = (road: string, lat: number, lon: number) => {
    setSelectedRoad(road);
    if (mapRef.current) {
      mapRef.current.flyTo([lat, lon], 10, { duration: 0.8 });
    }
  };

  const resetView = () => {
    setSelectedRoad(null);
    if (mapRef.current) {
      mapRef.current.flyTo([52.9, -1.5], 6, { duration: 0.6 });
    }
  };

  const filters: Array<{ id: FilterMode; label: string }> = [
    { id: 'all', label: `All clusters (${data.hotspots.length})` },
    { id: 'high', label: 'High severity 30%+' },
    { id: 'rural', label: 'Rural or 40 mph+' },
    { id: 'dark', label: 'High darkness' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition cursor-pointer ${
                filter === f.id
                  ? 'border-[#1e3a34] bg-[#1e3a34] text-white'
                  : 'border-[#d6d3cb] bg-white text-[#18181b] hover:border-[#1e3a34]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4 text-xs text-[#52525b]">
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-full bg-[#1e3a34] inline-block" /> Under 22%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-full bg-[#d97706] inline-block" /> 22% to 29%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-full bg-[#b91c1c] inline-block" /> 30%+
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 rounded-2xl border border-[#e4e2dc] bg-white overflow-hidden relative">
          <div ref={mapEl} className="h-[520px] w-full" />
          <div className="absolute bottom-3 left-3 z-[400] rounded-lg bg-white/95 border border-[#e4e2dc] px-3 py-1.5 text-xs text-[#3f3f46] shadow-sm tabular-nums">
            Showing <strong>{visibleClusters.length}</strong> clusters (approx. 3 km grid, min 35 crashes each)
          </div>
          {selectedRoad && (
            <button
              type="button"
              onClick={resetView}
              className="absolute top-3 right-3 z-[400] rounded-full bg-[#18181b] text-white px-3 py-1.5 text-xs font-semibold shadow cursor-pointer"
            >
              Reset UK view
            </button>
          )}
        </div>

        <aside className="lg:col-span-4 rounded-2xl border border-[#e4e2dc] bg-white p-4 flex flex-col max-h-[522px]">
          <div className="flex items-center justify-between pb-3 border-b border-[#eceae3]">
            <div>
              <h3 className="text-sm font-semibold text-[#18181b]">Top UK road corridors</h3>
              <p className="text-xs text-[#71717a]">Click any road to jump to it on the map</p>
            </div>
            <MapPin className="h-4 w-4 text-[#1e3a34]" />
          </div>

          <div className="mt-2 overflow-y-auto divide-y divide-[#f1efe9] pr-1">
            {data.corridors.map((c) => {
              const active = selectedRoad === c.road;
              return (
                <button
                  key={c.road}
                  type="button"
                  onClick={() => focusCorridor(c.road, c.lat, c.lon)}
                  className={`w-full text-left py-2.5 px-2 rounded-lg transition cursor-pointer flex items-center justify-between gap-2 ${
                    active ? 'bg-[#edf4f1]' : 'hover:bg-[#f8f7f4]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-[#18181b]">{c.road}</div>
                    <div className="text-xs text-[#71717a] tabular-nums">
                      {c.count.toLocaleString()} crashes · avg {c.meanSpeed} mph
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div
                      className={`text-sm font-semibold ${
                        c.severeRate >= 0.3
                          ? 'text-[#b91c1c]'
                          : c.severeRate >= 0.22
                            ? 'text-[#b45309]'
                            : 'text-[#1e3a34]'
                      }`}
                    >
                      {fmtPct(c.severeRate)}
                    </div>
                    <div className="text-[11px] text-[#71717a]">{c.severeCount} severe</div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
