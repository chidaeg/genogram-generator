// 上部ツールバー: ファイル操作・画像出力・Undo/Redo・モード切替・文字サイズ・自動保存設定
import { useRef, useState } from 'react';
import { useStore } from 'zustand';
import {
  useDocumentStore,
  undo,
  redo,
  clearHistory,
  pauseHistory,
  resumeHistory,
} from '../../store/documentStore';
import { useUiStore } from '../../store/uiStore';
import { emptyDocument, fontScaleOf, isMonochrome } from '../../domain/types';
import type { GenogramDocument } from '../../domain/types';
import { downloadJson, pickAndReadJson } from '../../features/io/jsonIo';
import { exportSvg } from '../../features/io/svgExport';
import { exportPng } from '../../features/io/pngExport';
import {
  isAutosaveEnabled,
  setAutosaveEnabled,
  wipeLocalStorage,
} from '../../features/io/autosave';
import { wipeTemplates } from '../../features/io/templates';
import { sampleFamily, notationDemo } from '../../fixtures/sampleFamily';
import { TemplateDialog } from './TemplateDialog';

export function Toolbar() {
  const doc = useDocumentStore((s) => s.doc);
  const setDoc = useDocumentStore((s) => s.setDoc);
  const updateDoc = useDocumentStore((s) => s.updateDoc);
  const canUndo = useStore(useDocumentStore.temporal, (s) => s.pastStates.length > 0);
  const canRedo = useStore(useDocumentStore.temporal, (s) => s.futureStates.length > 0);
  const mode = useUiStore((s) => s.mode);
  const setMode = useUiStore((s) => s.setMode);
  const dimGenogram = useUiStore((s) => s.dimGenogram);
  const setDimGenogram = useUiStore((s) => s.setDimGenogram);
  const select = useUiStore((s) => s.select);
  const [autosave, setAutosaveState] = useState(isAutosaveEnabled());
  const [templateOpen, setTemplateOpen] = useState(false);
  const fontScale = fontScaleOf(doc);
  const mono = isMonochrome(doc);

  const setColorMode = (m: 'color' | 'mono') =>
    updateDoc((d) => ({ ...d, display: { ...d.display, colorMode: m } }));
  // スライダーのドラッグ全体を Undo 1回にまとめるため、
  // ドラッグ中は履歴を止め、離した時に開始時→最終値の1ステップとして記録し直す
  const scaleDragStart = useRef<GenogramDocument | null>(null);

  const setFontScale = (percent: number) =>
    updateDoc((d) => ({
      ...d,
      display: { ...d.display, fontScale: percent / 100 },
    }));

  const beginScaleDrag = () => {
    scaleDragStart.current = useDocumentStore.getState().doc;
    pauseHistory();
  };

  const endScaleDrag = () => {
    const start = scaleDragStart.current;
    scaleDragStart.current = null;
    const { doc: final, setDoc: apply } = useDocumentStore.getState();
    if (start && start !== final) {
      apply(start); // 履歴停止中に一旦開始状態へ戻し…
      resumeHistory();
      apply(final); // …再開後に最終値を適用して1ステップだけ記録する
    } else {
      resumeHistory();
    }
  };

  const loadDoc = (next: typeof doc) => {
    setDoc(next);
    clearHistory();
    select(null);
  };

  const handleNew = () => {
    if (!window.confirm('現在の図を破棄して新規作成しますか？')) return;
    loadDoc(emptyDocument(new Date().toISOString()));
  };

  const handleOpen = async () => {
    const result = await pickAndReadJson();
    if (!result) return;
    if (!result.ok) {
      window.alert(`読み込めませんでした:\n${result.errors.join('\n')}`);
      return;
    }
    if (result.warnings.length > 0) window.alert(result.warnings.join('\n'));
    loadDoc(result.doc);
  };

  const handleWipe = () => {
    if (
      !window.confirm(
        'このブラウザに保存された自動保存データとテンプレートを完全に消去します。よろしいですか？',
      )
    )
      return;
    wipeLocalStorage();
    wipeTemplates();
    window.alert('自動保存データとテンプレートを消去しました');
  };

  return (
    <div className="toolbar">
      <input
        className="title-input"
        value={doc.meta.title}
        onChange={(e) =>
          updateDoc((d) => ({ ...d, meta: { ...d.meta, title: e.target.value } }))
        }
        placeholder="タイトル"
        title="ドキュメントのタイトル（ファイル名に使われます）"
      />
      <div className="toolbar-group">
        <button onClick={handleNew}>新規</button>
        <button onClick={handleOpen}>開く</button>
        <button onClick={() => downloadJson(doc)}>保存(JSON)</button>
        <button
          onClick={() => setTemplateOpen(true)}
          title="よく使う構成をテンプレートとして保存・管理します"
        >
          テンプレ
        </button>
      </div>
      <div className="toolbar-group">
        <button
          onClick={() => {
            if (!exportSvg(doc, mode)) window.alert('出力する内容がありません');
          }}
        >
          SVG出力
        </button>
        <button
          onClick={async () => {
            if (!(await exportPng(doc, mode)))
              window.alert('出力する内容がありません');
          }}
        >
          PNG出力
        </button>
      </div>
      <div className="toolbar-group">
        <button onClick={() => undo()} disabled={!canUndo} title="元に戻す (Ctrl+Z)">
          ↩ 戻す
        </button>
        <button onClick={() => redo()} disabled={!canRedo} title="やり直す (Ctrl+Y)">
          ↪ 進む
        </button>
      </div>
      <div className="toolbar-group mode-switch">
        <button
          className={mode === 'genogram' ? 'active' : ''}
          onClick={() => setMode('genogram')}
        >
          ジェノグラム
        </button>
        <button
          className={mode === 'ecomap' ? 'active' : ''}
          onClick={() => setMode('ecomap')}
        >
          エコマップ
        </button>
        <button
          className={mode === 'sociogram' ? 'active' : ''}
          onClick={() => setMode('sociogram')}
          title="計画相談の基本情報用の社会関係図（本人中心の四象限）"
        >
          社会関係図
        </button>
        {mode === 'ecomap' && (
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={dimGenogram}
              onChange={(e) => setDimGenogram(e.target.checked)}
            />
            家族図を薄く
          </label>
        )}
      </div>
      <div className="toolbar-group font-scale" title="図の中の文字サイズを一括調整します（画像出力にも反映）">
        <span className="font-scale-label">文字</span>
        <input
          type="range"
          min={70}
          max={140}
          step={5}
          value={Math.round(fontScale * 100)}
          onPointerDown={beginScaleDrag}
          onPointerUp={endScaleDrag}
          onChange={(e) => setFontScale(Number(e.target.value))}
        />
        <span className="font-scale-value">{Math.round(fontScale * 100)}%</span>
      </div>
      <div
        className="toolbar-group mode-switch"
        title="図の配色を切り替えます（画像出力にも反映）。モノクロは白黒印刷向け"
      >
        <button className={!mono ? 'active' : ''} onClick={() => setColorMode('color')}>
          カラー
        </button>
        <button className={mono ? 'active' : ''} onClick={() => setColorMode('mono')}>
          モノクロ
        </button>
      </div>
      <div className="toolbar-spacer" />
      <select
        value=""
        onChange={(e) => {
          if (e.target.value === 'sample') loadDoc(structuredClone(sampleFamily));
          if (e.target.value === 'notation') loadDoc(structuredClone(notationDemo));
          e.target.value = '';
        }}
        title="サンプルデータを読み込む"
      >
        <option value="">サンプル読込…</option>
        <option value="sample">サンプル家族＋エコマップ</option>
        <option value="notation">記法デモ</option>
      </select>
      <label className="checkbox-label" title="ブラウザ内に作業中データを自動保存します">
        <input
          type="checkbox"
          checked={autosave}
          onChange={(e) => {
            setAutosaveEnabled(e.target.checked);
            setAutosaveState(e.target.checked);
          }}
        />
        自動保存
      </label>
      <button
        onClick={handleWipe}
        className="danger"
        title="このブラウザに残る自動保存データとテンプレートを消去"
      >
        完全消去
      </button>
      {templateOpen && <TemplateDialog onClose={() => setTemplateOpen(false)} />}
    </div>
  );
}
