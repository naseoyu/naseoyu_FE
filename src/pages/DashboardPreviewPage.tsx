import React, { useState } from 'react';
import { formatWon } from '../services/clientAnalysis';
import {
  UploadedDataCenterDoc,
  CustomAnalysisResult,
  AnalysisTimeframe,
  AnalysisFocusArea,
  AidcProjectSpecs,
  AnalysisHistoryEntry,
  AdditionalAnalysisPayload,
} from '../types';
import { AdditionalAnalysisPanel } from '../components/cost/AdditionalAnalysisPanel';
import { AnalysisHistoryPanel } from '../components/cost/AnalysisHistoryPanel';
import { CostForecastSection } from '../components/cost/CostForecastSection';
import { ReportBlocks } from '../components/be1/ReportBlocks';
import { DashboardTopBar } from '../components/dashboard/DashboardTopBar';
import { AidcSpecsSummaryCard } from '../components/dashboard/AidcSpecsSummaryCard';
import { AnalysisResultSummary } from '../components/dashboard/AnalysisResultSummary';
import { DataIntegrityNotice } from '../components/dashboard/DataIntegrityNotice';

interface DashboardPreviewPageProps {
  uploadedDocs: UploadedDataCenterDoc[];
  analysisTitle?: string;
  analysisRequest: string;
  requestMemo?: string;
  timeframe: AnalysisTimeframe;
  focusArea: AnalysisFocusArea;
  aidcSpecs: AidcProjectSpecs;
  analysisResult: CustomAnalysisResult | null;
  analysisHistory: AnalysisHistoryEntry[];
  activeHistoryId: string | null;
  onSelectHistoryEntry: (entryId: string) => void;
  onDeleteHistoryEntry: (entryId: string) => void;
  onStartAdditionalAnalysis: (payload: AdditionalAnalysisPayload) => void;
  onNewAnalysis: () => void;
  onEditRequest: () => void;
}

const TIMEFRAME_LABELS: Record<AnalysisTimeframe, string> = {
  all: '전체 기간',
  '1y': '1년치 기준',
  '3y': '3년치 집중',
  '5y': '5년 장기',
};

const FOCUS_LABELS: Record<AnalysisFocusArea, string> = {
  all: '25대 항목 전체',
  power: '전력료·냉각 중점',
  depreciation: '자산 감가상각 중점',
  opex_only: '실질 OPEX 중심',
  maintenance: '수선유지·외주 중점',
};

export const DashboardPreviewPage: React.FC<DashboardPreviewPageProps> = ({
  uploadedDocs,
  analysisTitle: _analysisTitle = '',
  analysisRequest: _analysisRequest,
  requestMemo: _requestMemo = '',
  timeframe,
  focusArea,
  aidcSpecs,
  analysisResult,
  analysisHistory,
  activeHistoryId,
  onSelectHistoryEntry,
  onDeleteHistoryEntry,
  onStartAdditionalAnalysis,
  onNewAnalysis,
  onEditRequest,
}) => {

  const [showAdditionalPanel, setShowAdditionalPanel] = useState(false);

  const handleDownloadReport = () => {
    const report = analysisResult?.be1Report;
    if (!report) return;
    const content = [report.title, analysisResult.executiveSummary, ...report.blocks.map(b => b.text)].join('\n\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF', content], {type:'text/plain;charset=utf-8'}));
    link.download = 'AIDC-' + report.analysisId + '.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  const scrollToHistory = () => {
    const el = document.getElementById('analysis-history-section');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activeEntry = analysisHistory.find((h) => h.id === activeHistoryId);
  const activeSeqLabel = activeEntry
    ? String(activeEntry.sequenceNumber).padStart(3, '0')
    : null;
  const nextSequenceNumber =
    analysisHistory.length > 0
      ? Math.max(...analysisHistory.map((e) => e.sequenceNumber)) + 1
      : 1;

  const primaryDocName = uploadedDocs[0]?.name || 'DataCenter_Cost_Report.pdf';
  const appliedScope =
    analysisResult?.appliedScopeLabel ||
    `${TIMEFRAME_LABELS[timeframe]} · ${FOCUS_LABELS[focusArea]}`;

  return (
    <div className="w-full min-h-full bg-slate-50 py-10 px-6 lg:px-10">
      <div className="max-w-[1280px] mx-auto">
        {/* Top Control Bar */}
        <DashboardTopBar
          activeSeqLabel={activeSeqLabel}
          uploadedDocs={uploadedDocs}
          appliedScope={appliedScope}
          showAdditionalPanel={showAdditionalPanel}
          historyCount={analysisHistory.length}
          onToggleAdditionalPanel={() => setShowAdditionalPanel((v) => !v)}
          onScrollToHistory={scrollToHistory}
          onDownloadReport={handleDownloadReport}
          onEditRequest={onEditRequest}
          onNewAnalysis={onNewAnalysis}
        />

        {/* Inline Additional Document Upload & Re-Analysis Panel */}
        {showAdditionalPanel && (
          <AdditionalAnalysisPanel
            existingDocs={uploadedDocs}
            nextSequenceNumber={nextSequenceNumber}
            onCancel={() => setShowAdditionalPanel(false)}
            onSubmit={(payload) => {
              setShowAdditionalPanel(false);
              onStartAdditionalAnalysis(payload);
            }}
          />
        )}

        {/* Analysis History & Comparison Section (001, 002...) */}
        <AnalysisHistoryPanel
          history={analysisHistory}
          activeHistoryId={activeHistoryId}
          onSelectEntry={onSelectHistoryEntry}
          onDeleteEntry={onDeleteHistoryEntry}
        />

        {/* AIDC Specs Summary (shown only when specs are entered) */}
        <AidcSpecsSummaryCard aidcSpecs={aidcSpecs} />

        {/* 분석 결과 요약 (BE1 Agent 결과) */}
        <AnalysisResultSummary analysisResult={analysisResult} />

        {/* [BE1 연동] Agent 자연어 리포트 (실제 값 / 승인 추정값 구분) */}
        {analysisResult?.be1Report && (
          <div className="card-enterprise p-6 sm:p-8 mb-8 bg-white">
            <h3 className="text-base font-bold text-[#172033] mb-4">{analysisResult.be1Report.title}</h3>
            <ReportBlocks blocks={analysisResult.be1Report.blocks} />
          </div>
        )}

        {/* 25-Item & 12-Item Annual Cost Forecast Tables & Bar Charts (Won / Eok) */}
        {analysisResult?.be1Report?.costs ? (
          <OperatorCosts costs={analysisResult.be1Report.costs} />
        ) : analysisResult?.forecast25Data?.hasExtractedForecast ? <CostForecastSection
          extractedForecast={analysisResult?.forecast25Data}
          uploadedDocs={uploadedDocs}
          be1Report={analysisResult?.be1Report}
          monthlyElectricity={analysisResult?.monthlyElectricity}
          syncKey={`${activeHistoryId ?? 'none'}-${analysisResult?.generatedAt ?? ''}`}
        /> : <p className="mb-6">저장된 결과에 비용 상세표가 없습니다. 요약과 보고서를 확인하세요.</p>}

        {/* Notice of Strict Data Integrity Policy */}
        <DataIntegrityNotice />
      </div>
    </div>
  );
};

type Costs = NonNullable<NonNullable<CustomAnalysisResult['be1Report']>['costs']>;
const missing: Record<string,string> = {
  excluded_estimate: '제외', missing_unavailable: '미입력', not_applicable: '해당 없음',
};

function OperatorCosts({ costs }: { costs: Costs }) {
  const max = Math.max(1, ...costs.periods.map(p => p.total));
  return <section className="card-enterprise bg-white p-5 sm:p-7 mb-8">
    <h2 className="text-lg font-bold">기간별 비용 분석</h2>
    <p className="text-sm my-3 text-slate-600">업로드 입력값과 승인한 추정값만 합산했습니다. 공란은 0원으로 처리하지 않습니다.</p>
    <div className="grid sm:grid-cols-3 gap-3 mb-4">
      {(['actual', 'approved_estimate', 'total'] as const).map((key,i) =>
        <div className="bg-slate-50 rounded-xl p-4" key={key}>
          <p className="text-sm text-slate-600">{['입력 금액', '승인 추정액', '분석 기간 합계'][i]}</p>
          <strong className="text-lg">{formatWon(costs.periods.reduce((sum,p) => sum+p[key],0))}</strong>
        </div>)}
    </div>
    {costs.scopeTotals && <section className="p-4 bg-blue-50 rounded-xl mb-5">
      <h3 className="font-semibold">비용 범위별 구성</h3>
      <dl className="grid sm:grid-cols-3 gap-3 my-3">
        {Object.entries(costs.scopeTotals).map(([label, amount]) =>
          <div key={label}><dt className="text-sm text-slate-600">{label}</dt><dd className="font-semibold">{formatWon(amount)}</dd></div>)}
      </dl>
      <p className="text-xs text-slate-600">위 금액은 분석 기간 합계에 이미 포함되어 있습니다. 센터 전체 입력액에 GPU 배분율을 다시 적용하지 않습니다.</p>
    </section>}
    <div className="flex gap-5 mb-4 text-sm"><span className="text-blue-700">■ 입력 금액</span><span className="text-teal-700">■ 승인 추정액</span></div>
    {costs.periods.map(p => <div key={p.period} className="grid sm:grid-cols-[8rem_1fr_11rem] items-center gap-2 py-2 text-sm">
      <span>{p.period}</span>
      <div className="flex rounded overflow-hidden h-4 bg-slate-100">
        <div className="bg-blue-600" style={{width: (100*p.actual/max)+'%'}} title={formatWon(p.actual)}/>
        <div className="bg-teal-500" style={{width: (100*p.approved_estimate/max)+'%'}} title={formatWon(p.approved_estimate)}/>
      </div>
      <strong className="sm:text-right">{p.included_items ? formatWon(p.total) : '집계 없음'}</strong>
    </div>)}
    <div className="overflow-auto max-h-[32rem] mt-6">
      <table className="w-full text-sm whitespace-nowrap text-right tabular-nums">
        <caption className="text-left font-bold py-3">비용 항목별 상세 내역 · 원</caption>
        <thead className="sticky top-0 bg-slate-100"><tr><th className="p-3 text-left">항목</th>
          {costs.periods.map(p => <th className="p-3" key={p.period}>{p.period}</th>)}</tr></thead>
        <tbody>{costs.items.map(item => <tr className="border-b hover:bg-slate-50" key={item.item_number}>
          <th className="p-3 text-left font-medium">{item.label}</th>
          {item.cells.map(c => <td key={c.period} className="p-3">
            {c.value == null ? <span className="text-slate-500">{missing[c.origin] || '—'}</span> :
              c.origin === 'approved_estimate' ? <span className="text-teal-700">추정 {Math.round(c.value).toLocaleString('ko-KR')}</span> :
              <span className="text-blue-700">{Math.round(c.value).toLocaleString('ko-KR')}</span>}
          </td>)}
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}
