
import React from 'react';

interface StatBarProps {
  label: string;
  value: number;
  max: number;
  color?: string;
  bgColor?: string;
  icon?: React.ReactNode;
  showValue?: boolean;
}

export const StatBar: React.FC<StatBarProps> = ({ 
  label, 
  value, 
  max, 
  color = 'bg-green-500', 
  bgColor = 'bg-slate-800',
  icon,
  showValue = true
}) => {
  const percentage = Math.max(0, Math.min(100, (value / max) * 100));

  return (
    <div className="flex flex-col gap-1 w-full">
      <div className="flex justify-between items-end text-xs uppercase tracking-wider font-semibold text-slate-400">
        <span className="flex items-center gap-1">{icon} {label}</span>
        {showValue && <span>{Math.round(value)} / {max}</span>}
      </div>
      <div className={`h-3 w-full ${bgColor} rounded-full overflow-hidden border border-slate-700/50`}>
        <div 
          className={`h-full ${color} transition-all duration-500 ease-out shadow-[0_0_10px_rgba(0,0,0,0.3)]`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};
