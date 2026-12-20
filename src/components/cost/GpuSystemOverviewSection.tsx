import React, { useState } from 'react';
import { Cpu, Network, HardDrive, Box, Zap } from 'lucide-react';
import {
  GPU_SYSTEM_CATALOG,
  type GpuSystemSpecCatalogItem,
} from '../../data/gpuSystemSpecsData';

type LineupFilter = 'all' | 'NVIDIA DGX' | 'OEM HGX';

export const GpuSystemOverviewSection: React.FC = () => {
  const [lineupFilter, setLineupFilter] = useState<LineupFilter>('all');
  const [selectedId, setSelectedId] = useState<string>(GPU_SYSTEM_CATALOG[0].id);

  const filteredSystems = GPU_SYSTEM_CATALOG.filter((item) =>
    lineupFilter === 'all' ? true : item.lineup === lineupFilter
  );

  const selectedSystem: GpuSystemSpecCatalogItem =
    filteredSystems.find((item) => item.id === selectedId) ??
    filteredSystems[0] ??
    GPU_SYSTEM_CATALOG[0];

  const dgxCount = GPU_SYSTEM_CATALOG.filter((s) => s.lineup === 'NVIDIA DGX').length;
  const oemCount = GPU_SYSTEM_CATALOG.filter((s) => s.lineup === 'OEM HGX').length;

  return (
    <div className="w-full">
      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <button
          type="button"
          onClick={() => setLineupFilter('all')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer whitespace-nowrap ${
            lineupFilter === 'all'
              ? 'bg-[#172033] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          전체 GPU 시스템 ({GPU_SYSTEM_CATALOG.length}종)
        </button>
        <button
          type="button"
          onClick={() => setLineupFilter('NVIDIA DGX')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer whitespace-nowrap ${
            lineupFilter === 'NVIDIA DGX'
              ? 'bg-[#172033] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          NVIDIA DGX ({dgxCount}종)
        </button>
        <button
          type="button"
          onClick={() => setLineupFilter('OEM HGX')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer whitespace-nowrap ${
            lineupFilter === 'OEM HGX'
              ? 'bg-[#172033] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          OEM HGX ({oemCount}종)
        </button>
      </div>

      {/* Master-Detail Layout (Columns B ~ U) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 12 GPU Systems Selector List */}
        <div className="lg:col-span-5 space-y-2 max-h-[680px] overflow-y-auto pr-1">
          {filteredSystems.map((item) => {
            const isSelected = item.id === selectedSystem.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`w-full text-left p-4 rounded-[12px] border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-blue-50/70 border-[#2563EB] ring-1 ring-[#2563EB]'
                    : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 mb-1">
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-[5px] shrink-0 ${
                      item.lineup === 'NVIDIA DGX'
                        ? 'bg-[#172033] text-white'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {item.lineup}
                  </span>
                  <span className="text-sm font-bold text-[#172033] truncate">
                    {item.generation}
                  </span>
                </div>

                <p className="text-xs text-slate-600 line-clamp-1 mb-2">
                  {item.specification}
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 tabular-nums">
                  <span>{item.gpuConfigUnit}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-slate-700">{item.vramSpec}</span>
                  <span aria-hidden="true">·</span>
                  <span>HBM {item.hbmBandwidth}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Selected GPU System Detailed Hardware Specifications (Columns B ~ U) */}
        <div className="lg:col-span-7 card-enterprise p-6 bg-white space-y-5">
          {/* Header (B: 번호, C: 구분, D: 세대, E: 주요 사양) */}
          <div className="pb-4 border-b border-slate-200 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-[6px] bg-[#172033] text-white">
                  {selectedSystem.lineup}
                </span>
                <span className="px-2.5 py-0.5 text-[11px] font-semibold rounded-[6px] bg-slate-100 text-[#172033] border border-slate-200">
                  세대: {selectedSystem.generation}
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                No. {selectedSystem.number}
              </span>
            </div>
            <h3 className="text-xl font-bold text-[#172033]">
              {selectedSystem.lineup} {selectedSystem.generation}
            </h3>
            <div className="text-xs text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-700 mr-1.5">주요 사양:</span>
              <span>{selectedSystem.specification}</span>
            </div>
          </div>

          {/* 1. 연산 구성 · 메모리 · CPU (F: 시스템 단위, G: GPU 개수와 구성 단위, H: VRAM, L: CPU 개수, M: 시스템 RAM) */}
          <div className="p-4 rounded-[10px] bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#172033]">
              <Cpu className="w-4 h-4 text-[#2563EB]" />
              <span>연산 구성 · 메모리 · CPU</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="block text-[11px] text-slate-500">시스템 단위</span>
                <span className="font-semibold text-[#172033] tabular-nums">
                  {selectedSystem.systemUnit}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">GPU 개수와 구성 단위</span>
                <span className="font-semibold text-[#172033] tabular-nums">
                  {selectedSystem.gpuConfigUnit}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">GPU 당 VRAM/총 VRAM</span>
                <span className="font-semibold text-[#172033] tabular-nums">
                  {selectedSystem.vramSpec}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">CPU 개수</span>
                <span className="font-semibold text-[#172033] tabular-nums">
                  {selectedSystem.cpuCount}개
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="block text-[11px] text-slate-500">시스템 RAM</span>
                <span className="font-semibold text-[#172033] leading-snug">
                  {selectedSystem.systemRam}
                </span>
              </div>
            </div>
          </div>

          {/* 2. GPU 간 연결 · 대역폭 (I: HBM Bandwidth, J: GPU 간 연결 방식, K: NVLink) */}
          <div className="p-4 rounded-[10px] bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#172033]">
              <Zap className="w-4 h-4 text-[#2563EB]" />
              <span>GPU 간 연결 · 대역폭</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="sm:col-span-3">
                <span className="block text-[11px] text-slate-500">GPU 간 연결 방식</span>
                <span className="font-semibold text-[#172033]">
                  {selectedSystem.gpuInterconnect}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">HBM Bandwidth (GPU 당)</span>
                <span className="font-semibold text-[#172033] font-mono tabular-nums">
                  {selectedSystem.hbmBandwidth}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="block text-[11px] text-slate-500">NVLink (Scale-up)</span>
                <span className="font-semibold text-[#172033] tabular-nums">
                  {selectedSystem.nvlinkScaleUp}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Network & Storage Architecture (N: 스토리지 구조, O: 외부 NW, P: 클러스터 Network) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-[10px] bg-slate-50 border border-slate-200/80 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-[#172033]">
                <Network className="w-4 h-4 text-[#2563EB]" />
                <span>네트워크 아키텍처</span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">외부 NW (Scale-out)</span>
                <span className="font-semibold text-[#172033] leading-snug">
                  {selectedSystem.externalNetwork}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">클러스터 Network</span>
                <span className="font-semibold text-[#172033] leading-snug">
                  {selectedSystem.clusterNetwork}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-[10px] bg-slate-50 border border-slate-200/80 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-[#172033]">
                <HardDrive className="w-4 h-4 text-[#2563EB]" />
                <span>스토리지 구조</span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">스토리지 구조</span>
                <span className="font-semibold text-[#172033] leading-snug">
                  {selectedSystem.storageArchitecture}
                </span>
              </div>
            </div>
          </div>

          {/* 4. Power & Cooling (Q: GPU TDP, R: CPU TDP, S: 시스템 TDP, T: 시스템/랙 IT 전력, U: 권장 냉각 방식) */}
          <div className="p-4 rounded-[10px] bg-slate-50 border border-slate-200/80 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 font-bold text-[#172033]">
              <Box className="w-4 h-4 text-[#2563EB]" />
              <span>소비전력 (TDP) · IT 전력 · 냉각 방식</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <span className="block text-[11px] text-slate-500">GPU TDP</span>
                <span className="font-semibold text-[#172033] tabular-nums">
                  {selectedSystem.gpuTdp}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">CPU TDP</span>
                <span className="font-semibold text-[#172033] tabular-nums">
                  {selectedSystem.cpuTdp}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">시스템/랙 IT 전력</span>
                <span className="font-semibold text-[#172033] font-mono tabular-nums">
                  {selectedSystem.itPowerKw}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="block text-[11px] text-slate-500">시스템 TDP</span>
                <span className="font-semibold text-[#172033] leading-snug tabular-nums">
                  {selectedSystem.systemTdp}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">권장 냉각 방식</span>
                <span className="font-semibold text-[#172033] leading-snug">
                  {selectedSystem.coolingType}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
