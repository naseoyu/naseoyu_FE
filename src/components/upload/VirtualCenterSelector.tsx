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
  return (
    <section className="card-enterprise p-6 sm:p-8 mb-8 bg-white" aria-labelledby="virtual-center-title">
      <div className="flex items-start gap-3 mb-5">
        <div className="w-9 h-9 rounded-[10px] bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0"><Server className="w-5 h-5" /></div>
        <div>
          <h2 id="virtual-center-title" className="text-base font-bold text-[#172033]">이용할 가상 데이터센터 선택</h2>
          <p className="text-xs text-slate-600 mt-1">냉각 방식과 사용할 GPU에 맞는 센터를 선택하세요.</p>
        </div>
      </div>
      {loading && <p role="status" className="text-sm text-slate-500">데이터센터 사양을 불러오는 중…</p>}
      {error && <div role="alert" className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">{error}
        <button type="button" onClick={onRetry} className="ml-3 underline font-semibold">다시 시도</button>
      </div>}
      {!loading && !error && <div role="group" aria-label="가상 데이터센터" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {centers.map(center => {
          const chosen = selected === center.id;
          const isAir = center.id === 'A';
          const Icon = isAir ? Snowflake : Droplets;
          return <button key={center.id} type="button" aria-pressed={chosen} onClick={() => onSelect(center)}
            className={`flex flex-col text-left p-5 rounded-xl border-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${chosen ? 'border-blue-600 bg-blue-50/60' : 'border-slate-200 bg-white hover:border-blue-300'}`}>
            <div className="w-full flex justify-between items-start">
              <Icon className="w-6 h-6 text-blue-600"/>
              {chosen && <CheckCircle2 className="w-5 h-5 text-blue-600" aria-label="선택됨"/>}
            </div>
            <h3 className="font-bold text-[#172033] mt-3">{center.name}</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              {isAir
                ? '서버 주변에 냉각된 공기를 순환시켜 열을 제거합니다. 공랭 지원 GPU 기반의 모델 학습·추론에 적합합니다.'
                : '냉각수를 순환시켜 고발열 GPU의 열을 제거합니다. 고밀도 AI 인프라와 대규모 모델 학습에 적합합니다.'}
            </p>
            <div className="mt-4 mb-4">
              <span className="text-[11px] font-semibold text-slate-500">지원 GPU 시스템</span>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {(isAir ? ['H100', 'H200'] : ['GB200', 'GB300', 'NVL72']).map(model =>
                  <span key={model} className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700">{model}</span>
                )}
              </div>
            </div>
            <dl className="w-full grid grid-cols-2 gap-3 text-xs mt-auto pt-4 border-t border-slate-200">
              <div><dt className="text-slate-500">수전용량</dt><dd className="font-bold text-slate-800">{center.utilityMw} MW</dd></div>
              <div><dt className="text-slate-500">IT 용량</dt><dd className="font-bold text-slate-800">{center.itCapacityMw} MW</dd></div>
              <div><dt className="text-slate-500">예상 운영 PUE</dt><dd className="font-bold text-slate-800">{center.estimatedOperatingPue.annual.toFixed(3)}</dd></div>
              <div><dt className="text-slate-500">IT 부하율</dt><dd className="font-bold text-slate-800">{Math.round(center.itLoadRatio * 100)}%</dd></div>
            </dl>
          </button>;
        })}
      </div>}
      {!loading && !error && <p className="mt-4 text-[11px] text-slate-500 leading-relaxed">
        수전용량은 센터 전체에 공급 가능한 전력, IT 용량은 서버·네트워크 등 IT 장비에 공급할 수 있는 전력입니다. PUE는 전체 전력 사용량을 IT 장비 전력 사용량으로 나눈 값으로, 낮을수록 부대설비의 전력 비중이 작습니다.
      </p>}
    </section>
  );
}
