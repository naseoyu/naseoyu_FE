/**
 * [BE1 연동] 업로드 → 누락 항목 확인 → 추정값 선택 → 분석(SSE) → 리포트
 *
 * 모든 요청은 같은 출처의 /v1/... 로 보내며, FE Express(server.ts)가 BE(FastAPI, 기본 http://127.0.0.1:8010)로 전달한다.
 * 금액은 서버가 계산·보관한다. FE 는 추정 항목별 적용 여부(true/false)만 보낸다.
 */
import type { AidcProjectSpecs, UploadedDataCenterDoc } from '../types';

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

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { error: text || `서버 오류 (${res.status})`, code: 'NON_JSON' };
  }
  if (!res.ok) {
    const b = (body ?? {}) as Partial<Be1ApiError> & { detail?: unknown };
    throw new Be1RequestError(res.status, {
      error: b.error || (typeof b.detail === 'string' ? b.detail : `서버 오류 (${res.status})`),
      code: b.code || 'HTTP_' + res.status,
      details: b.details,
    });
  }
  return body as T;
}

function base64ToBlob(b64: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes]);
}

export function specsPayload(specs: AidcProjectSpecs, datacenterName?: string) {
  const gpuSystemsPayload =
    specs.gpuSystems
      ?.filter((g) => Boolean(g.gpuSystemType || g.gpuCount))
      .map((g) => ({
        gpuSystemType: g.gpuSystemType || undefined,
        gpuCount: g.gpuCount || undefined,
      })) ?? [];

  return {
    datacenterName: datacenterName || undefined,
    commencementDate: specs.commencementDate || undefined,
    usageDuration: specs.usageDuration || undefined,
    gpuSystemType: specs.gpuSystemType || undefined,
    gpuCount: specs.gpuCount || undefined,
    gpuSystems: gpuSystemsPayload.length > 0 ? gpuSystemsPayload : undefined,
    storageCapacity: specs.storageCapacity || undefined,
    diaBandwidth: specs.diaBandwidth || undefined,
    marginRate: specs.marginRate || undefined,
  };
}

export async function requestPreview(
  docs: UploadedDataCenterDoc[],
  specs: AidcProjectSpecs,
  datacenterName?: string,
  signal?: AbortSignal
): Promise<Be1Preview> {
  const form = new FormData();
  const skipped: string[] = [];
  for (const d of docs) {
    if (!d.base64Data) {
      skipped.push(d.originalFileName || d.name);
      continue;
    }
    form.append('files', base64ToBlob(d.base64Data), d.originalFileName || d.name);
  }
  if (skipped.length === docs.length) {
    throw new Be1RequestError(422, {
      error: '원본 파일이 있는 문서가 없습니다. 샘플 문서 대신 CSV·DOCX·PDF 파일을 직접 업로드하세요.',
      code: 'NO_FILE_CONTENT',
      details: skipped,
    });
  }
  form.append('specs', JSON.stringify(specsPayload(specs, datacenterName)));
  const res = await fetch('/v1/intake/preview', { method: 'POST', body: form, signal });
  return parse<Be1Preview>(res);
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

export async function confirmSelections(
  intakeId: string,
  selections: Record<string, boolean>,
  name?: string
): Promise<Be1ConfirmResult> {
  const res = await fetch(`/v1/intake/${intakeId}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ selections, ...(name ? { name } : {}) }),
  });
  return parse<Be1ConfirmResult>(res);
}

export interface Be1Progress {
  stage: string;
  message: string;
  status?: string;
}

/** SSE 구독. completed/failed 에서 스트림을 닫고 백엔드 저장 상태가 completed 인 경우에만 결과를 반환한다. */
export function followAnalysis(
  runId: string,
  onProgress: (p: Be1Progress) => void,
  onMessage: (text: string) => void,
  onReset?: () => void
): { promise: Promise<any>; cancel: () => void } {
  let source: EventSource | null = null;
  const promise = new Promise<any>((resolve, reject) => {
    source = new EventSource(`/v1/analyses/${runId}/events`);
    const seen = new Set<string>();
    source.addEventListener('progress', (e) => {
      const ev = e as MessageEvent;
      if (ev.lastEventId && seen.has(ev.lastEventId)) return;
      if (ev.lastEventId) seen.add(ev.lastEventId);
      const d = JSON.parse(ev.data);
      onProgress({ stage: d.stage, message: d.message, status: d.status });
    });
    source.addEventListener('agent_message', (e) => onMessage(JSON.parse((e as MessageEvent).data).text));
    source.addEventListener('reset', () => {
      seen.clear();
      onReset?.();
      onMessage('분석을 다시 시도합니다. 이전 진행 기록은 초기화됩니다.');
    });
    source.addEventListener('completed', async () => {
      source?.close();
      try {
        const saved = await parse<any>(await fetch(`/v1/analyses/${runId}`));
        if (saved?.state && saved.state !== 'completed') {
          reject(new Error(saved.error || `백엔드 분석이 완료 상태가 아닙니다 (${saved.state}).`));
          return;
        }
        resolve(saved);
      } catch (err) {
        reject(err);
      }
    });
    source.addEventListener('failed', (e) => {
      source?.close();
      let msg = '분석에 실패했습니다.';
      try {
        msg = JSON.parse((e as MessageEvent).data).message || msg;
      } catch {
        /* keep default */
      }
      reject(new Error(msg));
    });
    source.onerror = async () => {
      // 연결이 끊긴 경우: 이미 끝났는지 조회 (EventSource 는 자동 재연결)
      try {
        const saved = await parse<any>(await fetch(`/v1/analyses/${runId}`));
        if (saved.state === 'completed') {
          source?.close();
          resolve(saved);
        } else if (saved.state === 'failed' || saved.state === 'cancelled') {
          source?.close();
          reject(new Error(saved.error || '분석이 완료되지 않았습니다.'));
        }
      } catch {
        /* 재연결을 기다린다 */
      }
    };
  });
  return { promise, cancel: () => source?.close() };
}

export const formatWon = (v: number | null | undefined) =>
  v === null || v === undefined ? '-' : `${Math.round(v).toLocaleString('ko-KR')}원`;
