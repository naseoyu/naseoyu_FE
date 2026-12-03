import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AidcProjectSpecs,
  AnalysisHistoryEntry,
  AuthUser,
  CustomAnalysisResult,
  UploadedDataCenterDoc,
} from '../types';

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const MAX_ID_LEN = 128;
export const MAX_USERNAME_LEN = 60;
export const MAX_EMAIL_LEN = 120;
export const MAX_TITLE_LEN = 200;
export const MAX_MEMO_LEN = 2000;
export const MAX_REQUEST_LEN = 5000;
export const MAX_DOCS_COUNT = 25;
export const MAX_DOC_NAME_LEN = 300;
export const MAX_SCOPE_LABEL_LEN = 500;
export const MAX_EXEC_SUMMARY_LEN = 5000;

function truncateStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.slice(0, maxLen);
}

function sanitizeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, MAX_ID_LEN);
  return cleaned.length > 0 && VALID_ID_REGEX.test(cleaned)
    ? cleaned
    : `hist_${Date.now()}`;
}

function sanitizeAidcSpecs(specs: AidcProjectSpecs): Record<string, string> {
  const out: Record<string, string> = {};
  const entries: Array<[keyof AidcProjectSpecs, number]> = [
    ['commencementDate', 100],
    ['usageDuration', 100],
    ['usageEndDate', 100],
    ['gpuSystemType', 120],
    ['gpuConfig', 120],
    ['gpuCoolingType', 120],
    ['storageCapacity', 120],
    ['storagePerGpuRequirement', 120],
    ['diaBandwidth', 120],
  ];
  for (const [key, maxLen] of entries) {
    const v = specs[key];
    if (typeof v === 'string') {
      out[key] = v.slice(0, maxLen);
    }
  }
  return out;
}

function sanitizeDocuments(docs: UploadedDataCenterDoc[]) {
  return docs.slice(0, MAX_DOCS_COUNT).map((docItem) => {
    const cleanDoc: Record<string, unknown> = {
      id: truncateStr(docItem.id || `doc_${Date.now()}`, MAX_ID_LEN),
      name: truncateStr(docItem.name || '문서', MAX_DOC_NAME_LEN) || '문서',
      sizeBytes:
        typeof docItem.sizeBytes === 'number' && Number.isFinite(docItem.sizeBytes)
          ? Math.max(0, Math.round(docItem.sizeBytes))
          : 0,
      uploadedAt:
        docItem.uploadedAt instanceof Date
          ? docItem.uploadedAt.toISOString()
          : typeof docItem.uploadedAt === 'string'
            ? docItem.uploadedAt
            : new Date().toISOString(),
      pageCount:
        typeof docItem.pageCount === 'number' && Number.isFinite(docItem.pageCount)
          ? Math.max(0, Math.round(docItem.pageCount))
          : 0,
      sourceType:
        docItem.sourceType === 'preset_sample' ? 'preset_sample' : 'local_upload',
    };
    if (typeof docItem.originalFileName === 'string') {
      cleanDoc.originalFileName = docItem.originalFileName.slice(0, MAX_DOC_NAME_LEN);
    }
    if (typeof docItem.isCustomTitle === 'boolean') {
      cleanDoc.isCustomTitle = docItem.isCustomTitle;
    }
    if (typeof docItem.documentSummary === 'string') {
      cleanDoc.documentSummary = docItem.documentSummary.slice(0, 1000);
    }
    if (typeof docItem.note === 'string') {
      cleanDoc.note = docItem.note.slice(0, 1000);
    }
    return cleanDoc;
  });
}

function stripUndefinedDeep(value: unknown): unknown {
  if (value === undefined) return null;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item));
  }
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) {
      result[k] = stripUndefinedDeep(v);
    }
  }
  return result;
}

function sanitizeResult(
  res: CustomAnalysisResult | null
): Record<string, unknown> | null {
  if (!res || typeof res !== 'object') return null;
  const out: Record<string, unknown> = {};
  if (typeof res.appliedScopeLabel === 'string') {
    out.appliedScopeLabel = res.appliedScopeLabel.slice(0, MAX_SCOPE_LABEL_LEN);
  }
  if (typeof res.executiveSummary === 'string') {
    out.executiveSummary = res.executiveSummary.slice(0, MAX_EXEC_SUMMARY_LEN);
  }
  if (Array.isArray(res.keyMetrics)) {
    out.keyMetrics = stripUndefinedDeep(res.keyMetrics.slice(0, 20));
  }
  if (Array.isArray(res.highlightedItemNumbers)) {
    out.highlightedItemNumbers = res.highlightedItemNumbers
      .slice(0, 20)
      .filter((n) => typeof n === 'number' && Number.isFinite(n));
  }
  if (Array.isArray(res.itemInsights)) {
    out.itemInsights = stripUndefinedDeep(res.itemInsights.slice(0, 30));
  }
  if (Array.isArray(res.documentInsights)) {
    out.documentInsights = stripUndefinedDeep(res.documentInsights.slice(0, 30));
  }
  if (Array.isArray(res.recommendations)) {
    out.recommendations = stripUndefinedDeep(res.recommendations.slice(0, 20));
  }
  if (res.forecast25Data && typeof res.forecast25Data === 'object') {
    out.forecast25Data = stripUndefinedDeep(res.forecast25Data);
  }
  if (typeof res.generatedAt === 'string') {
    out.generatedAt = res.generatedAt.slice(0, 100);
  }
  if (typeof res.modelUsed === 'string') {
    out.modelUsed = res.modelUsed.slice(0, 100);
  }
  return out;
}

export async function usernameToAuthEmail(username: string): Promise<string> {
  const normalized = username.trim().toLowerCase();
  const bytes = new TextEncoder().encode(normalized);
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', bytes);
    const hashHex = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `u_${hashHex.slice(0, 40)}@aidc.local`;
  }
  let hash = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 16777619);
  }
  const hexFallback = Array.from(bytes.slice(0, 12), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
  return `u_${(hash >>> 0).toString(16)}_${hexFallback}@aidc.local`;
}

export async function ensureUserProfile(
  firebaseUser: User,
  preferredUsername?: string
): Promise<AuthUser> {
  const uid = firebaseUser.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  const fallbackName =
    preferredUsername?.trim() ||
    firebaseUser.displayName?.trim() ||
    firebaseUser.email?.split('@')[0]?.trim() ||
    '사용자';
  const safeUsername = fallbackName.slice(0, MAX_USERNAME_LEN) || '사용자';
  const safeEmail = (firebaseUser.email || '').slice(0, MAX_EMAIL_LEN);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  if (existingSnap.exists()) {
    const data = existingSnap.data();
    const currentName =
      typeof data.username === 'string' ? data.username.trim() : '';
    if (
      preferredUsername?.trim() &&
      (!currentName || currentName.startsWith('u_')) &&
      currentName !== safeUsername
    ) {
      try {
        await updateDoc(userRef, {
          username: safeUsername,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, userPath);
      }
      return {
        id: uid,
        username: safeUsername,
        email: typeof data.email === 'string' ? data.email : safeEmail,
        createdAt:
          typeof data.createdAt?.toDate === 'function'
            ? data.createdAt.toDate().toISOString()
            : undefined,
      };
    }

    return {
      id: uid,
      username: currentName || safeUsername,
      email: typeof data.email === 'string' ? data.email : safeEmail,
      createdAt:
        typeof data.createdAt?.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : undefined,
    };
  }

  try {
    await setDoc(userRef, {
      uid,
      username: safeUsername,
      email: safeEmail,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, userPath);
  }

  return {
    id: uid,
    username: safeUsername,
    email: safeEmail,
    createdAt: new Date().toISOString(),
  };
}

export function subscribeUserHistories(
  uid: string,
  onEntries: (entries: AnalysisHistoryEntry[]) => void,
  onFatalError?: (err: Error) => void
): Unsubscribe {
  const collectionPath = `users/${uid}/histories`;
  const q = query(
    collection(db, 'users', uid, 'histories'),
    where('ownerId', '==', uid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const entries: AnalysisHistoryEntry[] = snapshot.docs.map((docSnap, idx) => {
        const raw = docSnap.data();
        const docs = Array.isArray(raw.documents)
          ? raw.documents.map((d: Record<string, unknown>) => ({
              ...(d as unknown as UploadedDataCenterDoc),
              uploadedAt: d.uploadedAt
                ? new Date(String(d.uploadedAt))
                : new Date(),
            }))
          : [];
        const createdIso =
          typeof raw.createdAt?.toDate === 'function'
            ? raw.createdAt.toDate().toISOString()
            : typeof raw.createdAt === 'string'
              ? raw.createdAt
              : new Date().toISOString();
        return {
          id: typeof raw.id === 'string' ? raw.id : docSnap.id,
          runKey: typeof raw.runKey === 'number' ? raw.runKey : Date.now(),
          sequenceNumber:
            typeof raw.sequenceNumber === 'number' ? raw.sequenceNumber : idx + 1,
          title: typeof raw.title === 'string' ? raw.title : '비용 분석',
          memo: typeof raw.memo === 'string' ? raw.memo : '',
          analysisRequest:
            typeof raw.analysisRequest === 'string' ? raw.analysisRequest : '',
          timeframe: raw.timeframe || 'all',
          focusArea: raw.focusArea || 'all',
          aidcSpecs: (raw.aidcSpecs || {}) as AidcProjectSpecs,
          documents: docs,
          result: (raw.result ?? null) as CustomAnalysisResult | null,
          createdAt: createdIso,
          isAdditional: Boolean(raw.isAdditional),
          addedDocCount:
            typeof raw.addedDocCount === 'number' ? raw.addedDocCount : undefined,
        };
      });

      entries.sort((a, b) => a.sequenceNumber - b.sequenceNumber);
      onEntries(entries);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, collectionPath);
      } catch (wrapped) {
        if (onFatalError && wrapped instanceof Error) {
          onFatalError(wrapped);
        }
      }
    }
  );
}

export async function saveHistoryEntryToFirestore(
  uid: string,
  entry: AnalysisHistoryEntry
): Promise<void> {
  const safeId = sanitizeDocId(entry.id);
  const docPath = `users/${uid}/histories/${safeId}`;
  const docRef = doc(db, 'users', uid, 'histories', safeId);

  const safeTitle =
    truncateStr(entry.title?.trim() || '데이터센터 비용 분석', MAX_TITLE_LEN) ||
    '데이터센터 비용 분석';
  const safeSeq = Math.min(
    100000,
    Math.max(1, Math.round(entry.sequenceNumber || 1))
  );
  const safeRunKey =
    typeof entry.runKey === 'number' && entry.runKey > 0
      ? entry.runKey
      : Date.now();
  const safeAddedCount =
    typeof entry.addedDocCount === 'number' && Number.isFinite(entry.addedDocCount)
      ? Math.min(100, Math.max(0, Math.round(entry.addedDocCount)))
      : 0;

  const mutableFields = {
    runKey: safeRunKey,
    sequenceNumber: safeSeq,
    title: safeTitle,
    memo: truncateStr(entry.memo || '', MAX_MEMO_LEN),
    analysisRequest: truncateStr(entry.analysisRequest || '', MAX_REQUEST_LEN),
    timeframe: ['all', '1y', '3y', '5y'].includes(entry.timeframe)
      ? entry.timeframe
      : 'all',
    focusArea: [
      'all',
      'power',
      'depreciation',
      'opex_only',
      'maintenance',
    ].includes(entry.focusArea)
      ? entry.focusArea
      : 'all',
    aidcSpecs: sanitizeAidcSpecs(entry.aidcSpecs),
    documents: sanitizeDocuments(entry.documents || []),
    result: sanitizeResult(entry.result ?? null),
    isAdditional: Boolean(entry.isAdditional),
    addedDocCount: safeAddedCount,
    updatedAt: serverTimestamp(),
  };

  let existingSnap;
  try {
    existingSnap = await getDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, docPath);
  }

  if (existingSnap.exists()) {
    try {
      await updateDoc(docRef, mutableFields);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
    return;
  }

  try {
    await setDoc(docRef, {
      id: safeId,
      ownerId: uid,
      ...mutableFields,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, docPath);
  }
}

export async function deleteHistoryEntryFromFirestore(
  uid: string,
  entryId: string
): Promise<void> {
  const safeId = sanitizeDocId(entryId);
  const docPath = `users/${uid}/histories/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'histories', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}
