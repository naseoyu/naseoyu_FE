import { requestTenantQuote, listQuotes, saveQuote, listVirtualCenters, type VirtualCenter, type QuoteHistory, type QuoteResult } from '../services/clientAnalysis';
import { TENANT_UI_PREVIEW } from '../services/mockTenant';
import React, { useState, useRef } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';
import {
  UploadedDataCenterDoc,
  PresetSampleDoc,
  AnalysisTimeframe,
  AnalysisFocusArea,
  AidcProjectSpecs,
  AidcGpuSystemEntry,
  AnalysisHistoryEntry,
  PromptChatMessage,
  UserAccountType,
} from '../types';
import type { Be1AnalysisRunState, Be1IntakeCheckState } from '../services/clientAnalysis';
import {
  calculateUsageEndDate,
  getSelectedDurationYears,
  parseDurationToMonths,
  parseUploadedFiles,
} from '../utils/uploadHelpers';
import { DocumentUploadSection } from '../components/upload/DocumentUploadSection';
import { GPU_SYSTEM_SPECS } from '../components/upload/GpuSystemSelectorField';
import { resolveStoragePerGpuRequirement } from '../data/gpuSystemSpecsData';
import { VirtualCenterSelector } from '../components/upload/VirtualCenterSelector';
import { AidcSpecsFormSection } from '../components/upload/AidcSpecsFormSection';
import { AnalysisRequestSection } from '../components/upload/AnalysisRequestSection';
import { UploadSecurityNotice } from '../components/upload/UploadSecurityNotice';

interface UploadPageProps {
  firebaseUid: string | null;
  accountType?: UserAccountType | null;
  uploadedDocs: UploadedDataCenterDoc[];
  analysisTitle: string;
  analysisRequest: string;
  requestMemo: string;
  timeframe: AnalysisTimeframe;
  focusArea: AnalysisFocusArea;
  aidcSpecs: AidcProjectSpecs;
  chatMessages: PromptChatMessage[];
  be1IntakeState: Be1IntakeCheckState;
  be1AnalysisState: Be1AnalysisRunState;
  hasBackendResult?: boolean;
  isIntakeStale: boolean;
  onCheckIntake: () => void;
  onAddDocs: (docs: UploadedDataCenterDoc[]) => void;
  onRemoveDoc: (docId: string) => void;
  onUpdateDocTitle: (docId: string, newTitle: string, isCustomTitle?: boolean) => void;
  onClearDocs: () => void;
  onChangeAnalysisTitle: (value: string) => void;
  onChangeAnalysisRequest: (value: string) => void;
  onChangeRequestMemo: (value: string) => void;
  onChangeTimeframe: (value: AnalysisTimeframe) => void;
  onChangeFocusArea: (value: AnalysisFocusArea) => void;
  onChangeAidcSpecs: (specs: AidcProjectSpecs) => void;
  onStartAnalysis: () => void;
  onTenantQuoteCompleted: (quote: QuoteResult, warning?: string) => void;
  onBackToLanding: () => void;
  analysisHistory?: AnalysisHistoryEntry[];
  onSelectHistoryEntry?: (entryId: string) => void;
}

export const UploadPage: React.FC<UploadPageProps> = ({
  firebaseUid,
  accountType = null,
  uploadedDocs,
  analysisTitle: _analysisTitle,
  analysisRequest,
  requestMemo,
  timeframe: _timeframe,
  focusArea: _focusArea,
  aidcSpecs,
  chatMessages: _chatMessages,
  be1IntakeState,
  be1AnalysisState,
  hasBackendResult = false,
  isIntakeStale,
  onCheckIntake,
  onAddDocs,
  onRemoveDoc,
  onUpdateDocTitle,
  onClearDocs,
  onChangeAnalysisTitle: _onChangeAnalysisTitle,
  onChangeAnalysisRequest,
  onChangeRequestMemo,
  onChangeTimeframe: _onChangeTimeframe,
  onChangeFocusArea: _onChangeFocusArea,
  onChangeAidcSpecs,
  onStartAnalysis,
  onTenantQuoteCompleted,
  onBackToLanding,
  analysisHistory = [],
  onSelectHistoryEntry,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [_isReadingLocalFiles, setIsReadingLocalFiles] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingDocTitle, setPendingDocTitle] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updateSpec = <K extends keyof AidcProjectSpecs>(
    key: K,
    value: AidcProjectSpecs[K]
  ) => {
    const nextSpecs: AidcProjectSpecs = { ...aidcSpecs, [key]: value };
    if (key === 'commencementDate' || key === 'usageDuration') {
      nextSpecs.usageEndDate =
        calculateUsageEndDate(nextSpecs.commencementDate, nextSpecs.usageDuration) ?? '';
    }
    onChangeAidcSpecs(nextSpecs);
  };

  const isOperator = accountType === 'operator';
  const isTenant = accountType === 'tenant';
  const [centers, setCenters] = useState<VirtualCenter[]>([]);
  const [centersLoading, setCentersLoading] = useState(false);
  const [centersError, setCentersError] = useState('');
  const [centerRetry, setCenterRetry] = useState(0);
  React.useEffect(() => {
    if (!isTenant) return;
    const controller = new AbortController();
    setCentersLoading(true);
    setCentersError('');
    listVirtualCenters(controller.signal).then(items => {
      if (!controller.signal.aborted) setCenters(items);
    }).catch(error => {
      if (!controller.signal.aborted) {
        setCenters([]);
        setCentersError(error instanceof Error ? error.message : '센터 목록을 불러오지 못했습니다.');
      }
    }).finally(() => {
      if (!controller.signal.aborted) setCentersLoading(false);
    });
    return () => controller.abort();
  }, [isTenant, centerRetry]);
  const selectedCenter = isTenant ? centers.find(center => center.id === aidcSpecs.dataCenterId) : undefined;
  const selectCenter = (center: VirtualCenter) => {
    if (aidcSpecs.dataCenterId === center.id) return;
    // 센터를 바꾸면 호환되지 않는 GPU와 기존 견적을 초기화한다.
    onChangeAidcSpecs({
      ...aidcSpecs, dataCenterId: center.id, gpuSystemType: '', gpuConfig: '', gpuCoolingType: '',
      gpuCount: '', storagePerGpuRequirement: '',
      gpuSystems: [{ id: 'gpu-sys-1', gpuSystemType: '', gpuCount: '' }],
    });
  };
  const rawGpuSystemEntries: AidcGpuSystemEntry[] =
    aidcSpecs.gpuSystems && aidcSpecs.gpuSystems.length > 0
      ? aidcSpecs.gpuSystems
      : [
          {
            id: 'gpu-sys-1',
            gpuSystemType: aidcSpecs.gpuSystemType || '',
            gpuConfig: aidcSpecs.gpuConfig || '',
            gpuCoolingType: aidcSpecs.gpuCoolingType || '',
            gpuCount: aidcSpecs.gpuCount || '',
          },
        ];
  const gpuSystemEntries: AidcGpuSystemEntry[] = isOperator
    ? rawGpuSystemEntries
    : rawGpuSystemEntries.slice(0, 1);

  const syncGpuSystems = (nextEntries: AidcGpuSystemEntry[]) => {
    const boundedEntries = isOperator ? nextEntries : nextEntries.slice(0, 1);
    const primary =
      boundedEntries.find((entry) => entry.gpuSystemType || entry.gpuCount) ??
      boundedEntries[0];
    const primaryGpuType = primary?.gpuSystemType ?? '';
    onChangeAidcSpecs({
      ...aidcSpecs,
      gpuSystems: boundedEntries,
      gpuSystemType: primaryGpuType,
      gpuConfig: primary?.gpuConfig ?? '',
      gpuCoolingType: primary?.gpuCoolingType ?? '',
      gpuCount: primary?.gpuCount ?? '',
      storagePerGpuRequirement: resolveStoragePerGpuRequirement(
        primaryGpuType,
        aidcSpecs.storageCapacity
      ),
    });
  };

  const handleAddGpuSystem = () => {
    if (!isOperator) return;
    syncGpuSystems([...gpuSystemEntries, { id: crypto.randomUUID(), gpuSystemType: '', gpuCount: '' }]);
  };

  const handleRemoveGpuSystem = (entryId: string) => {
    if (gpuSystemEntries.length <= 1) return;
    syncGpuSystems(gpuSystemEntries.filter((entry) => entry.id !== entryId));
  };

  const handleUpdateGpuSystemType = (entryId: string, val: string) => {
    const spec = GPU_SYSTEM_SPECS[val];
    syncGpuSystems(
      gpuSystemEntries.map((entry) =>
        entry.id === entryId
          ? {
              ...entry,
              gpuSystemType: val,
              gpuConfig: spec?.gpuConfig ?? '',
              gpuCoolingType: spec?.coolingType ?? '',
            }
          : entry
      )
    );
  };

  const handleUpdateGpuSystemCount = (entryId: string, rawCount: string) => {
    const cleaned = /^[0-9]*$/.test(rawCount) ? rawCount : '';
    syncGpuSystems(
      gpuSystemEntries.map((entry) =>
        entry.id === entryId ? { ...entry, gpuCount: cleaned } : entry
      )
    );
  };

  const parsedDurationMonths = parseDurationToMonths(aidcSpecs.usageDuration);
  const isDurationOverLimit = parsedDurationMonths !== null && parsedDurationMonths > 60;
  const monthInputDisplay = parsedDurationMonths !== null ? String(parsedDurationMonths) : '';
  const usageEndDate = calculateUsageEndDate(
    aidcSpecs.commencementDate,
    aidcSpecs.usageDuration
  );
  const sliderYears = getSelectedDurationYears(aidcSpecs.usageDuration);

  const processFiles = async (fileList: FileList | File[]) => {
    setErrorMessage(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setIsReadingLocalFiles(true);
    try {
      const customTitleInput = pendingDocTitle.trim();
      const { validDocs, errors } = await parseUploadedFiles(
        files,
        uploadedDocs.length,
        customTitleInput
      );

      if (errors.length > 0) {
        setErrorMessage(errors.join(' '));
      }

      if (validDocs.length > 0) {
        onAddDocs(validDocs);
        if (customTitleInput) {
          setPendingDocTitle('');
        }
      }
    } finally {
      setIsReadingLocalFiles(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void processFiles(e.target.files);
    }
    // Reset input value so the same file can be re-added if deleted
    e.target.value = '';
  };

  const handleTogglePreset = (preset: PresetSampleDoc) => {
    setErrorMessage(null);
    const exists = uploadedDocs.some((d) => d.id === preset.id);
    if (exists) {
      onRemoveDoc(preset.id);
      return;
    }

    const customTitleInput = pendingDocTitle.trim();
    const doc: UploadedDataCenterDoc = {
      id: preset.id,
      name: customTitleInput || preset.label || preset.name,
      originalFileName: preset.name,
      isCustomTitle: Boolean(customTitleInput),
      sizeBytes: preset.fileSizeBytes,
      uploadedAt: new Date(),
      pageCount: preset.pageCount,
      sourceType: 'preset_sample',
      documentSummary: preset.summary,
    };
    onAddDocs([doc]);
    if (customTitleInput) {
      setPendingDocTitle('');
    }
  };

  const handleApplyExample = (example: string) => {
    if (!analysisRequest.trim()) {
      onChangeAnalysisRequest(example);
      return;
    }
    if (analysisRequest.includes(example)) {
      return;
    }
    onChangeAnalysisRequest(`${analysisRequest.trim()}\n- ${example}`);
  };

  const totalPages = uploadedDocs.reduce((sum, d) => sum + d.pageCount, 0);
  const totalBytes = uploadedDocs.reduce((sum, d) => sum + d.sizeBytes, 0);

  return (
    <div className="w-full min-h-full bg-slate-50 py-10 px-6 lg:px-10">
      <div className="max-w-[1160px] mx-auto">
        {/* Navigation Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <button
            type="button"
            onClick={onBackToLanding}
            className="flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#172033] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>시작 화면으로 돌아가기</span>
          </button>

          {!isTenant && <div className="flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
            <span className="font-bold text-[#2563EB]">1단계 서류 업로드</span>
            <span aria-hidden="true">/</span>
            <span className="text-slate-400">2단계 LLM 분석</span>
            <span aria-hidden="true">/</span>
            <span className="text-slate-400">3단계 비용 결과</span>
          </div>}
        </div>

        {/* Page Title & Guidance Copy */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172033] tracking-tight text-balance">
            {isTenant ? 'GPU·데이터센터 이용 요금 견적' : '분석할 데이터센터 서류와 요청 사항을 입력하세요'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            {isTenant ? '서류 없이 매월 1일 기준으로 이용 조건을 입력하세요.' : '여러 개의 PDF 자료를 함께 업로드하고 원하는 분석 기간·중점 비용 항목을 지정하면 AI가 조건에 맞춰 통합 분석합니다.'}
          </p>
        </div>

        {/* Error notification if invalid file */}
        {errorMessage && (
          <div className="mb-6 p-4 rounded-[12px] bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-3">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        {!isTenant && <>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.csv,.docx,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          multiple
          className="hidden"
          onChange={handleFileInput}
        />

        {/* Document Upload, Preset Samples & STEP 1 Inspection Card */}
        <DocumentUploadSection
          uploadedDocs={uploadedDocs}
          totalPages={totalPages}
          totalBytes={totalBytes}
          pendingDocTitle={pendingDocTitle}
          requestMemo={requestMemo}
          isDragging={isDragging}
          be1IntakeState={be1IntakeState}
          be1AnalysisState={be1AnalysisState}
          hasBackendResult={hasBackendResult}
          isIntakeStale={isIntakeStale}
          onChangePendingDocTitle={setPendingDocTitle}
          onChangeRequestMemo={onChangeRequestMemo}
          onOpenFilePicker={() => fileInputRef.current?.click()}
          onClearDocs={onClearDocs}
          onRemoveDoc={onRemoveDoc}
          onUpdateDocTitle={onUpdateDocTitle}
          onTogglePreset={handleTogglePreset}
          onCheckIntake={onCheckIntake}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        />

        </>}

        {isTenant && TENANT_UI_PREVIEW && <div role="status" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>UI 미리보기 (Mock)</strong> · 백엔드 연결 없이 화면을 테스트합니다. 센터 사양과 견적은 가상 예시이며 실제 백엔드 계약 요금은 아닙니다. 계산한 결과는 대시보드 히스토리에 저장됩니다.
        </div>}
        {isTenant && <VirtualCenterSelector centers={centers} selected={aidcSpecs.dataCenterId}
          loading={centersLoading} error={centersError} onSelect={selectCenter}
          onRetry={() => setCenterRetry(n => n + 1)} />}
        {/* AIDC Infrastructure & Operation Specifications Card */}
        {(!isTenant || (selectedCenter && !centersLoading && !centersError)) && <AidcSpecsFormSection
          aidcSpecs={aidcSpecs}
          isOperator={isOperator}
          isTenant={isTenant}
          allowedGpuNames={selectedCenter?.gpuSystems.map(gpu => gpu.name)}
          gpuSystemEntries={gpuSystemEntries}
          monthInputDisplay={monthInputDisplay}
          parsedDurationMonths={parsedDurationMonths}
          isDurationOverLimit={isDurationOverLimit}
          usageEndDate={usageEndDate}
          sliderYears={sliderYears}
          onUpdateSpec={updateSpec}
          onChangeAidcSpecs={onChangeAidcSpecs}
          onAddGpuSystem={handleAddGpuSystem}
          onRemoveGpuSystem={handleRemoveGpuSystem}
          onUpdateGpuSystemType={handleUpdateGpuSystemType}
          onUpdateGpuSystemCount={handleUpdateGpuSystemCount}
        />}

        {/* 입력이 바뀌면 이전 견적과 진행 중인 요청을 함께 폐기한다. */}
        {isTenant ? (
          <>
            {selectedCenter && !centersLoading && !centersError && (
              <TenantQuote
                key={firebaseUid}
                uid={firebaseUid}
                onCompleted={onTenantQuoteCompleted}
                specs={{
                  ...aidcSpecs,
                  gpuSystemType: gpuSystemEntries[0]?.gpuSystemType ?? aidcSpecs.gpuSystemType,
                  gpuCount: gpuSystemEntries[0]?.gpuCount ?? aidcSpecs.gpuCount,
                  gpuSystems: gpuSystemEntries,
                }}
              />
            )}
            {analysisHistory.length > 0 && (
              <section className="mb-6 rounded-[12px] bg-white border border-slate-200 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <h2 className="text-sm font-bold text-[#172033]">
                    저장된 비용 분석 히스토리 ({analysisHistory.length}건)
                  </h2>
                </div>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-[10px] overflow-hidden">
                  {[...analysisHistory].reverse().slice(0, 10).map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => onSelectHistoryEntry?.(entry.id)}
                      className="w-full px-4 py-3 text-left hover:bg-blue-50/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="px-2 py-0.5 rounded-[6px] bg-[#172033] text-white font-mono text-xs font-bold tabular-nums shrink-0">
                          {String(entry.sequenceNumber).padStart(3, '0')}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#172033] truncate">
                            {entry.title}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {entry.memo || entry.result?.appliedScopeLabel || ''}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-[#2563EB] shrink-0 whitespace-nowrap">
                        대시보드 보기
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : <>
        <AnalysisRequestSection
          analysisRequest={analysisRequest}
          onChangeAnalysisRequest={onChangeAnalysisRequest}
          onApplyExample={handleApplyExample}
        />

        {/* Security / Privacy Notice */}
        <UploadSecurityNotice />

        </>}
        {/* Action Footer */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToLanding}
            className="px-6 py-3.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-[12px] hover:bg-slate-50 transition-colors cursor-pointer"
          >
            이전으로
          </button>

          {!isTenant && <button
            type="button"
            onClick={onStartAnalysis}
            disabled={uploadedDocs.length === 0 || be1IntakeState.status === 'checking'}
            className={`flex items-center gap-2 px-8 py-3.5 text-sm font-semibold rounded-[12px] transition-all ${
              uploadedDocs.length > 0
                ? 'bg-[#2563EB] text-white hover:bg-blue-700 shadow-xs cursor-pointer'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <span>
              {be1IntakeState.status === 'checking' ? '서류 확인 중…' : uploadedDocs.length > 0
                ? `${uploadedDocs.length}건 서류 맞춤 분석 시작`
                : '서류를 먼저 업로드하세요'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>}
        </div>
      </div>
    </div>
  );
};


function TenantQuote({ specs, uid, onCompleted }: { specs: AidcProjectSpecs; uid: string | null; onCompleted: (quote: QuoteResult, warning?: string) => void }) {
  const [history, setHistory] = useState<QuoteHistory[]>([]);
  const [revision, refresh] = useState(0);
  const [historyError, setHistoryError] = useState('');
  React.useEffect(() => {
    if (!uid || TENANT_UI_PREVIEW) return;
    const controller = new AbortController();
    listQuotes(uid, controller.signal).then(items => {
      if (!controller.signal.aborted) { setHistory(items); setHistoryError(''); }
    }).catch(() => {
      if (!controller.signal.aborted) setHistoryError('저장된 견적 목록을 불러오지 못했습니다.');
    });
    return () => controller.abort();
  }, [uid, revision]);
  return <>
    <QuoteForm key={JSON.stringify(specs)} specs={specs} uid={uid} saved={() => refresh(n => n + 1)} onCompleted={onCompleted} />
    {historyError && <p role="alert">{historyError}</p>}
    {uid && history.length > 0 && <details className="mb-6 bg-white rounded-xl p-5">
      <summary className="cursor-pointer">최근 견적 이력 ({history.length})</summary>
      {history.map(item => <article key={item.historyId} className="mt-3 border-t pt-3 text-sm">
        <strong>{item.title}</strong> · {new Date(item.createdAt).toLocaleString('ko-KR')}
        <p>{item.executiveSummary}</p>
      </article>)}
    </details>}
  </>;
}

function QuoteForm({ specs, uid, saved, onCompleted }: { specs: AidcProjectSpecs; uid: string | null; saved: () => void; onCompleted: (quote: QuoteResult, warning?: string) => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  React.useEffect(() => () => pending.current?.abort(), []);

  async function calculate() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    try {
      const response = await requestTenantQuote(specs, controller.signal, uid);
      if (controller.signal.aborted) return;
      let warning: string | undefined;
      if (uid && !TENANT_UI_PREVIEW) {
        try {
          await saveQuote(uid, response, controller.signal);
          saved();
        } catch {
          if (!controller.signal.aborted) warning = '견적은 계산했지만 이력 저장을 확인하지 못했습니다.';
        }
      }
      if (!controller.signal.aborted) onCompleted(response, warning);
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : '견적 요청 실패');
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="mb-6 rounded-xl bg-white p-6" aria-live="polite">
      <button type="button" disabled={busy} onClick={calculate}
        className="rounded-xl bg-blue-600 text-white px-5 py-3 disabled:opacity-50">
        {busy ? '계산 중…' : TENANT_UI_PREVIEW ? '예시 이용 요금 계산' : '이용 요금 계산'}
      </button>
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
    </section>
  );
}
