import { useEffect, useRef } from 'react';
import { EditorCanvas } from './components/canvas/EditorCanvas';
import { Toolbar } from './components/panels/Toolbar';
import { ToolPalette } from './components/panels/ToolPalette';
import { PropertyPanel } from './components/panels/PropertyPanel';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useDocumentStore, clearHistory } from './store/documentStore';
import {
  hasAutosave,
  loadFromLocalStorage,
  saveToLocalStorage,
} from './features/io/autosave';
import { sampleFamily, notationDemo } from './fixtures/sampleFamily';
import { useUiStore } from './store/uiStore';

export default function App() {
  useKeyboardShortcuts();
  const restored = useRef(false);

  // 起動時: 自動保存があれば復元を提案
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    // 動作確認用: #sample / #notation / #ecomap / #sociogram でサンプルを自動読込
    const hash = window.location.hash;
    if (
      hash === '#sample' ||
      hash === '#notation' ||
      hash === '#ecomap' ||
      hash === '#sociogram'
    ) {
      useDocumentStore
        .getState()
        .setDoc(structuredClone(hash === '#notation' ? notationDemo : sampleFamily));
      clearHistory();
      if (hash === '#ecomap') useUiStore.getState().setMode('ecomap');
      if (hash === '#sociogram') useUiStore.getState().setMode('sociogram');
      return;
    }
    if (hasAutosave() && window.confirm('前回の作業データがあります。復元しますか？')) {
      const doc = loadFromLocalStorage();
      if (doc) {
        useDocumentStore.getState().setDoc(doc);
        clearHistory();
      }
    }
  }, []);

  // 変更を1秒デバウンスで自動保存
  useEffect(() => {
    let timer: number | undefined;
    const unsub = useDocumentStore.subscribe((state) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => saveToLocalStorage(state.doc), 1000);
    });
    return () => {
      unsub();
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className="app">
      <Toolbar />
      <div className="main">
        <ToolPalette />
        <div className="canvas-wrap">
          <EditorCanvas />
        </div>
        <PropertyPanel />
      </div>
    </div>
  );
}
