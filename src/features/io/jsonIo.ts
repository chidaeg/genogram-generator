// JSON 保存/読込。読込は importDocument（Zod 検証＋参照整合＋自動配置）を通す。
import type { GenogramDocument } from '../../domain/types';
import { importDocument, type ImportResult } from '../../domain/validate';

function timestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
}

export function downloadJson(doc: GenogramDocument): void {
  const withDate = {
    ...doc,
    meta: { ...doc.meta, updatedAt: new Date().toISOString() },
  };
  const blob = new Blob([JSON.stringify(withDate, null, 2)], {
    type: 'application/json',
  });
  triggerDownload(blob, `${doc.meta.title || 'genogram'}_${timestamp()}.json`);
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function readJsonFile(file: File): Promise<ImportResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(String(reader.result));
        resolve(importDocument(json));
      } catch {
        resolve({ ok: false, errors: ['JSONとして読み取れないファイルです'] });
      }
    };
    reader.onerror = () =>
      resolve({ ok: false, errors: ['ファイルの読み込みに失敗しました'] });
    reader.readAsText(file);
  });
}

export function pickAndReadJson(): Promise<ImportResult | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      resolve(await readJsonFile(file));
    };
    // キャンセル時は何もしない（resolve されないが input は GC される）
    input.oncancel = () => resolve(null);
    input.click();
  });
}
