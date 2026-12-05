import React, { useState } from 'react';
import {
  GraphData,
  HospitalNode,
  TransformerNode,
} from '../../types/graph';
import { ScenarioIntervention } from '../../types/sim';
import {
  Activity,
  Building2,
  CloudRain,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';

interface WhatIfStudioProps {
  graph: GraphData;
  onApplyIntervention: (intervention: ScenarioIntervention) => void;
  onResetBaseline: () => void;
  onRemoveIntervention?: (id: string) => void;
  activeInterventions: ScenarioIntervention[];
  isScenarioActive: boolean;
}

export const WhatIfStudio: React.FC<WhatIfStudioProps> = ({
  graph,
  onApplyIntervention,
  onResetBaseline,
  onRemoveIntervention,
  activeInterventions,
  isScenarioActive,
}) => {
  const [selectedRoadId, setSelectedRoadId] = useState<string>('');
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>('');
  const [hospitalSurgeMultiplier, setHospitalSurgeMultiplier] = useState<number>(2.0);
  const [selectedTransformerId, setSelectedTransformerId] = useState<string>('');
  const [rainfallMmH, setRainfallMmH] = useState<number>(
    graph.config.rainfallIntensityMmPerHour || 0
  );

  const [constructType, setConstructType] = useState<
    'Hospital' | 'School' | 'ResidentialZone' | 'DrainageNode'
  >('Hospital');
  const [constructCapacity, setConstructCapacity] = useState<number>(180);
  const [constructParcelId, setConstructParcelId] = useState<string>('');
  const [constructName, setConstructName] = useState<string>('');

  const roadList = Object.values(graph.edges).filter((e) => e.type === 'ROAD');
  const mainRoads = roadList.filter((e) => e.roadType === 'main');
  const hospitals = Object.values(graph.nodes).filter(
    (n): n is HospitalNode => n.type === 'Hospital'
  );
  const transformers = Object.values(graph.nodes).filter(
    (n): n is TransformerNode => n.type === 'Transformer'
  );
  const parcels = graph.parcels || [];

  const handleCloseRoad = () => {
    const target = selectedRoadId || (mainRoads[0]?.id ?? roadList[0]?.id);
    if (!target) return;
    onApplyIntervention({
      id: `int_road_${Date.now()}`,
      type: 'CLOSE_ROAD',
      targetId: target,
      parameters: {},
      description: `Close Arterial Road ${target}`,
      timestamp: Date.now(),
    });
  };

  const handleHospitalSurge = () => {
    const target = selectedHospitalId || hospitals[0]?.id;
    if (!target) return;
    onApplyIntervention({
      id: `int_hosp_${Date.now()}`,
      type: 'SURGE_HOSPITAL_DEMAND',
      targetId: target,
      parameters: { demandMultiplier: hospitalSurgeMultiplier },
      description: `Surge Patient Demand at ${graph.nodes[target]?.name} (${hospitalSurgeMultiplier}x)`,
      timestamp: Date.now(),
    });
  };

  const handleTransformerTrip = () => {
    const target = selectedTransformerId || transformers[0]?.id;
    if (!target) return;
    onApplyIntervention({
      id: `int_tx_${Date.now()}`,
      type: 'DISABLE_TRANSFORMER',
      targetId: target,
      parameters: {},
      description: `Trip Transformer Breaker at ${graph.nodes[target]?.name}`,
      timestamp: Date.now(),
    });
  };

  const handleApplyRainfall = (val: number) => {
    setRainfallMmH(val);
    onApplyIntervention({
      id: `int_rain_${Date.now()}`,
      type: 'SET_RAINFALL',
      parameters: { rainfallIntensityMmPerHour: val },
      description: `Set Atmospheric Rainfall to ${val} mm/h`,
      timestamp: Date.now(),
    });
  };

  const handleConstructBuilding = () => {
    const defaultName =
      constructType === 'Hospital'
        ? `Metro Urgent Care Clinic #${hospitals.length + 1}`
        : constructType === 'School'
        ? `Civic Academy Campus #${Date.now().toString().slice(-3)}`
        : constructType === 'ResidentialZone'
        ? `Oakwood Residential Sector ${String.fromCharCode(65 + Math.floor(Math.random() * 26))}`
        : `Stormwater Pump Station #${Date.now().toString().slice(-2)}`;

    onApplyIntervention({
      id: `int_construct_${Date.now()}`,
      type: 'CONSTRUCT_BUILDING',
      parameters: {
        buildingType: constructType,
        name: constructName.trim() || defaultName,
        capacity: constructCapacity,
        parcelId: constructParcelId || undefined,
      },
      description: `Construct ${constructType}: ${constructName.trim() || defaultName} (+${constructCapacity})`,
      timestamp: Date.now(),
    });

    setConstructName('');
  };

  return (
    <div className="space-y-5 text-xs select-none">
      {/* Studio Intro & Revert */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-bold text-slate-100 text-sm flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span>What-If Scenario Studio</span>
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
            Construct facilities or inject stress tests to simulate urban twin impacts.
          </p>
        </div>
        {isScenarioActive && (
          <button
            onClick={onResetBaseline}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-semibold text-[11px] border border-rose-500/40 transition-all shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Revert All</span>
          </button>
        )}
      </div>

      {/* Active Modifiers Card */}
      {isScenarioActive && activeInterventions.length > 0 && (
        <div className="bg-rose-500/[0.07] p-3 rounded-xl border border-rose-500/30 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-rose-200 text-[11px] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
              Active Triggers ({activeInterventions.length})
            </span>
            <button
              onClick={onResetBaseline}
              className="text-[10px] text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
            >
              Reset All
            </button>
          </div>
          <div className="space-y-1.5 max-h-28 overflow-y-auto">
            {activeInterventions.map((int) => (
              <div
                key={int.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-black/35 border border-white/[0.06]"
              >
                <span className="text-slate-200 truncate font-mono text-[10px]">
                  {int.description || int.type}
                </span>
                {onRemoveIntervention && (
                  <button
                    onClick={() => onRemoveIntervention(int.id)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.06] hover:bg-rose-500/25 text-slate-300 hover:text-rose-200 text-[10px] font-medium transition-colors cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Undo</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 1: CONSTRUCT NEW FACILITY (Clean Card inspired by Image 2) */}
      <div className="bg-white/[0.03] p-3.5 rounded-2xl border border-white/[0.08] space-y-3.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-cyan-400 font-bold text-[11px] uppercase tracking-wider">
            <Building2 className="w-3.5 h-3.5" />
            <span>Construct New Facility</span>
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
            Active Planning
          </span>
        </div>

        {/* Clean 2x2 Facility Type Selector with Colored Dots */}
        <div className="grid grid-cols-2 gap-2">
          {[
            {
              type: 'Hospital' as const,
              cap: 180,
              label: 'Hospital',
              sub: 'Emergency & beds',
              dot: 'bg-rose-400',
              activeCls: 'bg-rose-500/15 border-rose-500/45 text-rose-100',
            },
            {
              type: 'School' as const,
              cap: 800,
              label: 'School',
              sub: 'Education campus',
              dot: 'bg-sky-400',
              activeCls: 'bg-sky-500/15 border-sky-500/45 text-sky-100',
            },
            {
              type: 'ResidentialZone' as const,
              cap: 2200,
              label: 'Housing Sector',
              sub: 'New residents',
              dot: 'bg-purple-400',
              activeCls: 'bg-purple-500/15 border-purple-500/45 text-purple-100',
            },
            {
              type: 'DrainageNode' as const,
              cap: 2500,
              label: 'Drainage Pump',
              sub: 'Stormwater relief',
              dot: 'bg-teal-400',
              activeCls: 'bg-teal-500/15 border-teal-500/45 text-teal-100',
            },
          ].map((item) => (
            <button
              key={item.type}
              onClick={() => {
                setConstructType(item.type);
                setConstructCapacity(item.cap);
              }}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                constructType === item.type
                  ? item.activeCls
                  : 'bg-black/25 border-white/[0.06] text-slate-300 hover:border-white/15'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold text-[11px]">
                <span className={`w-2 h-2 rounded-full ${item.dot}`} />
                <span>{item.label}</span>
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5 pl-3.5">{item.sub}</div>
            </button>
          ))}
        </div>

        {/* Parcel Location */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-slate-300 font-medium">City Block Parcel Location</span>
            <span className="text-cyan-400">Strict road setback</span>
          </div>
          <select
            value={constructParcelId}
            onChange={(e) => setConstructParcelId(e.target.value)}
            className="w-full bg-black/40 border border-white/[0.09] text-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-teal-400 cursor-pointer"
          >
            <option value="" className="bg-slate-900">
              Auto-Select Optimal Open Parcel ({parcels.length} blocks)
            </option>
            {parcels.slice(0, 16).map((p) => (
              <option key={p.id} value={p.id} className="bg-slate-900">
                Block {p.id.toUpperCase()} ({p.parcelType.toUpperCase()})
              </option>
            ))}
          </select>
        </div>

        {/* Capacity Slider */}
        <div className="space-y-1.5">
          <div className="flex justify-between items-center text-[11px]">
            <span className="text-slate-300 font-medium">
              {constructType === 'Hospital'
                ? 'Hospital Capacity'
                : constructType === 'School'
                ? 'Student Enrollment'
                : constructType === 'ResidentialZone'
                ? 'Neighborhood Population'
                : 'Pump Capacity'}
            </span>
            <span className="font-mono text-teal-300 font-bold text-[11px]">
              {constructCapacity.toLocaleString()}{' '}
              {constructType === 'Hospital'
                ? 'beds'
                : constructType === 'School'
                ? 'students'
                : constructType === 'ResidentialZone'
                ? 'residents'
                : 'L/s'}
            </span>
          </div>
          <input
            type="range"
            min={
              constructType === 'Hospital'
                ? 60
                : constructType === 'School'
                ? 300
                : constructType === 'ResidentialZone'
                ? 800
                : 1000
            }
            max={
              constructType === 'Hospital'
                ? 350
                : constructType === 'School'
                ? 2000
                : constructType === 'ResidentialZone'
                ? 4500
                : 5000
            }
            step={constructType === 'Hospital' ? 20 : constructType === 'School' ? 100 : 200}
            value={constructCapacity}
            onChange={(e) => setConstructCapacity(parseInt(e.target.value))}
            className="w-full accent-teal-400 h-1.5 bg-white/10 rounded-lg cursor-pointer"
          />
        </div>

        <input
          type="text"
          placeholder={
            constructType === 'Hospital'
              ? 'e.g., St. Jude Urgent Care Clinic'
              : constructType === 'School'
              ? 'e.g., Horizon STEM Academy'
              : 'e.g., Pinecrest Meadows'
          }
          value={constructName}
          onChange={(e) => setConstructName(e.target.value)}
          className="w-full bg-black/40 border border-white/[0.09] text-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-teal-400 placeholder:text-slate-500"
        />

        <button
          onClick={handleConstructBuilding}
          className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-teal-400 to-cyan-400 hover:from-teal-300 hover:to-cyan-300 text-slate-950 font-bold text-xs shadow-[0_0_20px_rgba(45,212,191,0.22)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Construct Facility & Run Impact Sim</span>
        </button>
      </div>

      {/* SECTION 2: ONE-CLICK POLICY & DISASTER PRESETS */}
      <div className="space-y-2.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          One-Click Policy & Disaster Presets
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              onApplyIntervention({
                id: `preset_build_hosp_${Date.now()}`,
                type: 'CONSTRUCT_BUILDING',
                parameters: {
                  buildingType: 'Hospital',
                  name: 'St. Jude Emergency Center',
                  capacity: 220,
                },
                description: 'Build Regional Hospital (+220 beds)',
                timestamp: Date.now(),
              });
            }}
            className="p-3 rounded-xl bg-emerald-500/[0.07] hover:bg-emerald-500/[0.14] border border-emerald-500/25 text-left transition-all cursor-pointer"
          >
            <div className="font-semibold text-emerald-300 text-[11px]">+ Regional Hospital</div>
            <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
              Cuts response time & boosts 10m access
            </div>
          </button>

          <button
            onClick={() => handleApplyRainfall(75)}
            className="p-3 rounded-xl bg-sky-500/[0.07] hover:bg-sky-500/[0.14] border border-sky-500/25 text-left transition-all cursor-pointer"
          >
            <div className="font-semibold text-sky-300 text-[11px] flex items-center gap-1.5">
              <CloudRain className="w-3.5 h-3.5" />
              <span>75mm Storm</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
              Submerges low-elevation basin arterials
            </div>
          </button>

          <button
            onClick={() => {
              const arterial = mainRoads[0] || roadList[0];
              if (arterial) {
                onApplyIntervention({
                  id: `preset_road_${Date.now()}`,
                  type: 'CLOSE_ROAD',
                  targetId: arterial.id,
                  parameters: {},
                  description: `Arterial Bottleneck (${arterial.id})`,
                  timestamp: Date.now(),
                });
              }
            }}
            className="p-3 rounded-xl bg-rose-500/[0.07] hover:bg-rose-500/[0.14] border border-rose-500/25 text-left transition-all cursor-pointer"
          >
            <div className="font-semibold text-rose-300 text-[11px] flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Arterial Severed</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
              Detours 1,200 veh/h onto local grid
            </div>
          </button>

          <button
            onClick={() => {
              if (transformers[0]) {
                onApplyIntervention({
                  id: `preset_tx_${Date.now()}`,
                  type: 'DISABLE_TRANSFORMER',
                  targetId: transformers[0].id,
                  parameters: {},
                  description: `Substation Feeder Blackout (${transformers[0].name})`,
                  timestamp: Date.now(),
                });
              }
            }}
            className="p-3 rounded-xl bg-amber-500/[0.07] hover:bg-amber-500/[0.14] border border-amber-500/25 text-left transition-all cursor-pointer"
          >
            <div className="font-semibold text-amber-300 text-[11px] flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              <span>Feeder Blackout</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
              Trips signals & unbacked clinics
            </div>
          </button>
        </div>
      </div>

      {/* SECTION 3: DISRUPTIVE STRESS TESTS (Clean Compact Card like Image 4) */}
      <div className="bg-white/[0.03] p-3.5 rounded-2xl border border-white/[0.08] space-y-3.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Disruptive Stress Tests & Failure Injections
        </div>

        {/* 1. Close Road */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-200">1. Close Road Segment</span>
            <span className="text-[10px] text-slate-500">Reroutes vehicular flow</span>
          </div>
          <div className="flex gap-2">
            <select
              value={selectedRoadId}
              onChange={(e) => setSelectedRoadId(e.target.value)}
              className="flex-1 min-w-0 bg-black/40 border border-white/[0.09] text-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none cursor-pointer"
            >
              {mainRoads.map((r) => (
                <option key={r.id} value={r.id} className="bg-slate-900">
                  {r.id} — Arterial ({r.capacity} veh/h)
                </option>
              ))}
              {roadList
                .filter((r) => r.roadType === 'local')
                .slice(0, 10)
                .map((r) => (
                  <option key={r.id} value={r.id} className="bg-slate-900">
                    {r.id} — Local ({r.capacity} veh/h)
                  </option>
                ))}
            </select>
            <button
              onClick={handleCloseRoad}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-colors shrink-0 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {/* 2. Hospital Surge */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-200 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-rose-400" />
              <span>2. Healthcare Demand Surge</span>
            </span>
            <span className="text-[10px] text-slate-500">Triggers patient diversion</span>
          </div>
          <div className="flex gap-2">
            <select
              value={selectedHospitalId}
              onChange={(e) => setSelectedHospitalId(e.target.value)}
              className="flex-1 min-w-0 bg-black/40 border border-white/[0.09] text-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none cursor-pointer"
            >
              {hospitals.map((h) => (
                <option key={h.id} value={h.id} className="bg-slate-900">
                  {h.name} ({h.beds} beds)
                </option>
              ))}
            </select>
            <select
              value={hospitalSurgeMultiplier}
              onChange={(e) => setHospitalSurgeMultiplier(parseFloat(e.target.value))}
              className="w-20 bg-black/40 border border-white/[0.09] text-slate-200 rounded-xl px-2 py-1.5 text-xs focus:outline-none cursor-pointer"
            >
              <option value={1.5} className="bg-slate-900">1.5x</option>
              <option value={2.0} className="bg-slate-900">2.0x</option>
              <option value={2.5} className="bg-slate-900">2.5x</option>
              <option value={3.5} className="bg-slate-900">3.5x</option>
            </select>
            <button
              onClick={handleHospitalSurge}
              className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-200 font-semibold text-xs transition-colors shrink-0 cursor-pointer"
            >
              Surge
            </button>
          </div>
        </div>

        {/* 3. Transformer Outage */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-200">3. Transformer Outage</span>
            <span className="text-[10px] text-slate-500">Blacks out signals & blocks</span>
          </div>
          <div className="flex gap-2">
            <select
              value={selectedTransformerId}
              onChange={(e) => setSelectedTransformerId(e.target.value)}
              className="flex-1 min-w-0 bg-black/40 border border-white/[0.09] text-slate-200 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none cursor-pointer"
            >
              {transformers.map((tx) => (
                <option key={tx.id} value={tx.id} className="bg-slate-900">
                  {tx.name} ({tx.servicedConsumerIds.length} nodes)
                </option>
              ))}
            </select>
            <button
              onClick={handleTransformerTrip}
              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors shrink-0 cursor-pointer"
            >
              Trip Offline
            </button>
          </div>
        </div>

        {/* 4. Rainfall Slider */}
        <div className="space-y-1.5 pt-1">
          <div className="flex justify-between items-center text-[11px]">
            <span className="font-medium text-slate-200">4. Stormwater Rainfall Intensity</span>
            <span className="font-mono text-cyan-300 font-bold">{rainfallMmH} mm/h</span>
          </div>
          <input
            type="range"
            min="0"
            max="120"
            step="10"
            value={rainfallMmH}
            onChange={(e) => handleApplyRainfall(parseInt(e.target.value))}
            className="w-full accent-cyan-400 h-1.5 bg-white/10 rounded-lg cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>0 mm/h (Dry)</span>
            <span>40 mm/h (Heavy)</span>
            <span>80+ mm/h (Severe)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
