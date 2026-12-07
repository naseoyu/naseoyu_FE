# BE1 누락 비용 선택 흐름 — FE 변경 사항

흐름: **파일 업로드 → 데이터 확인 → 누락값 선택 → 분석 → 보고서** (기존: 업로드 → Gemini 분석 → 결과)

## Gemini 제거 (2026-12-07)

Gemini 가 문서를 읽고 "시장 기준 추정치"·분석 결과를 만들어 주던 기능을 모두 삭제했다. 비용 계산은 BE1(기준 Excel 모델 재현 + Agent), 자연어 채팅은 BE 의 OpenAI(`/v1/chat`)가 담당한다.

| 삭제 | 대체 |
|---|---|
| `server.ts` `/api/inspect-documents` (Gemini 문서 검사·LLM 추정치) | BE `/v1/intake/preview` (추출·누락 분류·Excel 모델 추정) |
| `server.ts` `/api/analyze` (Gemini 분석·25개 표 생성) | BE `/v1/intake/{id}/confirm` → `/v1/analyses` (BE1 Agent) |
| `server.ts` `/api/chat` (Gemini 채팅) | BE `/v1/chat` (OpenAI, 키는 `naseoyu_BE/be1/.env`) |
| `src/pages/AnalysisLoadingPage.tsx` | `MissingCostSelectionModal` 의 SSE 진행 단계 |
| `App.tsx` 문서 검사 상태·토글, `UploadPage.tsx` STEP1 패널, `CostItemInspection` 타입 | 모달의 데이터 확인·누락값 선택 |
| `package.json` `@google/genai`, `.env.example` `GEMINI_API_KEY`, `metadata.json` Gemini capability | – |

`bun.lock` 에는 `@google/genai` 항목이 남아 있다(bun 미설치로 재생성 못 함). FE 담당이 `bun install` 로 lock 을 갱신해야 한다.

## 변경 파일

| 파일 | 변경 | FE 담당과 충돌 가능성 |
|---|---|---|
| `src/components/be1/MissingCostSelectionModal.tsx` | 신규. 데이터 확인·추정값 체크박스(기본 해제)·근거 보기·추정 불가 사유·선택 확인·분석 진행(SSE)·리포트 | 낮음 |
| `src/services/be1Api.ts` | 신규. `/v1/intake/preview`, `/confirm`, SSE 구독 | 낮음 |
| `src/App.tsx` | 분석 시작·추가 분석·사이드바 "분석 실행" → 모달. Gemini 검사 로직 삭제 | **높음** |
| `src/pages/UploadPage.tsx` | CSV·DOCX 허용, GPU System 개수 입력, STEP1(Gemini) 패널 삭제 | **높음** |
| `src/components/llm/PromptSidebar.tsx` | `/api/chat` → `/v1/chat`, 문서 원문(base64) 미전송 | 중간 |
| `src/pages/DashboardPreviewPage.tsx` | BE1 리포트 카드, Gemini 안내 문구 교체 | 낮음 |
| `src/types/cost.ts` | `gpuCount?`, `Be1AnalysisReport`, `be1Report?`; `CostItemInspection` 삭제 | 낮음 |
| `server.ts` | Gemini 코드 삭제, `/v1/intake`·`/v1/analyses`·`/v1/chat` 을 `BE_API_BASE` 로 프록시 | 중간 |

## OpenAI 설정

FE 에는 키를 두지 않는다. `naseoyu_BE/be1/.env`:
```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=<멘토가 지정한 모델>
LLM_MODE=auto
```
키가 없으면 채팅은 503 `OPENAI_NOT_CONFIGURED` 를 반환한다(가짜 답변 없음). 분석 리포트의 시계열 설명은 키가 없으면 템플릿 문장을 쓴다.

## 확인 결과와 한계

- `npx tsc --noEmit` 오류 0.
- 브라우저에서 직접 클릭하는 수동 테스트는 아직 하지 않음.
- 실제 OpenAI 키로 채팅을 호출해 보지 않음(가짜 클라이언트 주입 테스트만).
- `npm install` 은 기존 peer 충돌(esbuild ^0.25 vs vite 8)로 `--legacy-peer-deps` 필요.
- 25개 항목 표(`CostForecastSection`)는 BE1 이 `forecast25Data` 를 주지 않아 `src/data/costForecastData.ts` 의 **고정 예시 금액**이 표시된다(Gemini 계산은 아님). 실제 값으로 오해되지 않도록 처리 필요.
