import { describe, expect, it } from 'vitest';
import {
  childGeometry,
  documentBBox,
  ecoLinkGeometry,
  householdRect,
  personMap,
  unionGeometry,
  HALF,
  UNION_DROP,
} from '../geometry';
import { emptyDocument, type GenogramDocument, type Union } from '../types';

function docWith(partial: Partial<GenogramDocument>): GenogramDocument {
  return { ...emptyDocument('2026-01-01T00:00:00.000Z'), ...partial };
}

const couple = docWith({
  persons: [
    { id: 'a', sex: 'male', position: { x: 0, y: 0 } },
    { id: 'b', sex: 'female', position: { x: 140, y: 30 } }, // 高さ違い
    { id: 'c', sex: 'male', position: { x: 70, y: 160 } },
  ],
  unions: [
    {
      id: 'u1',
      partnerIds: ['a', 'b'],
      status: 'married',
      children: [{ personId: 'c', relation: 'biological' }],
    },
  ],
});

describe('unionGeometry', () => {
  it('同じ高さの夫婦は記号の横同士を水平線で直結する', () => {
    const d = docWith({
      persons: [
        { id: 'a', sex: 'male', position: { x: 0, y: 100 } },
        { id: 'b', sex: 'female', position: { x: 140, y: 100 } },
      ],
      unions: [
        { id: 'u1', partnerIds: ['a', 'b'], status: 'married', children: [] } as Union,
      ],
    });
    const g = unionGeometry(d.unions[0], personMap(d))!;
    expect(g.drops).toHaveLength(0); // 垂下線なし
    expect(g.bus).toEqual({ x1: HALF, x2: 140 - HALF, y: 100 });
    expect(g.mid).toEqual({ x: 70, y: 100 });
  });

  it('高さがほぼ同じ（許容量内）でも横直結になり、Yは平均になる', () => {
    const d = docWith({
      persons: [
        { id: 'a', sex: 'male', position: { x: 0, y: 100 } },
        { id: 'b', sex: 'female', position: { x: 140, y: 104 } },
      ],
      unions: [
        { id: 'u1', partnerIds: ['a', 'b'], status: 'married', children: [] } as Union,
      ],
    });
    const g = unionGeometry(d.unions[0], personMap(d))!;
    expect(g.drops).toHaveLength(0);
    expect(g.bus!.y).toBe(102);
  });

  it('記号が重なるほど近い場合は横直結せず垂下スタイルになる', () => {
    const d = docWith({
      persons: [
        { id: 'a', sex: 'male', position: { x: 0, y: 100 } },
        { id: 'b', sex: 'female', position: { x: 50, y: 100 } }, // 記号間の隙間が狭い
      ],
      unions: [
        { id: 'u1', partnerIds: ['a', 'b'], status: 'married', children: [] } as Union,
      ],
    });
    const g = unionGeometry(d.unions[0], personMap(d))!;
    expect(g.drops).toHaveLength(2);
    expect(g.busY).toBeGreaterThan(100 + HALF);
  });

  it('横直結の夫婦から子線が中点から降りる', () => {
    const d = docWith({
      persons: [
        { id: 'a', sex: 'male', position: { x: 0, y: 100 } },
        { id: 'b', sex: 'female', position: { x: 140, y: 100 } },
        { id: 'c', sex: 'male', position: { x: 70, y: 230 } },
      ],
      unions: [
        {
          id: 'u1',
          partnerIds: ['a', 'b'],
          status: 'married',
          children: [{ personId: 'c', relation: 'biological' }],
        } as Union,
      ],
    });
    const g = childGeometry(d.unions[0], personMap(d))!;
    expect(g.stem!.x).toBe(70);
    expect(g.stem!.y1).toBe(100); // 水平線の高さから
    expect(g.legs[0].y2).toBe(230 - HALF);
  });

  it('バス線は低い方のパートナーの下端＋垂下量で水平に揃う', () => {
    const g = unionGeometry(couple.unions[0], personMap(couple))!;
    expect(g.busY).toBe(30 + HALF + UNION_DROP);
    expect(g.bus).not.toBeNull();
    expect(g.bus!.y).toBe(g.busY);
    // 両方の垂下線がバス線まで届く
    for (const d of g.drops) expect(d.y2).toBe(g.busY);
    expect(g.mid.x).toBe(70);
  });

  it('単親は垂下線のみでバス線なし', () => {
    const single = docWith({
      persons: [{ id: 'a', sex: 'female', position: { x: 50, y: 0 } }],
      unions: [
        { id: 'u1', partnerIds: ['a'], status: 'unknown', children: [] } as Union,
      ],
    });
    const g = unionGeometry(single.unions[0], personMap(single))!;
    expect(g.bus).toBeNull();
    expect(g.mid.x).toBe(50);
  });

  it('位置未設定のパートナーのみなら null', () => {
    const d = docWith({
      persons: [{ id: 'a', sex: 'male' }],
      unions: [
        { id: 'u1', partnerIds: ['a'], status: 'unknown', children: [] } as Union,
      ],
    });
    expect(unionGeometry(d.unions[0], personMap(d))).toBeNull();
  });
});

describe('childGeometry', () => {
  it('親のバス線から子の上端まで線がつながる', () => {
    const g = childGeometry(couple.unions[0], personMap(couple))!;
    expect(g.stem!.x).toBe(70);
    expect(g.stem!.y2).toBe(g.busY);
    expect(g.legs[0].x2).toBe(70);
    expect(g.legs[0].y2).toBe(160 - HALF);
  });

  it('養子は点線、双子は共通点からの斜線になる', () => {
    const twins = docWith({
      persons: [
        { id: 'a', sex: 'male', position: { x: 0, y: 0 } },
        { id: 't1', sex: 'male', position: { x: -50, y: 150 } },
        { id: 't2', sex: 'male', position: { x: 50, y: 150 } },
        { id: 'ad', sex: 'female', position: { x: 150, y: 150 } },
      ],
      unions: [
        {
          id: 'u1',
          partnerIds: ['a'],
          status: 'unknown',
          children: [
            { personId: 't1', relation: 'biological', twinGroup: 'g1' },
            { personId: 't2', relation: 'biological', twinGroup: 'g1' },
            { personId: 'ad', relation: 'adopted' },
          ],
        } as Union,
      ],
    });
    const g = childGeometry(twins.unions[0], personMap(twins))!;
    const t1 = g.legs.find((l) => l.personId === 't1')!;
    const t2 = g.legs.find((l) => l.personId === 't2')!;
    const ad = g.legs.find((l) => l.personId === 'ad')!;
    // 双子は同じ起点（グループ中心）から斜めに降りる
    expect(t1.x1).toBe(0);
    expect(t2.x1).toBe(0);
    expect(t1.x2).toBe(-50);
    expect(ad.dashed).toBe(true);
    expect(t1.dashed).toBe(false);
  });
});

describe('householdRect / ecoLinkGeometry / documentBBox', () => {
  it('世帯枠はメンバーを内包する', () => {
    const d = docWith({
      persons: [
        { id: 'a', sex: 'male', position: { x: 0, y: 0 } },
        { id: 'b', sex: 'female', position: { x: 200, y: 100 } },
      ],
      households: [{ id: 'h1', memberIds: ['a', 'b'] }],
    });
    const r = householdRect(d.households[0], personMap(d))!;
    expect(r.x).toBeLessThan(-HALF);
    expect(r.x + r.width).toBeGreaterThan(200 + HALF);
  });

  it('エコリンクは端点の図形の外側から始まる', () => {
    const d = docWith({
      persons: [{ id: 'a', sex: 'male', position: { x: 0, y: 0 } }],
      ecomap: {
        resources: [{ id: 'r1', label: '病院', position: { x: 300, y: 0 } }],
        links: [
          {
            id: 'l1',
            from: { kind: 'person', id: 'a' },
            to: { kind: 'resource', id: 'r1' },
            quality: 'strong',
            direction: 'both',
          },
        ],
      },
    });
    const g = ecoLinkGeometry(d.ecomap.links[0], d)!;
    expect(g.from.x).toBeGreaterThan(HALF); // 人物記号の外
    expect(g.to.x).toBeLessThan(300 - 30); // 資源円の外
  });

  it('documentBBox は全要素を余白付きで内包する', () => {
    const bbox = documentBBox(couple, { includeEcomap: false })!;
    expect(bbox.x).toBeLessThan(-HALF);
    expect(bbox.y).toBeLessThan(-HALF);
    expect(bbox.x + bbox.width).toBeGreaterThan(140 + HALF);
    expect(bbox.y + bbox.height).toBeGreaterThan(160 + HALF);
  });

  it('空ドキュメントは null', () => {
    expect(documentBBox(docWith({}), { includeEcomap: true })).toBeNull();
  });
});
