import React, { useState } from 'react';
import { CORE_COST_ITEMS } from '../../data/costTaxonomyData';
import { CostClassification } from '../../types';
import { Info } from 'lucide-react';

interface CostCategoryTaxonomyProps {
  compact?: boolean;
  highlightedItemNumbers?: number[];
  itemInsights?: Array<{
    itemNumber: number;
    focusNote: string;
    priority: string;
  }>;
}

export const CostCategoryTaxonomy: React.FC<CostCategoryTaxonomyProps> = ({
  highlightedItemNumbers = [],
  itemInsights = [],
}) => {
  const hasHighlights = highlightedItemNumbers.length > 0;
  const [activeTab, setActiveTab] = useState<
    | 'all'
    | 'focused'
    | 'depreciation'
    | 'maintenance'
    | 'outsourcing'
    | 'fees'
    | 'infrastructure'
    | 'other'
  >(hasHighlights ? 'focused' : 'all');

  const getClassificationText = (classification: CostClassification) => {
    switch (classification) {
      case 'fixed':
        return '고정비';
      case 'usage_based':
        return '사용량 연동 비용';
      case 'depreciation':
        return '감가상각비';
      case 'maintenance':
        return '수선유지비';
      case 'conditional':
        return '조건부 입력 비용';
    }
  };

  const depreciationCount = CORE_COST_ITEMS.filter(
    (item) => item.category === '감가상각비'
  ).length;
  const maintenanceCount = CORE_COST_ITEMS.filter(
    (item) => item.category === '수선유지비'
  ).length;
  const outsourcingCount = CORE_COST_ITEMS.filter(
    (item) => item.category === '외주용역비'
  ).length;
  const feesCount = CORE_COST_ITEMS.filter(
    (item) => item.category === '지급수수료'
  ).length;
  const infrastructureCount = CORE_COST_ITEMS.filter(
    (item) => item.category === '인프라 및 동력' || item.category === '수도광열비'
  ).length;
  const otherCount =
    CORE_COST_ITEMS.length -
    (depreciationCount + maintenanceCount + outsourcingCount + feesCount + infrastructureCount);

  const filteredCoreItems = CORE_COST_ITEMS.filter((item) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'focused')
      return highlightedItemNumbers.includes(item.itemNumber);
    if (activeTab === 'depreciation') return item.category === '감가상각비';
    if (activeTab === 'maintenance') return item.category === '수선유지비';
    if (activeTab === 'outsourcing') return item.category === '외주용역비';
    if (activeTab === 'fees') return item.category === '지급수수료';
    if (activeTab === 'infrastructure')
      return item.category === '인프라 및 동력' || item.category === '수도광열비';
    if (activeTab === 'other')
      return (
        item.category !== '감가상각비' &&
        item.category !== '수선유지비' &&
        item.category !== '외주용역비' &&
        item.category !== '지급수수료' &&
        item.category !== '인프라 및 동력' &&
        item.category !== '수도광열비'
      );
    return false;
  });

  const insightMap = new Map(
    itemInsights.map((ins) => [ins.itemNumber, ins])
  );

  return (
    <div className="w-full">
      {/* Policy Callout Banner */}
      <div className="mb-6 p-4 rounded-[12px] bg-blue-50/60 border border-blue-200 text-xs text-[#172033] flex items-start gap-3">
        <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="text-[#172033] font-bold">비용 산정 데이터 무결성 원칙:</strong>
          <span className="text-slate-600 ml-1">
            25대 핵심 비용 항목별로 감가상각비, 수선유지비, 외주용역비, 지급수수료 등 주요 대분류 카테고리를 독립 분리하여 정밀한 재무 분석을 보장합니다.
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-1">
        {hasHighlights && (
          <button
            type="button"
            onClick={() => setActiveTab('focused')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
              activeTab === 'focused'
                ? 'bg-[#2563EB] text-white'
                : 'bg-white text-[#2563EB] border border-blue-200 hover:bg-blue-50'
            }`}
          >
            요청 중점 항목 ({highlightedItemNumbers.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'all'
              ? 'bg-[#172033] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          전체 25대 항목 ({CORE_COST_ITEMS.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('depreciation')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'depreciation'
              ? 'bg-[#172033] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          감가상각비 ({depreciationCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('maintenance')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'maintenance'
              ? 'bg-[#172033] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          수선유지비 ({maintenanceCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('outsourcing')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'outsourcing'
              ? 'bg-[#172033] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          외주용역비 ({outsourcingCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('fees')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'fees'
              ? 'bg-[#172033] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          지급수수료 ({feesCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('infrastructure')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'infrastructure'
              ? 'bg-[#172033] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          인프라·수도광열비 ({infrastructureCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('other')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'other'
              ? 'bg-[#172033] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          인건비·소모품·기타 ({otherCount})
        </button>
      </div>

      {/* 25 Core Items Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {filteredCoreItems.map((item) => {
          const isHighlighted = highlightedItemNumbers.includes(item.itemNumber);
          const insight = insightMap.get(item.itemNumber);

          return (
            <div
              key={item.id}
              className={`rounded-[12px] p-5 transition-colors border flex flex-col justify-between ${
                isHighlighted
                  ? 'bg-white border-[#2563EB] ring-1 ring-blue-100'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-xs font-bold text-slate-400 tabular-nums">
                      {String(item.itemNumber).padStart(2, '0')}
                    </span>
                    <h4 className="text-sm font-bold text-[#172033] truncate">
                      {item.name}
                    </h4>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 shrink-0 whitespace-nowrap">
                    {getClassificationText(item.classification)}
                    {isHighlighted && (
                      <span className="text-[#2563EB] ml-1.5">· 요청 중점</span>
                    )}
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed mb-3">
                  {item.description}
                </p>

                {insight && (
                  <div className="mb-3 p-3 rounded-[8px] bg-blue-50/70 border border-blue-200 text-xs text-[#172033] leading-relaxed">
                    <span className="font-semibold text-[#2563EB] mr-1">
                      맞춤 분석 포인트:
                    </span>
                    <span>{insight.focusNote}</span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                <span>분류 영역</span>
                <span className="font-medium text-slate-700">{item.category}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
