// テンプレート管理ダイアログ。現在の図の保存、一覧からの適用（開く）・
// 現在の図での上書き・名前変更・削除を行う。
import { useState } from 'react';
import { useDocumentStore, clearHistory } from '../../store/documentStore';
import { useUiStore } from '../../store/uiStore';
import {
  deleteTemplate,
  listTemplates,
  loadTemplateDoc,
  overwriteTemplate,
  renameTemplate,
  saveTemplate,
  type TemplateEntry,
} from '../../features/io/templates';

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export interface TemplateDialogProps {
  onClose: () => void;
}

export function TemplateDialog({ onClose }: TemplateDialogProps) {
  const doc = useDocumentStore((s) => s.doc);
  const setDoc = useDocumentStore((s) => s.setDoc);
  const select = useUiStore((s) => s.select);
  const [templates, setTemplates] = useState<TemplateEntry[]>(listTemplates);
  const [saveName, setSaveName] = useState(doc.meta.title || '');

  const refresh = () => setTemplates(listTemplates());

  const handleSave = () => {
    const entry = saveTemplate(saveName, doc);
    if (!entry) {
      window.alert('保存できませんでした（ブラウザの保存容量を確認してください）');
      return;
    }
    setSaveName('');
    refresh();
  };

  const handleApply = (entry: TemplateEntry) => {
    const result = loadTemplateDoc(entry);
    if (!result.ok) {
      window.alert(`テンプレートを開けませんでした:\n${result.errors.join('\n')}`);
      return;
    }
    if (
      !window.confirm(
        `現在の図を破棄してテンプレート「${entry.name}」を開きますか？\n（編集して「上書き」するとテンプレートを更新できます）`,
      )
    )
      return;
    setDoc(result.doc);
    clearHistory();
    select(null);
    onClose();
  };

  const handleOverwrite = (entry: TemplateEntry) => {
    if (
      !window.confirm(`テンプレート「${entry.name}」の内容を現在の図で上書きしますか？`)
    )
      return;
    if (!overwriteTemplate(entry.id, doc)) {
      window.alert('上書きできませんでした');
      return;
    }
    refresh();
  };

  const handleRename = (entry: TemplateEntry) => {
    const name = window.prompt('新しいテンプレート名', entry.name);
    if (name === null) return;
    if (!renameTemplate(entry.id, name)) {
      window.alert('名前を変更できませんでした（空の名前は使えません）');
      return;
    }
    refresh();
  };

  const handleDelete = (entry: TemplateEntry) => {
    if (!window.confirm(`テンプレート「${entry.name}」を削除しますか？`)) return;
    deleteTemplate(entry.id);
    refresh();
  };

  return (
    <div className="modal-backdrop" onPointerDown={onClose}>
      <div
        className="modal"
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <h3>テンプレート</h3>
        <div className="template-save-row">
          <input
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="テンプレート名"
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave();
            }}
          />
          <button className="primary" onClick={handleSave}>
            現在の図を保存
          </button>
        </div>
        <div className="template-list">
          {templates.length === 0 && (
            <p className="prop-note">
              保存されたテンプレートはまだありません。よく使う構成
              （標準的な社会資源セットなど）を作って「現在の図を保存」してください。
            </p>
          )}
          {templates.map((t) => (
            <div key={t.id} className="template-row">
              <div className="template-info">
                <span className="template-name">{t.name}</span>
                <span className="template-date">{formatDate(t.updatedAt)}</span>
              </div>
              <button onClick={() => handleApply(t)} title="現在の図を破棄してこのテンプレートを開く">
                開く
              </button>
              <button onClick={() => handleOverwrite(t)} title="このテンプレートの内容を現在の図で置き換える">
                上書き
              </button>
              <button onClick={() => handleRename(t)}>名前変更</button>
              <button className="danger" onClick={() => handleDelete(t)}>
                削除
              </button>
            </div>
          ))}
        </div>
        <p className="prop-note">
          テンプレートはこのブラウザ内にのみ保存されます（外部送信されません）。
          ツールバーの「完全消去」で自動保存データと一緒に削除されます。
        </p>
        <div className="modal-actions">
          <button onClick={onClose}>閉じる</button>
        </div>
      </div>
    </div>
  );
}
