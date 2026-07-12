// キーボードショートカット: Delete=削除, Ctrl+Z/Y=Undo/Redo,
// 矢印=移動(Shiftで大きく), Esc=キャンセル。入力欄フォーカス中は無効。
import { useEffect } from 'react';
import { undo, redo, useDocumentStore } from '../store/documentStore';
import { useUiStore } from '../store/uiStore';
import {
  moveSocioItem,
  removeEcoLink,
  removeHousehold,
  removePerson,
  removeResource,
  removeSocioItem,
  removeUnion,
} from '../domain/operations';
import { socioItems } from '../domain/types';

function isTypingTarget(e: KeyboardEvent): boolean {
  const t = e.target;
  if (!(t instanceof HTMLElement)) return false;
  return (
    t.tagName === 'INPUT' ||
    t.tagName === 'TEXTAREA' ||
    t.tagName === 'SELECT' ||
    t.isContentEditable
  );
}

/** 文字入力を伴う要素か（range/checkbox 等は含まない）。Undo/Redo の可否判定用 */
function isTextEntryTarget(e: KeyboardEvent): boolean {
  const t = e.target;
  if (!(t instanceof HTMLElement)) return false;
  if (t.tagName === 'TEXTAREA' || t.isContentEditable) return true;
  if (t.tagName !== 'INPUT') return false;
  const type = (t as HTMLInputElement).type;
  return !['range', 'checkbox', 'radio', 'button'].includes(type);
}

export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Undo/Redo はスライダー・チェックボックスにフォーカスがあっても効かせる
      // （テキスト入力中はブラウザ標準のテキスト Undo を優先）
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (isTextEntryTarget(e)) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        if (isTextEntryTarget(e)) return;
        e.preventDefault();
        redo();
        return;
      }
      if (isTypingTarget(e)) return;
      const ui = useUiStore.getState();
      const { updateDoc } = useDocumentStore.getState();
      if (e.key === 'Escape') {
        ui.setLinkFrom(null);
        ui.setEditing(null);
        ui.select(null);
        if (ui.tool !== 'select') ui.setTool('select');
        return;
      }

      const sel = ui.selection;
      if (!sel) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        updateDoc((d) => {
          switch (sel.kind) {
            case 'person':
              return removePerson(d, sel.id);
            case 'union':
              return removeUnion(d, sel.id);
            case 'household':
              return removeHousehold(d, sel.id);
            case 'resource':
              return removeResource(d, sel.id);
            case 'ecolink':
              return removeEcoLink(d, sel.id);
            case 'socioitem':
              return removeSocioItem(d, sel.id);
          }
        });
        ui.select(null);
        return;
      }

      if (
        (sel.kind === 'person' || sel.kind === 'resource' || sel.kind === 'socioitem') &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        if (sel.kind === 'socioitem') {
          updateDoc((d) => {
            const item = socioItems(d).find((i) => i.id === sel.id);
            if (!item?.position) return d;
            return moveSocioItem(d, sel.id, {
              x: item.position.x + dx,
              y: item.position.y + dy,
            });
          });
          return;
        }
        updateDoc((d) =>
          sel.kind === 'person'
            ? {
                ...d,
                persons: d.persons.map((p) =>
                  p.id === sel.id && p.position
                    ? {
                        ...p,
                        position: { x: p.position.x + dx, y: p.position.y + dy },
                      }
                    : p,
                ),
              }
            : {
                ...d,
                ecomap: {
                  ...d.ecomap,
                  resources: d.ecomap.resources.map((r) =>
                    r.id === sel.id && r.position
                      ? {
                          ...r,
                          position: { x: r.position.x + dx, y: r.position.y + dy },
                        }
                      : r,
                  ),
                },
              },
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
