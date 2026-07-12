// JSON 読込（将来は LLM 出力）の受け入れ検証と、座標なしノードの自動配置。
import { documentSchema } from './schema';
import {
  GEN_GAP,
  SIB_GAP,
  RESOURCE_R,
  socioFontScaleOf,
  socioSlot,
} from './geometry';
import type { GenogramDocument, Person, SocioQuadrant, Vec2 } from './types';
import { socioItems } from './types';

export type ImportResult =
  | { ok: true; doc: GenogramDocument; warnings: string[] }
  | { ok: false; errors: string[] };

/** 参照整合チェック（存在しない ID、複数 Union に属する子など） */
export function checkReferences(doc: GenogramDocument): string[] {
  const errors: string[] = [];
  const personIds = new Set(doc.persons.map((p) => p.id));
  const resourceIds = new Set(doc.ecomap.resources.map((r) => r.id));
  const householdIds = new Set(doc.households.map((h) => h.id));

  const seenPersonIds = new Set<string>();
  for (const p of doc.persons) {
    if (seenPersonIds.has(p.id)) errors.push(`人物IDが重複しています: ${p.id}`);
    seenPersonIds.add(p.id);
  }

  const seenSocioIds = new Set<string>();
  for (const item of socioItems(doc)) {
    if (seenSocioIds.has(item.id))
      errors.push(`社会関係図の項目IDが重複しています: ${item.id}`);
    seenSocioIds.add(item.id);
  }

  const childOwner = new Map<string, string>();
  for (const u of doc.unions) {
    for (const pid of u.partnerIds) {
      if (!personIds.has(pid))
        errors.push(`関係(${u.id})のパートナー ${pid} が存在しません`);
    }
    for (const c of u.children) {
      if (!personIds.has(c.personId))
        errors.push(`関係(${u.id})の子 ${c.personId} が存在しません`);
      const prev = childOwner.get(c.personId);
      if (prev && prev !== u.id)
        errors.push(`人物 ${c.personId} が複数の親関係に属しています`);
      childOwner.set(c.personId, u.id);
      if ((u.partnerIds as string[]).includes(c.personId))
        errors.push(`人物 ${c.personId} が自身の親になっています`);
    }
  }
  for (const h of doc.households) {
    for (const m of h.memberIds) {
      if (!personIds.has(m)) errors.push(`世帯(${h.id})のメンバー ${m} が存在しません`);
    }
  }
  for (const l of doc.ecomap.links) {
    for (const ep of [l.from, l.to]) {
      const pool =
        ep.kind === 'person'
          ? personIds
          : ep.kind === 'resource'
            ? resourceIds
            : householdIds;
      if (!pool.has(ep.id))
        errors.push(`エコマップの線(${l.id})の接続先 ${ep.kind}:${ep.id} が存在しません`);
    }
  }
  return errors;
}

/**
 * 座標を持たない人物・資源に自動で座標を付与する（世代ベースの簡易配置）。
 * LLM が座標なし JSON を出力した場合の初期配置に使う。
 */
/** 社会関係図: 座標なし項目を象限ごとの空きスロットへ順に配置する */
function autoPlaceSociogram(doc: GenogramDocument): GenogramDocument {
  const items = socioItems(doc);
  if (!items.some((i) => !i.position)) return doc;
  const scale = socioFontScaleOf(doc);
  const placed: Vec2[] = items.filter((i) => i.position).map((i) => i.position!);
  const nextIndex: Record<SocioQuadrant, number> = {
    welfare: 0,
    family: 0,
    medical: 0,
    community: 0,
  };
  const placedItems = items.map((item) => {
    if (item.position) return item;
    let pos = socioSlot(item.quadrant, nextIndex[item.quadrant], scale);
    while (
      placed.some((p) => Math.hypot(p.x - pos.x, p.y - pos.y) < 90 * scale) &&
      nextIndex[item.quadrant] < 60
    ) {
      nextIndex[item.quadrant] += 1;
      pos = socioSlot(item.quadrant, nextIndex[item.quadrant], scale);
    }
    nextIndex[item.quadrant] += 1;
    placed.push(pos);
    return { ...item, position: pos };
  });
  return { ...doc, sociogram: { items: placedItems } };
}

export function autoPlace(doc: GenogramDocument): GenogramDocument {
  doc = autoPlaceSociogram(doc);
  const needsPlacement =
    doc.persons.some((p) => !p.position) ||
    doc.ecomap.resources.some((r) => !r.position);
  if (!needsPlacement) return doc;

  // 世代番号を Union の親子関係から伝播で求める
  const gen = new Map<string, number>();
  for (const p of doc.persons) gen.set(p.id, 0);
  for (let iter = 0; iter < doc.persons.length + 2; iter++) {
    let changed = false;
    for (const u of doc.unions) {
      const parentGen = Math.max(
        ...(u.partnerIds as string[]).map((id) => gen.get(id) ?? 0),
      );
      // パートナー同士は同世代に揃える
      for (const pid of u.partnerIds) {
        if ((gen.get(pid) ?? 0) < parentGen) {
          gen.set(pid, parentGen);
          changed = true;
        }
      }
      for (const c of u.children) {
        if ((gen.get(c.personId) ?? 0) < parentGen + 1) {
          gen.set(c.personId, parentGen + 1);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  // 既配置ノードは尊重し、未配置のみ世代ごとの行に並べる
  const placedXs = doc.persons
    .filter((p) => p.position)
    .map((p) => p.position!.x);
  const baseX = placedXs.length > 0 ? Math.max(...placedXs) + SIB_GAP * 2 : 0;
  const nextXByGen = new Map<number, number>();

  const persons: Person[] = doc.persons.map((p) => {
    if (p.position) return p;
    const g = gen.get(p.id) ?? 0;
    const x = nextXByGen.get(g) ?? baseX;
    nextXByGen.set(g, x + SIB_GAP);
    return { ...p, position: { x, y: g * GEN_GAP } };
  });

  // 資源は図の右側に縦に並べる
  const xs = persons.filter((p) => p.position).map((p) => p.position!.x);
  const rx = (xs.length > 0 ? Math.max(...xs) : 0) + SIB_GAP * 2 + RESOURCE_R;
  let ry = 0;
  const resources = doc.ecomap.resources.map((r) => {
    if (r.position) return r;
    const placed = { ...r, position: { x: rx, y: ry } };
    ry += RESOURCE_R * 2 + 30;
    return placed;
  });

  return { ...doc, persons, ecomap: { ...doc.ecomap, resources } };
}

/** JSON（unknown）→ 検証済みドキュメント。読込と LLM 連携の共通入口 */
export function importDocument(json: unknown): ImportResult {
  const parsed = documentSchema.safeParse(json);
  if (!parsed.success) {
    const errors = parsed.error.issues
      .slice(0, 10)
      .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`);
    return { ok: false, errors };
  }
  const refErrors = checkReferences(parsed.data);
  if (refErrors.length > 0) {
    return { ok: false, errors: refErrors.slice(0, 10) };
  }
  const warnings: string[] = [];
  const unplaced = parsed.data.persons.filter((p) => !p.position).length;
  if (unplaced > 0) warnings.push(`${unplaced}人の座標を自動配置しました`);
  return { ok: true, doc: autoPlace(parsed.data), warnings };
}
