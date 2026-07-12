// UI 状態（選択・モード・ツール・パン/ズーム）。Undo 対象外なので別ストア。
import { create } from 'zustand';
import type { EndpointRef, Vec2 } from '../domain/types';

export type Selection =
  | { kind: 'person'; id: string }
  | { kind: 'union'; id: string }
  | { kind: 'household'; id: string }
  | { kind: 'resource'; id: string }
  | { kind: 'ecolink'; id: string }
  | { kind: 'socioitem'; id: string }
  | null;

export type EditorMode = 'genogram' | 'ecomap' | 'sociogram';
export type Tool = 'select' | 'person' | 'resource' | 'link' | 'household';

interface UiState {
  mode: EditorMode;
  tool: Tool;
  selection: Selection;
  /** エコマップモードで家族図を薄く表示 */
  dimGenogram: boolean;
  pan: Vec2;
  zoom: number;
  /** リンク作成中の始点 */
  linkFrom: EndpointRef | null;
  /** 世帯枠作成中のメンバー候補 */
  householdDraft: string[] | null;
  /** インライン名前編集の対象 */
  editing: { kind: 'person' | 'resource' | 'socioitem'; id: string } | null;

  setMode: (mode: EditorMode) => void;
  setTool: (tool: Tool) => void;
  select: (sel: Selection) => void;
  setDimGenogram: (v: boolean) => void;
  setPanZoom: (pan: Vec2, zoom: number) => void;
  setLinkFrom: (ref: EndpointRef | null) => void;
  startHouseholdDraft: () => void;
  toggleHouseholdMember: (id: string) => void;
  clearHouseholdDraft: () => void;
  setEditing: (e: UiState['editing']) => void;
}

export const useUiStore = create<UiState>()((set) => ({
  mode: 'genogram',
  tool: 'select',
  selection: null,
  dimGenogram: false,
  pan: { x: 0, y: 0 },
  zoom: 1,
  linkFrom: null,
  householdDraft: null,
  editing: null,

  setMode: (mode) =>
    set({ mode, tool: 'select', linkFrom: null, householdDraft: null }),
  setTool: (tool) =>
    set((s) => ({
      tool,
      linkFrom: null,
      householdDraft: tool === 'household' ? [] : null,
      selection: tool === 'select' ? s.selection : null,
    })),
  select: (selection) => set({ selection }),
  setDimGenogram: (dimGenogram) => set({ dimGenogram }),
  setPanZoom: (pan, zoom) => set({ pan, zoom }),
  setLinkFrom: (linkFrom) => set({ linkFrom }),
  startHouseholdDraft: () => set({ householdDraft: [] }),
  toggleHouseholdMember: (id) =>
    set((s) => {
      if (!s.householdDraft) return s;
      const has = s.householdDraft.includes(id);
      return {
        householdDraft: has
          ? s.householdDraft.filter((x) => x !== id)
          : [...s.householdDraft, id],
      };
    }),
  clearHouseholdDraft: () => set({ householdDraft: null }),
  setEditing: (editing) => set({ editing }),
}));
