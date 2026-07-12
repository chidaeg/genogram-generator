// 開発・記法確認用サンプル（3世代＋記法デモ＋エコマップ）
import type { GenogramDocument } from '../domain/types';

export const sampleFamily: GenogramDocument = {
  version: 1,
  meta: {
    title: 'サンプル家族',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  persons: [
    // 祖父母（父方）
    { id: 'gf', name: '祖父', sex: 'male', age: 78, lifeStatus: 'deceased', deathYear: 2020, position: { x: 60, y: 40 } },
    { id: 'gm', name: '祖母', sex: 'female', age: 76, position: { x: 190, y: 40 } },
    // 両親
    { id: 'fa', name: '父', sex: 'male', age: 52, note: '会社員', position: { x: 125, y: 180 } },
    { id: 'mo', name: '母', sex: 'female', age: 50, position: { x: 255, y: 180 } },
    // 本人ときょうだい・配偶者
    { id: 'ip', name: '本人', sex: 'female', age: 27, isIP: true, position: { x: 190, y: 320 } },
    { id: 'br', name: '弟', sex: 'male', age: 24, position: { x: 300, y: 320 } },
    { id: 'hu', name: '夫', sex: 'male', age: 29, position: { x: 70, y: 320 } },
    // 子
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
  // 計画相談・基本情報用の社会関係図（右上=福祉/右下=家族/左上=医療/左下=地域）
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

// 記法チェック用デモ（離婚・別居・内縁・養子・双子・妊娠・流産・死亡）
export const notationDemo: GenogramDocument = {
  version: 1,
  meta: {
    title: '記法デモ',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  persons: [
    { id: 'd1', name: '離婚夫', sex: 'male', age: 60, position: { x: 60, y: 60 } },
    { id: 'd2', name: '離婚妻', sex: 'female', age: 58, position: { x: 200, y: 60 } },
    { id: 's1', name: '別居夫', sex: 'male', age: 45, position: { x: 380, y: 60 } },
    { id: 's2', name: '別居妻', sex: 'female', age: 44, position: { x: 520, y: 60 } },
    { id: 'c1', name: '内縁夫', sex: 'male', age: 35, position: { x: 700, y: 60 } },
    { id: 'c2', name: '内縁妻', sex: 'female', age: 33, position: { x: 840, y: 60 } },
    { id: 'k1', name: '実子', sex: 'male', age: 30, position: { x: 60, y: 220 } },
    { id: 'k2', name: '養子', sex: 'female', age: 28, position: { x: 200, y: 220 } },
    { id: 't1', name: '双子A', sex: 'male', age: 10, position: { x: 400, y: 220 } },
    { id: 't2', name: '双子B', sex: 'male', age: 10, position: { x: 500, y: 220 } },
    { id: 'pg', name: '妊娠中', sex: 'unknown', lifeStatus: 'pregnancy', position: { x: 720, y: 220 } },
    { id: 'mc', name: '流産', sex: 'unknown', lifeStatus: 'miscarriage', position: { x: 820, y: 220 } },
    { id: 'dc', name: '故人', sex: 'female', age: 88, lifeStatus: 'deceased', deathYear: 2015, position: { x: 950, y: 220 } },
  ],
  unions: [
    { id: 'ud', partnerIds: ['d1', 'd2'], status: 'divorced', endYear: 2010, children: [
      { personId: 'k1', relation: 'biological' },
      { personId: 'k2', relation: 'adopted' },
    ] },
    { id: 'us', partnerIds: ['s1', 's2'], status: 'separated', children: [
      { personId: 't1', relation: 'biological', twinGroup: 'tw1' },
      { personId: 't2', relation: 'biological', twinGroup: 'tw1' },
    ] },
    { id: 'uc', partnerIds: ['c1', 'c2'], status: 'cohabiting', children: [
      { personId: 'pg', relation: 'biological' },
      { personId: 'mc', relation: 'biological' },
    ] },
  ],
  households: [],
  ecomap: { resources: [], links: [] },
};
