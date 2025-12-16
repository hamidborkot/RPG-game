
import React, { useEffect, useRef } from 'react';
import { LogEntry } from '../types';

interface GameLogProps {
  logs: LogEntry[];
}

export const GameLog: React.FC<GameLogProps> = ({ logs }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  return (
    <div className="bg-slate-900/80 backdrop-blur border border-slate-700 rounded-xl p-4 h-48 overflow-y-auto font-mono text-sm shadow-inner flex flex-col gap-2">
      {logs.length === 0 && <span className="text-slate-600 italic text-center mt-10">Adventure awaits...</span>}
      
      {logs.map((log) => {
        let colorClass = "text-slate-300";
        if (log.type === 'combat') colorClass = "text-red-400";
        if (log.type === 'gain') colorClass = "text-green-400";
        if (log.type === 'danger') colorClass = "text-red-600 font-bold";
        if (log.type === 'flavor') colorClass = "text-amber-400 italic";
        if (log.type === 'magic') colorClass = "text-purple-400 font-semibold";

        return (
          <div key={log.id} className={`${colorClass} leading-relaxed animate-fade-in`}>
            <span className="opacity-50 text-xs mr-2">[{log.id.split('-')[0]}]</span>
            {log.message}
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
};