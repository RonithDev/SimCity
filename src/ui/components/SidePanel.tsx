import React from 'react';
import {
  HospitalNode,
  ResidentialZoneNode,
  TransformerNode,
  UrbanEdge,
  UrbanNode,
} from '../../types/graph';
import { ScenarioIntervention, SimulationResult } from '../../types/sim';
import {
  Activity,
  AlertTriangle,
  Battery,
  CheckCircle,
  Power,
  RotateCcw,
  ShieldAlert,
  X,
  Zap,
} from 'lucide-react';

interface SidePanelProps {
  selectedItem: { type: 'node' | 'edge'; data: UrbanNode | UrbanEdge } | null;
  simulationResult: SimulationResult;
  onClose: () => void;
  onApplyIntervention?: (type: string, targetId: string, params?: any) => void;
  onRevertTarget?: (targetId: string) => void;
  activeInterventions?: ScenarioIntervention[];
}

export const SidePanel: React.FC<SidePanelProps> = ({
  selectedItem,
  simulationResult,
  onClose,
  onApplyIntervention,
  onRevertTarget,
  activeInterventions = [],
}) => {
  if (!selectedItem) return null;

  const { type, data } = selectedItem;
  const isEdge = type === 'edge';
  const edge = isEdge ? (data as UrbanEdge) : null;
  const node = !isEdge ? (data as UrbanNode) : null;

  const status = data.status;
  const load = data.currentLoad;
  const capacity = data.capacity;
  const ratio = capacity > 0 ? load / capacity : 0;
  const loadPct = Math.min(150, Math.round(ratio * 100));

  const getStatusColor = (st: string) => {
    switch (st) {
      case 'healthy':
        return 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30';
      case 'overloaded':
        return 'text-amber-400 bg-amber-500/15 border-amber-500/30';
      case 'damaged':
        return 'text-rose-400 bg-rose-500/15 border-rose-500/30';
      case 'failed':
        return 'text-rose-300 bg-red-950/80 border-rose-500/50';
      default:
        return 'text-slate-300 bg-white/[0.06] border-white/10';
    }
  };

  return (
    <div className="w-full h-full flex flex-col select-text">
      {/* Clean Inspector Card Header */}
      <div className="p-4 border-b border-white/[0.07] flex items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-cyan-400">
              {data.type} • {data.id}
            </span>
          </div>
          <h2 className="text-base font-bold text-slate-100 truncate">
            {isEdge
              ? `Road ${edge?.id} (${edge?.roadType?.toUpperCase()})`
              : (node as any).name || node?.id}
          </h2>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${getStatusColor(
              status
            )}`}
          >
            {status === 'healthy' ? 'Nominal' : status}
          </span>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
        {/* Quick Telemetry Grid (Inspiration from Image 5!) */}
        {!isEdge && node && (
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white/[0.03] border border-white/[0.07] rounded-xl p-3">
              <span className="text-[10px] text-slate-400 block mb-1">
                {'elevation' in node ? 'Terrain Elevation' : 'Coordinates'}
              </span>
              <span className="font-mono font-bold text-slate-100 text-xs">
                {'elevation' in node
                  ? `${(node as any).elevation} m ASL`
                  : `${Math.round(node.position.x)}, ${Math.round(node.position.y)}`}
              </span>
            </div>
            <div className="bg-white/[0.03] border border-white/[0.07] rounded-xl p-3">
              <span className="text-[10px] text-slate-400 block mb-1">Power Feeder</span>
              <span className="font-mono font-bold text-amber-300 text-xs">
                {node.dependencies && node.dependencies.length > 0
                  ? node.dependencies[0]
                  : 'Grid Root'}
              </span>
            </div>
          </div>
        )}

        {/* Load Utilization Card */}
        <div className="bg-white/[0.03] p-3.5 rounded-xl border border-white/[0.07] space-y-2.5">
          <div className="flex justify-between items-center">
            <span className="text-slate-400 font-medium text-[11px]">Live Load Utilization</span>
            <span className="font-mono text-xs font-bold text-slate-100">{loadPct}%</span>
          </div>
          <div className="w-full bg-black/40 rounded-full h-2 overflow-hidden border border-white/[0.05]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                loadPct >= 100
                  ? 'bg-rose-500'
                  : loadPct >= 75
                  ? 'bg-amber-400'
                  : 'bg-gradient-to-r from-teal-400 to-cyan-400'
              }`}
              style={{ width: `${Math.min(100, loadPct)}%` }}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.06] text-[11px]">
            <div>
              <span className="block text-[10px] text-slate-400">Current Load</span>
              <span className="font-mono font-semibold text-slate-100">
                {load.toLocaleString()}{' '}
                {isEdge
                  ? 'veh/h'
                  : node?.type === 'Hospital'
                  ? 'patients'
                  : node?.type === 'Transformer'
                  ? 'kW'
                  : 'units'}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-slate-400">Design Capacity</span>
              <span className="font-mono font-semibold text-cyan-300">
                {capacity.toLocaleString()}
              </span>
            </div>
          </div>
          <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1">
            <span>Failure Threshold</span>
            <span className="font-mono text-amber-300 font-semibold">
              {(data.failureThreshold * 100).toFixed(0)}% capacity
            </span>
          </div>
        </div>

        {/* Road Specific Attributes */}
        {isEdge && edge && (
          <div className="bg-white/[0.03] p-3.5 rounded-xl border border-white/[0.07] space-y-2.5">
            <div className="font-semibold text-slate-300 text-[10px] uppercase tracking-wider">
              Road Parameters
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-[11px]">
              <div>
                <span className="text-slate-400 block text-[10px]">Length</span>
                <span className="font-mono font-semibold text-slate-100">{edge.length} m</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Lanes</span>
                <span className="font-mono font-semibold text-slate-100">{edge.lanes}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Free Speed</span>
                <span className="font-mono font-semibold text-slate-100">
                  {edge.freeFlowSpeed} km/h
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">BPR Delay</span>
                <span className="font-mono font-semibold text-cyan-300">
                  {simulationResult.roadTravelTimes[edge.id] || 1} min
                </span>
              </div>
              {edge.floodDepthMm !== undefined && edge.floodDepthMm > 0 && (
                <div className="col-span-2 text-rose-300 flex items-center gap-1.5 pt-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                  <span>Submerged under {edge.floodDepthMm}mm stormwater</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Facility Specific Attributes */}
        {!isEdge && node && (
          <div className="bg-white/[0.03] p-3.5 rounded-xl border border-white/[0.07] space-y-2.5">
            <div className="font-semibold text-slate-300 text-[10px] uppercase tracking-wider">
              Facility Classification
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-[11px]">
              {node.type === 'ResidentialZone' && (
                <>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Population</span>
                    <span className="font-mono font-semibold text-slate-100">
                      {(node as ResidentialZoneNode).population.toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Density</span>
                    <span className="font-mono font-semibold text-purple-300 uppercase">
                      {(node as ResidentialZoneNode).density}
                    </span>
                  </div>
                </>
              )}

              {node.type === 'Hospital' && (
                <>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Tier</span>
                    <span className="font-mono font-semibold text-slate-100">
                      {(node as HospitalNode).tier}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Total Beds</span>
                    <span className="font-mono font-semibold text-rose-300">
                      {(node as HospitalNode).beds} beds
                    </span>
                  </div>
                </>
              )}

              {node.type === 'Transformer' && (
                <div className="col-span-2">
                  <span className="text-slate-400 block text-[10px]">Serviced Consumers</span>
                  <span className="font-mono font-semibold text-amber-300">
                    {(node as TransformerNode).servicedConsumerIds.length} downstream assets
                  </span>
                </div>
              )}

              <div>
                <span className="text-slate-400 block text-[10px]">Grid Position</span>
                <span className="font-mono font-semibold text-slate-200">
                  ({Math.round(node.position.x)}, {Math.round(node.position.y)})
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Backup Power Info */}
        {node && (node as any).backup && (
          <div className="bg-white/[0.03] p-3.5 rounded-xl border border-white/[0.07] space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-300 text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                <Battery className="w-3.5 h-3.5 text-amber-400" />
                Auxiliary Backup
              </span>
              <span
                className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${
                  (node as any).backup.active
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-white/[0.06] text-slate-400'
                }`}
              >
                {(node as any).backup.active ? 'ACTIVE' : 'STANDBY'}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 space-y-1">
              <div className="flex justify-between">
                <span>Type</span>
                <span className="font-mono text-slate-200 capitalize">{(node as any).backup.type}</span>
              </div>
              <div className="flex justify-between">
                <span>Duration Reserve</span>
                <span className="font-mono text-slate-200">
                  {(node as any).backup.durationHours} hours
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Dependencies */}
        {node && node.dependencies && node.dependencies.length > 0 && (
          <div className="bg-white/[0.03] p-3.5 rounded-xl border border-white/[0.07] space-y-2">
            <div className="font-semibold text-slate-300 text-[10px] uppercase tracking-wider flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              Power Supply Feeder
            </div>
            <div className="space-y-1">
              {node.dependencies.map((depId) => (
                <div
                  key={depId}
                  className="px-2.5 py-1.5 bg-black/30 rounded-lg font-mono text-[10px] text-cyan-300 border border-white/[0.06] flex items-center justify-between"
                >
                  <span>{depId}</span>
                  <span className="text-[9px] text-slate-400">Primary Feed</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Contextual What-If Actions */}
        {onApplyIntervention && (
          <div className="pt-1 space-y-2">
            <div className="font-semibold text-slate-400 text-[10px] uppercase tracking-wider">
              Contextual What-If Actions
            </div>

            {activeInterventions.some((i) => i.targetId === data.id) && onRevertTarget && (
              <button
                onClick={() => onRevertTarget(data.id)}
                className="w-full py-2 px-3 rounded-xl font-bold text-xs bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/50 text-rose-200 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-rose-400" />
                <span>Revert Changes on this Asset</span>
              </button>
            )}

            {isEdge && edge && (
              <button
                onClick={() => {
                  if (edge.isClosed && onRevertTarget) {
                    onRevertTarget(edge.id);
                  } else if (onApplyIntervention) {
                    onApplyIntervention(edge.isClosed ? 'OPEN_ROAD' : 'CLOSE_ROAD', edge.id);
                  }
                }}
                className={`w-full py-2.5 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  edge.isClosed
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-rose-600/90 hover:bg-rose-500 text-white shadow-lg shadow-rose-950/40'
                }`}
              >
                {edge.isClosed ? (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    <span>Re-open Road Link (Revert)</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4" />
                    <span>Simulate Road Closure</span>
                  </>
                )}
              </button>
            )}

            {!isEdge && node?.type === 'Hospital' && (
              <button
                onClick={() => {
                  if (activeInterventions.some((i) => i.targetId === node.id) && onRevertTarget) {
                    onRevertTarget(node.id);
                  } else if (onApplyIntervention) {
                    onApplyIntervention('SURGE_HOSPITAL_DEMAND', node.id, { demandMultiplier: 2.5 });
                  }
                }}
                className={`w-full py-2.5 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeInterventions.some((i) => i.targetId === node.id)
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-rose-600/90 hover:bg-rose-500 text-white shadow-lg shadow-rose-950/40'
                }`}
              >
                {activeInterventions.some((i) => i.targetId === node.id) ? (
                  <>
                    <RotateCcw className="w-4 h-4" />
                    <span>Revert Patient Surge</span>
                  </>
                ) : (
                  <>
                    <Activity className="w-4 h-4" />
                    <span>Trigger 2.5x Patient Surge</span>
                  </>
                )}
              </button>
            )}

            {!isEdge && node?.type === 'Transformer' && (
              <button
                onClick={() => {
                  if (node.status === 'failed' && onRevertTarget) {
                    onRevertTarget(node.id);
                  } else if (onApplyIntervention) {
                    onApplyIntervention(
                      node.status === 'failed' ? 'ENABLE_TRANSFORMER' : 'DISABLE_TRANSFORMER',
                      node.id
                    );
                  }
                }}
                className={`w-full py-2.5 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  node.status === 'failed'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-amber-600 hover:bg-amber-500 text-white shadow-lg'
                }`}
              >
                <Power className="w-4 h-4" />
                <span>
                  {node.status === 'failed'
                    ? 'Restore Transformer'
                    : 'Trip Transformer Breaker'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
