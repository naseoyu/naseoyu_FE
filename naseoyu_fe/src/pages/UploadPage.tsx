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
import { AidcSpecsFormSection } from '../components/upload/AidcSpecsFormSection';
import { AnalysisRequestSection } from '../components/upload/AnalysisRequestSection';
import { UploadSecurityNotice } from '../components/upload/UploadSecurityNotice';

interface UploadPageProps {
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
  onBackToLanding: () => void;
}

export const UploadPage: React.FC<UploadPageProps> = ({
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
  onBackToLanding,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [_isReadingLocalFiles, setIsReadingLocalFiles] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingDocTitle, setPendingDocTitle] = useState<string>('');
  const [showGpuCostSummary, setShowGpuCostSummary] = useState<boolean>(false);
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
  const gpuSystemEntries: AidcGpuSystemEntry[] =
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

  const syncGpuSystems = (nextEntries: AidcGpuSystemEntry[]) => {
    const primary =
      nextEntries.find((entry) => entry.gpuSystemType || entry.gpuCount) ??
      nextEntries[0];
    onChangeAidcSpecs({
      ...aidcSpecs,
      gpuSystems: nextEntries,
      gpuSystemType: primary?.gpuSystemType ?? '',
      gpuConfig: primary?.gpuConfig ?? '',
      gpuCoolingType: primary?.gpuCoolingType ?? '',
      gpuCount: primary?.gpuCount ?? '',
    });
  };

  const handleAddGpuSystem = () => {
    if (gpuSystemEntries.length >= 20) return;
    syncGpuSystems([
      ...gpuSystemEntries,
      {
        id: `gpu-sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        gpuSystemType: '',
        gpuConfig: '',
        gpuCoolingType: '',
        gpuCount: '',
      },
    ]);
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
    const cleaned = rawCount.replace(/[^0-9]/g, '');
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

          <div className="flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
            <span className="font-bold text-[#2563EB]">1단계 서류 업로드</span>
            <span aria-hidden="true">/</span>
            <span className="text-slate-400">2단계 LLM 분석</span>
            <span aria-hidden="true">/</span>
            <span className="text-slate-400">3단계 비용 결과</span>
          </div>
        </div>

        {/* Page Title & Guidance Copy */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172033] tracking-tight text-balance">
            분석할 데이터센터 서류와 요청 사항을 입력하세요
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            여러 개의 PDF 자료를 함께 업로드하고 원하는 분석 기간·중점 비용 항목을 지정하면 AI가 조건에 맞춰 통합 분석합니다.
          </p>
        </div>

        {/* Error notification if invalid file */}
        {errorMessage && (
          <div className="mb-6 p-4 rounded-[12px] bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-3">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Hidden multi-file input */}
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

        {/* AIDC Infrastructure & Operation Specifications Card */}
        <AidcSpecsFormSection
          aidcSpecs={aidcSpecs}
          isOperator={isOperator}
          isTenant={isTenant}
          gpuSystemEntries={gpuSystemEntries}
          monthInputDisplay={monthInputDisplay}
          parsedDurationMonths={parsedDurationMonths}
          isDurationOverLimit={isDurationOverLimit}
          usageEndDate={usageEndDate}
          sliderYears={sliderYears}
          showGpuCostSummary={showGpuCostSummary}
          onToggleGpuCostSummary={() => setShowGpuCostSummary((v) => !v)}
          onUpdateSpec={updateSpec}
          onChangeAidcSpecs={onChangeAidcSpecs}
          onAddGpuSystem={handleAddGpuSystem}
          onRemoveGpuSystem={handleRemoveGpuSystem}
          onUpdateGpuSystemType={handleUpdateGpuSystemType}
          onUpdateGpuSystemCount={handleUpdateGpuSystemCount}
        />

        {/* Custom Analysis Request Section */}
        <AnalysisRequestSection
          analysisRequest={analysisRequest}
          onChangeAnalysisRequest={onChangeAnalysisRequest}
          onApplyExample={handleApplyExample}
        />

        {/* Security / Privacy Notice */}
        <UploadSecurityNotice />

        {/* Action Footer */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToLanding}
            className="px-6 py-3.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-[12px] hover:bg-slate-50 transition-colors cursor-pointer"
          >
            이전으로
          </button>

          <button
            type="button"
            onClick={onStartAnalysis}
            disabled={uploadedDocs.length === 0}
            className={`flex items-center gap-2 px-8 py-3.5 text-sm font-semibold rounded-[12px] transition-all ${
              uploadedDocs.length > 0
                ? 'bg-[#2563EB] text-white hover:bg-blue-700 shadow-xs cursor-pointer'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <span>
              {uploadedDocs.length > 0
                ? `${uploadedDocs.length}건 서류 맞춤 분석 시작`
                : '서류를 먼저 업로드하세요'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
