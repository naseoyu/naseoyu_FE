import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  FileText,
  Trash2,
  Plus,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  ShieldCheck,
  FileCheck,
  CheckCircle2,
  MessageSquareText,
  Server,
  Pencil,
  Loader2,
  RefreshCw,
  NotebookPen,
  ChevronDown,
  ChevronUp,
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
import { SAMPLE_DATA_CENTER_PRESETS } from '../data/costTaxonomyData';
import {
  GPU_SYSTEM_CATALOG,
  GPU_SYSTEM_CATALOG_BY_ID,
} from '../data/gpuSystemSpecsData';
import type { Be1AnalysisRunState, Be1IntakeCheckState } from '../services/be1Api';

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

// [BE1 연동] CSV · DOCX · PDF 업로드 허용 (BE1 /v1/intake/preview 가 실제 형식을 다시 검사)
const SUPPORTED_UPLOAD_RE = /\.(pdf|csv|docx)$/i;

const REQUEST_EXAMPLES = [
  '3년치 데이터만 추려서 비용 추이를 분석해줘',
  '이 문서에서 전력료와 냉각 비용 중점으로 분석해줘',
  '감가상각비를 제외하고 실제 현금 유출 운영비(OPEX) 위주로 정리해줘',
  '업로드한 여러 문서의 전력 단가 및 외주용역비 차이를 비교해줘',
];

const TIMEFRAME_OPTIONS: Array<{ value: AnalysisTimeframe; label: string }> = [
  { value: 'all', label: '전체 기간' },
  { value: '1y', label: '1년치 기준' },
  { value: '3y', label: '3년치 집중' },
  { value: '5y', label: '5년 장기' },
];

const FOCUS_OPTIONS: Array<{ value: AnalysisFocusArea; label: string }> = [
  { value: 'all', label: '25대 항목 전체' },
  { value: 'power', label: '전력료·냉각 중점' },
  { value: 'depreciation', label: '자산 감가상각 중점' },
  { value: 'opex_only', label: '실질 OPEX 중심' },
  { value: 'maintenance', label: '수선유지·외주 중점' },
];

const DURATION_YEAR_STEPS = [
  { years: 1, label: '1년', value: '1년 (12개월)' },
  { years: 2, label: '2년', value: '2년 (24개월)' },
  { years: 3, label: '3년', value: '3년 (36개월)' },
  { years: 4, label: '4년', value: '4년 (48개월)' },
  { years: 5, label: '5년(60개월)', value: '5년 (60개월)' },
];

const GPU_SYSTEM_OPTIONS = [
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

const GPU_SYSTEM_SPECS: Record<string, { gpuConfig: string; coolingType: string }> = {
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

export const UploadPage: React.FC<UploadPageProps> = ({
  accountType = null,
  uploadedDocs,
  analysisTitle: _analysisTitle,
  analysisRequest,
  requestMemo,
  timeframe,
  focusArea,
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
  const [isReadingLocalFiles, setIsReadingLocalFiles] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingDocTitle, setPendingDocTitle] = useState<string>('');
  const [showGpuCostSummary, setShowGpuCostSummary] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const generateAutoDocTitle = (fileName: string, indexOffset = 0): string => {
    const seq = String(uploadedDocs.length + indexOffset + 1).padStart(2, '0');
    const cleanBase = fileName.replace(/\.pdf$/i, '').trim();
    return cleanBase ? `AIDC 비용 문서 #${seq} (${cleanBase})` : `AIDC 비용 문서 #${seq}`;
  };

  const parseDurationToMonths = (durationText: string): number | null => {
    const trimmed = durationText.trim();
    if (!trimmed) return null;

    const yearAndMonthMatch = trimmed.match(/^[^()]*?(\d+(?:\.\d+)?)\s*년\s*(\d+)\s*개월/);
    if (yearAndMonthMatch) {
      const months =
        Math.round(Number(yearAndMonthMatch[1]) * 12) + Number(yearAndMonthMatch[2]);
      return months > 0 ? months : null;
    }

    const monthMatch = trimmed.match(/(\d+)\s*개월/);
    if (monthMatch) {
      const months = Number(monthMatch[1]);
      return months > 0 ? months : null;
    }

    const yearMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*년/);
    if (yearMatch) {
      const months = Math.round(Number(yearMatch[1]) * 12);
      return months > 0 ? months : null;
    }

    if (/^\d+$/.test(trimmed)) {
      const months = Number(trimmed);
      return months > 0 ? months : null;
    }

    return null;
  };

  const calculateUsageEndDate = (
    commencementDate: string,
    durationText: string
  ): string | null => {
    const dateMatch = commencementDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!dateMatch) return null;

    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);
    if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return null;

    const durationMonths = parseDurationToMonths(durationText);
    if (!durationMonths || durationMonths <= 0 || durationMonths > 60) return null;

    const totalMonths = year * 12 + (month - 1) + durationMonths;
    const endYear = Math.floor(totalMonths / 12);
    const endMonthZeroBased = totalMonths % 12;
    const lastDayOfEndMonth = new Date(endYear, endMonthZeroBased + 1, 0).getDate();
    const endDay = Math.min(day, lastDayOfEndMonth);

    return `${endYear}-${String(endMonthZeroBased + 1).padStart(2, '0')}-${String(
      endDay
    ).padStart(2, '0')}`;
  };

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

  const getSelectedDurationYears = (durationText: string): number => {
    const yearMatch = durationText.match(/(\d+(?:\.\d+)?)\s*년/);
    if (yearMatch) {
      return Math.min(5, Math.max(1, Math.round(Number(yearMatch[1]))));
    }
    const monthMatch = durationText.match(/(\d+)\s*개월/);
    if (monthMatch) {
      return Math.min(5, Math.max(1, Math.round(Number(monthMatch[1]) / 12)));
    }
    return 3;
  };

  const parsedDurationMonths = parseDurationToMonths(aidcSpecs.usageDuration);
  const isDurationOverLimit = parsedDurationMonths !== null && parsedDurationMonths > 60;
  const monthInputDisplay = parsedDurationMonths !== null ? String(parsedDurationMonths) : '';
  const usageEndDate = calculateUsageEndDate(
    aidcSpecs.commencementDate,
    aidcSpecs.usageDuration
  );

  const sliderYears = getSelectedDurationYears(aidcSpecs.usageDuration);

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  };

  const readFileAsBase64 = (file: File): Promise<string | undefined> => {
    // Keep inline PDF payload reasonable (<= 15MB) for API requests
    if (file.size > 15 * 1024 * 1024) {
      return Promise.resolve(undefined);
    }
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const commaIndex = result.indexOf(',');
        resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : undefined);
      };
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(file);
    });
  };

  const processFiles = async (fileList: FileList | File[]) => {
    setErrorMessage(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setIsReadingLocalFiles(true);
    try {
      const validDocs: UploadedDataCenterDoc[] = [];
      const errors: string[] = [];

      const customTitleInput = pendingDocTitle.trim();
      const pdfCount = files.filter(
        (f) => f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf'
      ).length;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const isSupported =
          SUPPORTED_UPLOAD_RE.test(file.name) || file.type === 'application/pdf';
        if (!isSupported) {
          errors.push(`${file.name}: CSV, DOCX, PDF 형식만 업로드할 수 있습니다.`);
          continue;
        }

        if (file.size > 50 * 1024 * 1024) {
          errors.push(`${file.name}: 파일 용량은 최대 50MB까지 가능합니다.`);
          continue;
        }

        const matchedPreset = SAMPLE_DATA_CENTER_PRESETS.find(
          (p) => p.name.toLowerCase() === file.name.toLowerCase()
        );
        const base64Data = await readFileAsBase64(file);
        const resolvedTitle = customTitleInput
          ? pdfCount > 1
            ? `${customTitleInput} (${validDocs.length + 1})`
            : customTitleInput
          : generateAutoDocTitle(file.name, validDocs.length);

        validDocs.push({
          id: `doc-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
          name: resolvedTitle,
          originalFileName: file.name,
          isCustomTitle: Boolean(customTitleInput),
          sizeBytes: file.size,
          uploadedAt: new Date(),
          pageCount: matchedPreset
            ? matchedPreset.pageCount
            : Math.max(8, Math.round(file.size / (180 * 1024))),
          sourceType: matchedPreset ? 'preset_sample' : 'local_upload',
          documentSummary:
            matchedPreset?.summary ||
            '사용자 로컬 등록 데이터센터 운영 및 비용 관련 PDF 문서',
          base64Data,
        });
      }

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

  const selectedTimeframeLabel =
    TIMEFRAME_OPTIONS.find((t) => t.value === timeframe)?.label || '전체 기간';
  const selectedFocusLabel =
    FOCUS_OPTIONS.find((f) => f.value === focusArea)?.label || '25대 항목 전체';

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
        <div className="card-enterprise p-6 sm:p-7 bg-white mb-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base font-bold text-[#172033]">
                  서류 업로드 ({uploadedDocs.length}건)
                </h2>
                {uploadedDocs.length > 0 && (
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    총 {uploadedDocs.length}개 문서 · 약 {totalPages}페이지 ·{' '}
                    {formatFileSize(totalBytes)}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {uploadedDocs.length >= 2 && (
                  <button
                    type="button"
                    onClick={onClearDocs}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-[8px] hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    전체 삭제
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-[8px] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>서류 추가</span>
                </button>
              </div>
            </div>

            {/* Document Title Pre-Input & Memo (Optional) */}
            <div className="mb-5 p-3.5 rounded-[10px] bg-slate-50 border border-slate-200 space-y-3.5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="pending-doc-title"
                    className="text-xs font-semibold text-[#172033]"
                  >
                    업로드 할 문서 제목 지정
                  </label>
                  <span className="text-[11px] text-slate-500">
                    미입력 시 자동 제목이 부여됩니다
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="pending-doc-title"
                    type="text"
                    value={pendingDocTitle}
                    onChange={(e) => setPendingDocTitle(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 text-xs text-[#172033] bg-blue-50/70 border border-blue-200/80 rounded-[8px] focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] placeholder:text-blue-700/40 transition-colors"
                  />
                  {pendingDocTitle && (
                    <button
                      type="button"
                      onClick={() => setPendingDocTitle('')}
                      className="px-2.5 py-2 text-[11px] font-medium text-blue-700 hover:text-[#172033] bg-blue-50/70 border border-blue-200/80 rounded-[8px] cursor-pointer shrink-0 transition-colors"
                    >
                      지우기
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200/80">
                <div
                  className="bg-amber-50/70 border border-amber-200/70 rounded-[8px] px-2.5 py-2 focus-within:border-amber-400 focus-within:ring-1 focus-within:ring-amber-400 transition-colors"
                  title="메모"
                >
                  <div className="flex items-start gap-2">
                    <label
                      htmlFor="upload-request-memo"
                      className="shrink-0 mt-0.5 cursor-pointer"
                      title="메모"
                    >
                      <NotebookPen
                        className="w-3.5 h-3.5 text-amber-700"
                        aria-label="메모"
                      />
                    </label>
                    <textarea
                      id="upload-request-memo"
                      aria-label="메모"
                      value={requestMemo}
                      onChange={(e) => onChangeRequestMemo(e.target.value)}
                      rows={3}
                      className="w-full text-xs text-slate-700 bg-transparent resize-y focus:outline-none placeholder:text-amber-700/50 leading-snug"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 mt-1">
                    <span className="text-[11px] font-mono text-amber-800/60 tabular-nums">
                      {requestMemo.length}자
                    </span>
                    {requestMemo && (
                      <button
                        type="button"
                        onClick={() => onChangeRequestMemo('')}
                        className="text-[11px] font-medium text-amber-800/70 hover:text-red-600 cursor-pointer"
                      >
                        지우기
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {uploadedDocs.length === 0 ? (
              /* Empty Drag and Drop Zone */
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`relative flex flex-col items-center justify-center p-9 sm:p-11 rounded-[12px] border-2 border-dashed transition-all cursor-pointer ${
                  isDragging
                    ? 'border-[#2563EB] bg-blue-50/70'
                    : 'border-slate-300 hover:border-[#2563EB] bg-slate-50/60 hover:bg-slate-50'
                }`}
              >
                <div className="w-13 h-13 rounded-[12px] bg-blue-50 text-[#2563EB] flex items-center justify-center mb-4">
                  <UploadCloud className="w-6 h-6" />
                </div>

                <h3 className="text-base font-bold text-[#172033] mb-1.5 text-center">
                  PDF 파일 여러 개를 끌어다 놓거나 클릭하여 추가하세요
                </h3>
                <p className="text-xs text-slate-500 text-center max-w-md mb-5 leading-relaxed">
                  전력 청구서, GPU/서버 유지보수 계약서, 감가상각 내역서 등 복수의 문서를 한 번에 업로드할 수 있습니다 (파일당 최대 50MB).
                </p>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="px-5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-[8px] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors cursor-pointer"
                >
                  로컬 컴퓨터에서 파일 여러 개 선택
                </button>
              </div>
            ) : (
              /* Uploaded Documents List + Compact Append Dropzone */
              <div className="space-y-4">
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-[12px] overflow-hidden bg-white">
                  {uploadedDocs.map((doc, idx) => (
                    <div
                      key={doc.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="w-9 h-9 rounded-[10px] bg-[#172033] text-white flex items-center justify-center shrink-0 mt-0.5">
                          <FileText className="w-4 h-4 text-blue-400" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 tabular-nums mb-1">
                            <span className="font-mono font-bold text-slate-400">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-emerald-700">
                              {doc.sourceType === 'preset_sample'
                                ? '표준 샘플'
                                : '로컬 PDF'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-medium ${
                                doc.isCustomTitle
                                  ? 'text-[#2563EB]'
                                  : 'text-slate-500'
                              }`}
                            >
                              {doc.isCustomTitle ? '제목 직접 지정' : '제목 자동 지정'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>약 {doc.pageCount}p</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatFileSize(doc.sizeBytes)}</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Pencil className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <input
                              type="text"
                              value={doc.name}
                              aria-label={`${idx + 1}번 문서 제목`}
                              onChange={(e) =>
                                onUpdateDocTitle(doc.id, e.target.value, true)
                              }
                              onBlur={(e) => {
                                const trimmed = e.target.value.trim();
                                if (!trimmed) {
                                  const fallback = `AIDC 비용 문서 #${String(
                                    idx + 1
                                  ).padStart(2, '0')}${
                                    doc.originalFileName
                                      ? ` (${doc.originalFileName.replace(/\.pdf$/i, '')})`
                                      : ''
                                  }`;
                                  onUpdateDocTitle(doc.id, fallback, false);
                                } else if (trimmed !== doc.name) {
                                  onUpdateDocTitle(doc.id, trimmed, true);
                                }
                              }}
                              placeholder="문서 제목을 입력하세요 (비우면 자동 지정)"
                              className="w-full min-w-0 px-2.5 py-1 text-sm font-bold text-[#172033] bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-[7px] focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] transition-colors"
                            />
                          </div>

                          <p className="text-[11px] text-slate-500 truncate mt-1">
                            원본 파일: {doc.originalFileName || doc.name}
                            {doc.documentSummary ? ` · ${doc.documentSummary}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => onRemoveDoc(doc.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 bg-white border border-red-200 rounded-[8px] hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap"
                          title={`${doc.name} 삭제`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>삭제</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Compact Dropzone to append additional files */}
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`p-3.5 rounded-[10px] border border-dashed flex flex-col sm:flex-row items-center justify-between gap-3 cursor-pointer transition-colors ${
                    isDragging
                      ? 'border-[#2563EB] bg-blue-50/70'
                      : 'border-slate-300 bg-slate-50/70 hover:border-[#2563EB] hover:bg-blue-50/30'
                  }`}
                >
                  <div className="flex items-center gap-2.5 text-xs text-slate-600">
                    <UploadCloud className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <span>
                      추가할 PDF가 있다면 끌어다 놓거나 <strong>서류 추가</strong>를 누르세요.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#2563EB] bg-white border border-blue-200 rounded-[8px] hover:bg-blue-50 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>서류 추가</span>
                  </button>
                </div>

                <div className="p-3 rounded-[10px] bg-blue-50/60 border border-blue-200 text-xs text-[#172033] flex items-center gap-2.5">
                  <FileCheck className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <p>
                    <strong>{uploadedDocs.length}건 서류 첨부됨:</strong> 위 제목을 클릭해 언제든 수정할 수 있습니다.
                  </p>
                </div>
              </div>
            )}

            {/* Multi-select Presets */}
            <div className="mt-6 pt-5 border-t border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-bold text-slate-700">
                  실사 테스트용 표준 샘플 문서 추가 선택 (복수 선택 가능)
                </span>
                <span className="text-[11px] text-slate-400">
                  클릭하여 목록에 추가하거나 제외
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {SAMPLE_DATA_CENTER_PRESETS.map((preset) => {
                  const isSelected = uploadedDocs.some((d) => d.id === preset.id);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleTogglePreset(preset)}
                      className={`flex flex-col text-left p-3 rounded-[10px] border text-xs transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[#2563EB] bg-blue-50/60 ring-1 ring-[#2563EB]'
                          : 'border-slate-200 bg-slate-50 hover:bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-1 gap-2">
                        <span className="font-bold text-[#172033] truncate">
                          {preset.label}
                        </span>
                        {isSelected ? (
                          <CheckCircle2 className="w-4 h-4 text-[#2563EB] shrink-0" />
                        ) : (
                          <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                      </div>
                      <span className="text-slate-500 truncate mb-1 text-[11px] w-full">
                        {preset.name}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {formatFileSize(preset.fileSizeBytes)} · {preset.pageCount}p
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 단계별 LLM 분석 프로세스 (STEP 1만 업로드 화면에 배치, STEP 2·3은 분석 실행 단계) */}
            {(() => {
              const hasDocs = uploadedDocs.length > 0;
              const hasFileContent = uploadedDocs.some((d) => Boolean(d.base64Data));
              const step1Phase:
                | 'waiting_upload'
                | 'unverified'
                | 'stale'
                | 'checking'
                | 'verified'
                | 'blocked'
                | 'error' = !hasDocs
                ? 'waiting_upload'
                : be1IntakeState.status === 'checking'
                  ? 'checking'
                  : isIntakeStale
                    ? 'stale'
                    : be1IntakeState.status === 'idle'
                      ? 'unverified'
                      : be1IntakeState.status;

              const preview = be1IntakeState.preview;
              const presentItemsCount = preview
                ? preview.items.filter((it) => it.present_in_files).length
                : 0;
              const blockingReasons =
                preview?.analysis_readiness?.blocking_reasons ?? [];

              const step23Running = be1AnalysisState.state === 'running';
              const step23Done =
                be1AnalysisState.state === 'completed' &&
                hasBackendResult &&
                !isIntakeStale;

              return (
                <div className="mt-6 pt-5 border-t border-slate-200">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="text-xs font-bold text-[#172033]">
                      단계별 LLM 분석 프로세스
                    </h3>
                    <span
                      className={`text-[11px] ${
                        step23Done || step23Running
                          ? 'text-emerald-600 font-semibold'
                          : 'text-slate-400'
                      }`}
                    >
                      {step23Running
                        ? `STEP 2·3 실행 중 (${be1AnalysisState.message || be1AnalysisState.stage || '진행 중'})`
                        : step23Done
                          ? 'STEP 2·3 분석 완료'
                          : 'STEP 2·3은 분석 실행 단계에서 이어집니다'}
                    </span>
                  </div>

                  {/* STEP 1 */}
                  <div
                    className={`rounded-[12px] border p-4 sm:p-5 transition-colors ${
                      step1Phase === 'verified'
                        ? 'border-emerald-200 bg-emerald-50/30'
                        : step1Phase === 'error'
                          ? 'border-red-200 bg-red-50/30'
                          : step1Phase === 'blocked' || step1Phase === 'stale'
                            ? 'border-amber-200 bg-amber-50/30'
                            : 'border-slate-200 bg-slate-50/40'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 tabular-nums transition-colors ${
                          step1Phase === 'verified' || step1Phase === 'checking'
                            ? 'bg-emerald-100 text-emerald-700'
                            : step1Phase === 'error'
                              ? 'bg-red-100 text-red-600'
                              : step1Phase === 'blocked' || step1Phase === 'stale'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-slate-200/80 text-slate-500'
                        }`}
                      >
                        1
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="text-sm font-bold text-[#172033]">
                              STEP 1. 문서 읽기 및 AIDC 운영 데이터 확인
                            </span>
                            <span
                              className={`text-xs font-medium ${
                                step1Phase === 'verified' || step1Phase === 'checking'
                                  ? 'text-emerald-700'
                                  : step1Phase === 'error'
                                    ? 'text-red-600'
                                    : step1Phase === 'blocked' ||
                                        step1Phase === 'stale' ||
                                        step1Phase === 'unverified'
                                      ? 'text-amber-700'
                                      : 'text-slate-400'
                              }`}
                            >
                              ·{' '}
                              {step1Phase === 'waiting_upload'
                                ? '문서 업로드 대기'
                                : step1Phase === 'checking'
                                  ? '백엔드에서 문서 확인 중...'
                                  : step1Phase === 'verified'
                                    ? `${presentItemsCount}개 항목 · ${preview?.analysis_readiness.actual_value_count ?? 0}건 값 확인`
                                    : step1Phase === 'blocked'
                                      ? '분석 조건 보완 필요'
                                      : step1Phase === 'error'
                                        ? '백엔드 확인 실패'
                                        : step1Phase === 'stale'
                                          ? '입력 조건 변경됨'
                                          : hasFileContent
                                            ? '백엔드 확인 대기'
                                            : '원본 파일 업로드 필요'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 ml-auto">
                            {hasDocs && step1Phase !== 'checking' && (
                              <button
                                type="button"
                                onClick={onCheckIntake}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 hover:border-[#2563EB] hover:text-[#2563EB] rounded-[7px] transition-colors cursor-pointer shrink-0"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>
                                  {step1Phase === 'verified' ? '다시 확인' : '백엔드 확인'}
                                </span>
                              </button>
                            )}
                            {step1Phase === 'verified' ? (
                              <span
                                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600"
                                title="백엔드 문서 확인 완료"
                              >
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                <span>완료</span>
                              </span>
                            ) : step1Phase === 'checking' ? (
                              <span
                                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600"
                                title="백엔드 문서 확인 중"
                              >
                                <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                                <span>확인 중</span>
                              </span>
                            ) : step1Phase === 'error' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                                <AlertCircle className="w-4 h-4 text-red-600" />
                                <span>실패</span>
                              </span>
                            ) : step1Phase === 'blocked' || step1Phase === 'stale' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                                <AlertCircle className="w-4 h-4 text-amber-600" />
                                <span>{step1Phase === 'stale' ? '재확인 필요' : '보완 필요'}</span>
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-slate-400">
                                대기
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          PDF 문서를 업로드하거나 위 표준 샘플 문서를 선택하면 문서를 읽어 11대 비용 항목의 존재 여부를 자동으로 판별합니다.
                        </p>

                        {step1Phase === 'error' && be1IntakeState.errorMessage && (
                          <div className="mt-3 p-2.5 rounded-[8px] bg-white border border-red-200 text-[11px] text-red-700 space-y-1">
                            <div className="font-semibold">
                              {be1IntakeState.errorMessage}
                            </div>
                            {be1IntakeState.errorDetails.map((d, idx) => (
                              <div key={idx} className="text-red-600">
                                {d}
                              </div>
                            ))}
                          </div>
                        )}

                        {step1Phase === 'blocked' && blockingReasons.length > 0 && (
                          <div className="mt-3 p-2.5 rounded-[8px] bg-white border border-amber-200 text-[11px] text-amber-800 space-y-1">
                            <div className="font-semibold">
                              백엔드에서 다음 사유로 분석 진행이 보류되었습니다:
                            </div>
                            <ul className="list-disc pl-4 space-y-0.5">
                              {blockingReasons.map((reason, idx) => (
                                <li key={idx}>{reason}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {(step1Phase === 'verified' || step1Phase === 'blocked') &&
                          preview && (
                            <div className="mt-3 pt-3 border-t border-slate-200/80 space-y-2">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 font-mono">
                                  intake: {preview.intake_id.slice(0, 8)}
                                </span>
                                {Object.entries(preview.missing_summary).map(
                                  ([label, count]) => (
                                    <span
                                      key={label}
                                      className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 tabular-nums"
                                    >
                                      {label} {count}칸
                                    </span>
                                  )
                                )}
                              </div>
                              {preview.items.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {preview.items.map((item) => (
                                    <span
                                      key={item.item_number}
                                      className={`px-2 py-0.5 rounded-[6px] text-[11px] border ${
                                        item.present_in_files
                                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-medium'
                                          : 'bg-white border-slate-200 text-slate-500'
                                      }`}
                                    >
                                      {item.item_number}. {item.label}
                                      {item.present_in_files ? ' (확인)' : ' (누락)'}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

        {/* AIDC Infrastructure & Operation Specifications Card */}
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
                onChange={(e) => updateSpec('commencementDate', e.target.value)}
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
                    updateSpec('usageDuration', cleaned ? `${cleaned}개월` : '');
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
                        updateSpec('usageDuration', `${years}년 (${years * 12}개월)`);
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
                          onClick={() => updateSpec('usageDuration', step.value)}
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
            {isOperator ? (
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
                    onClick={handleAddGpuSystem}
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
                              onClick={() => handleRemoveGpuSystem(entry.id)}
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
                                  handleUpdateGpuSystemType(entry.id, e.target.value)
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
                                  handleUpdateGpuSystemCount(entry.id, e.target.value)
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
                    onClick={handleAddGpuSystem}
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
                      onClick={() => setShowGpuCostSummary((v) => !v)}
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
            ) : (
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
                    onClick={() => setShowGpuCostSummary((v) => !v)}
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
            )}

            {showGpuCostSummary && (
              <div className="rounded-[12px] border border-slate-200 bg-slate-50/70 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#172033]">
                    GPU System · 스토리지 산정 기준 요약 (14종)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    단위당 IT 전력 · 권장 냉각방식 · 구매가(USD)
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[11px] tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-100/70 text-[#172033]">
                        <th className="py-2 px-3 font-bold whitespace-nowrap">GPU System (Generation)</th>
                        <th className="py-2 px-2.5 font-bold whitespace-nowrap">시스템단위</th>
                        <th className="py-2 px-2.5 font-bold whitespace-nowrap">GPU 개수와 구성 단위</th>
                        <th className="py-2 px-2.5 font-bold whitespace-nowrap">GPU당 VRAM 및 총 VRAM</th>
                        <th className="py-2 px-2.5 font-bold whitespace-nowrap">시스템/랙 IT 전력</th>
                        <th className="py-2 px-2.5 font-bold whitespace-nowrap">권장 냉각방식</th>
                        <th className="py-2 px-2.5 font-bold whitespace-nowrap text-right">GPU System 구매가</th>
                        <th className="py-2 px-2.5 font-bold whitespace-nowrap text-right">최소형 PoC 스토리지</th>
                        <th className="py-2 px-2.5 font-bold whitespace-nowrap text-right">표준형 권장 스토리지</th>
                        <th className="py-2 px-3 font-bold whitespace-nowrap text-right">대규모 학습형 스토리지</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 bg-white">
                      {GPU_SYSTEM_CATALOG.map((item) => (
                        <tr key={item.id} className="hover:bg-blue-50/40">
                          <td className="py-2 px-3 font-semibold text-[#172033] whitespace-nowrap">
                            {item.lineup} {item.generation}
                          </td>
                          <td className="py-2 px-2.5 whitespace-nowrap text-slate-700">{item.systemUnit}</td>
                          <td className="py-2 px-2.5 text-slate-700 min-w-[150px]">{item.gpuConfigUnit}</td>
                          <td className="py-2 px-2.5 whitespace-nowrap text-slate-700">{item.vramSpec}</td>
                          <td className="py-2 px-2.5 whitespace-nowrap font-mono text-[#172033]">{item.itPowerKw}</td>
                          <td className="py-2 px-2.5 whitespace-nowrap text-slate-700">{item.coolingType}</td>
                          <td className="py-2 px-2.5 whitespace-nowrap text-right font-mono font-semibold text-[#172033]">
                            {item.systemPriceUsd}
                          </td>
                          <td className="py-2 px-2.5 whitespace-nowrap text-right font-mono text-slate-600">
                            {item.storagePricesUsd.poc}
                          </td>
                          <td className="py-2 px-2.5 whitespace-nowrap text-right font-mono text-slate-600">
                            {item.storagePricesUsd.standard}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap text-right font-mono text-slate-600">
                            {item.storagePricesUsd.large}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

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
                onChange={(e) => updateSpec('diaBandwidth', e.target.value)}
                placeholder="예: 100 Gbps (또는 400G 이중화)"
                className="w-full px-3.5 py-2.5 text-sm text-[#172033] bg-slate-50 border border-slate-200 rounded-[10px] focus:outline-none focus:bg-white focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] placeholder:text-slate-400"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {DIA_BANDWIDTH_PRESETS.map((bw) => (
                  <button
                    key={bw}
                    type="button"
                    onClick={() => updateSpec('diaBandwidth', bw)}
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
                      updateSpec('marginRate', cleaned);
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
                      onClick={() => updateSpec('marginRate', rate)}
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

        {/* Custom Analysis Request Section */}
        <div className="card-enterprise p-6 sm:p-8 mb-8 bg-white">
          <div className="flex items-start gap-3 mb-5">
            <div className="w-9 h-9 rounded-[10px] bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
              <MessageSquareText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172033]">
                맞춤 분석 요청 사항 입력
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                업로드한 서류에서 어떤 기간이나 비용 항목을 중점적으로 볼지 자유롭게 지시하세요. 좌측 프롬프트 창에서도 언제든 수정·질문할 수 있습니다.
              </p>
            </div>
          </div>

          {/* Free-text Request Input */}
          <div className="mb-4">
            <label
              htmlFor="analysis-request-input"
              className="block text-xs font-semibold text-slate-700 mb-2"
            >
              상세 분석 요청 내용 (프롬프트)
            </label>
            <textarea
              id="analysis-request-input"
              value={analysisRequest}
              onChange={(e) => onChangeAnalysisRequest(e.target.value)}
              rows={3}
              placeholder="예: 업로드한 서류에서 최근 3년치만 추출해 분석하고, 특히 전력료와 냉각 비용 절감 방안을 중점적으로 정리해줘."
              className="w-full px-4 py-3 text-sm text-[#172033] bg-slate-50 border border-slate-200 rounded-[10px] focus:outline-none focus:bg-white focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] placeholder:text-slate-400 leading-relaxed"
            />
          </div>

          {/* Quick Request Examples */}
          <div>
            <span className="block text-[11px] font-semibold text-slate-500 mb-2">
              자주 사용하는 요청 예시 클릭하여 추가
            </span>
            <div className="flex flex-wrap gap-2">
              {REQUEST_EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => handleApplyExample(ex)}
                  className="px-3 py-1.5 text-xs text-slate-700 bg-slate-50 hover:bg-blue-50 hover:text-[#2563EB] border border-slate-200 hover:border-blue-200 rounded-[8px] transition-colors cursor-pointer text-left"
                >
                  + {ex}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Security / Privacy Notice */}
        <div className="card-enterprise p-6 mb-8 bg-white text-xs text-slate-600 space-y-2.5">
          <div className="flex items-center gap-2 font-bold text-[#172033] text-sm">
            <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
            <span>파일 업로드 및 개인정보·기밀정보 주의사항</span>
          </div>
          <ul className="space-y-1 text-slate-600 pl-5 list-disc leading-relaxed">
            <li>
              <strong>다중 PDF 교차 분석 지원:</strong> 전력 청구서, 유지보수 계약서, 감가상각 내역서 등 여러 서류를 동시에 올리면 요청 조건에 맞춰 통합 분석합니다.
            </li>
            <li>
              <strong>기밀 정보 보호:</strong> 계좌번호, 담당자 개인 연락처 등 불필요한 식별정보는 마스킹 후 업로드해 주십시오.
            </li>
          </ul>
        </div>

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
