import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';

export const Legend: React.FC = () => {
  const [collapsed, setCollapsed] = useState(true);

  return (
    <div className="bg-[#090f1c]/88 backdrop-blur-xl rounded-xl shadow-2xl text-xs overflow-hidden border border-white/[0.1] max-w-xs transition-all duration-200">
      <div
        className="flex items-center justify-between gap-3 px-3.5 py-2 cursor-pointer hover:bg-white/[0.04]"
        onClick={() => setCollapsed(!collapsed)}
      >
        <div className="flex items-center gap-2 font-medium text-slate-300 text-[11px]">
          <Info className="w-3.5 h-3.5 text-slate-400" />
          <span>Map Legend</span>
        </div>
        <button className="text-slate-400 hover:text-slate-200 cursor-pointer">
          {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {!collapsed && (
        <div className="p-3.5 space-y-3 border-t border-white/[0.07] text-slate-300">
          {/* Status Indicators */}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Component Status
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>Healthy</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span>Overloaded</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                <span>Damaged</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-red-500" />
                <span>Failed</span>
              </div>
            </div>
          </div>

          {/* Road Congestion */}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Road Congestion (v/c)
            </div>
            <div className="space-y-1 text-[11px]">
              <div className="flex items-center gap-2">
                <div className="w-4 h-1 bg-emerald-400 rounded-full" />
                <span>Free Flow (&lt; 0.75)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-1 bg-amber-400 rounded-full" />
                <span>Moderate (0.75 – 0.99)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-1 bg-rose-500 rounded-full" />
                <span>Gridlock (&ge; 1.0)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-1 bg-red-600 rounded-full" />
                <span>Closed / Submerged</span>
              </div>
            </div>
          </div>

          {/* Architectural Typologies */}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              3D Building Typologies
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-300">
              <span>✚ Cruciform Hospital</span>
              <span>🎓 U-Campus School</span>
              <span>🏙️ Housing Skyline</span>
              <span>⚡ Steel Power Pylon</span>
              <span>💧 Twin Water Silos</span>
              <span>🚌 Transit Canopy</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
