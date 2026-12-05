import React from 'react';

export interface LayerVisibility {
  transport: boolean;
  healthcare: boolean;
  education: boolean;
  population: boolean;
  electricity: boolean;
  drainage: boolean;
}

interface LayerControlsProps {
  layers: LayerVisibility;
  onChange: (layers: LayerVisibility) => void;
}

export const LayerControls: React.FC<LayerControlsProps> = ({ layers, onChange }) => {
  const toggle = (key: keyof LayerVisibility) => {
    onChange({ ...layers, [key]: !layers[key] });
  };

  const layerItems = [
    { key: 'transport' as const, label: 'Transport', dot: 'bg-cyan-400' },
    { key: 'healthcare' as const, label: 'Healthcare', dot: 'bg-rose-400' },
    { key: 'education' as const, label: 'Schools', dot: 'bg-blue-400' },
    { key: 'population' as const, label: 'Population', dot: 'bg-purple-400' },
    { key: 'electricity' as const, label: 'Electricity', dot: 'bg-amber-400' },
    { key: 'drainage' as const, label: 'Flood / Drain', dot: 'bg-teal-400' },
  ];

  return (
    <div className="bg-[#090f1c]/88 backdrop-blur-xl rounded-xl shadow-2xl px-3 py-1.5 border border-white/[0.09] flex items-center gap-2 text-xs select-none">
      <span className="text-[10px] uppercase tracking-wider font-bold text-slate-500 pr-2 border-r border-white/[0.08]">
        Layers
      </span>
      <div className="flex items-center gap-1 flex-wrap">
        {layerItems.map((item) => {
          const active = layers[item.key];
          return (
            <button
              key={item.key}
              onClick={() => toggle(item.key)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-white/[0.1] text-slate-100 border border-white/15 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full transition-opacity ${item.dot} ${
                  active ? 'opacity-100' : 'opacity-30'
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
