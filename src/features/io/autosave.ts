// localStorage への自動保存。共用 PC で個人情報が残らないよう
// OFF 設定と完全消去を用意する（設定自体も localStorage に保持）。
import { importDocument } from '../../domain/validate';
import type { GenogramDocument } from '../../domain/types';

const DOC_KEY = 'genogram:autosave';
const ENABLED_KEY = 'genogram:autosaveEnabled';

export function isAutosaveEnabled(): boolean {
  return localStorage.getItem(ENABLED_KEY) !== 'false';
}

export function setAutosaveEnabled(enabled: boolean): void {
  localStorage.setItem(ENABLED_KEY, String(enabled));
  if (!enabled) localStorage.removeItem(DOC_KEY);
}

export function saveToLocalStorage(doc: GenogramDocument): void {
  if (!isAutosaveEnabled()) return;
  try {
    localStorage.setItem(DOC_KEY, JSON.stringify(doc));
  } catch {
    // 容量超過などは黙って無視（自動保存はベストエフォート）
  }
}

export function loadFromLocalStorage(): GenogramDocument | null {
  const raw = localStorage.getItem(DOC_KEY);
  if (!raw) return null;
  try {
    const result = importDocument(JSON.parse(raw));
    return result.ok ? result.doc : null;
  } catch {
    return null;
  }
}

/** 自動保存データの完全消去（共用PC対策） */
export function wipeLocalStorage(): void {
  localStorage.removeItem(DOC_KEY);
}

export function hasAutosave(): boolean {
  return localStorage.getItem(DOC_KEY) !== null;
}
