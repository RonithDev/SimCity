import React from 'react';
import {
  GraphData,
  UrbanEdge,
  UrbanNode,
} from '../../types/graph';
import {
  CascadeStep,
  ScenarioIntervention,
  SimulationResult,
} from '../../types/sim';
import { SidePanel } from './SidePanel';
import { WhatIfStudio } from './WhatIfStudio';
import { CascadeViewer } from './CascadeViewer';
import { Activity, Layers, Play, SlidersHorizontal, Sparkles, X } from 'lucide-react';

export type SidebarTab = 'whatif' | 'cascade' | 'inspect';

interface RightSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  activeTab: SidebarTab;
  onSelectTab: (tab: SidebarTab) => void;
  graph: GraphData;
  onApplyIntervention: (intervention: ScenarioIntervention) => void;
  onResetBaseline: () => void;
  onRemoveIntervention?: (id: string) => void;
  onRevertTarget?: (targetId: string) => void;
  activeInterventions: ScenarioIntervention[];
  isScenarioActive: boolean;
  cascadeSteps: CascadeStep[];
  currentStepIndex: number;
  onStepChange: (index: number) => void;
  selectedItem: { type: 'node' | 'edge'; data: UrbanNode | UrbanEdge } | null;
  simulationResult: SimulationResult;
  onCloseInspect: () => void;
  onApplyContextAction: (type: string, targetId: string, params?: any) => void;
}

export const RightSidebar: React.FC<RightSidebarProps> = ({
  isOpen,
  onToggle,
  activeTab,
  onSelectTab,
  graph,
  onApplyIntervention,
  onResetBaseline,
  onRemoveIntervention,
  onRevertTarget,
  activeInterventions,
  isScenarioActive,
  cascadeSteps,
  currentStepIndex,
  onStepChange,
  selectedItem,
  simulationResult,
  onCloseInspect,
  onApplyContextAction,
}) => {
  if (!isOpen) {
    return (
      <div className="absolute top-4 right-4 z-30 select-none">
        <button
          onClick={onToggle}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#090f1c]/90 hover:bg-[#0f172a] backdrop-blur-xl border border-white/15 text-slate-100 text-xs font-semibold shadow-2xl transition-all cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
          <span>Open Studio</span>
          {activeInterventions.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono text-[10px]">
              {activeInterventions.length}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <aside className="absolute top-4 right-4 bottom-4 z-30 w-[370px] sm:w-[392px] rounded-2xl bg-[#090f1c]/90 backdrop-blur-2xl border border-white/[0.11] shadow-[0_24px_64px_rgba(0,0,0,0.72)] flex flex-col overflow-hidden select-none">
      {/* Sleek Floating Pill Tab Header */}
      <div className="flex items-center gap-1.5 p-2.5 border-b border-white/[0.07] bg-white/[0.02]">
        <div className="flex-1 flex items-center gap-1 bg-black/30 p-1 rounded-xl border border-white/[0.06] text-xs">
          <button
            onClick={() => onSelectTab('whatif')}
            className={`flex-1 py-1.5 px-2.5 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'whatif'
                ? 'bg-white/[0.1] text-white shadow-sm border border-white/10'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>What-If</span>
          </button>

          {isScenarioActive && (
            <button
              onClick={() => onSelectTab('cascade')}
              className={`flex-1 py-1.5 px-2.5 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'cascade'
                  ? 'bg-rose-500/20 text-rose-200 shadow-sm border border-rose-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Play className="w-3 h-3 text-rose-400" />
              <span>Cascade</span>
            </button>
          )}

          <button
            onClick={() => onSelectTab('inspect')}
            className={`flex-1 py-1.5 px-2.5 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'inspect'
                ? 'bg-white/[0.1] text-white shadow-sm border border-white/10'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-sky-400" />
            <span>Inspector</span>
            {selectedItem && (
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
            )}
          </button>
        </div>

        <button
          onClick={onToggle}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer"
          title="Collapse Studio"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'whatif' && (
          <div className="p-4">
            <WhatIfStudio
              graph={graph}
              onApplyIntervention={onApplyIntervention}
              onResetBaseline={onResetBaseline}
              onRemoveIntervention={onRemoveIntervention}
              activeInterventions={activeInterventions}
              isScenarioActive={isScenarioActive}
            />
          </div>
        )}

        {activeTab === 'cascade' && isScenarioActive && (
          <div className="p-4">
            <CascadeViewer
              steps={cascadeSteps}
              currentStepIndex={currentStepIndex}
              onStepChange={onStepChange}
              onResetBaseline={onResetBaseline}
              activeInterventions={activeInterventions}
              onRemoveIntervention={onRemoveIntervention}
            />
          </div>
        )}

        {activeTab === 'inspect' && (
          <div className="h-full">
            {selectedItem ? (
              <SidePanel
                selectedItem={selectedItem}
                simulationResult={simulationResult}
                onClose={onCloseInspect}
                onApplyIntervention={onApplyContextAction}
                onRevertTarget={onRevertTarget}
                activeInterventions={activeInterventions}
              />
            ) : (
              <div className="p-8 text-center text-slate-500 space-y-3 mt-8">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.04] mx-auto flex items-center justify-center border border-white/[0.08]">
                  <Layers className="w-5 h-5 text-slate-400" />
                </div>
                <div className="text-xs font-semibold text-slate-200">
                  No Element Selected
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed max-w-xs mx-auto">
                  Click any 3D building, road, transformer, or intersection on the map to inspect its live telemetry and inject actions.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
