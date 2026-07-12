// ジェノグラム記法の座標計算（純関数のみ）。
// 描画コンポーネントはここで計算した座標を SVG 要素に流し込むだけにする。
import type {
  EcoLink,
  EndpointRef,
  GenogramDocument,
  Household,
  LinkQuality,
  Person,
  Resource,
  SocioItem,
  SocioQuadrant,
  Union,
  Vec2,
} from './types';
import { fontScaleOf, socioItems } from './types';

/** 人物記号の一辺（正方形・円の直径） */
export const SYMBOL = 44;
export const HALF = SYMBOL / 2;
/** 記号下端から夫婦バス線までの垂下量 */
export const UNION_DROP = 26;
/** 子バス線から子記号上端までの垂下量 */
export const CHILD_DROP = 26;
/** 世代間の標準間隔（QuickAdd の初期配置に使用） */
export const GEN_GAP = 130;
/** 兄弟間の標準間隔 */
export const SIB_GAP = 90;
/** 資源円の標準半径 */
export const RESOURCE_R = 40;

export type PersonMap = Map<string, Person>;

export function personMap(doc: GenogramDocument): PersonMap {
  return new Map(doc.persons.map((p) => [p.id, p]));
}

export function resourceMap(doc: GenogramDocument): Map<string, Resource> {
  return new Map(doc.ecomap.resources.map((r) => [r.id, r]));
}

const ORIGIN: Vec2 = { x: 0, y: 0 };

export function personPos(p: Person | undefined): Vec2 {
  return p?.position ?? ORIGIN;
}

/** 記号の実効半径（流産・死産などは記号が小さいため接続線を短く詰める） */
export function symbolExtent(p: Person): number {
  const s = p.lifeStatus;
  if (s === 'miscarriage' || s === 'stillbirth') return 7;
  if (s === 'pregnancy') return HALF - 5;
  return HALF;
}

export interface UnionGeometry {
  /** 各パートナー記号下端からバス線への垂下線（横直結の場合は空） */
  drops: Array<{ x: number; y1: number; y2: number }>;
  /** 夫婦バス線（単親の場合は null） */
  bus: { x1: number; x2: number; y: number } | null;
  busY: number;
  /** 子線の起点・状態装飾（斜線等）の位置 */
  mid: Vec2;
}

/** 横直結とみなす高さ差の許容量（グリッドスナップ 10px 未満） */
const SAME_Y_TOLERANCE = 6;

export function unionGeometry(union: Union, persons: PersonMap): UnionGeometry | null {
  const partners = union.partnerIds
    .map((id) => persons.get(id))
    .filter((p): p is Person => !!p && !!p.position);
  if (partners.length === 0) return null;

  if (partners.length === 1) {
    const p = personPos(partners[0]);
    const busY = p.y + symbolExtent(partners[0]) + UNION_DROP;
    return {
      drops: [{ x: p.x, y1: p.y + symbolExtent(partners[0]), y2: busY }],
      bus: null,
      busY,
      mid: { x: p.x, y: busY },
    };
  }

  const [a, b] = [...partners].sort((p, q) => personPos(p).x - personPos(q).x);
  const pa = personPos(a);
  const pb = personPos(b);

  // 可能な限り横直線: 高さがほぼ同じなら記号の横同士を水平線で直結する
  const x1 = pa.x + symbolExtent(a);
  const x2 = pb.x - symbolExtent(b);
  if (Math.abs(pa.y - pb.y) <= SAME_Y_TOLERANCE && x2 - x1 >= 12) {
    const y = (pa.y + pb.y) / 2;
    return {
      drops: [],
      bus: { x1, x2, y },
      busY: y,
      mid: { x: (x1 + x2) / 2, y },
    };
  }

  // フォールバック: 高さが違う・重なっている場合は垂下線＋下バス線で結ぶ
  const busY =
    Math.max(pa.y + symbolExtent(a), pb.y + symbolExtent(b)) + UNION_DROP;
  return {
    drops: [
      { x: pa.x, y1: pa.y + symbolExtent(a), y2: busY },
      { x: pb.x, y1: pb.y + symbolExtent(b), y2: busY },
    ],
    bus: { x1: pa.x, x2: pb.x, y: busY },
    busY,
    mid: { x: (pa.x + pb.x) / 2, y: busY },
  };
}

export interface ChildGeometry {
  /** 夫婦線の中点から子バス線への垂線 */
  stem: { x: number; y1: number; y2: number } | null;
  /** 兄弟バス線 */
  bus: { x1: number; x2: number; y: number } | null;
  busY: number;
  /** 各子への垂線（双子は共通点からの斜線） */
  legs: Array<{
    personId: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    dashed: boolean; // 養子・里子＝点線
  }>;
}

export function childGeometry(
  union: Union,
  persons: PersonMap,
): ChildGeometry | null {
  const ug = unionGeometry(union, persons);
  if (!ug) return null;
  const kids = union.children
    .map((c) => ({ link: c, person: persons.get(c.personId) }))
    .filter((k): k is { link: (typeof union.children)[number]; person: Person } =>
      !!k.person && !!k.person.position,
    );
  if (kids.length === 0) return null;

  const tops = kids.map((k) => personPos(k.person).y - HALF);
  // 子バス線は「一番高い子の上端 − 垂下量」。夫婦線より上に来ないよう下限を設ける
  const busY = Math.max(Math.min(...tops) - CHILD_DROP, ug.busY + 10);

  const xs = kids.map((k) => personPos(k.person).x).concat(ug.mid.x);
  const bus =
    kids.length > 1 || Math.abs(personPos(kids[0].person).x - ug.mid.x) > 1
      ? { x1: Math.min(...xs), x2: Math.max(...xs), y: busY }
      : null;

  // 双子グループ: 同じ twinGroup を持つ子はグループ中心の1点から斜線で結ぶ
  const twinCenters = new Map<string, number>();
  for (const k of kids) {
    const g = k.link.twinGroup;
    if (!g) continue;
    const members = kids.filter((m) => m.link.twinGroup === g);
    if (members.length >= 2 && !twinCenters.has(g)) {
      const cx =
        members.reduce((s, m) => s + personPos(m.person).x, 0) / members.length;
      twinCenters.set(g, cx);
    }
  }

  const legs = kids.map((k) => {
    const p = personPos(k.person);
    const g = k.link.twinGroup;
    const originX = g && twinCenters.has(g) ? twinCenters.get(g)! : p.x;
    return {
      personId: k.person.id,
      x1: originX,
      y1: busY,
      x2: p.x,
      y2: p.y - HALF,
      dashed: k.link.relation !== 'biological',
    };
  });

  return {
    stem: { x: ug.mid.x, y1: ug.busY, y2: busY },
    bus,
    busY,
    legs,
  };
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 人物記号＋下部ラベル領域のバウンディングボックス */
export function personBounds(p: Person): Rect {
  const pos = personPos(p);
  return {
    x: pos.x - HALF,
    y: pos.y - HALF,
    width: SYMBOL,
    height: SYMBOL + 34, // 氏名・注記ぶん下に広い
  };
}

export function householdRect(
  hh: Household,
  persons: PersonMap,
): Rect | null {
  const members = hh.memberIds
    .map((id) => persons.get(id))
    .filter((p): p is Person => !!p && !!p.position);
  if (members.length === 0) return null;
  const pad = hh.padding ?? 26;
  const boxes = members.map(personBounds);
  const x1 = Math.min(...boxes.map((b) => b.x)) - pad;
  const y1 = Math.min(...boxes.map((b) => b.y)) - pad;
  const x2 = Math.max(...boxes.map((b) => b.x + b.width)) + pad;
  const y2 = Math.max(...boxes.map((b) => b.y + b.height)) + pad;
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}

export interface EndpointShape {
  center: Vec2;
  /** 中心から線を切り詰める距離（矢印が図形にめり込まないように） */
  trim: number;
  rect?: Rect; // 世帯枠は矩形境界で切り詰め
}

export function endpointShape(
  ref: EndpointRef,
  doc: GenogramDocument,
): EndpointShape | null {
  if (ref.kind === 'person') {
    const p = doc.persons.find((x) => x.id === ref.id);
    if (!p || !p.position) return null;
    return { center: p.position, trim: HALF + 4 };
  }
  if (ref.kind === 'resource') {
    const r = doc.ecomap.resources.find((x) => x.id === ref.id);
    if (!r || !r.position) return null;
    return { center: r.position, trim: (r.radius ?? RESOURCE_R) + 2 };
  }
  const hh = doc.households.find((x) => x.id === ref.id);
  if (!hh) return null;
  const rect = householdRect(hh, personMap(doc));
  if (!rect) return null;
  return {
    center: { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
    trim: 0,
    rect,
  };
}

/** 矩形境界と「中心→外部点」線分の交点までの距離 */
function rectTrim(rect: Rect, center: Vec2, toward: Vec2): number {
  const dx = toward.x - center.x;
  const dy = toward.y - center.y;
  if (dx === 0 && dy === 0) return 0;
  const sx = dx !== 0 ? rect.width / 2 / Math.abs(dx) : Infinity;
  const sy = dy !== 0 ? rect.height / 2 / Math.abs(dy) : Infinity;
  const s = Math.min(sx, sy);
  return s * Math.hypot(dx, dy);
}

export interface EcoLinkGeometry {
  from: Vec2;
  to: Vec2;
  mid: Vec2;
  /** stressful 用ギザギザの path d（それ以外は直線） */
  path: string;
}

export function ecoLinkGeometry(
  link: EcoLink,
  doc: GenogramDocument,
): EcoLinkGeometry | null {
  const a = endpointShape(link.from, doc);
  const b = endpointShape(link.to, doc);
  if (!a || !b) return null;
  const dx = b.center.x - a.center.x;
  const dy = b.center.y - a.center.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return null;
  const ux = dx / len;
  const uy = dy / len;
  const trimA = a.rect ? rectTrim(a.rect, a.center, b.center) + 4 : a.trim;
  const trimB = b.rect ? rectTrim(b.rect, b.center, a.center) + 4 : b.trim;
  if (trimA + trimB >= len - 4) return null;
  const from = { x: a.center.x + ux * trimA, y: a.center.y + uy * trimA };
  const to = { x: b.center.x - ux * trimB, y: b.center.y - uy * trimB };
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  return { from, to, mid, path: qualityPath(from, to, link.quality) };
}

/** 関係の質に応じた線の path d（stressful のみギザギザ、他は直線） */
export function qualityPath(from: Vec2, to: Vec2, quality: LinkQuality): string {
  if (quality !== 'stressful') {
    return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  }
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const segLen = Math.hypot(dx, dy);
  if (segLen < 1) return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  const ux = dx / segLen;
  const uy = dy / segLen;
  const n = Math.max(4, Math.round(segLen / 14));
  const amp = 6;
  const nx = -uy;
  const ny = ux;
  let d = `M ${from.x} ${from.y}`;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const sign = i % 2 === 1 ? 1 : -1;
    d += ` L ${from.x + dx * t + nx * amp * sign} ${from.y + dy * t + ny * amp * sign}`;
  }
  d += ` L ${to.x} ${to.y}`;
  return d;
}

// ---------- 社会関係図（計画相談・基本情報用の四象限図） ----------
// 本人を原点 (0,0) に固定し、十字軸で右上=福祉/右下=家族/左上=医療/左下=地域に分ける。

/**
 * 社会関係図の基準文字倍率。帳票に貼る図なので標準でも大きめ
 * （文字サイズスライダー100%のときに他モードの140%相当）。
 * 実効倍率 = fontScale × この値。枠や自動配置の間隔も連動する。
 */
export const SOCIO_FONT_BASE = 1.4;

/** 社会関係図の実効文字倍率 */
export function socioFontScaleOf(doc: GenogramDocument): number {
  return fontScaleOf(doc) * SOCIO_FONT_BASE;
}

/** 中央の本人記号（二重円）の半径 */
export const SOCIO_CENTER_R = 46;
/** 十字軸の長さ（原点から先端まで） */
export const SOCIO_AXIS = 560;
/** 資源枠の幅 */
export const SOCIO_BOX_W = 132;
/** 資源枠内の行の高さ */
export const SOCIO_LINE_H = 16;
/** ラベル1行あたりの文字数（枠幅に合わせた折返し） */
export const SOCIO_CHARS_PER_LINE = 8;

export const QUADRANT_SIGNS: Record<SocioQuadrant, { sx: 1 | -1; sy: 1 | -1 }> = {
  welfare: { sx: 1, sy: -1 },
  family: { sx: 1, sy: 1 },
  medical: { sx: -1, sy: -1 },
  community: { sx: -1, sy: 1 },
};

/** 座標が属する象限（軸上は右・下に倒す） */
export function quadrantOf(pos: Vec2): SocioQuadrant {
  if (pos.x >= 0) return pos.y < 0 ? 'welfare' : 'family';
  return pos.y < 0 ? 'medical' : 'community';
}

/**
 * 象限内の自動配置スロット。1リング3席の扇状に外へ広がる。
 * index 0..2 が半径260、3..5 が420、以降160ずつ外側。
 * 半径は文字倍率に比例させ、枠が大きくてもスロット同士が重ならないようにする。
 */
export function socioSlot(
  quadrant: SocioQuadrant,
  index: number,
  fontScale = 1,
): Vec2 {
  const ring = Math.floor(index / 3);
  const k = index % 3;
  const r = (260 + ring * 160) * fontScale;
  const theta = ((18 + k * 30) * Math.PI) / 180;
  const { sx, sy } = QUADRANT_SIGNS[quadrant];
  return {
    x: Math.round((sx * r * Math.cos(theta)) / 10) * 10,
    y: Math.round((sy * r * Math.sin(theta)) / 10) * 10,
  };
}

/** 資源ラベルの折返し（枠サイズ計算と描画で共用） */
export function wrapSocioLabel(label: string): string[] {
  if (label.length <= SOCIO_CHARS_PER_LINE) return [label || ' '];
  const lines: string[] = [];
  for (let i = 0; i < label.length && lines.length < 3; i += SOCIO_CHARS_PER_LINE) {
    lines.push(label.slice(i, i + SOCIO_CHARS_PER_LINE));
  }
  return lines;
}

/** 資源枠の矩形（position が中心）。文字サイズ倍率に合わせて枠も拡縮する */
export function socioItemRect(item: SocioItem, fontScale = 1): Rect | null {
  if (!item.position) return null;
  const lines = wrapSocioLabel(item.label);
  const height = Math.max(38, lines.length * SOCIO_LINE_H + 20) * fontScale;
  const width = SOCIO_BOX_W * fontScale;
  return {
    x: item.position.x - width / 2,
    y: item.position.y - height / 2,
    width,
    height,
  };
}

export interface SocioLinkGeometry {
  from: Vec2;
  to: Vec2;
  mid: Vec2;
  path: string;
}

/** 中央の本人から資源枠への関係線（両端を記号にめり込まない位置で切り詰める） */
export function socioLinkGeometry(
  item: SocioItem,
  fontScale = 1,
): SocioLinkGeometry | null {
  const rect = socioItemRect(item, fontScale);
  if (!rect || !item.position) return null;
  const center = item.position;
  const len = Math.hypot(center.x, center.y);
  if (len < 1) return null;
  const ux = center.x / len;
  const uy = center.y / len;
  const trimA = SOCIO_CENTER_R + 4;
  const trimB = rectTrim(rect, center, { x: 0, y: 0 }) + 4;
  if (trimA + trimB >= len - 4) return null;
  const from = { x: ux * trimA, y: uy * trimA };
  const to = { x: center.x - ux * trimB, y: center.y - uy * trimB };
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  return { from, to, mid, path: qualityPath(from, to, item.quality) };
}

/** 社会関係図のバウンディングボックス（軸・象限ラベルを常に含む） */
export function sociogramBBox(doc: GenogramDocument): Rect {
  const scale = socioFontScaleOf(doc);
  let x1 = -SOCIO_AXIS;
  let y1 = -SOCIO_AXIS;
  let x2 = SOCIO_AXIS;
  let y2 = SOCIO_AXIS;
  for (const item of socioItems(doc)) {
    const r = socioItemRect(item, scale);
    if (!r) continue;
    x1 = Math.min(x1, r.x);
    y1 = Math.min(y1, r.y);
    x2 = Math.max(x2, r.x + r.width);
    y2 = Math.max(y2, r.y + r.height + 16); // 注記ぶん
  }
  const margin = 40;
  return {
    x: x1 - margin,
    y: y1 - margin,
    width: x2 - x1 + margin * 2,
    height: y2 - y1 + margin * 2,
  };
}

/** ドキュメント全体のバウンディングボックス（画像出力の viewBox 算出用） */
export function documentBBox(
  doc: GenogramDocument,
  opts: { includeEcomap: boolean },
): Rect | null {
  const rects: Rect[] = [];
  for (const p of doc.persons) {
    if (p.position) rects.push(personBounds(p));
  }
  const pm = personMap(doc);
  for (const u of doc.unions) {
    const cg = childGeometry(u, pm);
    if (cg?.bus) {
      rects.push({
        x: cg.bus.x1,
        y: cg.busY,
        width: cg.bus.x2 - cg.bus.x1,
        height: 1,
      });
    }
  }
  for (const hh of doc.households) {
    const r = householdRect(hh, pm);
    if (r) rects.push(r);
  }
  if (opts.includeEcomap) {
    for (const r of doc.ecomap.resources) {
      if (!r.position) continue;
      const rad = r.radius ?? RESOURCE_R;
      rects.push({
        x: r.position.x - rad,
        y: r.position.y - rad,
        width: rad * 2,
        height: rad * 2 + 16,
      });
    }
  }
  if (rects.length === 0) return null;
  const x1 = Math.min(...rects.map((r) => r.x));
  const y1 = Math.min(...rects.map((r) => r.y));
  const x2 = Math.max(...rects.map((r) => r.x + r.width));
  const y2 = Math.max(...rects.map((r) => r.y + r.height));
  const margin = 40;
  return {
    x: x1 - margin,
    y: y1 - margin,
    width: x2 - x1 + margin * 2,
    height: y2 - y1 + margin * 2,
  };
}
