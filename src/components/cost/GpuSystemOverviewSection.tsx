import React, { useState } from 'react';
import { Cpu, Network, HardDrive, Box, Zap, Table2, LayoutGrid } from 'lucide-react';
import {
  GPU_SYSTEM_CATALOG,
  type GpuSystemSpecCatalogItem,
} from '../../data/gpuSystemSpecsData';

type LineupFilter = 'all' | 'NVIDIA DGX' | 'OEM HGX';
type ViewMode = 'detail' | 'table';

export const GpuSystemOverviewSection: React.FC = () => {
  const [lineupFilter, setLineupFilter] = useState<LineupFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('detail');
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
      {/* Filter Tabs & View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex flex-wrap items-center gap-2">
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

        <div className="inline-flex items-center p-1 rounded-[9px] bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => setViewMode('detail')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[7px] transition-colors cursor-pointer ${
              viewMode === 'detail'
                ? 'bg-white text-[#172033] shadow-2xs'
                : 'text-slate-600 hover:text-[#172033]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>상세 사양 카드</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[7px] transition-colors cursor-pointer ${
              viewMode === 'table'
                ? 'bg-white text-[#172033] shadow-2xs'
                : 'text-slate-600 hover:text-[#172033]'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>전체 사양 표</span>
          </button>
        </div>
      </div>

      {viewMode === 'detail' ? (
        /* Master-Detail Layout */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: 14 GPU Systems Selector List */}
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
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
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
                    <span className="text-[11px] font-mono font-semibold text-[#2563EB] shrink-0 tabular-nums">
                      {item.systemUnit}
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

          {/* Right: Selected GPU System Detailed Hardware Specifications (All 19 Green Table Columns) */}
          <div className="lg:col-span-7 card-enterprise p-6 bg-white space-y-5">
            {/* Header */}
            <div className="pb-4 border-b border-slate-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-[6px] bg-[#172033] text-white">
                    {selectedSystem.lineup}
                  </span>
                  <span className="px-2.5 py-0.5 text-[11px] font-semibold rounded-[6px] bg-slate-100 text-[#172033] border border-slate-200">
                    Generation: {selectedSystem.generation}
                  </span>
                  <span className="px-2.5 py-0.5 text-[11px] font-mono font-semibold rounded-[6px] bg-blue-50 text-[#2563EB] border border-blue-200 tabular-nums">
                    시스템 단위: {selectedSystem.systemUnit}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  {selectedSystem.id}
                </span>
              </div>
              <h3 className="text-xl font-bold text-[#172033]">
                {selectedSystem.lineup} {selectedSystem.generation}
              </h3>
              <div className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-700 mr-1.5">Specification:</span>
                <span>{selectedSystem.specification}</span>
              </div>
            </div>

            {/* 1. Compute, VRAM & CPU */}
            <div className="p-4 rounded-[10px] bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#172033]">
                <Cpu className="w-4 h-4 text-[#2563EB]" />
                <span>연산 구성 · 메모리 · CPU</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="block text-[11px] text-slate-500">GPU 개수와 구성 단위</span>
                  <span className="font-semibold text-[#172033] tabular-nums">
                    {selectedSystem.gpuConfigUnit}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">GPU당 VRAM 및 총 VRAM</span>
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
                <div>
                  <span className="block text-[11px] text-slate-500">GPU당 CPU코어, 시스템 RAM 비율</span>
                  <span className="font-semibold text-[#172033] leading-snug">
                    {selectedSystem.cpuRamRatio}
                  </span>
                </div>
              </div>
            </div>

            {/* 2. Interconnect & Bandwidth */}
            <div className="p-4 rounded-[10px] bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#172033]">
                <Zap className="w-4 h-4 text-[#2563EB]" />
                <span>GPU 간 연결 · 대역폭</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="sm:col-span-3">
                  <span className="block text-[11px] text-slate-500">GPU간 연결방식</span>
                  <span className="font-semibold text-[#172033]">
                    {selectedSystem.gpuInterconnect}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">HBM Bandwidth (GPU당)</span>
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

            {/* 3. Network & Storage Architecture */}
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
                  <span>스토리지 & 캐비닛 규격</span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">스토리지 구조</span>
                  <span className="font-semibold text-[#172033] leading-snug">
                    {selectedSystem.storageArchitecture}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <span className="block text-[11px] text-slate-500">Cabinet(W*H*D) [mm]</span>
                    <span className="font-semibold text-[#172033] tabular-nums leading-snug">
                      {selectedSystem.cabinetDimensions}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Cabinet Weight(kg)</span>
                    <span className="font-semibold text-[#172033] tabular-nums leading-snug">
                      {selectedSystem.cabinetWeight}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Thermal Design Power (TDP) */}
            <div className="p-4 rounded-[10px] bg-slate-50 border border-slate-200/80 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-[#172033]">
                <Box className="w-4 h-4 text-[#2563EB]" />
                <span>소비전력 (TDP) 기준</span>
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
                  <span className="block text-[11px] text-slate-500">시스템 TDP</span>
                  <span className="font-semibold text-[#172033] leading-snug tabular-nums">
                    {selectedSystem.systemTdp}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Full Specification Comparison Table (All 19 Green Table Columns) */
        <div className="card-enterprise bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[#172033]">
                  <th className="py-3 px-3.5 font-bold whitespace-nowrap sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                    라인업 / Generation
                  </th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">시스템단위</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">Specification</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">GPU 개수와 구성 단위</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">GPU당 VRAM 및 총 VRAM</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">GPU간 연결방식</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">CPU 개수</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">GPU당 CPU코어, 시스템 RAM 비율</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">HBM Bandwidth(GPU당)</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">NVLink(Scale-up)</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">외부 NW(Scale-out)</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">클러스터 Network</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">스토리지 구조</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">Cabinet(W*H*D) [mm]</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">Cabinet Weight(kg)</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">GPU TDP</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">CPU TDP</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">시스템 TDP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {filteredSystems.map((item) => (
                  <tr key={item.id} className="hover:bg-blue-50/40 align-top">
                    <td className="py-3 px-3.5 font-bold text-[#172033] whitespace-nowrap sticky left-0 bg-white z-10 border-r border-slate-200">
                      <div className="text-[10px] font-semibold text-[#2563EB]">
                        {item.lineup}
                      </div>
                      <div>{item.generation}</div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-semibold text-[#172033]">
                      {item.systemUnit}
                    </td>
                    <td className="py-3 px-3 min-w-[220px] text-slate-700 leading-snug">
                      {item.specification}
                    </td>
                    <td className="py-3 px-3 min-w-[160px] text-slate-700 leading-snug">
                      {item.gpuConfigUnit}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-medium text-[#172033]">
                      {item.vramSpec}
                    </td>
                    <td className="py-3 px-3 min-w-[190px] text-slate-700 leading-snug">
                      {item.gpuInterconnect}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-slate-700">
                      {item.cpuCount}
                    </td>
                    <td className="py-3 px-3 min-w-[200px] text-slate-700 leading-snug">
                      {item.cpuRamRatio}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-mono text-[#172033]">
                      {item.hbmBandwidth}
                    </td>
                    <td className="py-3 px-3 min-w-[180px] text-slate-700 leading-snug">
                      {item.nvlinkScaleUp}
                    </td>
                    <td className="py-3 px-3 min-w-[200px] text-slate-700 leading-snug">
                      {item.externalNetwork}
                    </td>
                    <td className="py-3 px-3 min-w-[180px] text-slate-700 leading-snug">
                      {item.clusterNetwork}
                    </td>
                    <td className="py-3 px-3 min-w-[200px] text-slate-700 leading-snug">
                      {item.storageArchitecture}
                    </td>
                    <td className="py-3 px-3 min-w-[170px] text-slate-700 leading-snug">
                      {item.cabinetDimensions}
                    </td>
                    <td className="py-3 px-3 min-w-[160px] text-slate-700 leading-snug">
                      {item.cabinetWeight}
                    </td>
                    <td className="py-3 px-3 min-w-[130px] text-slate-700 leading-snug">
                      {item.gpuTdp}
                    </td>
                    <td className="py-3 px-3 min-w-[160px] text-slate-700 leading-snug">
                      {item.cpuTdp}
                    </td>
                    <td className="py-3 px-3 min-w-[220px] text-slate-700 leading-snug">
                      {item.systemTdp}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
