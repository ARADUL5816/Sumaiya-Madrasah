import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  QpPermissionsConfig,
  QpQuestion,
  QpQuestionPaper,
  QpReferenceTemplate,
  QpSourcePage,
} from '../types/questionPaper';

export const QP_COLLECTIONS = {
  sources: 'qpSources',
  templates: 'qpTemplates',
  bank: 'qpQuestionBank',
  papers: 'qpPapers',
  settings: 'settings',
} as const;

const LOCAL_KEYS = {
  sources: 'sumaiya_qp_sources_v1',
  templates: 'sumaiya_qp_templates_v1',
  bank: 'sumaiya_qp_bank_v1',
  papers: 'sumaiya_qp_papers_v1',
  perms: 'sumaiya_qp_perms_v1',
} as const;

export const DEFAULT_QP_PERMISSIONS: QpPermissionsConfig = {
  teachersCanApprove: false,
  teachersCanDeleteBank: false,
  requireOcrApproval: true,
};

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalQpSnapshot() {
  return {
    sources: loadLocal<QpSourcePage[]>(LOCAL_KEYS.sources, []),
    templates: loadLocal<QpReferenceTemplate[]>(LOCAL_KEYS.templates, []),
    bank: loadLocal<QpQuestion[]>(LOCAL_KEYS.bank, []),
    papers: loadLocal<QpQuestionPaper[]>(LOCAL_KEYS.papers, []),
    permissions: loadLocal<QpPermissionsConfig>(LOCAL_KEYS.perms, DEFAULT_QP_PERMISSIONS),
  };
}

export function persistLocalQpSnapshot(snap: {
  sources: QpSourcePage[];
  templates: QpReferenceTemplate[];
  bank: QpQuestion[];
  papers: QpQuestionPaper[];
  permissions: QpPermissionsConfig;
}): void {
  saveLocal(LOCAL_KEYS.sources, snap.sources);
  saveLocal(LOCAL_KEYS.templates, snap.templates);
  saveLocal(LOCAL_KEYS.bank, snap.bank);
  saveLocal(LOCAL_KEYS.papers, snap.papers);
  saveLocal(LOCAL_KEYS.perms, snap.permissions);
}

export type CloudSyncNotice = 'ok' | 'permission_denied' | 'offline' | 'error';

export async function fetchAllQpFromCloud(): Promise<{
  status: CloudSyncNotice;
  sources?: QpSourcePage[];
  templates?: QpReferenceTemplate[];
  bank?: QpQuestion[];
  papers?: QpQuestionPaper[];
}> {
  if (!navigator.onLine) return { status: 'offline' };
  try {
    const [srcSnap, tplSnap, bankSnap, paperSnap] = await Promise.all([
      getDocs(query(collection(db, QP_COLLECTIONS.sources), limit(200))),
      getDocs(query(collection(db, QP_COLLECTIONS.templates), limit(100))),
      getDocs(query(collection(db, QP_COLLECTIONS.bank), limit(400))),
      getDocs(query(collection(db, QP_COLLECTIONS.papers), limit(120))),
    ]);
    return {
      status: 'ok',
      sources: srcSnap.docs.map((d) => d.data() as QpSourcePage),
      templates: tplSnap.docs.map((d) => d.data() as QpReferenceTemplate),
      bank: bankSnap.docs.map((d) => d.data() as QpQuestion),
      papers: paperSnap.docs.map((d) => d.data() as QpQuestionPaper),
    };
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'permission-denied') return { status: 'permission_denied' };
    return { status: navigator.onLine ? 'error' : 'offline' };
  }
}

async function saveDocSafe(colName: string, id: string, data: unknown): Promise<CloudSyncNotice> {
  if (!navigator.onLine) return 'offline';
  try {
    await setDoc(doc(db, colName, id), stripUndefined(data as Record<string, unknown>));
    return 'ok';
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'permission-denied') return 'permission_denied';
    console.warn(`[QP Cloud] save failed (${colName}/${id}):`, err);
    return navigator.onLine ? 'error' : 'offline';
  }
}

async function deleteDocSafe(colName: string, id: string): Promise<CloudSyncNotice> {
  if (!navigator.onLine) return 'offline';
  try {
    await deleteDoc(doc(db, colName, id));
    return 'ok';
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'permission-denied') return 'permission_denied';
    return navigator.onLine ? 'error' : 'offline';
  }
}

export const cloudSaveSourcePage = (page: QpSourcePage) =>
  saveDocSafe(QP_COLLECTIONS.sources, page.id, page);

export const cloudDeleteSourcePage = (id: string) =>
  deleteDocSafe(QP_COLLECTIONS.sources, id);

export const cloudSaveTemplate = (tpl: QpReferenceTemplate) =>
  saveDocSafe(QP_COLLECTIONS.templates, tpl.id, tpl);

export const cloudDeleteTemplate = (id: string) =>
  deleteDocSafe(QP_COLLECTIONS.templates, id);

export const cloudSaveBankQuestion = (q: QpQuestion) =>
  saveDocSafe(QP_COLLECTIONS.bank, q.id, q);

export const cloudDeleteBankQuestion = (id: string) =>
  deleteDocSafe(QP_COLLECTIONS.bank, id);

export const cloudSavePaper = (paper: QpQuestionPaper) =>
  saveDocSafe(QP_COLLECTIONS.papers, paper.id, paper);

export const cloudDeletePaper = (id: string) =>
  deleteDocSafe(QP_COLLECTIONS.papers, id);

export const cloudSaveQpPermissions = (perms: QpPermissionsConfig) =>
  saveDocSafe(QP_COLLECTIONS.settings, 'qpConfig', perms);

export function createQpId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function calculateSectionRequiredMarks(
  count: number,
  marksPerQuestion: number,
  requiredCount?: number,
): number {
  const effective =
    typeof requiredCount === 'number' && requiredCount > 0 && requiredCount <= count
      ? requiredCount
      : count;
  return Math.round(effective * marksPerQuestion * 100) / 100;
}

export function calculatePaperTotalMarks(
  questions: QpQuestion[],
  sections: Array<{ name: string; requiredCount?: number; marksPerQuestion?: number }>,
): number {
  const selected = questions.filter((q) => q.selected);
  if (selected.length === 0) return 0;

  // Group selected questions by section so optional rules ("any 5 of 7") compute accurately!
  const bySection = new Map<string, QpQuestion[]>();
  for (const q of selected) {
    const key = q.sectionName || 'General';
    const arr = bySection.get(key) ?? [];
    arr.push(q);
    bySection.set(key, arr);
  }

  let total = 0;
  for (const [secName, qs] of bySection.entries()) {
    const secDef = sections.find((s) => s.name === secName);
    if (secDef && typeof secDef.requiredCount === 'number' && secDef.requiredCount > 0 && secDef.requiredCount < qs.length) {
      const topMarks = [...qs]
        .sort((a, b) => b.marks - a.marks)
        .slice(0, secDef.requiredCount)
        .reduce((acc, q) => acc + (Number(q.marks) || 0), 0);
      total += topMarks;
    } else {
      total += qs.reduce((acc, q) => acc + (Number(q.marks) || 0), 0);
    }
  }
  return Math.round(total * 100) / 100;
}

export interface QpApiError {
  message: string;
  code?: string;
}

export async function callQuestionPaperApi<T>(payload: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/question-paper', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  let body: { ok?: boolean; data?: T; error?: string; code?: string } = {};
  try {
    body = (await res.json()) as { ok?: boolean; data?: T; error?: string; code?: string };
  } catch {
    // Non-JSON response
  }
  if (!res.ok || !body.ok || body.data === undefined) {
    throw new Error(body.error || `Server error (${res.status}). Please retry.`);
  }
  return body.data;
}
