// 子ども線（夫婦線中点からの垂線＋兄弟バス線＋各子への垂線）。
// 養子・里子は点線、双子は共通点からの斜線で描画。
import type { Union } from '../../domain/types';
import { childGeometry, type PersonMap } from '../../domain/geometry';

const STROKE = '#334155';
const SELECTED = '#2563eb';

export interface ChildEdgesProps {
  union: Union;
  persons: PersonMap;
  selected: boolean;
  onSelect: (e: React.PointerEvent) => void;
}

export function ChildEdges({ union, persons, selected, onSelect }: ChildEdgesProps) {
  const g = childGeometry(union, persons);
  if (!g) return null;
  const stroke = selected ? SELECTED : STROKE;

  return (
    <g
      onPointerDown={onSelect}
      style={{ cursor: 'pointer' }}
      stroke={stroke}
      strokeWidth={2}
      fill="none"
    >
      {g.stem && (
        <line x1={g.stem.x} y1={g.stem.y1} x2={g.stem.x} y2={g.stem.y2} />
      )}
      {g.bus && <line x1={g.bus.x1} y1={g.bus.y} x2={g.bus.x2} y2={g.bus.y} />}
      {g.legs.map((leg) => (
        <line
          key={leg.personId}
          x1={leg.x1}
          y1={leg.y1}
          x2={leg.x2}
          y2={leg.y2}
          strokeDasharray={leg.dashed ? '5 4' : undefined}
        />
      ))}
    </g>
  );
}
