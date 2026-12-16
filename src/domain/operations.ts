// ドメイン操作（QuickAdd 等）。すべて「doc を受け取り新しい doc を返す」純関数。
// 位置は追加時にスマート初期配置し、多くのケースでドラッグ調整不要にする。
import { nanoid } from 'nanoid';
import {
  GEN_GAP,
  SIB_GAP,
  personMap,
  quadrantOf,
  socioFontScaleOf,
  socioSlot,
  unionGeometry,
} from './geometry';
import type {
  ChildRelation,
  EndpointRef,
  GenogramDocument,
  LinkQuality,
  Person,
  Resource,
  Sex,
  SocioItem,
  SocioQuadrant,
  Union,
  Vec2,
} from './types';
import { socioItems } from './types';

function touch(doc: GenogramDocument): GenogramDocument {
  return { ...doc, meta: { ...doc.meta, updatedAt: new Date().toISOString() } };
}

function getPerson(doc: GenogramDocument, id: string): Person | undefined {
  return doc.persons.find((p) => p.id === id);
}

/** この人物が「子」として属している親 Union */
export function findParentUnion(
  doc: GenogramDocument,
  personId: string,
): Union | undefined {
  return doc.unions.find((u) => u.children.some((c) => c.personId === personId));
}

/** この人物がパートナーとして属している Union 一覧 */
export function findPartnerUnions(
  doc: GenogramDocument,
  personId: string,
): Union[] {
  return doc.unions.filter((u) => (u.partnerIds as string[]).includes(personId));
}

export function addFreePerson(
  doc: GenogramDocument,
  position: Vec2,
  sex: Sex = 'male',
): { doc: GenogramDocument; personId: string } {
  const person: Person = { id: nanoid(8), sex, position };
  return {
    doc: touch({ ...doc, persons: [...doc.persons, person] }),
    personId: person.id,
  };
}

/**
 * 親を追加。既存の親 Union があり空きがあればそこに加わり、
 * なければ新しい親を単親 Union として作る。
 */
export function addParent(
  doc: GenogramDocument,
  childId: string,
  sex: Sex,
): { doc: GenogramDocument; personId: string | null } {
  const child = getPerson(doc, childId);
  if (!child) return { doc, personId: null };
  const childPos = child.position ?? { x: 0, y: 0 };
  const existing = findParentUnion(doc, childId);

  if (existing && existing.partnerIds.length === 2) {
    return { doc, personId: null }; // 両親とも既にいる
  }

  // 慣例: 父は左、母は右
  const offsetX = sex === 'female' ? SIB_GAP * 0.7 : -SIB_GAP * 0.7;

  if (existing) {
    const other = getPerson(doc, existing.partnerIds[0]);
    const otherPos = other?.position ?? {
      x: childPos.x,
      y: childPos.y - GEN_GAP,
    };
    const pos =
      sex === 'female'
        ? { x: otherPos.x + SIB_GAP * 1.4, y: otherPos.y }
        : { x: otherPos.x - SIB_GAP * 1.4, y: otherPos.y };
    const parent: Person = { id: nanoid(8), sex, position: pos };
    return {
      doc: touch({
        ...doc,
        persons: [...doc.persons, parent],
        unions: doc.unions.map((u) =>
          u.id === existing.id
            ? { ...u, partnerIds: [u.partnerIds[0], parent.id] as [string, string] }
            : u,
        ),
      }),
      personId: parent.id,
    };
  }

  const parent: Person = {
    id: nanoid(8),
    sex,
    position: { x: childPos.x + offsetX, y: childPos.y - GEN_GAP },
  };
  const union: Union = {
    id: nanoid(8),
    partnerIds: [parent.id],
    status: 'unknown',
    children: [{ personId: childId, relation: 'biological' }],
  };
  return {
    doc: touch({
      ...doc,
      persons: [...doc.persons, parent],
      unions: [...doc.unions, union],
    }),
    personId: parent.id,
  };
}

/**
 * 両親をセットで追加。親がいなければ父母＋婚姻 Union を一度に作り、
 * 片親だけいる場合は不足しているほうを既存 Union に加える。
 */
export function addParents(
  doc: GenogramDocument,
  childId: string,
): { doc: GenogramDocument; personId: string | null } {
  const child = getPerson(doc, childId);
  if (!child) return { doc, personId: null };
  const existing = findParentUnion(doc, childId);

  if (existing && existing.partnerIds.length === 2) {
    return { doc, personId: null }; // 両親とも既にいる
  }

  if (existing) {
    const other = getPerson(doc, existing.partnerIds[0]);
    const sex: Sex = other?.sex === 'male' ? 'female' : 'male';
    return addParent(doc, childId, sex);
  }

  const childPos = child.position ?? { x: 0, y: 0 };
  // 慣例: 父は左、母は右
  const father: Person = {
    id: nanoid(8),
    sex: 'male',
    position: { x: childPos.x - SIB_GAP * 0.7, y: childPos.y - GEN_GAP },
  };
  const mother: Person = {
    id: nanoid(8),
    sex: 'female',
    position: { x: childPos.x + SIB_GAP * 0.7, y: childPos.y - GEN_GAP },
  };
  const union: Union = {
    id: nanoid(8),
    partnerIds: [father.id, mother.id],
    status: 'married',
    children: [{ personId: childId, relation: 'biological' }],
  };
  return {
    doc: touch({
      ...doc,
      persons: [...doc.persons, father, mother],
      unions: [...doc.unions, union],
    }),
    personId: father.id,
  };
}

export function addSpouse(
  doc: GenogramDocument,
  personId: string,
): { doc: GenogramDocument; personId: string | null } {
  const person = getPerson(doc, personId);
  if (!person) return { doc, personId: null };
  const pos = person.position ?? { x: 0, y: 0 };
  const sex: Sex =
    person.sex === 'male' ? 'female' : person.sex === 'female' ? 'male' : 'unknown';
  // 男性が左・女性が右の慣例に合わせて配置
  const dx = person.sex === 'female' ? -SIB_GAP * 1.4 : SIB_GAP * 1.4;
  const spouse: Person = {
    id: nanoid(8),
    sex,
    position: { x: pos.x + dx, y: pos.y },
  };
  const union: Union = {
    id: nanoid(8),
    partnerIds: [personId, spouse.id],
    status: 'married',
    children: [],
  };
  return {
    doc: touch({
      ...doc,
      persons: [...doc.persons, spouse],
      unions: [...doc.unions, union],
    }),
    personId: spouse.id,
  };
}

/**
 * 子を追加。unionId 省略時は本人のパートナー Union が1つならそこへ、
 * なければ単親 Union を新設する。
 */
export function addChild(
  doc: GenogramDocument,
  personId: string,
  sex: Sex,
  unionId?: string,
): { doc: GenogramDocument; personId: string | null } {
  const person = getPerson(doc, personId);
  if (!person) return { doc, personId: null };

  let union: Union | undefined;
  if (unionId) {
    union = doc.unions.find((u) => u.id === unionId);
  } else {
    const unions = findPartnerUnions(doc, personId);
    if (unions.length === 1) union = unions[0];
    else if (unions.length > 1) return { doc, personId: null }; // 呼び出し側で選択させる
  }

  let nextDoc = doc;
  if (!union) {
    union = {
      id: nanoid(8),
      partnerIds: [personId],
      status: 'unknown',
      children: [],
    };
    nextDoc = { ...doc, unions: [...doc.unions, union] };
  }

  const pm = personMap(nextDoc);
  const ug = unionGeometry(union, pm);
  const midX = ug?.mid.x ?? person.position?.x ?? 0;
  const parentYs = (union.partnerIds as string[])
    .map((id) => pm.get(id)?.position?.y)
    .filter((y): y is number => y !== undefined);
  const parentY =
    parentYs.length > 0 ? Math.max(...parentYs) : person.position?.y ?? 0;

  // 既存の末子の右隣、いなければ夫婦線中点の1世代下
  const siblings = union.children
    .map((c) => pm.get(c.personId))
    .filter((p): p is Person => !!p && !!p.position);
  const pos: Vec2 =
    siblings.length > 0
      ? {
          x: Math.max(...siblings.map((s) => s.position!.x)) + SIB_GAP,
          y: siblings[siblings.length - 1].position!.y,
        }
      : { x: midX, y: parentY + GEN_GAP };

  const child: Person = { id: nanoid(8), sex, position: pos };
  const targetId = union.id;
  return {
    doc: touch({
      ...nextDoc,
      persons: [...nextDoc.persons, child],
      unions: nextDoc.unions.map((u) =>
        u.id === targetId
          ? {
              ...u,
              children: [...u.children, { personId: child.id, relation: 'biological' as ChildRelation }],
            }
          : u,
      ),
    }),
    personId: child.id,
  };
}

/**
 * きょうだいを追加（末子として）。親 Union がなければ性別不明の単親を新設する。
 */
export function addSibling(
  doc: GenogramDocument,
  personId: string,
  sex: Sex,
): { doc: GenogramDocument; personId: string | null } {
  const person = getPerson(doc, personId);
  if (!person) return { doc, personId: null };
  const pos = person.position ?? { x: 0, y: 0 };

  let union = findParentUnion(doc, personId);
  let nextDoc = doc;
  if (!union) {
    const parent: Person = {
      id: nanoid(8),
      sex: 'unknown',
      position: { x: pos.x, y: pos.y - GEN_GAP },
    };
    union = {
      id: nanoid(8),
      partnerIds: [parent.id],
      status: 'unknown',
      children: [{ personId, relation: 'biological' }],
    };
    nextDoc = {
      ...doc,
      persons: [...doc.persons, parent],
      unions: [...doc.unions, union],
    };
  }

  const pm = personMap(nextDoc);
  const siblings = union.children
    .map((c) => pm.get(c.personId))
    .filter((p): p is Person => !!p && !!p.position);
  const newPos: Vec2 = {
    x: Math.max(...siblings.map((s) => s.position!.x), pos.x) + SIB_GAP,
    y: pos.y,
  };
  const sibling: Person = { id: nanoid(8), sex, position: newPos };
  const targetId = union.id;
  return {
    doc: touch({
      ...nextDoc,
      persons: [...nextDoc.persons, sibling],
      unions: nextDoc.unions.map((u) =>
        u.id === targetId
          ? {
              ...u,
              children: [...u.children, { personId: sibling.id, relation: 'biological' as ChildRelation }],
            }
          : u,
      ),
    }),
    personId: sibling.id,
  };
}

/** 人物削除。関係（Union・子リンク・世帯・エコリンク）も整合的に掃除する */
export function removePerson(
  doc: GenogramDocument,
  personId: string,
): GenogramDocument {
  const unions = doc.unions
    .map((u) => ({
      ...u,
      partnerIds: (u.partnerIds as string[]).filter((id) => id !== personId) as
        | [string]
        | [string, string],
      children: u.children.filter((c) => c.personId !== personId),
    }))
    .filter((u) => u.partnerIds.length >= 1);
  return touch({
    ...doc,
    persons: doc.persons.filter((p) => p.id !== personId),
    unions,
    households: doc.households
      .map((h) => ({ ...h, memberIds: h.memberIds.filter((id) => id !== personId) }))
      .filter((h) => h.memberIds.length > 0),
    ecomap: {
      resources: doc.ecomap.resources,
      links: doc.ecomap.links.filter(
        (l) =>
          !(l.from.kind === 'person' && l.from.id === personId) &&
          !(l.to.kind === 'person' && l.to.id === personId),
      ),
    },
  });
}

export function removeUnion(doc: GenogramDocument, unionId: string): GenogramDocument {
  return touch({ ...doc, unions: doc.unions.filter((u) => u.id !== unionId) });
}

export function removeHousehold(
  doc: GenogramDocument,
  householdId: string,
): GenogramDocument {
  return touch({
    ...doc,
    households: doc.households.filter((h) => h.id !== householdId),
    ecomap: {
      resources: doc.ecomap.resources,
      links: doc.ecomap.links.filter(
        (l) =>
          !(l.from.kind === 'household' && l.from.id === householdId) &&
          !(l.to.kind === 'household' && l.to.id === householdId),
      ),
    },
  });
}

export function removeResource(
  doc: GenogramDocument,
  resourceId: string,
): GenogramDocument {
  return touch({
    ...doc,
    ecomap: {
      resources: doc.ecomap.resources.filter((r) => r.id !== resourceId),
      links: doc.ecomap.links.filter(
        (l) =>
          !(l.from.kind === 'resource' && l.from.id === resourceId) &&
          !(l.to.kind === 'resource' && l.to.id === resourceId),
      ),
    },
  });
}

export function removeEcoLink(doc: GenogramDocument, linkId: string): GenogramDocument {
  return touch({
    ...doc,
    ecomap: {
      resources: doc.ecomap.resources,
      links: doc.ecomap.links.filter((l) => l.id !== linkId),
    },
  });
}

export function addResource(
  doc: GenogramDocument,
  position: Vec2,
): { doc: GenogramDocument; resourceId: string } {
  const resource: Resource = {
    id: nanoid(8),
    label: '新しい資源',
    category: 'other',
    position,
  };
  return {
    doc: touch({
      ...doc,
      ecomap: {
        resources: [...doc.ecomap.resources, resource],
        links: doc.ecomap.links,
      },
    }),
    resourceId: resource.id,
  };
}

export function addEcoLink(
  doc: GenogramDocument,
  from: EndpointRef,
  to: EndpointRef,
  quality: LinkQuality = 'strong',
): { doc: GenogramDocument; linkId: string | null } {
  if (from.kind === to.kind && from.id === to.id) return { doc, linkId: null };
  const id = nanoid(8);
  return {
    doc: touch({
      ...doc,
      ecomap: {
        resources: doc.ecomap.resources,
        links: [
          ...doc.ecomap.links,
          { id, from, to, quality, direction: 'none' },
        ],
      },
    }),
    linkId: id,
  };
}

export function addHousehold(
  doc: GenogramDocument,
  memberIds: string[],
): { doc: GenogramDocument; householdId: string | null } {
  const valid = memberIds.filter((id) => doc.persons.some((p) => p.id === id));
  if (valid.length === 0) return { doc, householdId: null };
  const id = nanoid(8);
  return {
    doc: touch({
      ...doc,
      households: [...doc.households, { id, memberIds: valid, label: '同居' }],
    }),
    householdId: id,
  };
}

// ---------- 社会関係図 ----------

/** 象限内の空きスロット（既存項目と重ならない自動配置位置）を探す */
export function findSocioSlot(doc: GenogramDocument, quadrant: SocioQuadrant): Vec2 {
  const scale = socioFontScaleOf(doc);
  const placed = socioItems(doc)
    .filter((i) => i.position)
    .map((i) => i.position!);
  for (let k = 0; k < 60; k++) {
    const pos = socioSlot(quadrant, k, scale);
    const taken = placed.some(
      (p) => Math.hypot(p.x - pos.x, p.y - pos.y) < 90 * scale,
    );
    if (!taken) return pos;
  }
  return socioSlot(quadrant, 0, scale);
}

export function addSocioItem(
  doc: GenogramDocument,
  quadrant: SocioQuadrant,
): { doc: GenogramDocument; itemId: string } {
  const item: SocioItem = {
    id: nanoid(8),
    label: '新しい資源',
    quadrant,
    quality: 'strong',
    direction: 'none',
    position: findSocioSlot(doc, quadrant),
  };
  return {
    doc: touch({
      ...doc,
      sociogram: { items: [...socioItems(doc), item] },
    }),
    itemId: item.id,
  };
}

export function removeSocioItem(
  doc: GenogramDocument,
  itemId: string,
): GenogramDocument {
  return touch({
    ...doc,
    sociogram: { items: socioItems(doc).filter((i) => i.id !== itemId) },
  });
}

/** 位置の移動。軸をまたいだ場合は象限も座標に合わせて更新する */
export function moveSocioItem(
  doc: GenogramDocument,
  itemId: string,
  position: Vec2,
): GenogramDocument {
  return touch({
    ...doc,
    sociogram: {
      items: socioItems(doc).map((i) =>
        i.id === itemId ? { ...i, position, quadrant: quadrantOf(position) } : i,
      ),
    },
  });
}

/** 象限の変更。新しい象限の空きスロットへ移動する */
export function setSocioQuadrant(
  doc: GenogramDocument,
  itemId: string,
  quadrant: SocioQuadrant,
): GenogramDocument {
  const item = socioItems(doc).find((i) => i.id === itemId);
  if (!item || item.quadrant === quadrant) return doc;
  const position = findSocioSlot(doc, quadrant);
  return touch({
    ...doc,
    sociogram: {
      items: socioItems(doc).map((i) =>
        i.id === itemId ? { ...i, quadrant, position } : i,
      ),
    },
  });
}

/** 選択した Union の子を年長順（配列順）に等間隔で並べ直す局所整列 */
export function alignSiblings(doc: GenogramDocument, unionId: string): GenogramDocument {
  const union = doc.unions.find((u) => u.id === unionId);
  if (!union || union.children.length === 0) return doc;
  const pm = personMap(doc);
  const kids = union.children
    .map((c) => pm.get(c.personId))
    .filter((p): p is Person => !!p && !!p.position);
  if (kids.length === 0) return doc;
  const ug = unionGeometry(union, pm);
  const midX = ug?.mid.x ?? kids[0].position!.x;
  const y = Math.max(...kids.map((k) => k.position!.y));
  const startX = midX - ((kids.length - 1) * SIB_GAP) / 2;
  const posById = new Map(
    union.children
      .filter((c) => pm.get(c.personId)?.position)
      .map((c, i) => [c.personId, { x: startX + i * SIB_GAP, y }]),
  );
  return touch({
    ...doc,
    persons: doc.persons.map((p) =>
      posById.has(p.id) ? { ...p, position: posById.get(p.id)! } : p,
    ),
  });
}

/** Union 内の子の並び順を入れ替える（年長順の修正用） */
export function moveChildOrder(
  doc: GenogramDocument,
  unionId: string,
  personId: string,
  dir: -1 | 1,
): GenogramDocument {
  return touch({
    ...doc,
    unions: doc.unions.map((u) => {
      if (u.id !== unionId) return u;
      const i = u.children.findIndex((c) => c.personId === personId);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= u.children.length) return u;
      const children = [...u.children];
      [children[i], children[j]] = [children[j], children[i]];
      return { ...u, children };
    }),
  });
}
