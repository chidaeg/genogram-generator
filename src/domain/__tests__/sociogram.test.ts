import { describe, expect, it } from 'vitest';
import {
  QUADRANT_SIGNS,
  quadrantOf,
  socioItemRect,
  socioLinkGeometry,
  socioSlot,
  sociogramBBox,
} from '../geometry';
import {
  addSocioItem,
  moveSocioItem,
  removeSocioItem,
  setSocioQuadrant,
} from '../operations';
import { autoPlace, importDocument } from '../validate';
import { emptyDocument, socioItems } from '../types';
import type { SocioItem, SocioQuadrant } from '../types';
import { sampleFamily } from '../../fixtures/sampleFamily';

const QUADRANTS: SocioQuadrant[] = ['welfare', 'family', 'medical', 'community'];

function item(overrides: Partial<SocioItem> = {}): SocioItem {
  return {
    id: 's1',
    label: 'テスト資源',
    quadrant: 'welfare',
    quality: 'strong',
    direction: 'none',
    position: { x: 250, y: -120 },
    ...overrides,
  };
}

describe('quadrantOf / socioSlot', () => {
  it('座標の符号から象限を判定する', () => {
    expect(quadrantOf({ x: 100, y: -100 })).toBe('welfare');
    expect(quadrantOf({ x: 100, y: 100 })).toBe('family');
    expect(quadrantOf({ x: -100, y: -100 })).toBe('medical');
    expect(quadrantOf({ x: -100, y: 100 })).toBe('community');
  });

  it('スロットは必ず自分の象限内に置かれる', () => {
    for (const q of QUADRANTS) {
      for (let k = 0; k < 9; k++) {
        for (const scale of [1, 1.4]) {
          const pos = socioSlot(q, k, scale);
          const { sx, sy } = QUADRANT_SIGNS[q];
          expect(Math.sign(pos.x)).toBe(sx);
          expect(Math.sign(pos.y)).toBe(sy);
          expect(quadrantOf(pos)).toBe(q);
        }
      }
    }
  });

  it('基準倍率1.4のスロット同士は枠が重ならない間隔を保つ', () => {
    const scale = 1.4;
    const boxW = 132 * scale;
    const boxH = 53 * scale;
    const slots = Array.from({ length: 9 }, (_, k) => socioSlot('welfare', k, scale));
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const dx = Math.abs(slots[i].x - slots[j].x);
        const dy = Math.abs(slots[i].y - slots[j].y);
        // 横か縦のどちらかで枠サイズ以上離れていれば重ならない
        expect(dx >= boxW || dy >= boxH).toBe(true);
      }
    }
  });
});

describe('socioItemRect / socioLinkGeometry', () => {
  it('枠は position を中心に置かれ、長いラベルで高くなる', () => {
    const short = socioItemRect(item())!;
    expect(short.x + short.width / 2).toBeCloseTo(250);
    expect(short.y + short.height / 2).toBeCloseTo(-120);
    const tall = socioItemRect(item({ label: 'とても長い名前の社会資源の枠' }))!;
    expect(tall.height).toBeGreaterThan(short.height);
  });

  it('関係線は本人記号と枠の外側で切り詰められる', () => {
    const g = socioLinkGeometry(item())!;
    const fromLen = Math.hypot(g.from.x, g.from.y);
    expect(fromLen).toBeGreaterThan(40); // 中央の円の外
    const rect = socioItemRect(item())!;
    expect(g.to.x).toBeLessThan(rect.x + rect.width / 2); // 枠にめり込まない
  });

  it('原点に重なる項目では線を描かない', () => {
    expect(socioLinkGeometry(item({ position: { x: 0, y: 0 } }))).toBeNull();
  });
});

describe('社会関係図の操作', () => {
  const empty = emptyDocument('2026-01-01T00:00:00.000Z');

  it('追加すると指定象限の空きスロットに配置される', () => {
    let doc = empty;
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) {
      const r = addSocioItem(doc, 'welfare');
      doc = r.doc;
      ids.push(r.itemId);
    }
    const items = socioItems(doc);
    expect(items).toHaveLength(4);
    for (const it2 of items) {
      expect(it2.quadrant).toBe('welfare');
      expect(quadrantOf(it2.position!)).toBe('welfare');
    }
    // 全て別スロット
    const keys = new Set(items.map((i) => `${i.position!.x},${i.position!.y}`));
    expect(keys.size).toBe(4);
  });

  it('軸をまたいで移動すると象限が更新される', () => {
    const { doc, itemId } = addSocioItem(empty, 'welfare');
    const moved = moveSocioItem(doc, itemId, { x: -200, y: 150 });
    expect(socioItems(moved)[0].quadrant).toBe('community');
  });

  it('象限変更で新しい象限へ再配置される', () => {
    const { doc, itemId } = addSocioItem(empty, 'welfare');
    const changed = setSocioQuadrant(doc, itemId, 'medical');
    const it2 = socioItems(changed)[0];
    expect(it2.quadrant).toBe('medical');
    expect(quadrantOf(it2.position!)).toBe('medical');
  });

  it('削除できる', () => {
    const { doc, itemId } = addSocioItem(empty, 'family');
    expect(socioItems(removeSocioItem(doc, itemId))).toHaveLength(0);
  });
});

describe('読込・自動配置', () => {
  it('sociogram なしの旧ドキュメントも受け入れる', () => {
    const raw = JSON.parse(JSON.stringify(sampleFamily));
    delete raw.sociogram;
    const result = importDocument(raw);
    expect(result.ok).toBe(true);
  });

  it('座標なしの項目は象限内に自動配置される（LLM出力想定）', () => {
    const doc = {
      ...emptyDocument('2026-01-01T00:00:00.000Z'),
      sociogram: {
        items: [
          item({ id: 'a', quadrant: 'medical', position: undefined }),
          item({ id: 'b', quadrant: 'medical', position: undefined }),
          item({ id: 'c', quadrant: 'family', position: undefined }),
        ],
      },
    };
    const placed = socioItems(autoPlace(doc));
    for (const p of placed) {
      expect(p.position).toBeDefined();
      expect(quadrantOf(p.position!)).toBe(p.quadrant);
    }
    const a = placed.find((p) => p.id === 'a')!.position!;
    const b = placed.find((p) => p.id === 'b')!.position!;
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(90);
  });

  it('文字サイズ倍率で枠と関係線の切り詰めが連動する', () => {
    const base = socioItemRect(item())!;
    const scaled = socioItemRect(item(), 1.4)!;
    expect(scaled.width).toBeCloseTo(base.width * 1.4);
    expect(scaled.height).toBeCloseTo(base.height * 1.4);
    // 枠が大きいぶん線は枠の手前（中心から遠い位置）で止まる
    const gBase = socioLinkGeometry(item())!;
    const gScaled = socioLinkGeometry(item(), 1.4)!;
    expect(Math.hypot(gScaled.to.x, gScaled.to.y)).toBeLessThan(
      Math.hypot(gBase.to.x, gBase.to.y),
    );
  });

  it('display.fontScale 付きドキュメントを受け入れ、範囲外は拒否する', () => {
    const raw = JSON.parse(JSON.stringify(sampleFamily));
    raw.display = { fontScale: 1.2 };
    expect(importDocument(raw).ok).toBe(true);
    raw.display = { fontScale: 5 };
    expect(importDocument(raw).ok).toBe(false);
  });

  it('sociogramBBox は軸と全項目を内包する', () => {
    const bbox = sociogramBBox(sampleFamily);
    expect(bbox.x).toBeLessThan(-560);
    expect(bbox.y).toBeLessThan(-560);
    expect(bbox.x + bbox.width).toBeGreaterThan(560);
    expect(bbox.y + bbox.height).toBeGreaterThan(560);
  });
});
