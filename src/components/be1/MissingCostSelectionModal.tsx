/**
 * [BE1 연동] 데이터 확인 → 누락값(추정값) 선택 → 분석 진행 → 리포트
 *
 * 규칙
 * - 추정값 체크박스는 모두 해제 상태로 시작한다(자동 적용 금지). 체크하지 않은 항목은 분석에서 제외된다.
 * - 추정할 수 없는 항목은 금액 없이 사유만 표시한다.
 * - '선택 확인' 체크 후에만 분석을 시작하며, 분석 중에는 선택을 바꿀 수 없다.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Loader2,
  PlayCircle,
  X,
} from 'lucide-react';
import type { AidcProjectSpecs, CustomAnalysisResult, UploadedDataCenterDoc } from '../../types';
import {
  Be1AnalysisRunState,
  Be1Estimate,
  Be1Preview,
  Be1Progress,
  Be1RequestError,
  confirmSelections,
  followAnalysis,
  formatWon,
  isSelectable,
  requestPreview,
} from '../../services/be1Api';

type Step = 'extracting' | 'review' | 'running' | 'done' | 'error';

interface Props {
  open: boolean;
  docs: UploadedDataCenterDoc[];
  specs: AidcProjectSpecs;
  analysisTitle: string;
  verifiedPreview?: Be1Preview | null;
  onPreviewResolved?: (preview: Be1Preview) => void;
  onPreviewError?: (message: string, details: string[]) => void;
  onAnalysisStateChange?: (state: Be1AnalysisRunState) => void;
  onClose: () => void;
  onCompleted: (result: CustomAnalysisResult) => void;
}

const STATUS_TEXT: Record<Be1Estimate['calculation_status'], string> = {
  estimated: '추정 가능',
  partially_estimated: '일부 기간 추정',
  unavailable: '추정 불가',
  not_applicable: '해당 없음',
  policy_excluded: '조건부 항목(추정 미제공)',
};

const PERIOD_NAMES: Record<string, string> = {
  yMinus1: 'Y-1년차', y0: 'Y년', yPlus1: 'Y+1년', yPlus2: 'Y+2년', yPlus3: 'Y+3년', yPlus4: 'Y+4년',
};

function toDashboardResult(saved: any): CustomAnalysisResult {
  const r = saved.result;
  const m = r.metrics || {};
  const applied: string[] = (r.metadata?.estimates_applied || []).map((e: any) => e.label);
  return {
    appliedScopeLabel: `BE1 Agent · ${(r.metadata?.periods || []).length}개 기간 · 추정값 ${applied.length}개 항목 반영`,
    executiveSummary: r.summary,
    keyMetrics: [
      { label: '포함 비용 합계', value: formatWon(Number(m.total_included_krw)), context: '실제 값 + 사용자가 승인한 추정값' },
      { label: '실제 값 합계', value: formatWon(Number(m.total_actual_krw)), context: '업로드 파일에서 확인된 금액' },
      { label: '승인 추정값 비중', value: `${m.estimate_share_pct ?? '-'}%`, context: '기준 Excel 모델 계산값 (실제 결산 아님)' },
      { label: '데이터 완전성', value: `${m.completeness_pct ?? '-'}%`, context: '적용 대상 칸 중 값이 포함된 비율' },
    ],
    highlightedItemNumbers: [],
    itemInsights: [],
    documentInsights: (r.metadata?.files || []).map((f: any) => ({
      documentName: f.name,
      detectedFocus: `${String(f.kind).toUpperCase()} 업로드`,
      keyFindings: `${Math.round((f.size_bytes || 0) / 1024)}KB, SHA-256 ${String(f.sha256 || '').slice(0, 12)}…`,
    })),
    recommendations: (r.recommendations || []).map((x: any) => ({
      title: x.title,
      impactEstimate: '절감액 미산출(근거 데이터 없음)',
      actionDetail: `${x.details?.reason ?? ''} ${x.details?.action ?? ''}`.trim(),
    })),
    generatedAt: r.metadata?.generated_at,
    modelUsed: r.provider,
    be1Report: {
      analysisId: saved.id,
      title: r.report.title,
      blocks: r.report.blocks,
      summary: r.summary,
      metrics: m,
      estimatesApplied: applied,
    },
  };
}

export const ReportBlocks: React.FC<{ blocks: Array<{ id: string; text: string }> }> = ({ blocks }) => (
  <div className="space-y-4">
    {blocks.map((b) => (
      <section key={b.id} className="p-4 rounded-[10px] border border-slate-200 bg-white">
        {b.text.split('\n').map((line, i) => {
          if (line.startsWith('## '))
            return (
              <h4 key={i} className="text-sm font-bold text-[#172033] mb-2">
                {line.slice(3)}
              </h4>
            );
          const indent = line.startsWith('  - ');
          const bullet = indent || line.startsWith('- ');
          return (
            <p
              key={i}
              className={`text-xs leading-relaxed text-slate-700 ${bullet ? (indent ? 'pl-6' : 'pl-3') : ''}`}
            >
              {bullet ? '• ' : ''}
              {line.replace(/^\s*- /, '')}
            </p>
          );
        })}
      </section>
    ))}
  </div>
);

export const MissingCostSelectionModal: React.FC<Props> = ({
  open,
  docs,
  specs,
  analysisTitle,
  verifiedPreview = null,
  onPreviewResolved,
  onPreviewError,
  onAnalysisStateChange,
  onClose,
  onCompleted,
}) => {
  const [step, setStep] = useState<Step>('extracting');
  const [preview, setPreview] = useState<Be1Preview | null>(null);
  const [selections, setSelections] = useState<Record<string, boolean>>({});
  const [confirmed, setConfirmed] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<{ message: string; details: string[] } | null>(null);
  const [progress, setProgress] = useState<Be1Progress[]>([]);
  const [messages, setMessages] = useState<string[]>([]);
  const [result, setResult] = useState<CustomAnalysisResult | null>(null);
  const cancelRef = useRef<() => void>(() => undefined);

  const applyPreview = (p: Be1Preview) => {
    setPreview(p);
    // 자동 적용 금지: 모든 추정값은 '제외'(false)로 시작
    setSelections(Object.fromEntries(p.estimates.filter(isSelectable).map((e) => [e.estimate_id, false])));
    setStep('review');
  };

  const load = async (signal?: AbortSignal) => {
    setStep('extracting');
    setError(null);
    setConfirmed(false);
    try {
      const p = await requestPreview(docs, specs, analysisTitle, signal);
      applyPreview(p);
      onPreviewResolved?.(p);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const body = err instanceof Be1RequestError ? err.body : null;
      const msg = body?.error || (err instanceof Error ? err.message : '분석 서버와 연결할 수 없습니다.');
      const details = body?.details || [];
      setError({ message: msg, details });
      onPreviewError?.(msg, details);
      setStep('error');
    }
  };

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setProgress([]);
    setMessages([]);
    setResult(null);
    setError(null);
    setConfirmed(false);
    if (verifiedPreview) {
      applyPreview(verifiedPreview);
    } else {
      setPreview(null);
      void load(controller.signal);
    }
    return () => {
      controller.abort();
      cancelRef.current();
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectable = useMemo(() => (preview?.estimates || []).filter(isSelectable), [preview]);
  const others = useMemo(() => (preview?.estimates || []).filter((e) => !isSelectable(e)), [preview]);
  const blocking = preview?.analysis_readiness.blocking_reasons || [];
  const locked = step !== 'review';
  const selectedTotal = selectable
    .filter((e) => selections[e.estimate_id])
    .reduce((s, e) => s + (e.estimated_total || 0), 0);

  const startAnalysis = async () => {
    if (!preview || !confirmed || blocking.length > 0) return;
    setStep('running');
    setProgress([]);
    setMessages([]);
    setError(null);
    try {
      const c = await confirmSelections(preview.intake_id, selections, analysisTitle || undefined);
      onAnalysisStateChange?.({
        state: 'running',
        runId: c.analysis.id,
        stage: c.analysis.state || 'queued',
        message: '백엔드 분석 작업이 등록되었습니다.',
      });
      const follower = followAnalysis(
        c.analysis.id,
        (p) => {
          setProgress((prev) => [...prev, p]);
          onAnalysisStateChange?.({
            state: 'running',
            runId: c.analysis.id,
            stage: p.stage,
            message: p.message,
          });
        },
        (t) => setMessages((prev) => [...prev, t]),
        () => {
          setProgress([]);
        }
      );
      cancelRef.current = follower.cancel;
      const saved = await follower.promise;
      const converted = toDashboardResult(saved);
      setResult(converted);
      onAnalysisStateChange?.({
        state: 'completed',
        runId: c.analysis.id,
        stage: 'completed',
        message: '백엔드 분석이 완료되었습니다.',
      });
      setStep('done');
    } catch (err) {
      const body = err instanceof Be1RequestError ? err.body : null;
      const errMsg = body?.error || (err instanceof Error ? err.message : '분석 요청에 실패했습니다.');
      setError({
        message: errMsg,
        details: body?.details || [],
      });
      onAnalysisStateChange?.({
        state: 'failed',
        runId: null,
        stage: 'failed',
        message: errMsg,
      });
      setStep(body ? 'review' : 'error');
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="bg-white w-full max-w-4xl max-h-[92vh] rounded-[14px] shadow-xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-[#172033]">
              {step === 'done' ? '분석 리포트' : step === 'running' ? '분석 진행 중' : '데이터 확인 및 누락 항목 선택'}
            </h2>
            <p className="text-[11px] text-slate-500">파일 업로드 → 데이터 확인 → 누락값 선택 → 분석 → 보고서</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={step === 'running'}
            className="p-1.5 rounded-[8px] text-slate-500 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {step === 'extracting' && (
            <div className="flex items-center justify-between gap-3 text-sm text-slate-600">
              <span>업로드한 파일에서 비용 항목을 추출하고 누락 항목을 확인하고 있습니다.</span>
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600 shrink-0" />
            </div>
          )}

          {error && (
            <div className="p-3 rounded-[10px] border border-red-200 bg-red-50 text-xs text-red-700 space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4" />
                {error.message}
              </div>
              {error.details.map((d, i) => (
                <div key={i} className="pl-6">
                  {d}
                </div>
              ))}
            </div>
          )}

          {preview && (step === 'review' || step === 'running') && (
            <>
              {/* 1. 데이터 확인 */}
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#172033]">1. 추출된 데이터 확인</h3>
                  {blocking.length === 0 ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>완료</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 shrink-0">
                      <AlertCircle className="w-4 h-4 text-amber-600" />
                      <span>보완 필요</span>
                    </span>
                  )}
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {preview.files.map((f) => (
                    <div key={f.name} className="p-3 rounded-[10px] border border-slate-200 bg-slate-50 text-[11px] text-slate-600">
                      <div className="flex items-center gap-1.5 font-semibold text-[#172033]">
                        <FileText className="w-3.5 h-3.5" />
                        {f.name}
                      </div>
                      <div>
                        {f.kind.toUpperCase()} · 표 {f.tables_found}개 · 비용 항목 {f.items_found.length}개 · 기간 {f.periods_found.length}개
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(preview.missing_summary).map(([k, v]) => (
                    <span key={k} className="px-2 py-0.5 rounded-full bg-slate-100 text-[11px] text-slate-600">
                      {k} {v}칸
                    </span>
                  ))}
                </div>
                {preview.warnings.length > 0 && (
                  <ul className="text-[11px] text-amber-700 list-disc pl-5">
                    {preview.warnings.slice(0, 6).map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                )}
                {blocking.length > 0 && (
                  <div className="p-3 rounded-[10px] border border-red-200 bg-red-50 text-[11px] text-red-700">
                    <b>분석을 시작할 수 없습니다.</b>
                    <ul className="list-disc pl-5">
                      {blocking.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              {/* 2. 누락값 선택 */}
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#172033]">2. 누락 항목 추정값 선택</h3>
                  {confirmed && blocking.length === 0 ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>완료</span>
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-slate-400 shrink-0">선택 대기</span>
                  )}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  업로드한 파일에서 일부 비용 항목이 확인되지 않았습니다. 기준 모델을 사용해 계산한 추정값을 분석에 포함할지 선택해 주세요.
                </p>
                <p className="text-[11px] text-slate-500">{preview.selection_rule}</p>
                {selectable.length === 0 && (
                  <p className="text-[11px] text-slate-500">적용할 수 있는 추정값이 없습니다. 실제 값만으로 분석합니다.</p>
                )}
                {selectable.map((e) => (
                  <div key={e.estimate_id} className="rounded-[10px] border border-slate-200">
                    <label className="flex items-start gap-3 p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={Boolean(selections[e.estimate_id])}
                        disabled={locked}
                        onChange={(ev) => setSelections((s) => ({ ...s, [e.estimate_id]: ev.target.checked }))}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#172033]">{e.label}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-[#2563EB]">
                            {STATUS_TEXT[e.calculation_status]}
                          </span>
                          <span className="text-[10px] text-slate-400">{e.category === 'core' ? '기본 분석 항목' : '조건부 항목'}</span>
                        </div>
                        <div className="text-xs text-slate-600 tabular-nums">
                          추정 {formatWon(e.estimated_total)} · 단위 KRW(원) · 보완 기간 {e.missing_period_label}
                        </div>
                        {e.reason && <div className="text-[11px] text-amber-700">{e.reason}</div>}
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                        {selections[e.estimate_id] ? '적용' : '제외'}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setExpanded((x) => ({ ...x, [e.estimate_id]: !x[e.estimate_id] }))}
                      className="w-full flex items-center gap-1 px-3 pb-2 text-[11px] text-[#2563EB] cursor-pointer"
                    >
                      {expanded[e.estimate_id] ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      추정 근거 {expanded[e.estimate_id] ? '접기' : '보기'}
                    </button>
                    {expanded[e.estimate_id] && (
                      <div className="mx-3 mb-3 p-3 rounded-[8px] bg-slate-50 text-[11px] text-slate-600 space-y-1">
                        <div>{e.basis?.summary}</div>
                        <div>
                          출처: {e.source.file} · {e.source.block} · {e.source.reference}
                        </div>
                        <div>
                          입력 조건:{' '}
                          {Object.entries(e.basis?.inputs_used || {})
                            .map(([k, v]) => `${k} ${v}`)
                            .join(' / ')}
                        </div>
                        {e.assumptions.map((a, i) => (
                          <div key={i}>가정: {a}</div>
                        ))}
                        <div className="text-slate-400">{e.source.verification}</div>
                        <table className="mt-1 w-full tabular-nums">
                          <tbody>
                            {e.missing_periods.map((mp) => (
                              <tr key={mp.period}>
                                <td className="pr-3">{PERIOD_NAMES[mp.period] || mp.period}</td>
                                <td className="text-right">
                                  {mp.estimated_value === null ? mp.note || '추정 없음' : formatWon(mp.estimated_value)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}
                {others.length > 0 && (
                  <div className="rounded-[10px] border border-slate-200 p-3 space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-500">추정값을 제공하지 않는 누락 항목 (분석에서 제외)</div>
                    {others.map((e) => (
                      <div key={e.estimate_id} className="text-[11px] text-slate-600">
                        <b>{e.label}</b> — {STATUS_TEXT[e.calculation_status]}: {e.reason}
                      </div>
                    ))}
                  </div>
                )}
                <label className="flex items-start gap-2 p-3 rounded-[10px] bg-blue-50/60 border border-blue-200 text-xs text-[#172033] cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={confirmed}
                    disabled={locked}
                    onChange={(ev) => setConfirmed(ev.target.checked)}
                  />
                  <span>
                    선택 내용을 확인했습니다. 적용 {Object.values(selections).filter(Boolean).length}개 항목(추정 합계 {formatWon(selectedTotal)})만
                    분석에 포함하고, 체크하지 않은 추정값은 제외합니다.
                  </span>
                </label>
              </section>
            </>
          )}

          {(step === 'running' || (step === 'done' && result?.be1Report)) && (
            <section className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#172033]">3. 분석 진행 단계</h3>
                {step === 'done' && result?.be1Report ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>완료</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 shrink-0">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    <span>진행 중</span>
                  </span>
                )}
              </div>
              {step === 'running' && progress.length === 0 && (
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>분석 작업을 등록했습니다. 백엔드 응답을 기다리는 중입니다.</span>
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600 shrink-0" />
                </div>
              )}
              {progress.map((p, i) => {
                const isLastRunning = step === 'running' && i === progress.length - 1 && p.status !== 'completed';
                return (
                  <div key={i} className="flex items-center justify-between gap-2 text-xs text-slate-600">
                    <span>{p.message}</span>
                    {p.status === 'failed' ? (
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    ) : isLastRunning ? (
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </div>
                );
              })}
              {step === 'running' &&
                messages.map((m, i) => (
                  <div key={`m${i}`} className="text-[11px] text-slate-500 pl-3">
                    {m}
                  </div>
                ))}
            </section>
          )}

          {step === 'done' && result?.be1Report && (
            <>
              <div className="grid sm:grid-cols-3 gap-2">
                {[
                  { title: 'STEP 1. 데이터 확인', done: Boolean(preview && blocking.length === 0) },
                  { title: 'STEP 2. 누락 항목 및 분석', done: Boolean(confirmed && blocking.length === 0) },
                  { title: 'STEP 3. 리포트 생성', done: Boolean(result?.be1Report) },
                ].map((s) => (
                  <div
                    key={s.title}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] border text-xs font-semibold ${
                      s.done
                        ? 'border-emerald-200 bg-emerald-50/40 text-[#172033]'
                        : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    <span className="truncate">{s.title}</span>
                    {s.done && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                  </div>
                ))}
              </div>
              <ReportBlocks blocks={result.be1Report.blocks} />
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-6 py-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            disabled={step === 'running'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 border border-slate-200 rounded-[10px] hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> 이전 단계로 돌아가기
          </button>
          {step === 'error' && (
            <button
              type="button"
              onClick={() => void load()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-[10px] cursor-pointer"
            >
              다시 시도
            </button>
          )}
          {step === 'review' && (
            <button
              type="button"
              onClick={() => void startAnalysis()}
              disabled={!confirmed || blocking.length > 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-[10px] disabled:bg-slate-300 cursor-pointer disabled:cursor-not-allowed"
            >
              <PlayCircle className="w-4 h-4" /> 분석 진행
            </button>
          )}
          {step === 'done' && result && (
            <button
              type="button"
              onClick={() => onCompleted(result)}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-[10px] cursor-pointer"
            >
              대시보드로 이동
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default MissingCostSelectionModal;
