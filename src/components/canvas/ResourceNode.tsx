// エコマップの社会資源ノード（カテゴリ別に色分けした円）
import type { Resource, ResourceCategory } from '../../domain/types';
import { RESOURCE_R } from '../../domain/geometry';

export const CATEGORY_COLORS: Record<ResourceCategory, string> = {
  medical: '#fbd5d5',
  school: '#d6e6fb',
  work: '#e2f0d9',
  government: '#e8dff5',
  welfare: '#fff2cc',
  friend: '#d9f2f2',
  relative: '#f6e0d2',
  community: '#e6f2d9',
  other: '#ececec',
};

export const CATEGORY_LABELS: Record<ResourceCategory, string> = {
  medical: '医療',
  school: '学校・保育',
  work: '職場',
  government: '行政',
  welfare: '福祉サービス',
  friend: '友人',
  relative: '親族',
  community: '地域',
  other: 'その他',
};

/** ラベルを円に収めるための簡易折返し */
function wrapLabel(label: string, perLine: number): string[] {
  if (label.length <= perLine) return [label];
  const lines: string[] = [];
  for (let i = 0; i < label.length && lines.length < 3; i += perLine) {
    lines.push(label.slice(i, i + perLine));
  }
  return lines;
}

export interface ResourceNodeProps {
  resource: Resource;
  selected: boolean;
  /** 図全体の文字サイズ倍率 */
  fontScale?: number;
  /** モノクロ表示（カテゴリ色分けをやめて白塗りにする） */
  mono?: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onDoubleClick: (e: React.MouseEvent) => void;
}

export function ResourceNode({
  resource,
  selected,
  fontScale = 1,
  mono = false,
  onPointerDown,
  onDoubleClick,
}: ResourceNodeProps) {
  const pos = resource.position;
  if (!pos) return null;
  const r = resource.radius ?? RESOURCE_R;
  const fill = mono ? '#fff' : CATEGORY_COLORS[resource.category ?? 'other'];
  const stroke = selected ? '#2563eb' : '#64748b';
  // 文字が大きいほど1行に入る文字数は減る（円の大きさは radius で別途調整）
  const lines = wrapLabel(resource.label, Math.max(3, Math.floor(r / (7 * fontScale))));
  const lineH = 13 * fontScale;
  const y0 = -((lines.length - 1) * lineH) / 2;

  return (
    <g
      transform={`translate(${pos.x} ${pos.y})`}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      style={{ cursor: 'pointer' }}
    >
      <circle r={r} fill={fill} stroke={stroke} strokeWidth={selected ? 3 : 1.5} />
      {lines.map((line, i) => (
        <text
          key={i}
          y={y0 + i * lineH + 4}
          textAnchor="middle"
          fontSize={11 * fontScale}
          fontFamily="sans-serif"
          fill="#111"
        >
          {line}
        </text>
      ))}
      {resource.note && (
        <text
          y={r + 14 * fontScale}
          textAnchor="middle"
          fontSize={10 * fontScale}
          fontFamily="sans-serif"
          fill="#64748b"
        >
          {resource.note}
        </text>
      )}
    </g>
  );
}
