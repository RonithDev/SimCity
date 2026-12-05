import React, { useState } from 'react';
import { SimulationKPI } from '../../types/sim';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Droplets,
  Navigation,
  ShieldAlert,
  Users,
  Waves,
  Zap,
} from 'lucide-react';

interface KpiDashboardProps {
  currentKpi: SimulationKPI;
  baselineKpi?: SimulationKPI;
  isScenario: boolean;
}

export const KpiDashboard: React.FC<KpiDashboardProps> = ({
  currentKpi,
  baselineKpi,
  isScenario,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const renderDelta = (
    current: number,
    baseline: number,
    lowerIsBetter: boolean = true,
    unit: string = '',
    decimals: number = 1
  ) => {
    if (!isScenario || baseline === undefined) return null;
    const diff = current - baseline;
    if (Math.abs(diff) < 0.01) return null;

    const isWorse = lowerIsBetter ? diff > 0 : diff < 0;
    const sign = diff > 0 ? '+' : '';
    const color = isWorse
      ? 'text-rose-400 bg-rose-500/15 border-rose-500/30'
      : 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30';

    return (
      <span className={`text-[9px] px-1.5 py-0.5 rounded-md border font-mono font-semibold ${color}`}>
        {sign}
        {diff.toFixed(decimals)}
        {unit}
      </span>
    );
  };

  const allKpis = [
    {
      label: 'Avg Travel Time',
      value: `${currentKpi.avgTravelTimeMinutes}m`,
      icon: Navigation,
      color: 'text-cyan-400',
      delta: baselineKpi
        ? renderDelta(currentKpi.avgTravelTimeMinutes, baselineKpi.avgTravelTimeMinutes, true, 'm')
        : null,
      priority: true,
    },
    {
      label: 'Congestion',
      value: `${currentKpi.pctRoadsCongested}%`,
      icon: Activity,
      color: currentKpi.pctRoadsCongested > 30 ? 'text-rose-400' : 'text-amber-400',
      delta: baselineKpi
        ? renderDelta(currentKpi.pctRoadsCongested, baselineKpi.pctRoadsCongested, true, '%')
        : null,
      priority: true,
    },
    {
      label: 'Emergency Response',
      value: `${currentKpi.avgEmergencyResponseMinutes}m`,
      icon: ShieldAlert,
      color: currentKpi.avgEmergencyResponseMinutes > 10 ? 'text-rose-400' : 'text-rose-400',
      delta: baselineKpi
        ? renderDelta(
            currentKpi.avgEmergencyResponseMinutes,
            baselineKpi.avgEmergencyResponseMinutes,
            true,
            'm'
          )
        : null,
      priority: true,
    },
    {
      label: 'Power Grid Load',
      value: `${currentKpi.powerGridLoadFactorPct}%`,
      icon: Zap,
      color: currentKpi.powerGridLoadFactorPct > 85 ? 'text-amber-400' : 'text-amber-400',
      delta: baselineKpi
        ? renderDelta(currentKpi.powerGridLoadFactorPct, baselineKpi.powerGridLoadFactorPct, true, '%')
        : null,
      priority: true,
    },
    {
      label: 'Flood Population',
      value: currentKpi.floodExposedPopulation.toLocaleString(),
      icon: Waves,
      color: currentKpi.floodExposedPopulation > 0 ? 'text-rose-400' : 'text-sky-400',
      delta: baselineKpi
        ? renderDelta(
            currentKpi.floodExposedPopulation,
            baselineKpi.floodExposedPopulation,
            true,
            '',
            0
          )
        : null,
      priority: true,
    },
    {
      label: 'Transit Coverage',
      value: `${currentKpi.publicTransitCoveragePct}%`,
      icon: Users,
      color: 'text-teal-400',
      delta: baselineKpi
        ? renderDelta(
            currentKpi.publicTransitCoveragePct,
            baselineKpi.publicTransitCoveragePct,
            false,
            '%'
          )
        : null,
      priority: false,
    },
    {
      label: 'Overloaded Hospitals',
      value: `${currentKpi.overloadedHospitalsCount}`,
      icon: Activity,
      color: currentKpi.overloadedHospitalsCount > 0 ? 'text-rose-400' : 'text-emerald-400',
      delta: baselineKpi
        ? renderDelta(
            currentKpi.overloadedHospitalsCount,
            baselineKpi.overloadedHospitalsCount,
            true,
            '',
            0
          )
        : null,
      priority: false,
    },
    {
      label: '10-Min Catchment',
      value: `${currentKpi.pctPopulationWithin10MinHospital}%`,
      icon: Droplets,
      color: currentKpi.pctPopulationWithin10MinHospital < 75 ? 'text-amber-400' : 'text-cyan-400',
      delta: baselineKpi
        ? renderDelta(
            currentKpi.pctPopulationWithin10MinHospital,
            baselineKpi.pctPopulationWithin10MinHospital,
            false,
            '%'
          )
        : null,
      priority: false,
    },
  ];

  const visibleKpis = isExpanded ? allKpis : allKpis.filter((k) => k.priority);

  return (
    <div className="w-full bg-[#070b14]/90 backdrop-blur-xl border-b border-white/[0.06] px-5 py-2 text-xs select-none z-30">
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1 flex items-center overflow-x-auto no-scrollbar divide-x divide-white/[0.07]">
          {visibleKpis.map((kpi, idx) => {
            const Icon = kpi.icon;
            return (
              <div
                key={idx}
                className="flex items-center gap-2.5 px-4 first:pl-0 shrink-0"
              >
                <div className="w-6 h-6 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center shrink-0">
                  <Icon className={`w-3.5 h-3.5 ${kpi.color}`} />
                </div>
                <div className="leading-tight">
                  <div className="text-[9px] text-slate-400 uppercase tracking-wider font-semibold">
                    {kpi.label}
                  </div>
                  <div className="flex items-center gap-1.5 font-mono font-bold text-slate-100 text-xs mt-0.5">
                    <span>{kpi.value}</span>
                    {kpi.delta}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-medium text-slate-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] shrink-0 transition-all cursor-pointer"
        >
          <span>{isExpanded ? 'Less Metrics' : '+3 Metrics'}</span>
          {isExpanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          )}
        </button>
      </div>
    </div>
  );
};
