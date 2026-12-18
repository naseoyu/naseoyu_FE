import React from 'react';
import { Server } from 'lucide-react';
import { GPU_SYSTEM_CATALOG_BY_ID } from '../../data/gpuSystemSpecsData';
import type { AidcGpuSystemEntry, AidcProjectSpecs } from '../../types';
import { GpuCostSummaryTable } from './GpuCostSummaryTable';
import { GpuSystemSelectorField } from './GpuSystemSelectorField';

const DURATION_YEAR_STEPS = [
  { years: 1, label: '1년', value: '1년 (12개월)' },
  { years: 2, label: '2년', value: '2년 (24개월)' },
  { years: 3, label: '3년', value: '3년 (36개월)' },
  { years: 4, label: '4년', value: '4년 (48개월)' },
  { years: 5, label: '5년(60개월)', value: '5년 (60개월)' },
];

const STORAGE_CAPACITY_OPTIONS = [
  '최소형 PoC/추론중심 스토리지 필요량',
  '표준형 권장 스토리지 필요량',
  '대규모 학습량 스토리지 필요량',
] as const;

const STORAGE_PER_GPU_REQUIREMENTS: Record<string, string> = {
  '최소형 PoC/추론중심 스토리지 필요량':
    '공유 성능형 18 TiB; 오브젝트/백업 90 TiB; 읽기 목표 18-36 GB/s',
  '표준형 권장 스토리지 필요량':
    '공유 성능형 90 TiB; 오브젝트/백업 360 TiB; 읽기 목표 72-144 GB/s',
  '대규모 학습량 스토리지 필요량':
    '공유 성능형 270 TiB; 오브젝트/백업 360 TiB; 읽기 목표 270-360 GB/s',
};

const DIA_BANDWIDTH_PRESETS = ['10 Gbps', '100 Gbps', '400 Gbps'];
const MARGIN_RATE_PRESETS = ['5', '10', '15', '20'];

interface AidcSpecsFormSectionProps {
  aidcSpecs: AidcProjectSpecs;
  isOperator: boolean;
  isTenant: boolean;
  gpuSystemEntries: AidcGpuSystemEntry[];
  monthInputDisplay: string;
  parsedDurationMonths: number | null;
  isDurationOverLimit: boolean;
  usageEndDate: string | null;
  sliderYears: number;
  showGpuCostSummary: boolean;
  onToggleGpuCostSummary: () => void;
  onUpdateSpec: <K extends keyof AidcProjectSpecs>(
    key: K,
    value: AidcProjectSpecs[K]
  ) => void;
  onChangeAidcSpecs: (specs: AidcProjectSpecs) => void;
  onAddGpuSystem: () => void;
  onRemoveGpuSystem: (entryId: string) => void;
  onUpdateGpuSystemType: (entryId: string, val: string) => void;
  onUpdateGpuSystemCount: (entryId: string, rawCount: string) => void;
}

export const AidcSpecsFormSection: React.FC<AidcSpecsFormSectionProps> = ({
  aidcSpecs,
  isOperator,
  isTenant,
  gpuSystemEntries,
  monthInputDisplay,
  parsedDurationMonths,
  isDurationOverLimit,
  usageEndDate,
  sliderYears,
  showGpuCostSummary,
  onToggleGpuCostSummary,
  onUpdateSpec,
  onChangeAidcSpecs,
  onAddGpuSystem,
  onRemoveGpuSystem,
  onUpdateGpuSystemType,
  onUpdateGpuSystemCount,
}) => {
  return (
    <div className="card-enterprise p-6 sm:p-8 mb-8 bg-white">
      <div className="flex items-start gap-3 mb-6">
        <div className="w-9 h-9 rounded-[10px] bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
          <Server className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[#172033]">
            AIDC 운영 및 인프라 사양 입력
          </h2>
          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
            사용 시점, 기간, GPU 시스템, 스토리지 용량 및 인터넷전용회선(DIA) 대역폭 조건을 입력하면 비용 산정에 함께 반영됩니다.
          </p>
          <div className="mt-2.5 inline-flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-[11px] text-slate-600 tabular-nums">
            <span className="font-semibold text-[#172033]">기본 산정 반영 기준:</span>
            <span>
              달러 환율 <strong className="font-mono text-[#172033]">1300 USD</strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <span>
              전기세 인상률 <strong className="font-mono text-[#172033]">3%</strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <span>
              수도세 인상률 <strong className="font-mono text-[#172033]">3%</strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <span>
              물가인상률 <strong className="font-mono text-[#172033]">3%</strong>
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-6">
        {/* 1. AIDC 사용 시점, GPU서버 가동 시점(Commencement date) */}
        <div>
          <label
            htmlFor="aidc-commencement-date"
            className="block text-xs font-semibold text-[#172033] mb-2"
          >
            1. AIDC 사용 시점, GPU서버 가동 시점(Commencement date)
          </label>
          <input
            id="aidc-commencement-date"
            type="date"
            value={aidcSpecs.commencementDate}
            onChange={(e) => onUpdateSpec('commencementDate', e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm text-[#172033] bg-slate-50 border border-slate-200 rounded-[10px] focus:outline-none focus:bg-white focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] font-sans tabular-nums"
          />
        </div>

        {/* 2. AIDC 사용 기간 */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <label
              htmlFor="aidc-usage-duration"
              className="block text-xs font-semibold text-[#172033]"
            >
              2. AIDC 사용 기간
            </label>
            {aidcSpecs.usageDuration && (
              <span className="text-[11px] font-mono font-semibold text-[#2563EB] tabular-nums">
                {aidcSpecs.usageDuration}
              </span>
            )}
          </div>

          <div className="relative">
            <input
              id="aidc-usage-duration"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={monthInputDisplay}
              onChange={(e) => {
                const cleaned = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
                onUpdateSpec('usageDuration', cleaned ? `${cleaned}개월` : '');
              }}
              placeholder="개월 수로만 입력해 주세요 (최대 60개월)"
              className={`w-full pl-3.5 pr-12 py-2.5 text-sm text-[#172033] bg-slate-50 border rounded-[10px] focus:outline-none focus:bg-white focus:ring-1 placeholder:text-slate-400 tabular-nums ${
                isDurationOverLimit
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                  : 'border-slate-200 focus:border-[#2563EB] focus:ring-[#2563EB]'
              }`}
            />
            {monthInputDisplay && (
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                개월
              </span>
            )}
          </div>

          {/* Year-based slider bar ending at 5년(60개월) with pixel-aligned ticks */}
          <div className="mt-3 px-3.5 pt-3.5 pb-2.5 rounded-[10px] bg-slate-50 border border-slate-200/80">
            <div className="mx-7">
              <div className="relative h-5 flex items-center">
                {/* Track background & active fill */}
                <div className="absolute inset-x-0 h-2 rounded-full bg-slate-200 pointer-events-none overflow-hidden">
                  <div
                    className="h-full bg-[#2563EB] transition-all duration-150"
                    style={{
                      width: `calc(8px + (100% - 16px) * ${(sliderYears - 1) / 4})`,
                    }}
                  />
                </div>

                <input
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  aria-label="AIDC 사용 기간 년수 선택 바 (1년~5년(60개월))"
                  value={sliderYears}
                  onChange={(e) => {
                    const years = Number(e.target.value);
                    onUpdateSpec('usageDuration', `${years}년 (${years * 12}개월)`);
                  }}
                  className="relative z-10 w-full h-5 bg-transparent appearance-none cursor-pointer focus:outline-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#2563EB] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:hover:scale-110 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[#2563EB] [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:shadow-sm"
                />
              </div>

              {/* Labels positioned to match exact thumb center at each step */}
              <div className="relative h-8 mt-1">
                {DURATION_YEAR_STEPS.map((step) => {
                  const isActive =
                    aidcSpecs.usageDuration === step.value ||
                    parsedDurationMonths === step.years * 12;
                  const fraction = (step.years - 1) / 4;
                  return (
                    <button
                      key={step.years}
                      type="button"
                      onClick={() => onUpdateSpec('usageDuration', step.value)}
                      style={{
                        left: `calc(8px + (100% - 16px) * ${fraction})`,
                      }}
                      className="absolute top-0 -translate-x-1/2 flex flex-col items-center gap-0.5 cursor-pointer group"
                    >
                      <span
                        className={`w-[2px] h-1.5 rounded-full transition-colors ${
                          isActive
                            ? 'bg-[#2563EB]'
                            : 'bg-slate-300 group-hover:bg-slate-500'
                        }`}
                      />
                      <span
                        className={`text-[11px] font-mono tabular-nums whitespace-nowrap px-1.5 py-0.5 rounded-[5px] transition-colors ${
                          isActive
                            ? 'bg-blue-100 text-[#2563EB] font-bold'
                            : 'text-slate-500 group-hover:text-[#172033]'
                        }`}
                      >
                        {step.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="mt-2 text-[11px] text-slate-500 leading-relaxed">
            ※ AIDC 사용 기간은 통상적인 GPU System 내용연수인 최대 60개월까지 입력 가능합니다.
          </p>

          {isDurationOverLimit && (
            <p className="mt-1 text-[11px] font-semibold text-red-600">
              최대 60개월(5년) 이내로 입력해 주세요.
            </p>
          )}

          <div className="mt-3">
            <span className="block text-xs font-semibold text-[#172033] mb-1.5">
              AIDC 사용 기간 종료일
            </span>
            <div
              aria-live="polite"
              className={`w-full px-3.5 py-2.5 text-xs rounded-[10px] border transition-colors leading-relaxed ${
                usageEndDate
                  ? 'bg-blue-50/60 border-blue-200 text-[#172033] font-semibold tabular-nums'
                  : 'bg-slate-50 border-slate-200 text-slate-400'
              }`}
            >
              {usageEndDate ??
                (isDurationOverLimit
                  ? '사용 기간을 최대 60개월(5년) 이내로 입력하면 종료일이 계산됩니다.'
                  : '가동 시점(Commencement date)과 사용 기간을 입력하면 연도-월-일 형태로 자동 표시됩니다.')}
            </div>
          </div>
        </div>

        {/* 3. 사용하고자 하는 GPU System 종류를 선택하시오. */}
        <GpuSystemSelectorField
          isOperator={isOperator}
          aidcSpecs={aidcSpecs}
          gpuSystemEntries={gpuSystemEntries}
          showGpuCostSummary={showGpuCostSummary}
          onToggleGpuCostSummary={onToggleGpuCostSummary}
          onAddGpuSystem={onAddGpuSystem}
          onRemoveGpuSystem={onRemoveGpuSystem}
          onUpdateGpuSystemType={onUpdateGpuSystemType}
          onUpdateGpuSystemCount={onUpdateGpuSystemCount}
          onChangeAidcSpecs={onChangeAidcSpecs}
        />

        {showGpuCostSummary && <GpuCostSummaryTable />}

        {/* 4. Storage 구축 용량을 선택하시오. */}
        <div>
          <label
            htmlFor="aidc-storage-capacity"
            className="block text-xs font-semibold text-[#172033] mb-2"
          >
            4. Storage 구축 용량을 선택하세요.
          </label>
          <select
            id="aidc-storage-capacity"
            value={
              (STORAGE_CAPACITY_OPTIONS as readonly string[]).includes(aidcSpecs.storageCapacity)
                ? aidcSpecs.storageCapacity
                : ''
            }
            onChange={(e) => {
              const val = e.target.value;
              onChangeAidcSpecs({
                ...aidcSpecs,
                storageCapacity: val,
                storagePerGpuRequirement: STORAGE_PER_GPU_REQUIREMENTS[val] ?? '',
              });
            }}
            className="w-full px-3.5 py-2.5 text-sm text-[#172033] bg-slate-50 border border-slate-200 rounded-[10px] focus:outline-none focus:bg-white focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB]"
          >
            <option value="">Storage 구축 용량을 선택하세요</option>
            {STORAGE_CAPACITY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

          <div className="mt-3">
            <span className="block text-xs font-semibold text-[#172033] mb-1.5">
              GPU System 1개당 Storage 필요량
            </span>
            <div
              aria-live="polite"
              className={`w-full px-3.5 py-2.5 text-xs rounded-[10px] border transition-colors leading-relaxed ${
                STORAGE_PER_GPU_REQUIREMENTS[aidcSpecs.storageCapacity]
                  ? 'bg-blue-50/60 border-blue-200 text-[#172033] font-medium tabular-nums'
                  : 'bg-slate-50 border-slate-200 text-slate-400'
              }`}
            >
              {STORAGE_PER_GPU_REQUIREMENTS[aidcSpecs.storageCapacity] ??
                'Storage 구축 용량을 선택하면 GPU System 1개당 필요량이 표시됩니다.'}
            </div>
          </div>

          {(() => {
            const tierKey: 'poc' | 'standard' | 'large' | null =
              aidcSpecs.storageCapacity === '최소형 PoC/추론중심 스토리지 필요량'
                ? 'poc'
                : aidcSpecs.storageCapacity === '표준형 권장 스토리지 필요량'
                  ? 'standard'
                  : aidcSpecs.storageCapacity === '대규모 학습형 스토리지 필요량'
                    ? 'large'
                    : null;

            const selectedIds = isOperator
              ? Array.from(
                  new Set(
                    gpuSystemEntries
                      .map((g) => g.gpuSystemType)
                      .filter((t) => Boolean(GPU_SYSTEM_CATALOG_BY_ID[t]))
                  )
                )
              : GPU_SYSTEM_CATALOG_BY_ID[aidcSpecs.gpuSystemType]
                ? [aidcSpecs.gpuSystemType]
                : [];

            if (tierKey && selectedIds.length > 0) {
              return (
                <div className="mt-2.5 px-3.5 py-2.5 rounded-[10px] bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                  <span className="font-semibold text-[#172033]">
                    선택 기준 스토리지 구매가 (1단위당):
                  </span>
                  {selectedIds.map((id) => {
                    const item = GPU_SYSTEM_CATALOG_BY_ID[id];
                    if (!item) return null;
                    return (
                      <span key={id}>
                        {selectedIds.length > 1 ? `${item.lineup} ${item.generation}: ` : ''}
                        <strong className="font-mono text-[#2563EB]">
                          {item.storagePricesUsd[tierKey]}
                        </strong>
                      </span>
                    );
                  })}
                </div>
              );
            }

            if (!tierKey && selectedIds.length > 0) {
              const primaryItem = GPU_SYSTEM_CATALOG_BY_ID[selectedIds[0]];
              if (primaryItem) {
                return (
                  <div className="mt-2.5 px-3.5 py-2.5 rounded-[10px] bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                    <span className="font-semibold text-[#172033]">
                      {primaryItem.lineup} {primaryItem.generation} 기준 스토리지 구매가 (1단위당):
                    </span>
                    <span>
                      최소형 PoC <strong className="font-mono text-[#172033]">{primaryItem.storagePricesUsd.poc}</strong>
                    </span>
                    <span className="text-slate-300" aria-hidden="true">|</span>
                    <span>
                      표준형 권장 <strong className="font-mono text-[#172033]">{primaryItem.storagePricesUsd.standard}</strong>
                    </span>
                    <span className="text-slate-300" aria-hidden="true">|</span>
                    <span>
                      대규모 학습형 <strong className="font-mono text-[#172033]">{primaryItem.storagePricesUsd.large}</strong>
                    </span>
                  </div>
                );
              }
            }

            return (
              <p className="mt-2 text-[11px] text-slate-500 leading-relaxed">
                ※ 스토리지 구축 단계(최소형 PoC/추론중심 · 표준형 권장 · 대규모 학습형)별 필요량 및 선택한 GPU System 기준 단위당 스토리지 구매가(USD)가 함께 반영됩니다.
              </p>
            );
          })()}
        </div>

        {/* 5. 사용하고자 하는 인터넷전용회선(DIA) Bandwidth 를 입력하시오. */}
        <div>
          <label
            htmlFor="aidc-dia-bandwidth"
            className="block text-xs font-semibold text-[#172033] mb-2"
          >
            5. 사용하고자 하는 인터넷전용회선(DIA) Bandwidth 를 입력하시오.
          </label>
          <input
            id="aidc-dia-bandwidth"
            type="text"
            value={aidcSpecs.diaBandwidth}
            onChange={(e) => onUpdateSpec('diaBandwidth', e.target.value)}
            placeholder="예: 100 Gbps (또는 400G 이중화)"
            className="w-full px-3.5 py-2.5 text-sm text-[#172033] bg-slate-50 border border-slate-200 rounded-[10px] focus:outline-none focus:bg-white focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] placeholder:text-slate-400"
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {DIA_BANDWIDTH_PRESETS.map((bw) => (
              <button
                key={bw}
                type="button"
                onClick={() => onUpdateSpec('diaBandwidth', bw)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-[6px] border transition-colors cursor-pointer ${
                  aidcSpecs.diaBandwidth === bw
                    ? 'bg-blue-50 text-[#2563EB] border-blue-200 font-semibold'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                {bw}
              </button>
            ))}
          </div>
        </div>

        {/* 6. 목표 마진율 입력 (GPU·센터 이용자 전용) */}
        {isTenant && (
          <div>
            <label
              htmlFor="aidc-margin-rate"
              className="block text-xs font-semibold text-[#172033] mb-2"
            >
              6. 목표 마진율(%)을 입력하시오.
            </label>
            <div className="relative">
              <input
                id="aidc-margin-rate"
                type="text"
                inputMode="decimal"
                value={aidcSpecs.marginRate ?? ''}
                onChange={(e) => {
                  const cleaned = e.target.value
                    .replace(/[^0-9.]/g, '')
                    .replace(/(\..*)\./g, '$1');
                  onUpdateSpec('marginRate', cleaned);
                }}
                placeholder="원가 기준(원가 × (1 + 마진율))"
                className="w-full pl-3.5 pr-10 py-2.5 text-sm text-[#172033] bg-slate-50 border border-slate-200 rounded-[10px] focus:outline-none focus:bg-white focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] placeholder:text-slate-400 tabular-nums"
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                %
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {MARGIN_RATE_PRESETS.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => onUpdateSpec('marginRate', rate)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-[6px] border transition-colors cursor-pointer tabular-nums ${
                    aidcSpecs.marginRate === rate
                      ? 'bg-blue-50 text-[#2563EB] border-blue-200 font-semibold'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {rate}%
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-500 leading-relaxed">
              ※ GPU·센터 이용자의 예상 이용요금 산정 시 원가에 반영할 목표 마진율(%)을 입력해 주세요.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
