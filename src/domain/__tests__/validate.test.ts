import { describe, expect, it } from 'vitest';
import { importDocument, autoPlace, checkReferences } from '../validate';
import { sampleFamily, notationDemo } from '../../fixtures/sampleFamily';
import { emptyDocument } from '../types';

describe('importDocument', () => {
  it('正しいドキュメントを受け入れる', () => {
    for (const doc of [sampleFamily, notationDemo]) {
      const result = importDocument(JSON.parse(JSON.stringify(doc)));
      expect(result.ok).toBe(true);
    }
  });

  it('壊れたJSONは日本語エラーで拒否する', () => {
    const result = importDocument({ version: 2, foo: 'bar' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.length).toBeGreaterThan(0);
  });

  it('存在しないIDへの参照を拒否する', () => {
    const doc = JSON.parse(JSON.stringify(sampleFamily));
    doc.unions[0].partnerIds[0] = 'ghost';
    const result = importDocument(doc);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain('ghost');
  });

  it('複数の親関係に属する子を拒否する', () => {
    const doc = JSON.parse(JSON.stringify(sampleFamily));
    doc.unions[0].children.push({ personId: 'ip', relation: 'biological' });
    const result = importDocument(doc);
    expect(result.ok).toBe(false);
  });

  it('座標なしの人物は自動配置される（LLM出力想定）', () => {
    const doc = {
      ...emptyDocument('2026-01-01T00:00:00.000Z'),
      persons: [
        { id: 'f', sex: 'male' },
        { id: 'm', sex: 'female' },
        { id: 'c', sex: 'male' },
      ],
      unions: [
        {
          id: 'u1',
          partnerIds: ['f', 'm'],
          status: 'married',
          children: [{ personId: 'c', relation: 'biological' }],
        },
      ],
    };
    const result = importDocument(JSON.parse(JSON.stringify(doc)));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.warnings.length).toBeGreaterThan(0);
      const f = result.doc.persons.find((p) => p.id === 'f')!;
      const c = result.doc.persons.find((p) => p.id === 'c')!;
      expect(f.position).toBeDefined();
      // 子は親より下の世代（Y が大きい）
      expect(c.position!.y).toBeGreaterThan(f.position!.y);
      expect(checkReferences(result.doc)).toEqual([]);
    }
  });

  it('autoPlace は既配置ノードを動かさない', () => {
    const doc = {
      ...emptyDocument('2026-01-01T00:00:00.000Z'),
      persons: [
        { id: 'a', sex: 'male' as const, position: { x: 123, y: 45 } },
        { id: 'b', sex: 'female' as const },
      ],
    };
    const placed = autoPlace(doc);
    expect(placed.persons[0].position).toEqual({ x: 123, y: 45 });
    expect(placed.persons[1].position).toBeDefined();
  });
});
