import React from 'react';
import { Server, Snowflake, Droplets, CheckCircle2 } from 'lucide-react';
import type { VirtualCenter } from '../../services/clientAnalysis';
import type { DataCenterId } from '../../types';

interface Props {
  centers: VirtualCenter[];
  selected?: DataCenterId;
  loading: boolean;
  error: string;
  onSelect: (center: VirtualCenter) => void;
  onRetry: () => void;
}

export function VirtualCenterSelector({ centers, selected, loading, error, onSelect, onRetry }: Props) {
  const active = centers.find(center => center.id === selected);
  return (
    <section className="card-enterprise p-6 sm:p-8 mb-8 bg-white" aria-labelledby="virtual-center-title">
      <div className="flex items-start gap-3 mb-5">
        <div className="w-9 h-9 rounded-[10px] bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0"><Server className="w-5 h-5" /></div>
        <div>
          <h2 id="virtual-center-title" className="text-base font-bold text-[#172033]">이용할 가상 데이터센터 선택</h2>
          <p className="text-xs text-slate-600 mt-1">센터를 선택하면 지원 GPU 및 25개 비용 항목의 산정 기준이 자동 적용됩니다.</p>
        </div>
      </div>
      {loading && <p role="status" className="text-sm text-slate-500">데이터센터 사양을 불러오는 중…</p>}
      {error && <div role="alert" className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">{error}
        <button type="button" onClick={onRetry} className="ml-3 underline font-semibold">다시 시도</button>
      </div>}
      {!loading && !error && <div role="group" aria-label="가상 데이터센터" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {centers.map(center => {
          const chosen = selected === center.id;
          const Icon = center.id === 'A' ? Snowflake : Droplets;
          return <button key={center.id} type="button" aria-pressed={chosen} onClick={() => onSelect(center)}
            className={`text-left p-5 rounded-xl border-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${chosen ? 'border-blue-600 bg-blue-50/60' : 'border-slate-200 bg-white hover:border-blue-300'}`}>
            <div className="flex justify-between items-start">
              <Icon className="w-6 h-6 text-blue-600"/>
              {chosen && <CheckCircle2 className="w-5 h-5 text-blue-600" aria-label="선택됨"/>}
            </div>
            <h3 className="font-bold text-[#172033] mt-3">{center.name}</h3>
            <p className="text-xs text-slate-600 mt-1">{center.id === 'A' ? 'H100 / H200' : 'GB200 / GB300 / NVL72'}</p>
            <dl className="grid grid-cols-2 gap-3 text-xs mt-5">
              <div><dt className="text-slate-500">수전용량</dt><dd className="font-bold text-slate-800">{center.utilityMw} MW</dd></div>
              <div><dt className="text-slate-500">IT 용량</dt><dd className="font-bold text-slate-800">{center.itCapacityMw} MW</dd></div>
              <div><dt className="text-slate-500">예상 운영 PUE</dt><dd className="font-bold text-slate-800">{center.estimatedOperatingPue.annual.toFixed(3)}</dd></div>
              <div><dt className="text-slate-500">IT 부하율</dt><dd className="font-bold text-slate-800">{Math.round(center.itLoadRatio * 100)}%</dd></div>
            </dl>
          </button>;
        })}
      </div>}
      {active && <details className="mt-4 rounded-xl border border-slate-200 p-4 bg-slate-50/50">
        <summary className="cursor-pointer text-sm font-semibold text-[#172033]">선택 센터의 25개 비용 산정 기준</summary>
        <p className="text-xs text-slate-600 mt-2">{active.costAssumptionNote}</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700"><tr><th className="p-2">비용 항목</th><th className="p-2">기준 사양 및 요금</th></tr></thead>
            <tbody className="divide-y divide-slate-200">{active.costAssumptions.map(cost => <tr key={cost.id}>
              <th scope="row" className="p-2 font-medium text-slate-800 whitespace-nowrap">{cost.id}. {cost.label}</th>
              <td className="p-2 text-slate-600">{cost.summary}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </details>}
    </section>
  );
}
