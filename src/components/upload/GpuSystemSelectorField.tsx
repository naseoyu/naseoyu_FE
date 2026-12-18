import React from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { GPU_SYSTEM_CATALOG_BY_ID } from '../../data/gpuSystemSpecsData';
import type { AidcGpuSystemEntry, AidcProjectSpecs } from '../../types';

export const GPU_SYSTEM_OPTIONS = [
  '1_NVIDIA DGX H100',
  '2_NVIDIA DGX H200',
  '3_NVIDIA DGX GB200',
  '4_NVIDIA DGX GB300',
  '5_NVIDIA DGX GB200 NVL72',
  '6_NVIDIA DGX GB300 NVL72',
  '7_NVIDIA DGX Vera Rubin NVL72',
  '8_NVIDIA DGX Vera Rubin NVL576',
  '9_OEM HGX H100',
  '10_OEM HGX H200',
  '11_OEM HGX GB200',
  '12_OEM HGX GB300',
  '13_OEM HGX GB200 NVL72',
  '14_OEM HGX GB300 NVL72',
] as const;

export const GPU_SYSTEM_SPECS: Record<string, { gpuConfig: string; coolingType: string }> = {
  '1_NVIDIA DGX H100': {
    gpuConfig: '8 GPU / 1 Server',
    coolingType: 'Air Cooling',
  },
  '2_NVIDIA DGX H200': {
    gpuConfig: '8 GPU / 1 Server',
    coolingType: 'Air Cooling',
  },
  '3_NVIDIA DGX GB200': {
    gpuConfig: '4 GPU + 2 Grace CPU / compute tray',
    coolingType: 'Direct Liquid Cooling',
  },
  '4_NVIDIA DGX GB300': {
    gpuConfig: '4 GPU + 2 Grace CPU / compute tray',
    coolingType: 'Direct Liquid Cooling',
  },
  '5_NVIDIA DGX GB200 NVL72': {
    gpuConfig: '72 GPU / 1 rack',
    coolingType: 'Direct Liquid Cooling',
  },
  '6_NVIDIA DGX GB300 NVL72': {
    gpuConfig: '72 GPU / 1 rack',
    coolingType: 'Direct Liquid Cooling',
  },
  '7_NVIDIA DGX Vera Rubin NVL72': {
    gpuConfig: '72 GPU / 1 rack',
    coolingType: 'Direct Liquid Cooling',
  },
  '8_NVIDIA DGX Vera Rubin NVL576': {
    gpuConfig: '576 GPU / 8 racks',
    coolingType: 'Direct Liquid Cooling',
  },
  '9_OEM HGX H100': {
    gpuConfig: '8 GPU / Dell 6U or Supermicro 8U server',
    coolingType: 'Air Cooling',
  },
  '10_OEM HGX H200': {
    gpuConfig: '8 GPU / Dell 6U or Supermicro 8U server',
    coolingType: 'Air Cooling',
  },
  '11_OEM HGX GB200': {
    gpuConfig: '4 GPU + 2 Grace CPU / 1U liquid-cooled node',
    coolingType: 'Direct Liquid Cooling',
  },
  '12_OEM HGX GB300': {
    gpuConfig: '4 GPU + 2 Grace CPU / liquid-cooled compute tray',
    coolingType: 'Direct Liquid Cooling',
  },
  '13_OEM HGX GB200 NVL72': {
    gpuConfig: '72 GPU / 1 rack',
    coolingType: 'Direct Liquid Cooling',
  },
  '14_OEM HGX GB300 NVL72': {
    gpuConfig: '72 GPU / 1 rack',
    coolingType: 'Direct Liquid Cooling',
  },
};

interface GpuSystemSelectorFieldProps {
  isOperator: boolean;
  aidcSpecs: AidcProjectSpecs;
  gpuSystemEntries: AidcGpuSystemEntry[];
  showGpuCostSummary: boolean;
  onToggleGpuCostSummary: () => void;
  onAddGpuSystem: () => void;
  onRemoveGpuSystem: (entryId: string) => void;
  onUpdateGpuSystemType: (entryId: string, val: string) => void;
  onUpdateGpuSystemCount: (entryId: string, rawCount: string) => void;
  onChangeAidcSpecs: (specs: AidcProjectSpecs) => void;
}

export const GpuSystemSelectorField: React.FC<GpuSystemSelectorFieldProps> = ({
  isOperator,
  aidcSpecs,
  gpuSystemEntries,
  showGpuCostSummary,
  onToggleGpuCostSummary,
  onAddGpuSystem,
  onRemoveGpuSystem,
  onUpdateGpuSystemType,
  onUpdateGpuSystemCount,
  onChangeAidcSpecs,
}) => {
  if (isOperator) {
    return (
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <label
            htmlFor={`aidc-gpu-system-${gpuSystemEntries[0]?.id ?? '0'}`}
            className="block text-xs font-semibold text-[#172033]"
          >
            3. 사용하고자 하는 GPU System 종류를 선택하시오.
          </label>
          <button
            type="button"
            onClick={onAddGpuSystem}
            disabled={gpuSystemEntries.length >= 20}
            title="GPU System 항목 추가"
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-[7px] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>추가</span>
          </button>
        </div>

        <div className="space-y-3">
          {gpuSystemEntries.map((entry, idx) => {
            const selectedSpec = GPU_SYSTEM_SPECS[entry.gpuSystemType];
            const selectId = `aidc-gpu-system-${entry.id}`;
            const countId = `aidc-gpu-count-${entry.id}`;

            return (
              <div
                key={entry.id}
                className="p-3.5 rounded-[12px] border border-slate-200 bg-slate-50/50 space-y-2.5"
              >
                {gpuSystemEntries.length > 1 && (
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                    <span className="text-xs font-bold text-[#172033] tabular-nums">
                      GPU System #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveGpuSystem(entry.id)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-red-600 bg-white border border-red-200 hover:bg-red-50 rounded-[6px] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>삭제</span>
                    </button>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                    <div className="sm:col-span-8 flex flex-col">
                      <label
                        htmlFor={selectId}
                        className="block text-[11px] font-semibold text-[#172033] mb-1.5"
                      >
                        GPU System
                      </label>
                      <select
                        id={selectId}
                        value={
                          (GPU_SYSTEM_OPTIONS as readonly string[]).includes(
                            entry.gpuSystemType
                          )
                            ? entry.gpuSystemType
                            : ''
                        }
                        onChange={(e) =>
                          onUpdateGpuSystemType(entry.id, e.target.value)
                        }
                        className="w-full min-h-[40px] px-3 py-2 text-xs sm:text-sm text-[#172033] bg-white border border-slate-200 rounded-[10px] focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB]"
                      >
                        <option value="">GPU System 종류 선택</option>
                        {GPU_SYSTEM_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-4 flex flex-col">
                      <label
                        htmlFor={countId}
                        className="block text-[11px] font-semibold text-[#172033] mb-1.5"
                      >
                        GPU System 개수
                      </label>
                      <input
                        id={countId}
                        type="number"
                        min={1}
                        step={1}
                        inputMode="numeric"
                        value={entry.gpuCount ?? ''}
                        onChange={(e) =>
                          onUpdateGpuSystemCount(entry.id, e.target.value)
                        }
                        placeholder="예: 100"
                        className="w-full min-h-[40px] px-3 py-2 text-xs sm:text-sm text-[#172033] bg-white border border-slate-200 rounded-[10px] focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
                    <div className="flex flex-col">
                      <span className="block text-[11px] font-semibold text-[#172033] mb-1.5">
                        GPU 구성
                      </span>
                      <div
                        aria-live="polite"
                        className={`w-full flex-1 min-h-[40px] px-3 py-2 text-xs rounded-[10px] border transition-colors flex items-center leading-snug ${
                          selectedSpec
                            ? 'bg-blue-50/60 border-blue-200 text-[#172033] font-medium tabular-nums'
                            : 'bg-white border-slate-200 text-slate-400'
                        }`}
                      >
                        {selectedSpec?.gpuConfig ?? '선택 시 자동 표시'}
                      </div>
                    </div>

                    <div className="flex flex-col">
                      <span className="block text-[11px] font-semibold text-[#172033] mb-1.5">
                        데이터센터 권장 냉각 방식
                      </span>
                      <div
                        aria-live="polite"
                        className={`w-full flex-1 min-h-[40px] px-3 py-2 text-xs rounded-[10px] border transition-colors flex items-center leading-snug ${
                          selectedSpec
                            ? 'bg-blue-50/60 border-blue-200 text-[#172033] font-medium tabular-nums'
                            : 'bg-white border-slate-200 text-slate-400'
                        }`}
                      >
                        {selectedSpec?.coolingType ?? '선택 시 자동 표시'}
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const catalogItem =
                      GPU_SYSTEM_CATALOG_BY_ID[entry.gpuSystemType];
                    if (!catalogItem) return null;
                    return (
                      <div className="px-3 py-2 rounded-[8px] bg-white border border-slate-200/90 text-[11px] text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                        <span className="font-semibold text-[#172033]">
                          선택 사양 기준:
                        </span>
                        <span>
                          세대 <strong className="text-[#172033]">{catalogItem.generation}</strong>
                        </span>
                        <span className="text-slate-300" aria-hidden="true">|</span>
                        <span>
                          시스템 단위 <strong className="text-[#172033]">{catalogItem.systemUnit}</strong>
                        </span>
                        <span className="text-slate-300" aria-hidden="true">|</span>
                        <span>
                          VRAM <strong className="text-[#172033]">{catalogItem.vramSpec}</strong>
                        </span>
                        <span className="text-slate-300" aria-hidden="true">|</span>
                        <span>
                          시스템/랙 IT 전력 <strong className="text-[#172033]">{catalogItem.itPowerKw}</strong>
                        </span>
                        <span className="text-slate-300" aria-hidden="true">|</span>
                        <span>
                          구매가(단위당) <strong className="font-mono text-[#2563EB]">{catalogItem.systemPriceUsd}</strong>
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={onAddGpuSystem}
            disabled={gpuSystemEntries.length >= 20}
            className="w-full py-2.5 px-4 rounded-[10px] border border-dashed border-blue-300 bg-blue-50/40 hover:bg-blue-50 hover:border-[#2563EB] text-xs font-semibold text-[#2563EB] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            <span>GPU System 항목 추가</span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-slate-500 leading-relaxed">
              ※ GPU System 선택 시 Generation, 시스템 단위, GPU 개수와 구성 단위, VRAM 용량, 시스템/랙 IT 전력(kW), 권장 냉각방식 및 기준 구매가(USD)가 비용 산정에 함께 반영됩니다.
            </p>
            <button
              type="button"
              onClick={onToggleGpuCostSummary}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer shrink-0"
            >
              <span>{showGpuCostSummary ? '기준 요약표 닫기' : '14종 산정 기준 요약 보기'}</span>
              {showGpuCostSummary ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <label
        htmlFor="aidc-gpu-system"
        className="block text-xs font-semibold text-[#172033] mb-2"
      >
        3. 사용하고자 하는 GPU System 종류를 선택하시오.
      </label>

      <div className="p-3.5 rounded-[12px] border border-slate-200 bg-slate-50/50 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
          <div className="sm:col-span-8 flex flex-col">
            <label
              htmlFor="aidc-gpu-system"
              className="block text-[11px] font-semibold text-[#172033] mb-1.5"
            >
              GPU System
            </label>
            <select
              id="aidc-gpu-system"
              value={
                (GPU_SYSTEM_OPTIONS as readonly string[]).includes(
                  aidcSpecs.gpuSystemType
                )
                  ? aidcSpecs.gpuSystemType
                  : ''
              }
              onChange={(e) => {
                const val = e.target.value;
                const spec = GPU_SYSTEM_SPECS[val];
                onChangeAidcSpecs({
                  ...aidcSpecs,
                  gpuSystemType: val,
                  gpuConfig: spec?.gpuConfig ?? '',
                  gpuCoolingType: spec?.coolingType ?? '',
                });
              }}
              className="w-full min-h-[40px] px-3 py-2 text-xs sm:text-sm text-[#172033] bg-white border border-slate-200 rounded-[10px] focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB]"
            >
              <option value="">GPU System 종류 선택</option>
              {GPU_SYSTEM_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {/* [BE1 연동] 기준 Excel 모델(●Input_Output!C55) 입력: 누락 비용 추정에 필요 */}
          <div className="sm:col-span-4 flex flex-col">
            <label
              htmlFor="aidc-gpu-count"
              className="block text-[11px] font-semibold text-[#172033] mb-1.5"
            >
              GPU System 개수
            </label>
            <input
              id="aidc-gpu-count"
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              value={aidcSpecs.gpuCount ?? ''}
              onChange={(e) =>
                onChangeAidcSpecs({
                  ...aidcSpecs,
                  gpuCount: e.target.value.replace(/[^0-9]/g, ''),
                })
              }
              placeholder="예: 100"
              className="w-full min-h-[40px] px-3 py-2 text-xs sm:text-sm text-[#172033] bg-white border border-slate-200 rounded-[10px] focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
          <div className="flex flex-col">
            <span className="block text-[11px] font-semibold text-[#172033] mb-1.5">
              GPU 구성
            </span>
            <div
              aria-live="polite"
              className={`w-full flex-1 min-h-[40px] px-3 py-2 text-xs rounded-[10px] border transition-colors flex items-center leading-snug ${
                GPU_SYSTEM_SPECS[aidcSpecs.gpuSystemType]
                  ? 'bg-blue-50/60 border-blue-200 text-[#172033] font-medium tabular-nums'
                  : 'bg-white border-slate-200 text-slate-400'
              }`}
            >
              {GPU_SYSTEM_SPECS[aidcSpecs.gpuSystemType]?.gpuConfig ??
                '선택 시 자동 표시'}
            </div>
          </div>

          <div className="flex flex-col">
            <span className="block text-[11px] font-semibold text-[#172033] mb-1.5">
              데이터센터 권장 냉각 방식
            </span>
            <div
              aria-live="polite"
              className={`w-full flex-1 min-h-[40px] px-3 py-2 text-xs rounded-[10px] border transition-colors flex items-center leading-snug ${
                GPU_SYSTEM_SPECS[aidcSpecs.gpuSystemType]
                  ? 'bg-blue-50/60 border-blue-200 text-[#172033] font-medium tabular-nums'
                  : 'bg-white border-slate-200 text-slate-400'
              }`}
            >
              {GPU_SYSTEM_SPECS[aidcSpecs.gpuSystemType]?.coolingType ??
                '선택 시 자동 표시'}
            </div>
          </div>
        </div>

        {(() => {
          const catalogItem =
            GPU_SYSTEM_CATALOG_BY_ID[aidcSpecs.gpuSystemType];
          if (!catalogItem) return null;
          return (
            <div className="px-3 py-2 rounded-[8px] bg-white border border-slate-200/90 text-[11px] text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span className="font-semibold text-[#172033]">
                선택 사양 기준:
              </span>
              <span>
                세대 <strong className="text-[#172033]">{catalogItem.generation}</strong>
              </span>
              <span className="text-slate-300" aria-hidden="true">|</span>
              <span>
                시스템 단위 <strong className="text-[#172033]">{catalogItem.systemUnit}</strong>
              </span>
              <span className="text-slate-300" aria-hidden="true">|</span>
              <span>
                VRAM <strong className="text-[#172033]">{catalogItem.vramSpec}</strong>
              </span>
              <span className="text-slate-300" aria-hidden="true">|</span>
              <span>
                시스템/랙 IT 전력 <strong className="text-[#172033]">{catalogItem.itPowerKw}</strong>
              </span>
              <span className="text-slate-300" aria-hidden="true">|</span>
              <span>
                구매가(단위당) <strong className="font-mono text-[#2563EB]">{catalogItem.systemPriceUsd}</strong>
              </span>
            </div>
          );
        })()}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500 leading-relaxed">
          ※ GPU System 선택 시 Generation, 시스템 단위, GPU 개수와 구성 단위, VRAM 용량, 시스템/랙 IT 전력(kW), 권장 냉각방식 및 기준 구매가(USD)가 비용 산정에 함께 반영됩니다.
        </p>
        <button
          type="button"
          onClick={onToggleGpuCostSummary}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer shrink-0"
        >
          <span>{showGpuCostSummary ? '기준 요약표 닫기' : '14종 산정 기준 요약 보기'}</span>
          {showGpuCostSummary ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </div>
  );
};
