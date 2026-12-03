import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import crypto from 'crypto';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_FILE = path.resolve(DATA_DIR, 'store.json');

interface StoredUser {
  id: string;
  username: string;
  usernameLower: string;
  passwordHash: string;
  createdAt: string;
}

interface StoredHistoryEntry {
  id: string;
  userId: string;
  entry: Record<string, unknown>;
  updatedAt: string;
}

interface AppDataStore {
  users: StoredUser[];
  histories: StoredHistoryEntry[];
}

const revokedTokenIds = new Set<string>();

function loadStore(): AppDataStore {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      return { users: [], histories: [] };
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<AppDataStore>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      histories: Array.isArray(parsed.histories) ? parsed.histories : [],
    };
  } catch (err) {
    console.warn('[store] Failed to read store, initializing empty store:', err);
    return { users: [], histories: [] };
  }
}

function saveStore(store: AppDataStore): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = path.resolve(DATA_DIR, `store.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STORE_FILE);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

interface SessionTokenPayload {
  sub: string;
  username: string;
  jti: string;
  exp: number;
}

function signSessionToken(user: StoredUser): string {
  const payload: SessionTokenPayload = {
    sub: user.id,
    username: user.username,
    jti: crypto.randomUUID(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf-8');
  const expectedBuf = Buffer.from(expectedSig, 'utf-8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf-8')
    ) as SessionTokenPayload;
    if (!payload.sub || !payload.jti || typeof payload.exp !== 'number') {
      return null;
    }
    if (Date.now() > payload.exp) return null;
    if (revokedTokenIds.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function getAuthenticatedUser(req: Request): StoredUser | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const store = loadStore();
  return store.users.find((u) => u.id === payload.sub) ?? null;
}

function validateCredentials(
  usernameRaw: unknown,
  passwordRaw: unknown
): { ok: true; username: string; password: string } | { ok: false; error: string } {
  if (typeof usernameRaw !== 'string' || typeof passwordRaw !== 'string') {
    return { ok: false, error: '아이디와 비밀번호를 모두 입력해 주세요.' };
  }
  const username = usernameRaw.trim();
  const password = passwordRaw;

  if (username.length < 2 || username.length > 30) {
    return { ok: false, error: '아이디는 2자 이상 30자 이하로 입력해 주세요.' };
  }
  if (!/^[a-zA-Z0-9가-힣._-]+$/.test(username)) {
    return {
      ok: false,
      error: '아이디는 영문, 숫자, 한글, 밑줄(_), 마침표(.), 하이픈(-)만 사용할 수 있습니다.',
    };
  }
  if (password.length < 4 || password.length > 100) {
    return { ok: false, error: '비밀번호는 4자 이상 100자 이하로 입력해 주세요.' };
  }
  return { ok: true, username, password };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapGeminiError(err: unknown): { status: number; message: string; code: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid') || lower.includes('400')) {
    return {
      status: 400,
      code: 'API_KEY_ERROR',
      message: 'Gemini API 키가 유효하지 않거나 권한이 없습니다. Settings > Secrets 패널에서 GEMINI_API_KEY를 확인해 주세요.',
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message: 'API 요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.',
    };
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: `요청한 AI 모델(${MODEL_NAME})을 찾을 수 없습니다. 모델 구성을 확인해 주세요.`,
    };
  }

  return {
    status: 500,
    code: 'GEMINI_ERROR',
    message: `AI 분석 요청 처리 중 오류가 발생했습니다: ${rawMessage}`,
  };
}

interface IncomingDocPayload {
  id: string;
  name: string;
  sizeBytes: number;
  pageCount: number;
  sourceType: 'local_upload' | 'preset_sample';
  documentSummary?: string;
  base64Data?: string;
}

const CORE_TAXONOMY_CONTEXT = `
[데이터센터 11대 표준 비용 분석 체계]
1. 전력료 (사용량 연동 비용): IT 로드(GPU/서버) 및 공조 냉각 전력 소비량 연동 기본 전력비
2. 인터넷 전용 회선 서비스 (고정비): 백본망 연동 대역폭(100G/400G), BGP/IX 피어링 고정 이용료
3. 발전기 연료비 (사용량 연동 비용): 비상 디젤 발전기 비축 연료 및 시운전 연료비
4. 공업용수 및 냉각 비용 (사용량 연동 비용): 냉각탑 증발수, 블로우다운 보충수 및 냉각수 순환 처리 용수비
5. GPU 시스템 감가상각비 (자산 감가상각비): AI 가속기(GPU/NPU), HGX, InfiniBand 장비 감가상각(3~5년 정액법)
6. 데이터센터 구축 감가상각비 (자산 감가상각비): 건물 토목, 기초 골조, 하중 보강 및 외벽 구조물 상각
7. Fit-out 공사 감가상각비 (자산 감가상각비): 이중마루, 케이블 트레이, 격벽 밀폐 및 내부 인테리어 상각
8. 액체냉각 구축 감가상각비 (자산 감가상각비): CDU, QD 배관, 매니폴드 및 액침 수조 감가상각
9. 시설 운영 외주용역비 (고정비): 전기·기계·방재 24/7 상주 외주 전문 인력 용역비
10. NW 운영 외주용역비 (고정비): 스위칭 패브릭, 광케이블 라우팅, NOC 관제 외주 용역비
11. 수선유지비 (사용량 연동 비용): 건물/전원/환경/네트워크/제조사(OEM)/액체냉각 유지보수비

[조건부 입력 비용 원칙]
- 상수도 식수(수도세 인상률 연동), 정규직 인건비, 소모품비(미입력 시 임의 0원 추정 금지), 보험료, 세금과공과, 인증·검사 지급수수료(산정 제외 상태 구분)

[기본 경제·물가 반영 기준]
- 달러 환율: 1300 USD (1,300원/USD 기준 환산)
- 전기세 인상률: 연 3%
- 수도세 인상률: 연 3%
- 물가인상률: 연 3%
`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const validated = validateCredentials(req.body?.username, req.body?.password);
    if (!validated.ok) {
      return res.status(400).json({ error: validated.error });
    }

    const store = loadStore();
    const usernameLower = validated.username.toLowerCase();
    if (store.users.some((u) => u.usernameLower === usernameLower)) {
      return res.status(409).json({
        error: '이미 사용 중인 아이디입니다. 다른 아이디를 입력해 주세요.',
      });
    }

    const newUser: StoredUser = {
      id: `usr_${crypto.randomUUID()}`,
      username: validated.username,
      usernameLower,
      passwordHash: hashPassword(validated.password),
      createdAt: new Date().toISOString(),
    };

    store.users.push(newUser);
    saveStore(store);

    const token = signSessionToken(newUser);
    return res.status(201).json({
      token,
      user: {
        id: newUser.id,
        username: newUser.username,
        createdAt: newUser.createdAt,
      },
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const validated = validateCredentials(req.body?.username, req.body?.password);
    if (!validated.ok) {
      return res.status(400).json({ error: validated.error });
    }

    const store = loadStore();
    const usernameLower = validated.username.toLowerCase();
    const user = store.users.find((u) => u.usernameLower === usernameLower);

    if (!user || !verifyPassword(validated.password, user.passwordHash)) {
      return res.status(401).json({
        error: '아이디 또는 비밀번호가 올바르지 않습니다.',
      });
    }

    const token = signSessionToken(user);
    return res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        createdAt: user.createdAt,
      },
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      const payload = verifySessionToken(token);
      if (payload?.jti) {
        revokedTokenIds.add(payload.jti);
      }
    }
    return res.json({ ok: true });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: '로그인이 필요합니다.' });
    }
    return res.json({
      user: {
        id: user.id,
        username: user.username,
        createdAt: user.createdAt,
      },
    });
  });

  app.get('/api/history', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: '로그인이 필요합니다.' });
    }
    const store = loadStore();
    const entries = store.histories
      .filter((h) => h.userId === user.id)
      .map((h) => h.entry)
      .sort((a, b) => {
        const seqA = typeof a.sequenceNumber === 'number' ? a.sequenceNumber : 0;
        const seqB = typeof b.sequenceNumber === 'number' ? b.sequenceNumber : 0;
        return seqA - seqB;
      });
    return res.json({ entries });
  });

  app.post('/api/history', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: '로그인이 필요합니다.' });
    }
    const entry = req.body?.entry;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return res.status(400).json({ error: '유효한 분석 결과 데이터가 아닙니다.' });
    }

    const rawEntry = entry as Record<string, unknown>;
    if (typeof rawEntry.id !== 'string' || !rawEntry.id.trim()) {
      return res.status(400).json({ error: '분석 결과 ID가 누락되었습니다.' });
    }

    const sanitizedDocs = Array.isArray(rawEntry.documents)
      ? rawEntry.documents.map((doc) => {
          if (!doc || typeof doc !== 'object') return doc;
          const { base64Data: _omit, ...rest } = doc as Record<string, unknown>;
          return rest;
        })
      : [];

    const sanitizedEntry: Record<string, unknown> = {
      ...rawEntry,
      documents: sanitizedDocs,
    };

    const store = loadStore();
    const existingIdx = store.histories.findIndex(
      (h) => h.id === rawEntry.id && h.userId === user.id
    );

    const record: StoredHistoryEntry = {
      id: rawEntry.id,
      userId: user.id,
      entry: sanitizedEntry,
      updatedAt: new Date().toISOString(),
    };

    if (existingIdx >= 0) {
      store.histories[existingIdx] = record;
    } else {
      // Keep max 50 saved history entries per user
      const userEntries = store.histories.filter((h) => h.userId === user.id);
      if (userEntries.length >= 50) {
        const oldestId = userEntries[0]?.id;
        if (oldestId) {
          store.histories = store.histories.filter(
            (h) => !(h.userId === user.id && h.id === oldestId)
          );
        }
      }
      store.histories.push(record);
    }

    saveStore(store);
    return res.json({ ok: true, entry: sanitizedEntry });
  });

  app.delete('/api/history/:id', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: '로그인이 필요합니다.' });
    }
    const entryId = req.params.id;
    if (!entryId) {
      return res.status(400).json({ error: '삭제할 기록 ID가 필요합니다.' });
    }

    const store = loadStore();
    const beforeCount = store.histories.length;
    store.histories = store.histories.filter(
      (h) => !(h.id === entryId && h.userId === user.id)
    );
    if (store.histories.length !== beforeCount) {
      saveStore(store);
    }
    return res.json({ ok: true });
  });

  app.post('/api/inspect-documents', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY가 설정되지 않았습니다. Settings > Secrets 패널에서 API 키를 확인해 주세요.',
      });
    }

    try {
      const { documents = [], aidcSpecs } = req.body as {
        documents: IncomingDocPayload[];
        aidcSpecs?: {
          commencementDate?: string;
          usageDuration?: string;
          gpuSystemType?: string;
          gpuConfig?: string;
          gpuCoolingType?: string;
          storageCapacity?: string;
          storagePerGpuRequirement?: string;
          diaBandwidth?: string;
        };
      };

      if (!Array.isArray(documents) || documents.length === 0) {
        return res.status(400).json({
          code: 'NO_DOCUMENTS',
          error: '읽을 문서가 없습니다. PDF를 업로드하거나 샘플 문서를 선택해 주세요.',
        });
      }

      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
      const docDescriptions = documents.map((doc, idx) => {
        if (doc.base64Data) {
          parts.push({
            inlineData: {
              mimeType: 'application/pdf',
              data: doc.base64Data,
            },
          });
        }
        return `- 문서 ${idx + 1}: ${doc.name} (유형: ${doc.sourceType === 'preset_sample' ? '표준 샘플 규격' : '사용자 업로드 PDF'}, 약 ${doc.pageCount}페이지, 용량 ${(doc.sizeBytes / (1024 * 1024)).toFixed(2)}MB)\n  요약/메타정보: ${doc.documentSummary || '업로드된 PDF 원본 참조'}`;
      });

      const specsBlock = aidcSpecs
        ? `
[사용자 입력 AIDC 인프라 및 운영 조건]
- 가동 시점: ${aidcSpecs.commencementDate || '미입력'}
- 사용 기간: ${aidcSpecs.usageDuration || '미입력'}
- GPU System: ${aidcSpecs.gpuSystemType || '미입력'}${aidcSpecs.gpuConfig || aidcSpecs.gpuCoolingType ? ` (${[aidcSpecs.gpuConfig, aidcSpecs.gpuCoolingType].filter(Boolean).join(', ')})` : ''}
- Storage: ${aidcSpecs.storageCapacity || '미입력'}
- DIA Bandwidth: ${aidcSpecs.diaBandwidth || '미입력'}
`
        : '';

      const promptText = `
다음은 사용자가 업로드한 AI 데이터센터 비용/운영 관련 문서 목록입니다.
[업로드된 문서 목록 (${documents.length}건)]
${docDescriptions.join('\n')}
${specsBlock}
${CORE_TAXONOMY_CONTEXT}

[지시사항]
1. 위 업로드된 문서(첨부 PDF 원문 및 문서 설명)를 정밀하게 읽고, 1번부터 11번까지 11대 표준 비용 항목이 각각 문서에 실제로 존재하는지(금액, 단가, 내역 또는 명시적 항목 포함 여부)를 판별하세요.
   - 1. 전력료
   - 2. 인터넷 전용 회선 서비스
   - 3. 발전기 연료비
   - 4. 공업용수 및 냉각 비용
   - 5. GPU 시스템 감가상각비
   - 6. 데이터센터 구축 감가상각비
   - 7. Fit-out 공사 감가상각비
   - 8. 액체냉각 구축 감가상각비
   - 9. 시설 운영 외주용역비
   - 10. NW 운영 외주용역비
   - 11. 수선유지비
2. 문서에 존재하는 항목은 existsInDocument: true 로 표시하고, detectedValue에 문서에서 확인된 금액/단가/요약 내용을 적고 estimatedValue는 "-" 로 반환하세요.
3. 문서에 존재하지 않거나 근거 수치가 누락된 항목은 existsInDocument: false 로 표시하고, detectedValue는 "미기재"로 적고, estimatedValue에는 해당 데이터센터 규모·GPU 사양·문서 맥락을 고려한 합리적인 엔터프라이즈 시장 기준 추정 비용(예: "월 약 1,200만 원" 또는 "연 약 $180,000")을 제시하세요.
4. 반드시 1번부터 11번까지 11개 항목 모두를 누락 없이 반환하세요.
`;

      parts.push({ text: promptText });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          systemInstruction:
            '당신은 AI 데이터센터 비용 감사 전문가입니다. 사용자가 업로드한 문서에서 11대 표준 비용 항목 각각의 존재 여부(O/X)를 정확히 판별하고, 누락된 항목에 대해서는 참고용 추정치를 제시하는 JSON을 반환하세요.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemNumber: { type: Type.INTEGER },
                    itemName: { type: Type.STRING },
                    existsInDocument: { type: Type.BOOLEAN },
                    detectedValue: { type: Type.STRING },
                    estimatedValue: { type: Type.STRING },
                    estimateBasis: { type: Type.STRING },
                  },
                  required: [
                    'itemNumber',
                    'itemName',
                    'existsInDocument',
                    'detectedValue',
                    'estimatedValue',
                    'estimateBasis',
                  ],
                },
              },
            },
            required: ['items'],
          },
        },
      });

      const rawText = (response.text ?? '{"items":[]}').trim();
      const parsed = JSON.parse(rawText) as {
        items?: Array<{
          itemNumber: number;
          itemName: string;
          existsInDocument: boolean;
          detectedValue: string;
          estimatedValue: string;
          estimateBasis: string;
        }>;
      };

      return res.json({
        items: Array.isArray(parsed.items) ? parsed.items : [],
        inspectedAt: new Date().toISOString(),
        modelUsed: MODEL_NAME,
      });
    } catch (err) {
      console.error('[/api/inspect-documents] Gemini error:', err);
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({
        code: mapped.code,
        error: mapped.message,
      });
    }
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY가 설정되지 않았습니다. Settings > Secrets 패널에서 API 키를 확인해 주세요.',
      });
    }

    try {
      const {
        documents = [],
        analysisTitle = '',
        isAdditional = false,
        analysisRequest = '',
        requestMemo = '',
        timeframe = 'all',
        focusArea = 'all',
        aidcSpecs,
        costItemSelections = [],
      } = req.body as {
        documents: IncomingDocPayload[];
        analysisTitle?: string;
        isAdditional?: boolean;
        analysisRequest?: string;
        requestMemo?: string;
        timeframe?: string;
        focusArea?: string;
        aidcSpecs?: {
          commencementDate?: string;
          usageDuration?: string;
          gpuSystemType?: string;
          gpuConfig?: string;
          gpuCoolingType?: string;
          storageCapacity?: string;
          storagePerGpuRequirement?: string;
          diaBandwidth?: string;
        };
        costItemSelections?: Array<{
          itemNumber: number;
          name: string;
          existsInDocument: boolean;
          detectedValue: string;
          estimatedValue: string;
          includeEstimate: boolean;
        }>;
      };

      if (!Array.isArray(documents) || documents.length === 0) {
        return res.status(400).json({
          code: 'NO_DOCUMENTS',
          error: '분석할 문서를 최소 1개 이상 선택하거나 업로드해 주세요.',
        });
      }

      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];

      const docDescriptions = documents.map((doc, idx) => {
        if (doc.base64Data) {
          parts.push({
            inlineData: {
              mimeType: 'application/pdf',
              data: doc.base64Data,
            },
          });
        }
        return `- 문서 ${idx + 1}: ${doc.name} (유형: ${doc.sourceType === 'preset_sample' ? '표준 샘플 규격' : '사용자 업로드 PDF'}, 약 ${doc.pageCount}페이지, 용량 ${(doc.sizeBytes / (1024 * 1024)).toFixed(2)}MB)\n  요약/메타정보: ${doc.documentSummary || '업로드된 PDF 원본 참조'}`;
      });

      const specsBlock = aidcSpecs
        ? `
[사용자 입력 AIDC 인프라 및 운영 조건]
1. AIDC 사용 시점, GPU서버 가동 시점(Commencement date): ${aidcSpecs.commencementDate || '미입력'}
2. AIDC 사용 기간: ${aidcSpecs.usageDuration || '미입력'}
3. 사용하고자 하는 GPU System 종류: ${aidcSpecs.gpuSystemType || '미입력'}${aidcSpecs.gpuConfig || aidcSpecs.gpuCoolingType ? `\n   - GPU 구성 / 권장 냉각 방식: ${[aidcSpecs.gpuConfig, aidcSpecs.gpuCoolingType].filter(Boolean).join(', ')}` : ''}
4. Storage 구축 용량: ${aidcSpecs.storageCapacity || '미입력'}${aidcSpecs.storagePerGpuRequirement ? `\n   - GPU System 1개당 Storage 필요량: ${aidcSpecs.storagePerGpuRequirement}` : ''}
5. 사용하고자 하는 인터넷전용회선(DIA) Bandwidth: ${aidcSpecs.diaBandwidth || '미입력'}
`
        : '';

      const inspectionBlock =
        Array.isArray(costItemSelections) && costItemSelections.length > 0
          ? `
[STEP 1 문서 내 11대 비용 항목 존재 여부 및 사용자 추정치 반영 결정]
${costItemSelections
  .map((item) => {
    if (item.existsInDocument) {
      return `- ${item.itemNumber}. ${item.name}: [문서 존재: O] 확인 내역(${item.detectedValue})`;
    }
    return `- ${item.itemNumber}. ${item.name}: [문서 존재: X] 추정치(${item.estimatedValue}) · 사용자 반영 선택: ${item.includeEstimate ? '체크됨(추정치 포함하여 분석)' : '미체크(추정치 미반영 · 산정 제외)'}`;
  })
  .join('\n')}
`
          : '';

      const promptText = `
다음은 사용자가 업로드한 데이터센터 비용·운영 관련 문서 목록과 맞춤 분석 요청 사항입니다.

[업로드된 문서 목록 (${documents.length}건)]
${docDescriptions.join('\n')}
${specsBlock}${inspectionBlock}
[사용자 맞춤 분석 요청 사항]
- 분석 회차 제목: "${analysisTitle.trim() || '미지정'}"${isAdditional ? ' (이전 결과에 서류를 추가 업로드한 추가 분석 회차)' : ''}
- 직접 입력 요청: "${analysisRequest.trim() || '업로드된 문서를 바탕으로 11대 표준 비용 항목 전반과 최적화 방안을 분석해줘'}"
- 사용자 요청 요약 메모: "${requestMemo.trim() || '없음'}"
- 선택된 분석 기간 조건: ${timeframe}
- 선택된 중점 영역 조건: ${focusArea}

${CORE_TAXONOMY_CONTEXT}

[지시사항]
1. 사용자의 요청 사항("${analysisRequest.trim() || '전체 표준 분석'}")과 기간/중점 조건을 최우선으로 반영하여 분석 결과를 생성하세요.
   - 예: 사용자가 "3년치만 분석해줘"라고 했다면 3년(36개월) 기간 관점에서 비용 추이, 감가상각/OPEX 영향, 3년 누적 시사점을 중심으로 작성하세요.
   - 예: 사용자가 "전력료 중점으로 분석해줘"라고 했다면 1번 전력료 및 4번 냉각 비용 중심으로 세부 분석과 절감 방안을 집중 배치하세요.
   - 문서가 여러 개인 경우 각 문서의 역할과 교차 분석 결과를 documentInsights에 명확히 정리하세요.
2. STEP 1의 11대 항목별 O/X 및 추정치 반영 체크 결과를 엄격히 준수하세요:
   - 문서에 존재하지 않고(X) 사용자가 추정치 반영을 체크한 항목은 제시된 추정치를 반영하여 산출하되 "추정치 반영"임을 명시하세요.
   - 문서에 존재하지 않고(X) 추정치 반영이 미체크된 항목은 임의로 0원 추정하지 말고 "미입력/산정 제외"로 구분하세요.
3. 데이터 무결성 원칙: 문서에 명시되지 않은 조건부 비용을 임의로 0원 처리하지 말고 미입력/검토 필요 항목은 명확히 구분하세요.
4. [25개 세부 항목 연차별 원가 표(forecast25Data) 추출 규칙]
   업로드된 문서에 포함된 25개 세부 비용 항목별 연차별(Y-1년차, Y년, Y+1년, Y+2년, Y+3년, Y+4년) 금액을 원(KRW) 단위 정수로 정확히 추출하여 forecast25Data에 채우세요.
   - 25개 항목 번호 및 정확한 명칭:
     1. 전력료
     2. 인터넷전용회선서비스
     3. 연료비_발전기
     4. 상수도_식수
     5. 공업용수_냉각
     6. 감가상각비_GPU_System
     7. 감가상각비_DC구축
     8. 감가상각비_Fit-out공사
     9. 감가상각비_액체냉각구축
     10. 인건비_정규직
     11. 외주용역비_시설운영
     12. 외주용역비_NW운영
     13. 수선유지비_건물
     14. 수선유지비_기타
     15. 수선유지비_전원설비
     16. 수선유지비_환경설비
     17. 수선유지비_NW설비
     18. 수선유지비_제조사유지보수
     19. 수선유지비_액체냉각
     20. 소모품비_시설운영
     21. 소모품비_NW운영
     22. 지급수수료_센터운영
     23. 지급수수료_인증검사
     24. 보험료
     25. 세금과공과
   - 문서의 표에 기초(startDate), 기말(endDate), 사용개월수(months)가 있으면 그대로 추출하고, 없으면 사용자 입력 가동 시점/기간 또는 표준 회계연도 기준으로 채우세요.
   - 문서가 억 원/백만 원/천 원/USD(1,300원 기준) 단위인 경우 반드시 원(KRW) 단위 정수로 환산하세요.
   - 문서에 해당 항목이 없거나 "-" 또는 0인 경우 0으로 반환하세요.
   - 문서에서 실제 수치 데이터를 1건 이상 추출했으면 hasExtractedForecast를 true로, 수치 표를 찾을 수 없으면 false로 반환하세요.
5. 모든 텍스트는 전문적인 한국어 엔터프라이즈 B2B FinOps 어조로 작성하세요.
`;

      parts.push({ text: promptText });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          systemInstruction:
            '당신은 AI 데이터센터 FinOps 및 인프라 비용 감사 전문가입니다. 사용자가 업로드한 복수의 문서와 구체적인 분석 요청 사항(예: 기간 한정, 특정 비용 항목 집중 분석, 문서 비교 등)을 정확히 반영해 구조화된 JSON 분석 결과와 25개 세부 비용 항목 연차별 원가 데이터를 반환하세요.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              appliedScopeLabel: {
                type: Type.STRING,
                description: '실제 적용된 분석 범위 요약 (예: "최근 3년(36개월) · 전력료 및 냉각 비용 중점")',
              },
              executiveSummary: {
                type: Type.STRING,
                description: '사용자 요청사항과 업로드 문서 내용을 반영한 3~4문장의 핵심 분석 요약',
              },
              keyMetrics: {
                type: Type.ARRAY,
                description: '사용자 요청에 맞춰 도출된 핵심 지표 3~4개',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    value: { type: Type.STRING },
                    context: { type: Type.STRING },
                  },
                  required: ['label', 'value', 'context'],
                },
              },
              highlightedItemNumbers: {
                type: Type.ARRAY,
                description: '사용자 요청과 가장 밀접한 11대 비용 항목 번호 목록 (1~11 사이의 정수)',
                items: { type: Type.INTEGER },
              },
              itemInsights: {
                type: Type.ARRAY,
                description: '주요 비용 항목별 맞춤 분석 코멘트',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemNumber: { type: Type.INTEGER },
                    focusNote: { type: Type.STRING },
                    priority: { type: Type.STRING, description: 'high, medium, normal 중 하나' },
                  },
                  required: ['itemNumber', 'focusNote', 'priority'],
                },
              },
              documentInsights: {
                type: Type.ARRAY,
                description: '업로드된 각 문서별 추출 역할 및 핵심 포인트',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    documentName: { type: Type.STRING },
                    detectedFocus: { type: Type.STRING },
                    keyFindings: { type: Type.STRING },
                  },
                  required: ['documentName', 'detectedFocus', 'keyFindings'],
                },
              },
              recommendations: {
                type: Type.ARRAY,
                description: '요청 조건에 맞춘 비용 최적화 실행 권고안 3~4개',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    impactEstimate: { type: Type.STRING },
                    actionDetail: { type: Type.STRING },
                  },
                  required: ['title', 'impactEstimate', 'actionDetail'],
                },
              },
              forecast25Extraction: {
                type: Type.OBJECT,
                description: '업로드된 문서에서 추출한 25개 세부 비용 항목별 6개 연차 원가 데이터',
                properties: {
                  hasExtractedForecast: { type: Type.BOOLEAN },
                  periods: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        key: { type: Type.STRING, description: 'yMinus1, y0, yPlus1, yPlus2, yPlus3, yPlus4 중 하나' },
                        label: { type: Type.STRING },
                        startDate: { type: Type.STRING },
                        endDate: { type: Type.STRING },
                        months: { type: Type.INTEGER },
                      },
                      required: ['key', 'label', 'startDate', 'endDate', 'months'],
                    },
                  },
                  items: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        itemNumber: { type: Type.INTEGER },
                        name: { type: Type.STRING },
                        yMinus1: { type: Type.NUMBER },
                        y0: { type: Type.NUMBER },
                        yPlus1: { type: Type.NUMBER },
                        yPlus2: { type: Type.NUMBER },
                        yPlus3: { type: Type.NUMBER },
                        yPlus4: { type: Type.NUMBER },
                      },
                      required: ['itemNumber', 'name', 'yMinus1', 'y0', 'yPlus1', 'yPlus2', 'yPlus3', 'yPlus4'],
                    },
                  },
                },
                required: ['hasExtractedForecast', 'periods', 'items'],
              },
            },
            required: [
              'appliedScopeLabel',
              'executiveSummary',
              'keyMetrics',
              'highlightedItemNumbers',
              'itemInsights',
              'documentInsights',
              'recommendations',
              'forecast25Extraction',
            ],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as Record<string, unknown>;

      // Normalize extracted 25-item forecast into dashboard-ready structure
      const defaultPeriods = [
        { key: 'yMinus1', label: 'Y-1년차', startDate: '2026-01-01', endDate: '2026-09-30', months: 9 },
        { key: 'y0', label: 'Y년', startDate: '2026-10-01', endDate: '2027-09-30', months: 12 },
        { key: 'yPlus1', label: 'Y+1년', startDate: '2027-10-01', endDate: '2028-09-30', months: 12 },
        { key: 'yPlus2', label: 'Y+2년', startDate: '2028-10-01', endDate: '2029-09-30', months: 12 },
        { key: 'yPlus3', label: 'Y+3년', startDate: '2029-10-01', endDate: '2030-09-30', months: 12 },
        { key: 'yPlus4', label: 'Y+4년', startDate: '2030-10-01', endDate: '2031-09-30', months: 12 },
      ];

      const extraction = parsed.forecast25Extraction as
        | {
            hasExtractedForecast?: boolean;
            periods?: Array<{
              key?: string;
              label?: string;
              startDate?: string;
              endDate?: string;
              months?: number;
            }>;
            items?: Array<{
              itemNumber?: number;
              yMinus1?: number;
              y0?: number;
              yPlus1?: number;
              yPlus2?: number;
              yPlus3?: number;
              yPlus4?: number;
            }>;
          }
        | undefined;

      const normalizedPeriods = defaultPeriods.map((dp, idx) => {
        const matched =
          extraction?.periods?.find((p) => p.key === dp.key) ??
          extraction?.periods?.[idx];
        return {
          key: dp.key,
          label: matched?.label?.trim() || dp.label,
          startDate: matched?.startDate?.trim() || dp.startDate,
          endDate: matched?.endDate?.trim() || dp.endDate,
          months:
            typeof matched?.months === 'number' && matched.months >= 0
              ? Math.round(matched.months)
              : dp.months,
        };
      });

      const normalizedMatrix: Record<number, Record<string, number>> = {};
      let nonZeroCount = 0;
      const toWonInt = (v: unknown) => {
        const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 0;
        return n > 0 ? n : 0;
      };

      for (let i = 1; i <= 25; i++) {
        const item = extraction?.items?.find((it) => Number(it.itemNumber) === i);
        const row = {
          yMinus1: toWonInt(item?.yMinus1),
          y0: toWonInt(item?.y0),
          yPlus1: toWonInt(item?.yPlus1),
          yPlus2: toWonInt(item?.yPlus2),
          yPlus3: toWonInt(item?.yPlus3),
          yPlus4: toWonInt(item?.yPlus4),
        };
        if (
          row.yMinus1 > 0 ||
          row.y0 > 0 ||
          row.yPlus1 > 0 ||
          row.yPlus2 > 0 ||
          row.yPlus3 > 0 ||
          row.yPlus4 > 0
        ) {
          nonZeroCount += 1;
        }
        normalizedMatrix[i] = row;
      }

      const forecast25Data = {
        hasExtractedForecast: Boolean(extraction?.hasExtractedForecast) && nonZeroCount > 0,
        periods: normalizedPeriods,
        matrix: normalizedMatrix,
      };

      const { forecast25Extraction: _omitRaw, ...restParsed } = parsed;

      return res.json({
        ...restParsed,
        forecast25Data,
        generatedAt: new Date().toISOString(),
        modelUsed: MODEL_NAME,
      });
    } catch (err) {
      console.error('[/api/analyze] Gemini error:', err);
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({
        code: mapped.code,
        error: mapped.message,
      });
    }
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY가 설정되지 않았습니다. Settings > Secrets 패널에서 API 키를 확인해 주세요.',
      });
    }

    try {
      const {
        message,
        history = [],
        documents = [],
        analysisRequest = '',
        requestMemo = '',
        analysisResult = null,
        currentPage = 'upload',
        aidcSpecs,
      } = req.body as {
        message: string;
        history?: Array<{ role: 'user' | 'assistant'; content: string }>;
        documents?: IncomingDocPayload[];
        analysisRequest?: string;
        requestMemo?: string;
        analysisResult?: Record<string, unknown> | null;
        currentPage?: string;
        aidcSpecs?: {
          commencementDate?: string;
          usageDuration?: string;
          gpuSystemType?: string;
          gpuConfig?: string;
          gpuCoolingType?: string;
          storageCapacity?: string;
          storagePerGpuRequirement?: string;
          diaBandwidth?: string;
        };
      };

      if (!message || !message.trim()) {
        return res.status(400).json({
          code: 'EMPTY_MESSAGE',
          error: '프롬프트 내용을 입력해 주세요.',
        });
      }

      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];

      // Attach inline PDFs (limit total inline PDF attachments in chat to avoid huge payloads)
      let attachedPdfCount = 0;
      const docSummaryLines = (documents || []).map((d, idx) => {
        if (d.base64Data && attachedPdfCount < 3) {
          attachedPdfCount += 1;
          parts.push({
            inlineData: {
              mimeType: 'application/pdf',
              data: d.base64Data,
            },
          });
        }
        return `${idx + 1}. ${d.name} (${d.pageCount}p, ${d.documentSummary || '업로드 PDF'})`;
      });

      const historyText = history
        .slice(-8)
        .map((m) => `${m.role === 'user' ? '사용자' : '어시스턴트'}: ${m.content}`)
        .join('\n');

      const chatSpecsBlock = aidcSpecs
        ? `
- 사용자 입력 AIDC 조건:
  1) AIDC 사용 시점, GPU서버 가동 시점(Commencement date): ${aidcSpecs.commencementDate || '미입력'}
  2) AIDC 사용 기간: ${aidcSpecs.usageDuration || '미입력'}
  3) GPU System 종류: ${aidcSpecs.gpuSystemType || '미입력'}${aidcSpecs.gpuConfig || aidcSpecs.gpuCoolingType ? ` (GPU 구성 / 권장 냉각: ${[aidcSpecs.gpuConfig, aidcSpecs.gpuCoolingType].filter(Boolean).join(', ')})` : ''}
  4) Storage 구축 용량: ${aidcSpecs.storageCapacity || '미입력'}${aidcSpecs.storagePerGpuRequirement ? ` (GPU System 1개당 Storage 필요량: ${aidcSpecs.storagePerGpuRequirement})` : ''}
  5) 인터넷전용회선(DIA) Bandwidth: ${aidcSpecs.diaBandwidth || '미입력'}`
        : '';

      const contextText = `
[현재 워크스페이스 상태]
- 현재 화면: ${currentPage}
- 연결된 문서 (${documents.length}건):
${docSummaryLines.length > 0 ? docSummaryLines.join('\n') : '없음 (아직 문서가 업로드되지 않았습니다)'}
- 현재 설정된 분석 요청 사항: "${analysisRequest || '미입력'}"${requestMemo.trim() ? `\n- 사용자 요청사항 요약 메모:\n${requestMemo.trim()}` : ''}${chatSpecsBlock}
${analysisResult ? `- 현재 대시보드 분석 결과 요약: ${JSON.stringify(analysisResult).slice(0, 3000)}` : ''}

${CORE_TAXONOMY_CONTEXT}

${historyText ? `[이전 대화 내역]\n${historyText}\n` : ''}
[사용자 질문 / 요청]
${message.trim()}

실무 FinOps 전문가로서 간결하고 명확하게 한국어로 답변하세요. 표나 항목 번호가 필요하면 읽기 쉽게 정리하세요.
`;

      parts.push({ text: contextText });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          systemInstruction:
            '당신은 AI Data Center Cost Intelligence 플랫폼의 상시 LLM 어시스턴트입니다. 사용자가 서류 업로드, LLM 분석, 비용 분석 결과 어느 단계에 있든 업로드된 문서와 11대 데이터센터 비용 체계를 바탕으로 즉시 분석·질의응답·요청사항 구체화를 도와줍니다. 확인되지 않은 수치를 임의로 지어내지 말고, 미입력 항목은 미입력으로 안내하세요.',
        },
      });

      return res.json({
        reply: (response.text ?? '').trim() || '응답을 생성하지 못했습니다. 다시 시도해 주세요.',
      });
    } catch (err) {
      console.error('[/api/chat] Gemini error:', err);
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({
        code: mapped.code,
        error: mapped.message,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
