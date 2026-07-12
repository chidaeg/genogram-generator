// 左ツールパレット。モードに応じたツールと操作ヒントを表示する。
import { useDocumentStore } from '../../store/documentStore';
import { useUiStore, type Tool } from '../../store/uiStore';
import { addHousehold, addSocioItem } from '../../domain/operations';
import type { SocioQuadrant } from '../../domain/types';

const HINTS: Record<Tool, string> = {
  select:
    '記号をクリックで選択、ドラッグで移動。人物を選択すると周囲に追加ボタンが出ます。ダブルクリックで名前編集。背景ドラッグで画面移動、ホイールで拡大縮小。',
  person: 'キャンバスをクリックした場所に人物を追加します。',
  resource: 'キャンバスをクリックした場所に社会資源を追加します。',
  link: '始点（人物・資源・世帯枠）→ 終点の順にクリックして関係線を引きます。',
  household: '同居メンバーを順にクリックして選び、「枠を作成」を押してください。',
};

const SOCIO_HINT =
  'ボタンで各象限に社会資源を追加し、名前を入力してください。枠はドラッグで移動でき、軸をまたぐと象限も変わります。線の太さ・種類は右のパネルで変更できます。';

const SOCIO_ADD_BUTTONS: Array<{ quadrant: SocioQuadrant; label: string }> = [
  { quadrant: 'welfare', label: '＋福祉（右上）' },
  { quadrant: 'family', label: '＋家族（右下）' },
  { quadrant: 'medical', label: '＋医療（左上）' },
  { quadrant: 'community', label: '＋地域（左下）' },
];

export function ToolPalette() {
  const mode = useUiStore((s) => s.mode);
  const tool = useUiStore((s) => s.tool);
  const setTool = useUiStore((s) => s.setTool);
  const householdDraft = useUiStore((s) => s.householdDraft);
  const clearHouseholdDraft = useUiStore((s) => s.clearHouseholdDraft);
  const select = useUiStore((s) => s.select);
  const setEditing = useUiStore((s) => s.setEditing);
  const doc = useDocumentStore((s) => s.doc);
  const updateDoc = useDocumentStore((s) => s.updateDoc);

  const handleAddSocioItem = (quadrant: SocioQuadrant) => {
    const result = addSocioItem(doc, quadrant);
    updateDoc(() => result.doc);
    select({ kind: 'socioitem', id: result.itemId });
    setEditing({ kind: 'socioitem', id: result.itemId });
  };

  const toolButton = (t: Tool, label: string) => (
    <button
      key={t}
      className={`palette-btn ${tool === t ? 'active' : ''}`}
      onClick={() => setTool(t)}
    >
      {label}
    </button>
  );

  const confirmHousehold = () => {
    if (!householdDraft || householdDraft.length === 0) return;
    const result = addHousehold(doc, householdDraft);
    updateDoc(() => result.doc);
    if (result.householdId) select({ kind: 'household', id: result.householdId });
    clearHouseholdDraft();
    setTool('select');
  };

  return (
    <div className="palette">
      {toolButton('select', '↖ 選択')}
      {mode === 'genogram' && (
        <>
          {toolButton('person', '⬜ 人物追加')}
          {toolButton('household', '⬚ 世帯枠')}
        </>
      )}
      {mode === 'ecomap' && (
        <>
          {toolButton('resource', '⚪ 資源追加')}
          {toolButton('link', '⟋ 関係線')}
        </>
      )}
      {mode === 'sociogram' &&
        SOCIO_ADD_BUTTONS.map(({ quadrant, label }) => (
          <button
            key={quadrant}
            className="palette-btn"
            onClick={() => handleAddSocioItem(quadrant)}
          >
            {label}
          </button>
        ))}
      {tool === 'household' && (
        <div className="household-actions">
          <div className="draft-count">
            選択中: {householdDraft?.length ?? 0}人
          </div>
          <button
            className="palette-btn primary"
            disabled={!householdDraft || householdDraft.length === 0}
            onClick={confirmHousehold}
          >
            枠を作成
          </button>
          <button
            className="palette-btn"
            onClick={() => {
              clearHouseholdDraft();
              setTool('select');
            }}
          >
            キャンセル
          </button>
        </div>
      )}
      <div className="hint">
        {mode === 'sociogram' && tool === 'select' ? SOCIO_HINT : HINTS[tool]}
      </div>
    </div>
  );
}
