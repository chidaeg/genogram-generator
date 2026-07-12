// ドメインモデル（データモデルの単一ソース）
// 家族構造（意味）とレイアウト（position）を分離。position は省略可能で、
// 将来 LLM が座標なし JSON を出力 → 自動配置で座標付与、が成立する設計。

export type Vec2 = { x: number; y: number };

export type Sex = 'male' | 'female' | 'unknown';

export type LifeStatus =
  | 'alive'
  | 'deceased'
  | 'pregnancy'
  | 'miscarriage'
  | 'stillbirth';

export interface Person {
  id: string;
  name?: string;
  sex: Sex;
  /** 本人（Index Person）＝二重線で描画 */
  isIP?: boolean;
  birthYear?: number;
  age?: number;
  lifeStatus?: LifeStatus;
  deathYear?: number;
  /** 疾患・障害・職業などの注記（記号の下に表示） */
  note?: string;
  position?: Vec2;
}

export type UnionStatus =
  | 'married'
  | 'divorced'
  | 'separated'
  | 'cohabiting'
  | 'engaged'
  | 'unknown';

export type ChildRelation = 'biological' | 'adopted' | 'foster';

export interface ChildLink {
  personId: string;
  relation: ChildRelation;
  /** 同じ値を持つ子同士を双生児として描画 */
  twinGroup?: string;
}

export interface Union {
  id: string;
  /** 1人＝単親、2人＝カップル */
  partnerIds: [string] | [string, string];
  status: UnionStatus;
  startYear?: number;
  endYear?: number;
  /** 配列順＝左から年長順 */
  children: ChildLink[];
}

export interface Household {
  id: string;
  memberIds: string[];
  label?: string;
  padding?: number;
}

export type ResourceCategory =
  | 'medical'
  | 'school'
  | 'work'
  | 'government'
  | 'welfare'
  | 'friend'
  | 'relative'
  | 'community'
  | 'other';

export interface Resource {
  id: string;
  label: string;
  category?: ResourceCategory;
  note?: string;
  position?: Vec2;
  radius?: number;
}

export type LinkQuality = 'strong' | 'weak' | 'stressful' | 'tenuous';
export type LinkDirection = 'none' | 'forward' | 'backward' | 'both';

export type EndpointRef =
  | { kind: 'person'; id: string }
  | { kind: 'household'; id: string }
  | { kind: 'resource'; id: string };

export interface EcoLink {
  id: string;
  from: EndpointRef;
  to: EndpointRef;
  quality: LinkQuality;
  direction: LinkDirection;
  label?: string;
}

/** 社会関係図（計画相談・基本情報用）の象限。本人を原点に十字で4分割する */
export type SocioQuadrant = 'welfare' | 'family' | 'medical' | 'community';

/**
 * 社会関係図の社会資源。全項目が中央の本人と線で結ばれるため、
 * 関係線の質・方向は項目自身が持つ（別テーブル不要）。
 * quadrant が意味、position がレイアウト。position 省略時は象限内に自動配置。
 */
export interface SocioItem {
  id: string;
  label: string;
  quadrant: SocioQuadrant;
  /** 本人との関係線の質（太さ・線種で表現） */
  quality: LinkQuality;
  direction: LinkDirection;
  /** 線の中間に添えるラベル（頻度など） */
  linkLabel?: string;
  note?: string;
  position?: Vec2;
}

export interface Sociogram {
  items: SocioItem[];
}

export interface GenogramDocument {
  version: 1;
  meta: {
    title: string;
    createdAt: string;
    updatedAt: string;
    memo?: string;
  };
  persons: Person[];
  unions: Union[];
  households: Household[];
  ecomap: {
    resources: Resource[];
    links: EcoLink[];
  };
  /** 社会関係図（後方互換のため省略可。省略＝項目なし） */
  sociogram?: Sociogram;
  /** 図全体の表示設定（画像出力にも反映されるためドキュメントに保存する） */
  display?: {
    /** 文字サイズ倍率（1 = 標準）。図中の全テキストに適用 */
    fontScale?: number;
    /** カラー/モノクロ切替（省略 = カラー）。モノクロは白黒印刷向けに塗りを白にする */
    colorMode?: 'color' | 'mono';
  };
  view?: { pan: Vec2; zoom: number };
}

/** 文字サイズ倍率のアクセサ（未設定・旧ドキュメントは 1） */
export function fontScaleOf(doc: GenogramDocument): number {
  return doc.display?.fontScale ?? 1;
}

/** モノクロ表示かどうか（未設定・旧ドキュメントはカラー） */
export function isMonochrome(doc: GenogramDocument): boolean {
  return doc.display?.colorMode === 'mono';
}

/** sociogram 未定義の旧ドキュメントも安全に扱うためのアクセサ */
export function socioItems(doc: GenogramDocument): SocioItem[] {
  return doc.sociogram?.items ?? [];
}

export function emptyDocument(now: string): GenogramDocument {
  return {
    version: 1,
    meta: { title: '無題', createdAt: now, updatedAt: now },
    persons: [],
    unions: [],
    households: [],
    ecomap: { resources: [], links: [] },
  };
}
