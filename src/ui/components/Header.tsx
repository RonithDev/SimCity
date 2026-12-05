import React, { useState } from 'react';
import { ValidationReport } from '../../types/graph';
import {
  Box,
  CheckCircle2,
  GitCompareArrows,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

interface HeaderProps {
  seed: number;
  size: 'small' | 'medium' | 'large';
  onGenerate: (seed: number, size: 'small' | 'medium' | 'large') => void;
  validationReport: ValidationReport;
  onOpenValidationModal: () => void;
  onOpenComparisonModal: () => void;
  isScenario: boolean;
  interventionCount: number;
  onResetBaseline?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  seed,
  size,
  onGenerate,
  validationReport,
  onOpenValidationModal,
  onOpenComparisonModal,
  isScenario,
  interventionCount,
  onResetBaseline,
}) => {
  const [inputSeed, setInputSeed] = useState<string>(seed.toString());
  const [selectedSize, setSelectedSize] = useState<'small' | 'medium' | 'large'>(size);

  const handleRandomize = () => {
    const newSeed = Math.floor(Math.random() * 900000) + 100000;
    setInputSeed(newSeed.toString());
    onGenerate(newSeed, selectedSize);
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(inputSeed) || 42891;
    onGenerate(parsed, selectedSize);
  };

  return (
    <header className="w-full bg-[#070b14]/95 backdrop-blur-xl border-b border-white/[0.07] px-5 py-2.5 flex items-center justify-between gap-4 z-40 select-none">
      {/* Brand Title */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center shadow-inner">
          <Box className="w-4 h-4 text-cyan-400" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold text-slate-100 tracking-tight">
              Sustainable Neighbourhoods
            </h1>
            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold uppercase tracking-wider">
              SDG 11
            </span>
          </div>
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <span>Synthetic Urban Digital Twin</span>
            <span className="text-slate-600">•</span>
            <span>Multi-Layer Graph</span>
          </div>
        </div>
      </div>

      {/* Generator Controls */}
      <form onSubmit={handleGenerate} className="flex items-center gap-2.5 text-xs">
        <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.09] rounded-xl px-3 py-1.5">
          <span className="text-slate-400 text-[11px]">Seed:</span>
          <input
            type="number"
            value={inputSeed}
            onChange={(e) => setInputSeed(e.target.value)}
            className="w-16 bg-transparent text-slate-100 font-mono font-semibold text-xs focus:outline-none"
          />
          <button
            type="button"
            onClick={handleRandomize}
            className="p-0.5 text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
            title="Randomize Seed"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        <select
          value={selectedSize}
          onChange={(e) => {
            const newSize = e.target.value as 'small' | 'medium' | 'large';
            setSelectedSize(newSize);
            onGenerate(parseInt(inputSeed) || seed, newSize);
          }}
          className="bg-white/[0.04] border border-white/[0.09] text-slate-200 rounded-xl px-3 py-1.5 text-xs focus:outline-none cursor-pointer"
        >
          <option value="small" className="bg-slate-900">Small (~25 junctions)</option>
          <option value="medium" className="bg-slate-900">Medium (~49 junctions)</option>
          <option value="large" className="bg-slate-900">Large (~81 junctions)</option>
        </select>

        <button
          type="submit"
          className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-teal-400 to-cyan-400 hover:from-teal-300 hover:to-cyan-300 text-slate-950 font-bold text-xs shadow-[0_0_20px_rgba(45,212,191,0.28)] transition-all cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Generate City</span>
        </button>
      </form>

      {/* Right Status & Comparison */}
      <div className="flex items-center gap-2">
        <button
          onClick={onOpenValidationModal}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
            validationReport.isValid
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400 hover:bg-emerald-500/20'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20'
          }`}
          title="Click to inspect full topology validation audit"
        >
          {validationReport.isValid ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <ShieldAlert className="w-3.5 h-3.5" />
          )}
          <span>{validationReport.isValid ? 'Graph Valid' : 'Graph Issues'}</span>
        </button>

        {isScenario && onResetBaseline && (
          <button
            onClick={onResetBaseline}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 transition-all cursor-pointer"
            title="Revert all changes and restore baseline"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Revert Baseline</span>
          </button>
        )}

        <button
          onClick={onOpenComparisonModal}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
            isScenario
              ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200 hover:bg-indigo-500/30'
              : 'bg-white/[0.04] border-white/[0.09] text-slate-300 hover:bg-white/[0.08]'
          }`}
        >
          <GitCompareArrows className="w-3.5 h-3.5 text-slate-400" />
          <span>{isScenario ? `Compare (${interventionCount})` : 'Compare Baseline'}</span>
        </button>
      </div>
    </header>
  );
};
