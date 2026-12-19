import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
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
  const [downloadNotice, setDownloadNotice] = useState(false);
  const [showAdditionalPanel, setShowAdditionalPanel] = useState(false);

  const handleDownloadReport = () => {
    setDownloadNotice(true);
    setTimeout(() => setDownloadNotice(false), 3000);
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

        {/* Download Toast Notification */}
        {downloadNotice && (
          <div className="fixed bottom-6 right-6 z-50 p-4 rounded-[12px] bg-[#172033] text-white border border-slate-700 shadow-xl flex items-center gap-3 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <p className="font-bold text-slate-100">보고서 내보내기 준비 완료</p>
              <p className="text-slate-400">
                [{primaryDocName.replace('.pdf', '')}_맞춤_비용_분석_보고서.pdf] 생성 완료
              </p>
            </div>
          </div>
        )}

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
        <CostForecastSection
          extractedForecast={analysisResult?.forecast25Data}
          uploadedDocs={uploadedDocs}
          be1Report={analysisResult?.be1Report}
          monthlyElectricity={analysisResult?.monthlyElectricity}
          syncKey={`${activeHistoryId ?? 'none'}-${analysisResult?.generatedAt ?? ''}`}
        />

        {/* Notice of Strict Data Integrity Policy */}
        <DataIntegrityNotice />
      </div>
    </div>
  );
};
