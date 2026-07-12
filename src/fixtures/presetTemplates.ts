// 組み込みテンプレート。よくある家族構成・エコマップ・社会関係図の雛形を
// あらかじめ用意し、テンプレートダイアログから「開く」だけで使えるようにする。
// 名前や年齢は編集前提のプレースホルダ（長子を本人=IPとして二重線にしている）。
import type { GenogramDocument } from '../domain/types';

const META = {
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function baseDoc(title: string): Pick<GenogramDocument, 'version' | 'meta' | 'households' | 'ecomap'> {
  return {
    version: 1,
    meta: { title, ...META },
    households: [],
    ecomap: { resources: [], links: [] },
  };
}

/** ① 3人家族（両親と子1人） */
const family3: GenogramDocument = {
  ...baseDoc('3人家族'),
  persons: [
    { id: 'fa', name: '父', sex: 'male', position: { x: 125, y: 120 } },
    { id: 'mo', name: '母', sex: 'female', position: { x: 255, y: 120 } },
    { id: 'c1', name: '長男', sex: 'male', isIP: true, position: { x: 190, y: 260 } },
  ],
  unions: [
    { id: 'u1', partnerIds: ['fa', 'mo'], status: 'married', children: [
      { personId: 'c1', relation: 'biological' },
    ] },
  ],
};

/** ② 4人家族（子2人） */
const family4: GenogramDocument = {
  ...baseDoc('4人家族'),
  persons: [
    { id: 'fa', name: '父', sex: 'male', position: { x: 125, y: 120 } },
    { id: 'mo', name: '母', sex: 'female', position: { x: 255, y: 120 } },
    { id: 'c1', name: '長男', sex: 'male', isIP: true, position: { x: 125, y: 260 } },
    { id: 'c2', name: '長女', sex: 'female', position: { x: 255, y: 260 } },
  ],
  unions: [
    { id: 'u1', partnerIds: ['fa', 'mo'], status: 'married', children: [
      { personId: 'c1', relation: 'biological' },
      { personId: 'c2', relation: 'biological' },
    ] },
  ],
};

/** ③ 5人家族（子3人） */
const family5: GenogramDocument = {
  ...baseDoc('5人家族'),
  persons: [
    { id: 'fa', name: '父', sex: 'male', position: { x: 125, y: 120 } },
    { id: 'mo', name: '母', sex: 'female', position: { x: 255, y: 120 } },
    { id: 'c1', name: '長男', sex: 'male', isIP: true, position: { x: 60, y: 260 } },
    { id: 'c2', name: '長女', sex: 'female', position: { x: 190, y: 260 } },
    { id: 'c3', name: '次男', sex: 'male', position: { x: 320, y: 260 } },
  ],
  unions: [
    { id: 'u1', partnerIds: ['fa', 'mo'], status: 'married', children: [
      { personId: 'c1', relation: 'biological' },
      { personId: 'c2', relation: 'biological' },
      { personId: 'c3', relation: 'biological' },
    ] },
  ],
};

/** ④ 三世代（4人家族＋双方の祖父母） */
const family3gen: GenogramDocument = {
  ...baseDoc('三世代家族'),
  persons: [
    { id: 'pgf', name: '祖父', sex: 'male', note: '父方', position: { x: 60, y: 40 } },
    { id: 'pgm', name: '祖母', sex: 'female', note: '父方', position: { x: 190, y: 40 } },
    { id: 'mgf', name: '祖父', sex: 'male', note: '母方', position: { x: 390, y: 40 } },
    { id: 'mgm', name: '祖母', sex: 'female', note: '母方', position: { x: 520, y: 40 } },
    { id: 'fa', name: '父', sex: 'male', position: { x: 125, y: 180 } },
    { id: 'mo', name: '母', sex: 'female', position: { x: 455, y: 180 } },
    { id: 'c1', name: '長男', sex: 'male', isIP: true, position: { x: 225, y: 320 } },
    { id: 'c2', name: '長女', sex: 'female', position: { x: 355, y: 320 } },
  ],
  unions: [
    { id: 'u-pg', partnerIds: ['pgf', 'pgm'], status: 'married', children: [
      { personId: 'fa', relation: 'biological' },
    ] },
    { id: 'u-mg', partnerIds: ['mgf', 'mgm'], status: 'married', children: [
      { personId: 'mo', relation: 'biological' },
    ] },
    { id: 'u1', partnerIds: ['fa', 'mo'], status: 'married', children: [
      { personId: 'c1', relation: 'biological' },
      { personId: 'c2', relation: 'biological' },
    ] },
  ],
};

/** ⑤ 母の再婚（実父と離婚し、継父・子2人と同居） */
const stepfamily: GenogramDocument = {
  ...baseDoc('再婚家族（継父と同居）'),
  persons: [
    { id: 'bf', name: '実父', sex: 'male', position: { x: 60, y: 120 } },
    { id: 'mo', name: '母', sex: 'female', position: { x: 250, y: 120 } },
    { id: 'sf', name: '継父', sex: 'male', position: { x: 380, y: 120 } },
    { id: 'c1', name: '長男', sex: 'male', isIP: true, position: { x: 220, y: 260 } },
    { id: 'c2', name: '長女', sex: 'female', position: { x: 350, y: 260 } },
  ],
  unions: [
    { id: 'u1', partnerIds: ['bf', 'mo'], status: 'divorced', children: [
      { personId: 'c1', relation: 'biological' },
      { personId: 'c2', relation: 'biological' },
    ] },
    { id: 'u2', partnerIds: ['sf', 'mo'], status: 'married', children: [] },
  ],
  households: [
    { id: 'hh1', memberIds: ['mo', 'sf', 'c1', 'c2'], label: '同居' },
  ],
};

/** エコマップ（従来のサンプル家族＋社会資源。社会関係図はテンプレを分離） */
const ecomapSample: GenogramDocument = {
  ...baseDoc('エコマップ'),
  persons: [
    { id: 'gf', name: '祖父', sex: 'male', age: 78, lifeStatus: 'deceased', deathYear: 2020, position: { x: 60, y: 40 } },
    { id: 'gm', name: '祖母', sex: 'female', age: 76, position: { x: 190, y: 40 } },
    { id: 'fa', name: '父', sex: 'male', age: 52, note: '会社員', position: { x: 125, y: 180 } },
    { id: 'mo', name: '母', sex: 'female', age: 50, position: { x: 255, y: 180 } },
    { id: 'ip', name: '本人', sex: 'female', age: 27, isIP: true, position: { x: 190, y: 320 } },
    { id: 'br', name: '弟', sex: 'male', age: 24, position: { x: 300, y: 320 } },
    { id: 'hu', name: '夫', sex: 'male', age: 29, position: { x: 70, y: 320 } },
    { id: 'c1', name: '長女', sex: 'female', age: 3, position: { x: 130, y: 450 } },
  ],
  unions: [
    { id: 'u-g', partnerIds: ['gf', 'gm'], status: 'married', children: [{ personId: 'fa', relation: 'biological' }] },
    { id: 'u-p', partnerIds: ['fa', 'mo'], status: 'married', children: [
      { personId: 'ip', relation: 'biological' },
      { personId: 'br', relation: 'biological' },
    ] },
    { id: 'u-ip', partnerIds: ['hu', 'ip'], status: 'married', children: [{ personId: 'c1', relation: 'biological' }] },
  ],
  households: [
    { id: 'hh1', memberIds: ['ip', 'hu', 'c1'], label: '同居' },
  ],
  ecomap: {
    resources: [
      { id: 'r-hosp', label: '○○病院', category: 'medical', position: { x: 520, y: 200 } },
      { id: 'r-city', label: '市役所', category: 'government', position: { x: 540, y: 380 } },
      { id: 'r-nur', label: '保育園', category: 'school', position: { x: 380, y: 520 } },
    ],
    links: [
      { id: 'l1', from: { kind: 'person', id: 'ip' }, to: { kind: 'resource', id: 'r-hosp' }, quality: 'strong', direction: 'both' },
      { id: 'l2', from: { kind: 'household', id: 'hh1' }, to: { kind: 'resource', id: 'r-city' }, quality: 'weak', direction: 'forward' },
      { id: 'l3', from: { kind: 'person', id: 'c1' }, to: { kind: 'resource', id: 'r-nur' }, quality: 'stressful', direction: 'none' },
    ],
  },
};

/** 社会関係図（計画相談・基本情報用の四象限） */
const sociogramSample: GenogramDocument = {
  ...baseDoc('社会関係図'),
  persons: [],
  unions: [],
  sociogram: {
    items: [
      { id: 'sg1', label: '相談支援事業所', quadrant: 'welfare', quality: 'strong', direction: 'both', linkLabel: '月1回', position: { x: 280, y: -100 } },
      { id: 'sg2', label: '生活介護○○', quadrant: 'welfare', quality: 'strong', direction: 'none', position: { x: 180, y: -260 } },
      { id: 'sg3', label: '夫', quadrant: 'family', quality: 'strong', direction: 'none', position: { x: 280, y: 100 } },
      { id: 'sg4', label: '弟', quadrant: 'family', quality: 'weak', direction: 'none', position: { x: 180, y: 260 } },
      { id: 'sg5', label: '○○病院精神科', quadrant: 'medical', quality: 'strong', direction: 'forward', linkLabel: '月1通院', position: { x: -280, y: -100 } },
      { id: 'sg6', label: '訪問看護', quadrant: 'medical', quality: 'weak', direction: 'backward', position: { x: -180, y: -260 } },
      { id: 'sg7', label: '民生委員', quadrant: 'community', quality: 'tenuous', direction: 'none', position: { x: -280, y: 100 } },
      { id: 'sg8', label: '近隣住民', quadrant: 'community', quality: 'stressful', direction: 'none', position: { x: -180, y: 260 } },
    ],
  },
};

export interface PresetTemplate {
  id: string;
  name: string;
  /** テンプレートダイアログに表示する補足（構成の説明） */
  description: string;
  /** 適用時に切り替える表示モード（エコマップ・社会関係図はそのまま編集を始められるように） */
  mode: 'genogram' | 'ecomap' | 'sociogram';
  doc: GenogramDocument;
}

export const presetTemplates: PresetTemplate[] = [
  { id: 'preset-family3', name: '3人家族', description: '両親＋子1人', mode: 'genogram', doc: family3 },
  { id: 'preset-family4', name: '4人家族', description: '両親＋子2人', mode: 'genogram', doc: family4 },
  { id: 'preset-family5', name: '5人家族', description: '両親＋子3人', mode: 'genogram', doc: family5 },
  { id: 'preset-family3gen', name: '三世代家族', description: '4人家族＋双方の祖父母', mode: 'genogram', doc: family3gen },
  { id: 'preset-stepfamily', name: '再婚家族', description: '母が再婚し継父・子2人と同居', mode: 'genogram', doc: stepfamily },
  { id: 'preset-ecomap', name: 'エコマップ', description: '家族＋社会資源の記入例', mode: 'ecomap', doc: ecomapSample },
  { id: 'preset-sociogram', name: '社会関係図', description: '四象限の記入例', mode: 'sociogram', doc: sociogramSample },
];
