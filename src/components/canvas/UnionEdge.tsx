// 夫婦線（垂下線＋バス線）と状態装飾（離婚=斜線2本/別居=1本/内縁=点線）
import type { Union } from '../../domain/types';
import { unionGeometry, type PersonMap } from '../../domain/geometry';

const STROKE = '#334155';
const SELECTED = '#2563eb';

export interface UnionEdgeProps {
  union: Union;
  persons: PersonMap;
  selected: boolean;
  /** 図全体の文字サイズ倍率 */
  fontScale?: number;
  onSelect: (e: React.PointerEvent) => void;
}

export function UnionEdge({
  union,
  persons,
  selected,
  fontScale = 1,
  onSelect,
}: UnionEdgeProps) {
  const g = unionGeometry(union, persons);
  if (!g) return null;
  const stroke = selected ? SELECTED : STROKE;
  const dashed =
    union.status === 'cohabiting' || union.status === 'engaged'
      ? '7 5'
      : undefined;

  const mid = g.mid;
  const slash = (dx: number) => (
    <line
      x1={mid.x + dx - 6}
      y1={mid.y + 10}
      x2={mid.x + dx + 6}
      y2={mid.y - 10}
      stroke={stroke}
      strokeWidth={2}
    />
  );

  return (
    <g onPointerDown={onSelect} style={{ cursor: 'pointer' }}>
      {/* 当たり判定 */}
      {g.bus && (
        <line
          x1={g.bus.x1}
          y1={g.bus.y}
          x2={g.bus.x2}
          y2={g.bus.y}
          stroke="transparent"
          strokeWidth={14}
          data-ui="true"
        />
      )}
      <g stroke={stroke} strokeWidth={2} fill="none">
        {g.drops.map((d, i) => (
          <line key={i} x1={d.x} y1={d.y1} x2={d.x} y2={d.y2} strokeDasharray={dashed} />
        ))}
        {g.bus && (
          <line
            x1={g.bus.x1}
            y1={g.bus.y}
            x2={g.bus.x2}
            y2={g.bus.y}
            strokeDasharray={dashed}
          />
        )}
      </g>
      {union.status === 'divorced' && (
        <g>
          {slash(-5)}
          {slash(5)}
        </g>
      )}
      {union.status === 'separated' && slash(0)}
      {union.endYear !== undefined && (
        <text
          x={mid.x}
          y={mid.y + 24}
          textAnchor="middle"
          fontSize={10 * fontScale}
          fontFamily="sans-serif"
          fill="#64748b"
        >
          {union.endYear}年
        </text>
      )}
    </g>
  );
}
