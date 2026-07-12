// テンプレート（雛形）の保存・管理。よく使う構成（標準的な社会資源セットなど）を
// 名前を付けて保存し、新しいケースの下敷きにする。
// localStorage に保持し外部送信しない（個人情報方針は autosave と同じ）。
import { nanoid } from 'nanoid';
import type { GenogramDocument } from '../../domain/types';
import { importDocument, type ImportResult } from '../../domain/validate';

const TEMPLATES_KEY = 'genogram:templates';

export interface TemplateEntry {
  id: string;
  name: string;
  updatedAt: string;
  doc: GenogramDocument;
}

function readAll(): TemplateEntry[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function writeAll(entries: TemplateEntry[]): boolean {
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false; // 容量超過など
  }
}

/** 更新日時の新しい順で一覧 */
export function listTemplates(): TemplateEntry[] {
  return readAll().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function saveTemplate(
  name: string,
  doc: GenogramDocument,
): TemplateEntry | null {
  const entry: TemplateEntry = {
    id: nanoid(8),
    name: name.trim() || '無題のテンプレート',
    updatedAt: new Date().toISOString(),
    doc: structuredClone(doc),
  };
  return writeAll([...readAll(), entry]) ? entry : null;
}

/** テンプレートの中身を現在の図で置き換える（名前は維持） */
export function overwriteTemplate(id: string, doc: GenogramDocument): boolean {
  const entries = readAll();
  if (!entries.some((e) => e.id === id)) return false;
  return writeAll(
    entries.map((e) =>
      e.id === id
        ? { ...e, doc: structuredClone(doc), updatedAt: new Date().toISOString() }
        : e,
    ),
  );
}

export function renameTemplate(id: string, name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed) return false;
  const entries = readAll();
  if (!entries.some((e) => e.id === id)) return false;
  return writeAll(
    entries.map((e) =>
      e.id === id ? { ...e, name: trimmed, updatedAt: new Date().toISOString() } : e,
    ),
  );
}

export function deleteTemplate(id: string): boolean {
  return writeAll(readAll().filter((e) => e.id !== id));
}

/** 適用時は通常の読込と同じ検証を通す（壊れたデータや旧形式への防波堤） */
export function loadTemplateDoc(entry: TemplateEntry): ImportResult {
  return importDocument(entry.doc);
}

/** 完全消去（共用PC対策）用 */
export function wipeTemplates(): void {
  localStorage.removeItem(TEMPLATES_KEY);
}
