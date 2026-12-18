import React from 'react';
import { GPU_SYSTEM_CATALOG } from '../../data/gpuSystemSpecsData';

export const GpuCostSummaryTable: React.FC = () => {
  return (
    <div className="rounded-[12px] border border-slate-200 bg-slate-50/70 overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#172033]">
          GPU System · 스토리지 산정 기준 요약 (14종)
        </span>
        <span className="text-[11px] text-slate-500">
          단위당 IT 전력 · 권장 냉각방식 · 구매가(USD)
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-[11px] tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-100/70 text-[#172033]">
              <th className="py-2 px-3 font-bold whitespace-nowrap">GPU System (Generation)</th>
              <th className="py-2 px-2.5 font-bold whitespace-nowrap">시스템단위</th>
              <th className="py-2 px-2.5 font-bold whitespace-nowrap">GPU 개수와 구성 단위</th>
              <th className="py-2 px-2.5 font-bold whitespace-nowrap">GPU당 VRAM 및 총 VRAM</th>
              <th className="py-2 px-2.5 font-bold whitespace-nowrap">시스템/랙 IT 전력</th>
              <th className="py-2 px-2.5 font-bold whitespace-nowrap">권장 냉각방식</th>
              <th className="py-2 px-2.5 font-bold whitespace-nowrap text-right">GPU System 구매가</th>
              <th className="py-2 px-2.5 font-bold whitespace-nowrap text-right">최소형 PoC 스토리지</th>
              <th className="py-2 px-2.5 font-bold whitespace-nowrap text-right">표준형 권장 스토리지</th>
              <th className="py-2 px-3 font-bold whitespace-nowrap text-right">대규모 학습형 스토리지</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 bg-white">
            {GPU_SYSTEM_CATALOG.map((item) => (
              <tr key={item.id} className="hover:bg-blue-50/40">
                <td className="py-2 px-3 font-semibold text-[#172033] whitespace-nowrap">
                  {item.lineup} {item.generation}
                </td>
                <td className="py-2 px-2.5 whitespace-nowrap text-slate-700">{item.systemUnit}</td>
                <td className="py-2 px-2.5 text-slate-700 min-w-[150px]">{item.gpuConfigUnit}</td>
                <td className="py-2 px-2.5 whitespace-nowrap text-slate-700">{item.vramSpec}</td>
                <td className="py-2 px-2.5 whitespace-nowrap font-mono text-[#172033]">{item.itPowerKw}</td>
                <td className="py-2 px-2.5 whitespace-nowrap text-slate-700">{item.coolingType}</td>
                <td className="py-2 px-2.5 whitespace-nowrap text-right font-mono font-semibold text-[#172033]">
                  {item.systemPriceUsd}
                </td>
                <td className="py-2 px-2.5 whitespace-nowrap text-right font-mono text-slate-600">
                  {item.storagePricesUsd.poc}
                </td>
                <td className="py-2 px-2.5 whitespace-nowrap text-right font-mono text-slate-600">
                  {item.storagePricesUsd.standard}
                </td>
                <td className="py-2 px-3 whitespace-nowrap text-right font-mono text-slate-600">
                  {item.storagePricesUsd.large}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
