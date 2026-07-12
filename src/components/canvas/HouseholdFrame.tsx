// 世帯枠（メンバーのバウンディングボックスに自動追従する角丸破線矩形）
import type { Household } from '../../domain/types';
import { householdRect, type PersonMap } from '../../domain/geometry';

export interface HouseholdFrameProps {
  household: Household;
  persons: PersonMap;
  selected: boolean;
  /** 図全体の文字サイズ倍率 */
  fontScale?: number;
  onSelect: (e: React.PointerEvent) => void;
}

export function HouseholdFrame({
  household,
  persons,
  selected,
  fontScale = 1,
  onSelect,
}: HouseholdFrameProps) {
  const rect = householdRect(household, persons);
  if (!rect) return null;
  const stroke = selected ? '#2563eb' : '#94a3b8';

  return (
    <g onPointerDown={onSelect} style={{ cursor: 'pointer' }}>
      {/* 枠線のみ当たり判定（内側クリックで世帯が選択されないように） */}
      <rect
        x={rect.x}
        y={rect.y}
        width={rect.width}
        height={rect.height}
        rx={18}
        fill="none"
        stroke="transparent"
        strokeWidth={14}
        data-ui="true"
      />
      <rect
        x={rect.x}
        y={rect.y}
        width={rect.width}
        height={rect.height}
        rx={18}
        fill="none"
        stroke={stroke}
        strokeWidth={selected ? 2.5 : 1.5}
        strokeDasharray="10 6"
      />
      {household.label && (
        <text
          x={rect.x + 12}
          y={rect.y - 8}
          fontSize={12 * fontScale}
          fontFamily="sans-serif"
          fill="#64748b"
        >
          {household.label}
        </text>
      )}
    </g>
  );
}
