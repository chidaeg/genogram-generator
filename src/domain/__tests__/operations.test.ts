import { describe, expect, it } from 'vitest';
import { emptyDocument } from '../types';
import {
  addChild,
  addFreePerson,
  addParent,
  addParents,
  addSibling,
  addSpouse,
  alignSiblings,
  findParentUnion,
  moveChildOrder,
  removePerson,
} from '../operations';
import { checkReferences } from '../validate';

const base = () => emptyDocument('2026-01-01T00:00:00.000Z');

describe('addParent', () => {
  it('親がいない子に父を追加すると単親Unionが作られる', () => {
    const a = addFreePerson(base(), { x: 100, y: 200 });
    const b = addParent(a.doc, a.personId, 'male');
    expect(b.personId).not.toBeNull();
    expect(b.doc.unions).toHaveLength(1);
    expect(b.doc.unions[0].partnerIds).toEqual([b.personId]);
    expect(b.doc.unions[0].children[0].personId).toBe(a.personId);
    // 1世代上に配置される
    const father = b.doc.persons.find((p) => p.id === b.personId)!;
    expect(father.position!.y).toBeLessThan(200);
  });

  it('片親がいる場合は既存Unionに加わる（新Unionを作らない）', () => {
    const a = addFreePerson(base(), { x: 100, y: 200 });
    const withFather = addParent(a.doc, a.personId, 'male');
    const withBoth = addParent(withFather.doc, a.personId, 'female');
    expect(withBoth.doc.unions).toHaveLength(1);
    expect(withBoth.doc.unions[0].partnerIds).toHaveLength(2);
  });

  it('両親が揃っている場合は何もしない', () => {
    const a = addFreePerson(base(), { x: 100, y: 200 });
    const b = addParent(a.doc, a.personId, 'male');
    const c = addParent(b.doc, a.personId, 'female');
    const d = addParent(c.doc, a.personId, 'male');
    expect(d.personId).toBeNull();
    expect(d.doc.persons).toHaveLength(3);
  });
});

describe('addParents', () => {
  it('親がいない子に父母セット＋婚姻Unionが一度に作られる', () => {
    const a = addFreePerson(base(), { x: 100, y: 200 });
    const b = addParents(a.doc, a.personId);
    expect(b.personId).not.toBeNull();
    expect(b.doc.persons).toHaveLength(3);
    expect(b.doc.unions).toHaveLength(1);
    expect(b.doc.unions[0].partnerIds).toHaveLength(2);
    expect(b.doc.unions[0].status).toBe('married');
    expect(b.doc.unions[0].children[0].personId).toBe(a.personId);
    const [father, mother] = b.doc.unions[0].partnerIds.map(
      (id) => b.doc.persons.find((p) => p.id === id)!,
    );
    // 父は左・母は右、1世代上に配置される
    expect(father.sex).toBe('male');
    expect(mother.sex).toBe('female');
    expect(father.position!.x).toBeLessThan(mother.position!.x);
    expect(father.position!.y).toBeLessThan(200);
    expect(checkReferences(b.doc)).toEqual([]);
  });

  it('片親（母）がいる場合は父だけを既存Unionに加える', () => {
    const a = addFreePerson(base(), { x: 100, y: 200 });
    const withMother = addParent(a.doc, a.personId, 'female');
    const b = addParents(withMother.doc, a.personId);
    expect(b.doc.unions).toHaveLength(1);
    expect(b.doc.unions[0].partnerIds).toHaveLength(2);
    const added = b.doc.persons.find((p) => p.id === b.personId)!;
    expect(added.sex).toBe('male');
  });

  it('両親が揃っている場合は何もしない', () => {
    const a = addFreePerson(base(), { x: 100, y: 200 });
    const b = addParents(a.doc, a.personId);
    const c = addParents(b.doc, a.personId);
    expect(c.personId).toBeNull();
    expect(c.doc.persons).toHaveLength(3);
  });
});

describe('addSpouse / addChild', () => {
  it('配偶者追加で婚姻Unionができ、異性がデフォルトになる', () => {
    const a = addFreePerson(base(), { x: 0, y: 0 }, 'male');
    const b = addSpouse(a.doc, a.personId);
    expect(b.doc.unions[0].status).toBe('married');
    const spouse = b.doc.persons.find((p) => p.id === b.personId)!;
    expect(spouse.sex).toBe('female');
    // 男性が左・女性が右
    expect(spouse.position!.x).toBeGreaterThan(0);
  });

  it('Unionが1つなら子はそこに追加され、下の世代に配置される', () => {
    const a = addFreePerson(base(), { x: 0, y: 0 }, 'male');
    const b = addSpouse(a.doc, a.personId);
    const c = addChild(b.doc, a.personId, 'female');
    expect(c.doc.unions[0].children).toHaveLength(1);
    const child = c.doc.persons.find((p) => p.id === c.personId)!;
    expect(child.position!.y).toBeGreaterThan(0);
  });

  it('Unionが複数ある場合は unionId 指定が必要（未指定なら no-op）', () => {
    const a = addFreePerson(base(), { x: 0, y: 0 }, 'male');
    const b = addSpouse(a.doc, a.personId);
    const c = addSpouse(b.doc, a.personId); // 再婚
    expect(c.doc.unions).toHaveLength(2);
    const noop = addChild(c.doc, a.personId, 'male');
    expect(noop.personId).toBeNull();
    const ok = addChild(c.doc, a.personId, 'male', c.doc.unions[1].id);
    expect(ok.personId).not.toBeNull();
    expect(ok.doc.unions[1].children).toHaveLength(1);
  });

  it('配偶者がいない人への子追加は単親Unionを新設する', () => {
    const a = addFreePerson(base(), { x: 0, y: 0 }, 'female');
    const b = addChild(a.doc, a.personId, 'male');
    expect(b.doc.unions).toHaveLength(1);
    expect(b.doc.unions[0].partnerIds).toEqual([a.personId]);
  });
});

describe('addSibling', () => {
  it('親Unionがあれば末子として追加される', () => {
    const a = addFreePerson(base(), { x: 0, y: 0 }, 'male');
    const withFather = addParent(a.doc, a.personId, 'male');
    const c = addSibling(withFather.doc, a.personId, 'female');
    const union = findParentUnion(c.doc, a.personId)!;
    expect(union.children).toHaveLength(2);
    expect(union.children[1].personId).toBe(c.personId);
  });

  it('親Unionがなければ性別不明の単親を新設する', () => {
    const a = addFreePerson(base(), { x: 0, y: 0 }, 'male');
    const c = addSibling(a.doc, a.personId, 'female');
    expect(c.doc.unions).toHaveLength(1);
    const parent = c.doc.persons.find(
      (p) => p.id === c.doc.unions[0].partnerIds[0],
    )!;
    expect(parent.sex).toBe('unknown');
  });
});

describe('removePerson', () => {
  it('関係・世帯・エコリンクも整合的に掃除される', () => {
    const a = addFreePerson(base(), { x: 0, y: 0 }, 'male');
    const b = addSpouse(a.doc, a.personId);
    const c = addChild(b.doc, a.personId, 'male');
    let doc = c.doc;
    doc = {
      ...doc,
      households: [{ id: 'h1', memberIds: [a.personId, b.personId!] }],
      ecomap: {
        resources: [{ id: 'r1', label: '病院', position: { x: 500, y: 0 } }],
        links: [
          {
            id: 'l1',
            from: { kind: 'person', id: a.personId },
            to: { kind: 'resource', id: 'r1' },
            quality: 'strong',
            direction: 'none',
          },
        ],
      },
    };
    const after = removePerson(doc, a.personId);
    expect(checkReferences(after)).toEqual([]);
    expect(after.ecomap.links).toHaveLength(0);
    expect(after.households[0].memberIds).toEqual([b.personId]);
    // 残った配偶者が単親としてUnionを維持
    expect(after.unions[0].partnerIds).toEqual([b.personId]);
  });

  it('最後のパートナーを消すとUnionごと消える', () => {
    const a = addFreePerson(base(), { x: 0, y: 0 }, 'male');
    const b = addChild(a.doc, a.personId, 'male'); // 単親Union
    const after = removePerson(b.doc, a.personId);
    expect(after.unions).toHaveLength(0);
    expect(checkReferences(after)).toEqual([]);
  });
});

describe('alignSiblings / moveChildOrder', () => {
  it('子が年長順に等間隔で並ぶ', () => {
    const a = addFreePerson(base(), { x: 0, y: 0 }, 'male');
    const b = addSpouse(a.doc, a.personId);
    const c1 = addChild(b.doc, a.personId, 'male');
    const c2 = addChild(c1.doc, a.personId, 'female');
    const c3 = addChild(c2.doc, a.personId, 'male');
    const unionId = c3.doc.unions[0].id;
    const aligned = alignSiblings(c3.doc, unionId);
    const kids = aligned.unions[0].children.map(
      (c) => aligned.persons.find((p) => p.id === c.personId)!,
    );
    expect(kids[1].position!.x - kids[0].position!.x).toBe(90);
    expect(kids[2].position!.x - kids[1].position!.x).toBe(90);
    expect(new Set(kids.map((k) => k.position!.y)).size).toBe(1);
  });

  it('moveChildOrder で並び順が入れ替わる', () => {
    const a = addFreePerson(base(), { x: 0, y: 0 }, 'male');
    const b = addSpouse(a.doc, a.personId);
    const c1 = addChild(b.doc, a.personId, 'male');
    const c2 = addChild(c1.doc, a.personId, 'female');
    const unionId = c2.doc.unions[0].id;
    const moved = moveChildOrder(c2.doc, unionId, c2.personId!, -1);
    expect(moved.unions[0].children[0].personId).toBe(c2.personId);
  });
});
