// ドキュメント本体のストア。zundo(temporal) で Undo/Redo 対象にする。
// 選択状態・パン/ズームなど UI 状態は uiStore に分離（Undo 対象外）。
import { create } from 'zustand';
import { temporal } from 'zundo';
import type { GenogramDocument } from '../domain/types';
import { emptyDocument } from '../domain/types';

interface DocumentState {
  doc: GenogramDocument;
  setDoc: (doc: GenogramDocument) => void;
  updateDoc: (fn: (doc: GenogramDocument) => GenogramDocument) => void;
}

export const useDocumentStore = create<DocumentState>()(
  temporal(
    (set) => ({
      doc: emptyDocument(new Date().toISOString()),
      setDoc: (doc) => set({ doc }),
      updateDoc: (fn) => set((s) => ({ doc: fn(s.doc) })),
    }),
    {
      limit: 200,
      partialize: (state) => ({ doc: state.doc }),
      equality: (a, b) => a.doc === b.doc,
    },
  ),
);

export const undo = () => useDocumentStore.temporal.getState().undo();
export const redo = () => useDocumentStore.temporal.getState().redo();
/** ドラッグ中の連続更新を1回の Undo 単位にまとめるための一時停止 */
export const pauseHistory = () => useDocumentStore.temporal.getState().pause();
export const resumeHistory = () => useDocumentStore.temporal.getState().resume();
export const clearHistory = () => useDocumentStore.temporal.getState().clear();
