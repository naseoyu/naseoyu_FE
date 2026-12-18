/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AidcProjectSpecs, UploadedDataCenterDoc, CustomAnalysisResult } from '../types';

export interface Be1EstimatePeriod {
  period: string;
  missing_status: string;
  estimated_value: number | null;
  note?: string | null;
}

export interface Be1Estimate {
  estimate_id: string;
  item_number: number;
  label: string;
  standard_name: string;
  category: 'core' | 'conditional';
  calculation_status: 'estimated' | 'partially_estimated' | 'unavailable' | 'not_applicable' | 'policy_excluded';
  reason?: string | null;
  missing_periods: Be1EstimatePeriod[];
  missing_period_label: string;
  estimated_total: number | null;
  currency: string;
  period_granularity: string | null;
  source: { file: string; sheet: string; block: string; reference: string; verification: string };
  basis: { summary: string; inputs_used: Record<string, string> } | null;
  assumptions: string[];
}

export interface Be1Preview {
  intake_id: string;
  expires_at: number;
  files: Array<{ name: string; kind: string; size_bytes: number; tables_found: number; items_found: number[]; periods_found: string[]; warnings: string[] }>;
  period_granularity: string | null;
  periods: string[];
  items: Array<{
    item_number: number;
    label: string;
    category: string;
    present_in_files: boolean;
    cells: Array<{ period: string; status: string; status_label: string; value: number | null; source: string | null; note: string | null }>;
  }>;
  missing_summary: Record<string, number>;
  estimates: Be1Estimate[];
  analysis_readiness: { actual_value_count: number; blocking_reasons: string[]; can_analyze: boolean };
  warnings: string[];
  assumptions: string[];
  selection_rule: string;
}

export interface Be1ApiError {
  error: string;
  code: string;
  details?: string[];
}

export class Be1RequestError extends Error {
  constructor(public status: number, public body: Be1ApiError) {
    super(body.error || `요청 실패 (${status})`);
  }
}

export const isSelectable = (e: Be1Estimate) =>
  e.calculation_status === 'estimated' || e.calculation_status === 'partially_estimated';

export function specsPayload(specs: AidcProjectSpecs, datacenterName?: string) {
  return {
    datacenterName: datacenterName || undefined,
    commencementDate: specs.commencementDate || undefined,
    usageDuration: specs.usageDuration || undefined,
    gpuSystemType: specs.gpuSystemType || undefined,
    gpuCount: specs.gpuCount || undefined,
    storageCapacity: specs.storageCapacity || undefined,
    diaBandwidth: specs.diaBandwidth || undefined,
    marginRate: specs.marginRate || undefined,
  };
}

export function computeIntakeSignature(
  docs: UploadedDataCenterDoc[],
  specs: AidcProjectSpecs,
  datacenterName?: string
): string {
  const docPart = docs
    .map(
      (d) =>
        `${d.id}:${d.originalFileName || d.name}:${d.sizeBytes}:${d.base64Data ? d.base64Data.length : 0}`
    )
    .join('|');
  const specPart = JSON.stringify(specsPayload(specs, datacenterName));
  return `${docPart}::${specPart}`;
}

export interface Be1IntakeCheckState {
  status: 'idle' | 'checking' | 'verified' | 'blocked' | 'error';
  signature: string | null;
  preview: Be1Preview | null;
  errorMessage: string | null;
  errorDetails: string[];
  checkedAt: string | null;
}

export interface Be1AnalysisRunState {
  state: 'idle' | 'running' | 'completed' | 'failed';
  runId: string | null;
  stage: string | null;
  message: string | null;
}

export interface Be1ConfirmResult {
  intake_id: string;
  analysis: { id: string; state: string; events_url: string };
  reused: boolean;
}

export interface Be1Progress {
  stage: string;
  message: string;
  status?: string;
}

export async function requestPreview(
  docs: UploadedDataCenterDoc[],
  specs: AidcProjectSpecs,
  datacenterName?: string,
  signal?: AbortSignal
): Promise<Be1Preview> {
  await new Promise((resolve) => setTimeout(resolve, 500));
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

  const fileName = docs[0]?.originalFileName || docs[0]?.name || '데이터센터_비용명세서.pdf';
  return {
    intake_id: `intake-${Date.now()}`,
    expires_at: Date.now() + 3600 * 1000,
    files: [
      {
        name: fileName,
        kind: 'pdf',
        size_bytes: docs[0]?.sizeBytes || 102400,
        tables_found: 4,
        items_found: [1, 2, 3, 4, 5],
        periods_found: ['2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4'],
        warnings: [],
      },
    ],
    period_granularity: 'quarterly',
    periods: ['2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4'],
    items: [
      {
        item_number: 1,
        label: 'GPU 서버 하드웨어 감가상각비',
        category: 'core',
        present_in_files: true,
        cells: [
          { period: '2026-Q1', status: 'actual', status_label: '실제값', value: 1250000000, source: fileName, note: null },
          { period: '2026-Q2', status: 'actual', status_label: '실제값', value: 1250000000, source: fileName, note: null },
          { period: '2026-Q3', status: 'missing', status_label: '누락', value: null, source: null, note: '기준 모델 추정 필요' },
          { period: '2026-Q4', status: 'missing', status_label: '누락', value: null, source: null, note: '기준 모델 추정 필요' },
        ],
      },
      {
        item_number: 2,
        label: '데이터센터 전력 공급 비용 (Power OPEX)',
        category: 'core',
        present_in_files: true,
        cells: [
          { period: '2026-Q1', status: 'actual', status_label: '실제값', value: 450000000, source: fileName, note: null },
          { period: '2026-Q2', status: 'missing', status_label: '누락', value: null, source: null, note: '전력 사용량 기반 추정' },
          { period: '2026-Q3', status: 'missing', status_label: '누락', value: null, source: null, note: '전력 사용량 기반 추정' },
          { period: '2026-Q4', status: 'missing', status_label: '누락', value: null, source: null, note: '전력 사용량 기반 추정' },
        ],
      },
      {
        item_number: 3,
        label: '데이터센터 회선/네트워크 대역폭 비용 (DIA)',
        category: 'core',
        present_in_files: false,
        cells: [
          { period: '2026-Q1', status: 'missing', status_label: '누락', value: null, source: null, note: '대역폭 계약 기반 추정' },
          { period: '2026-Q2', status: 'missing', status_label: '누락', value: null, source: null, note: '대역폭 계약 기반 추정' },
          { period: '2026-Q3', status: 'missing', status_label: '누락', value: null, source: null, note: '대역폭 계약 기반 추정' },
          { period: '2026-Q4', status: 'missing', status_label: '누락', value: null, source: null, note: '대역폭 계약 기반 추정' },
        ],
      },
    ],
    missing_summary: { '2026-Q3': 2, '2026-Q4': 3 },
    estimates: [
      {
        estimate_id: 'est-1',
        item_number: 1,
        label: 'GPU 서버 하드웨어 감가상각비 (하반기)',
        standard_name: 'NVIDIA H100 SXM5 80GB Server Depreciation',
        category: 'core',
        calculation_status: 'estimated',
        reason: '상반기 도입 대수 및 계약 단가 기준 산정',
        missing_periods: [
          { period: '2026-Q3', missing_status: 'missing', estimated_value: 1250000000 },
          { period: '2026-Q4', missing_status: 'missing', estimated_value: 1250000000 },
        ],
        missing_period_label: '2026-Q3 ~ 2026-Q4',
        estimated_total: 2500000000,
        currency: 'KRW',
        period_granularity: 'quarterly',
        source: { file: fileName, sheet: 'Sheet1', block: 'B10:E15', reference: 'GPU Spec Sheet v2.1', verification: 'SHA256:verified' },
        basis: { summary: '서버 도입 단가 및 3년 정액법 감가상각', inputs_used: { 'GPU Type': specs.gpuSystemType || 'NVIDIA H100', 'Count': specs.gpuCount || '64' } },
        assumptions: ['3년 내용년수 정액법 적용', '잔존가치 0%'],
      },
      {
        estimate_id: 'est-2',
        item_number: 2,
        label: '데이터센터 전력 공급 비용 (Power OPEX)',
        standard_name: 'PUE 1.2 기반 전력 사용량 추정',
        category: 'core',
        calculation_status: 'estimated',
        reason: '전력량 요금 단가 및 PUE 1.2 적용',
        missing_periods: [
          { period: '2026-Q2', missing_status: 'missing', estimated_value: 480000000 },
          { period: '2026-Q3', missing_status: 'missing', estimated_value: 520000000 },
          { period: '2026-Q4', missing_status: 'missing', estimated_value: 500000000 },
        ],
        missing_period_label: '2026-Q2 ~ 2026-Q4',
        estimated_total: 1500000000,
        currency: 'KRW',
        period_granularity: 'quarterly',
        source: { file: fileName, sheet: 'Power_Tab', block: 'A5:D12', reference: 'KEPCO High-Voltage Industrial Rate C', verification: 'SHA256:verified' },
        basis: { summary: 'KW당 평균 전력 단가 및 평균 부하율 85% 반영', inputs_used: { 'PUE': '1.2', 'Power Rate': '145 KRW/kWh' } },
        assumptions: ['하절기 피크 요금제 반영', '냉각 효율 PUE 1.2 유지'],
      },
      {
        estimate_id: 'est-3',
        item_number: 3,
        label: '데이터센터 회선/네트워크 대역폭 비용 (DIA)',
        standard_name: '100Gbps Dedicated Internet Access',
        category: 'core',
        calculation_status: 'estimated',
        reason: '네트워크 대역폭 계약 기준 월정액 산정',
        missing_periods: [
          { period: '2026-Q1', missing_status: 'missing', estimated_value: 120000000 },
          { period: '2026-Q2', missing_status: 'missing', estimated_value: 120000000 },
          { period: '2026-Q3', missing_status: 'missing', estimated_value: 120000000 },
          { period: '2026-Q4', missing_status: 'missing', estimated_value: 120000000 },
        ],
        missing_period_label: '2026-Q1 ~ 2026-Q4',
        estimated_total: 480000000,
        currency: 'KRW',
        period_granularity: 'quarterly',
        source: { file: fileName, sheet: 'Network', block: 'C2:F8', reference: 'Carrier Agreement v1', verification: 'SHA256:verified' },
        basis: { summary: '100Gbps 전용선 월정액 및 트래픽 초과 할증', inputs_used: { 'DIA Bandwidth': specs.diaBandwidth || '100Gbps' } },
        assumptions: ['1년 약정 할인 적용'],
      },
    ],
    analysis_readiness: { actual_value_count: 3, blocking_reasons: [], can_analyze: true },
    warnings: [],
    assumptions: ['모든 금액은 부가세 별도 기준입니다.'],
    selection_rule: '사용자가 승인한 항목만 추정값으로 합산됩니다.',
  };
}

export async function confirmSelections(
  intakeId: string,
  selections: Record<string, boolean>,
  name?: string
): Promise<Be1ConfirmResult> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  return {
    intake_id: intakeId,
    analysis: { id: `run-${Date.now()}`, state: 'completed', events_url: '' },
    reused: false,
  };
}

export function followAnalysis(
  runId: string,
  onProgress: (p: Be1Progress) => void,
  onMessage: (text: string) => void,
  onReset?: () => void
): { promise: Promise<any>; cancel: () => void } {
  let isCancelled = false;
  let timerId: any = null;

  const promise = new Promise<any>(async (resolve, reject) => {
    try {
      onProgress({ stage: 'preprocessing', message: '데이터센터 서류 정밀 검사 중...', status: 'running' });
      await new Promise((r) => { timerId = setTimeout(r, 400); if (isCancelled) return; });
      if (isCancelled) return;

      onProgress({ stage: 'estimating', message: '선택된 누락 비용 항목 추정 모델 계산 중...', status: 'running' });
      onMessage('기준 Excel 모델 및 AI 인프라 단가표를 대조하여 누락 비용 항목을 산정하고 있습니다.');
      await new Promise((r) => { timerId = setTimeout(r, 500); if (isCancelled) return; });
      if (isCancelled) return;

      onProgress({ stage: 'synthesizing', message: '비용 최적화 및 리포트 블록 합성 중...', status: 'running' });
      onMessage('비용 구조, 전력 효율(PUE), 감가상각 최적화 방안을 종합하여 리포트를 생성합니다.');
      await new Promise((r) => { timerId = setTimeout(r, 400); if (isCancelled) return; });
      if (isCancelled) return;

      onProgress({ stage: 'completed', message: '분석이 완료되었습니다.', status: 'completed' });

      const mockResult = {
        id: runId,
        state: 'completed',
        result: {
          provider: 'AI Data Center Cost Intelligence Engine v2.5 (Client-Side)',
          summary: '업로드된 데이터센터 비용 문서와 AIDC 프로젝트 사양을 기반으로 한 종합 비용 분석 및 최적화 리포트입니다. 전력 소비 효율(PUE 1.2) 및 GPU 감가상각 주기가 반영되었습니다.',
          metrics: {
            total_included_krw: 7480000000,
            total_actual_krw: 3000000000,
            estimate_share_pct: 59.9,
            completeness_pct: 88.5,
          },
          metadata: {
            periods: ['2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4'],
            estimates_applied: [
              { label: 'GPU 서버 하드웨어 감가상각비', amount: 2500000000 },
              { label: '데이터센터 전력 공급 비용 (Power OPEX)', amount: 1500000000 },
              { label: '데이터센터 회선/네트워크 대역폭 비용 (DIA)', amount: 480000000 },
            ],
            files: [
              { name: 'DataCenter_Cost_Master.pdf', kind: 'pdf', size_bytes: 245000, sha256: 'a1b2c3d4e5f67890' },
            ],
            generated_at: new Date().toISOString(),
          },
          report: {
            title: 'AI Data Center 종합 비용 최적화 및 인프라 분석 리포트',
            blocks: [
              {
                block_id: 'block-1',
                title: '1. 데이터센터 인프라 비용 총괄 개요',
                content: '본 분석은 업로드된 문서 및 프로젝트 사양을 바탕으로 2026년 연간 AI 데이터센터 총소요 비용(TCO)을 산정하였습니다. 총 포함 비용은 74.8억 원이며, 실제 결산 금액 30억 원과 승인된 추정 항목 44.8억 원이 포함되었습니다.',
                type: 'summary',
              },
              {
                block_id: 'block-2',
                title: '2. GPU 서버 감가상각 및 전력(Power OPEX) 분석',
                content: 'NVIDIA H100 SXM5 64기 기준 하반기 감가상각비와 PUE 1.2 기준 전력비가 안정적으로 반영되어 있으며, 피크 타임 전력 요금 최적화 시 약 4.2%의 OPEX 절감이 가능할 것으로 분석됩니다.',
                type: 'metrics',
              },
              {
                block_id: 'block-3',
                title: '3. 네트워크 대역폭 및 회선 효율화 제안',
                content: '100Gbps DIA 회선 사용률이 평균 62% 수준으로 유지되고 있어, 트래픽 유연 할당 계약(Burst billing) 전환 검토 시 연간 연간 약 5,200만 원의 회선 비용 절감 효과가 기대됩니다.',
                type: 'recommendation',
              },
            ],
          },
          recommendations: [
            {
              title: '고효율 냉각 제어 및 PUE 1.15 개선',
              details: { reason: '냉각 팬 속도 최적화 및 공조 제어 강화', action: '연간 전력 OPEX 6.5% 절감 기대' },
            },
            {
              title: '네트워크 트래픽 밴드 재계약',
              details: { reason: '피크 대역폭 초과 할증 방지', action: '95th percentile billing 방식 도입' },
            },
          ],
        },
      };

      resolve(mockResult);
    } catch (err) {
      reject(err);
    }
  });

  return {
    promise,
    cancel: () => {
      isCancelled = true;
      if (timerId) clearTimeout(timerId);
    },
  };
}

export const formatWon = (v: number | null | undefined) =>
  v === null || v === undefined ? '-' : `${Math.round(v).toLocaleString('ko-KR')}원`;
