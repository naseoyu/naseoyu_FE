import React from 'react';

export const ReportBlocks: React.FC<{ blocks: Array<{ id: string; text: string }> }> = ({
  blocks,
}) => (
  <div className="space-y-4">
    {blocks.map((b) => (
      <section key={b.id} className="p-4 rounded-[10px] border border-slate-200 bg-white">
        {b.text.split('\n').map((line, i) => {
          if (line.startsWith('## '))
            return (
              <h4 key={i} className="text-sm font-bold text-[#172033] mb-2">
                {line.slice(3)}
              </h4>
            );
          const indent = line.startsWith('  - ');
          const bullet = indent || line.startsWith('- ');
          return (
            <p
              key={i}
              className={`text-xs leading-relaxed text-slate-700 ${bullet ? (indent ? 'pl-6' : 'pl-3') : ''}`}
            >
              {bullet ? '• ' : ''}
              {line.replace(/^\s*- /, '')}
            </p>
          );
        })}
      </section>
    ))}
  </div>
);
