import React, { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  ForecastCostRow,
  ForecastPeriodKey,
  ForecastPeriodMeta,
  ForecastUnitMode,
} from '../../types';
import {
  formatEok,
  formatWon,
} from '../../data/costForecastData';

interface ForecastBarChartCardProps {
  badgeText: string;
  title: string;
  unitMode: ForecastUnitMode;
  periods: ForecastPeriodMeta[];
  rows: ForecastCostRow[];
  totalsRow: ForecastCostRow;
  yAxisUnit?: number;
  axisUnitLabel?: string;
}

export const ForecastBarChartCard: React.FC<ForecastBarChartCardProps> = ({
  badgeText,
  title,
  unitMode,
  periods,
  rows,
  totalsRow,
  yAxisUnit = 20_000_000_000,
  axisUnitLabel,
}) => {
  const [hoveredPeriodKey, setHoveredPeriodKey] = useState<ForecastPeriodKey | null>(
    null
  );

  const formatMetricValue = (val: number): string => {
    if (!val) return '-';
    return unitMode === 'won' ? `${formatWon(val)} 원` : `${formatEok(val, false)} 억 원`;
  };

  const formatAxisValue = (val: number): string => {
    if (val === 0) return '0';
    if (unitMode === 'eok') {
      const eok = val / 100_000_000;
      const formatted =
        Number.isInteger(eok) || eok >= 100
          ? Math.round(eok).toLocaleString('ko-KR')
          : eok.toFixed(1);
      return `${formatted}억`;
    }
    if (val >= 1_000_000_000) {
      return `${(val / 1_000_000_000).toFixed(1)}B`;
    }
    if (val >= 1_000_000) {
      return `${Math.round(val / 1_000_000).toLocaleString('ko-KR')}M`;
    }
    return val.toLocaleString('ko-KR');
  };

  const rawMaxPeriodTotal = Math.max(
    0,
    ...periods.map((p) => totalsRow.values[p.key] ?? 0)
  );
  const safeAxisUnit = yAxisUnit > 0 ? yAxisUnit : 20_000_000_000;
  const stepCount =
    rawMaxPeriodTotal > 0
      ? Math.max(1, Math.ceil(rawMaxPeriodTotal / safeAxisUnit))
      : 1;
  const maxPeriodTotal = stepCount * safeAxisUnit;
  const yAxisTicks = Array.from({ length: stepCount + 1 }, (_, idx) => {
    const val = (stepCount - idx) * safeAxisUnit;
    const bottomPct = (val / maxPeriodTotal) * 100;
    return { val, bottomPct };
  });

  const hoveredPeriod =
    hoveredPeriodKey !== null
      ? periods.find((p) => p.key === hoveredPeriodKey) ?? null
      : null;

  // Top contributors for stacked bar legend (top 6 non-zero items + 기타)
  const rankedNonZero = [...rows]
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total);
  const topSeries = rankedNonZero.slice(0, 6);
  const topSet = new Set(topSeries.map((s) => s.itemNumber));
  const hasOtherSeries = rankedNonZero.length > 6;

  return (
    <div className="card-enterprise bg-white overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-0.5">
            <span className="font-semibold text-[#2563EB]">{badgeText}</span>
            <span aria-hidden="true">·</span>
            <span>막대그래프 시각화</span>
            {axisUnitLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-600">{axisUnitLabel}</span>
              </>
            )}
          </div>
          <h3 className="text-sm sm:text-base font-bold text-[#172033] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#2563EB] shrink-0" />
            <span>{title}</span>
          </h3>
        </div>
      </div>

      {/* Chart Canvas: Vertical Stacked Bar Chart by Year (Y-1년차 ~ Y+4년) */}
      <div className="p-5 sm:p-6">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100 text-xs">
            <div className="text-slate-600">
              연차별 총 운영 비용 추이 (상위 주요 항목 + 기타 누적)
            </div>
              {hoveredPeriod ? (
                <div className="font-mono text-[#2563EB] tabular-nums">
                  {hoveredPeriod.label} ({hoveredPeriod.months}개월):{' '}
                  <strong>
                    {formatMetricValue(totalsRow.values[hoveredPeriod.key])}
                  </strong>
                </div>
              ) : (
                <span className="text-[11px] text-slate-400">
                  연차 막대에 마우스를 올리면 해당 연도 총액이 표시됩니다
                </span>
              )}
            </div>

            {/* Chart Area */}
            <div className="relative pt-8 pb-2">
              <div className="flex gap-3">
                {/* Y-axis labels */}
                <div className="w-16 shrink-0 relative h-64 pr-2 font-mono text-[11px] text-slate-400 tabular-nums select-none">
                  {yAxisTicks.map((tick) => (
                    <span
                      key={tick.val}
                      className="absolute right-2 translate-y-1/2 leading-none"
                      style={{ bottom: `${tick.bottomPct}%` }}
                    >
                      {formatAxisValue(tick.val)}
                    </span>
                  ))}
                </div>

                {/* Plot Grid + 6 Columns */}
                <div className="flex-1 relative h-64 border-l border-b border-slate-200">
                  {/* Horizontal gridlines */}
                  {yAxisTicks.map((tick) => (
                    <div
                      key={tick.val}
                      className="absolute inset-x-0 border-t border-slate-100 pointer-events-none"
                      style={{ bottom: `${tick.bottomPct}%` }}
                    />
                  ))}

                  <div className="relative z-10 h-full grid grid-cols-6 gap-3 sm:gap-5 px-2 sm:px-6 items-end">
                    {periods.map((p) => {
                      const periodTotal = totalsRow.values[p.key] ?? 0;
                      const heightPct =
                        maxPeriodTotal > 0 ? (periodTotal / maxPeriodTotal) * 100 : 0;
                      const isHovered = hoveredPeriodKey === p.key;

                      const otherSum = rows
                        .filter((r) => !topSet.has(r.itemNumber))
                        .reduce((acc, r) => acc + (r.values[p.key] ?? 0), 0);

                      return (
                        <div
                          key={p.key}
                          onMouseEnter={() => setHoveredPeriodKey(p.key)}
                          onMouseLeave={() => setHoveredPeriodKey(null)}
                          className="h-full flex flex-col justify-end items-center group cursor-pointer"
                        >
                          {/* Total Value Label above bar */}
                          <div className="mb-1.5 text-[10px] sm:text-[11px] font-mono font-bold text-[#172033] tabular-nums whitespace-nowrap">
                            {unitMode === 'won'
                              ? formatAxisValue(periodTotal)
                              : `${formatEok(periodTotal)}억`}
                          </div>

                          {/* Stacked Bar */}
                          <div
                            className={`w-full max-w-[56px] rounded-t-[6px] overflow-hidden flex flex-col-reverse transition-opacity ${
                              hoveredPeriodKey && !isHovered
                                ? 'opacity-65'
                                : 'opacity-100'
                            }`}
                            style={{
                              height: `${Math.max(periodTotal > 0 ? 2 : 0, heightPct)}%`,
                            }}
                          >
                            {topSeries.map((s) => {
                              const segVal = s.values[p.key] ?? 0;
                              if (segVal <= 0 || periodTotal <= 0) return null;
                              const segPct = (segVal / periodTotal) * 100;
                              return (
                                <div
                                  key={s.itemNumber}
                                  title={`${s.name}: ${formatMetricValue(segVal)}`}
                                  style={{
                                    height: `${segPct}%`,
                                    backgroundColor: s.color,
                                  }}
                                />
                              );
                            })}
                            {hasOtherSeries && otherSum > 0 && periodTotal > 0 && (
                              <div
                                title={`기타 항목 합계: ${formatMetricValue(otherSum)}`}
                                style={{
                                  height: `${(otherSum / periodTotal) * 100}%`,
                                  backgroundColor: '#94A3B8',
                                }}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* X-axis labels */}
              <div className="flex gap-3 mt-2">
                <div className="w-16 shrink-0" />
                <div className="flex-1 grid grid-cols-6 gap-3 sm:gap-5 px-2 sm:px-6 text-center">
                  {periods.map((p) => (
                    <div key={p.key} className="min-w-0">
                      <div className="text-xs font-bold text-[#172033] truncate">
                        {p.label}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                        {p.months}개월
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Legend */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-600">
              {topSeries.map((s) => (
                <div key={s.itemNumber} className="flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <span>{s.name}</span>
                </div>
              ))}
              {hasOtherSeries && (
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-slate-400 shrink-0" />
                  <span>기타 ({rankedNonZero.length - 6}개 항목)</span>
                </div>
              )}
          </div>
        </div>
      </div>
    </div>
  );
};
