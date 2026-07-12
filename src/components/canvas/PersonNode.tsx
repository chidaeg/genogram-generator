// 人物記号。ジェノグラム標準記法（男=四角/女=丸/不明=菱形、本人=二重線、
// 死亡=黒塗り、妊娠=三角、流産/死産=小塗りつぶし記号）を SVG 属性直指定で描画する。
// ※CSS クラスに頼らない（SVG エクスポート時のスタイル欠落防止の規約）
import type { Person } from '../../domain/types';
import { HALF } from '../../domain/geometry';

const STROKE = '#334155';
const SELECTED = '#2563eb';

function symbolPath(sex: Person['sex'], r: number, fill: string): JSX.Element {
  if (sex === 'male') {
    return (
      <rect x={-r} y={-r} width={r * 2} height={r * 2} fill={fill} stroke="inherit" />
    );
  }
  if (sex === 'female') {
    return <circle r={r} fill={fill} stroke="inherit" />;
  }
  return (
    <path d={`M 0 ${-r} L ${r} 0 L 0 ${r} L ${-r} 0 Z`} fill={fill} stroke="inherit" />
  );
}

export interface PersonNodeProps {
  person: Person;
  selected: boolean;
  inHouseholdDraft: boolean;
  /** 図全体の文字サイズ倍率 */
  fontScale?: number;
  onPointerDown: (e: React.PointerEvent) => void;
  onDoubleClick: (e: React.MouseEvent) => void;
}

export function PersonNode({
  person,
  selected,
  inHouseholdDraft,
  fontScale = 1,
  onPointerDown,
  onDoubleClick,
}: PersonNodeProps) {
  const pos = person.position;
  if (!pos) return null;
  const stroke = selected ? SELECTED : STROKE;
  const sw = selected ? 3 : 2;
  const status = person.lifeStatus ?? 'alive';

  let body: JSX.Element;
  let labelY = HALF + 16;
  if (status === 'miscarriage') {
    body = <circle r={7} fill={STROKE} stroke="none" />;
    labelY = 20;
  } else if (status === 'stillbirth') {
    body = <rect x={-7} y={-7} width={14} height={14} fill={STROKE} stroke="none" />;
    labelY = 20;
  } else if (status === 'pregnancy') {
    body = (
      <path
        d={`M 0 ${-HALF + 4} L ${HALF - 4} ${HALF - 6} L ${-HALF + 4} ${HALF - 6} Z`}
        fill="#fff"
        stroke="inherit"
      />
    );
  } else {
    // 死亡＝黒塗り。本人（二重線）が死亡の場合は内側の線を白で描いて見えるようにする
    const deceased = status === 'deceased';
    body = (
      <g>
        {symbolPath(person.sex, HALF, deceased ? STROKE : '#fff')}
        {person.isIP && (
          <g stroke={deceased ? '#fff' : 'inherit'}>
            {symbolPath(person.sex, HALF - 5, 'none')}
          </g>
        )}
      </g>
    );
  }

  const showAge =
    person.age !== undefined && status !== 'miscarriage' && status !== 'stillbirth';
  const subLine = [
    status === 'deceased' && person.deathYear ? `没${person.deathYear}年` : null,
    person.note || null,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <g
      transform={`translate(${pos.x} ${pos.y})`}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      style={{ cursor: 'pointer' }}
    >
      {/* 当たり判定を広げる透明レイヤ */}
      <rect
        x={-HALF - 6}
        y={-HALF - 6}
        width={HALF * 2 + 12}
        height={HALF * 2 + 12}
        fill="transparent"
        stroke="none"
        data-ui="true"
      />
      <g stroke={stroke} strokeWidth={sw}>
        {body}
      </g>
      {inHouseholdDraft && (
        <circle
          r={HALF + 12}
          fill="none"
          stroke="#f59e0b"
          strokeWidth={3}
          strokeDasharray="6 4"
          data-ui="true"
        />
      )}
      {showAge && (
        <text
          y={5}
          textAnchor="middle"
          fontSize={14 * fontScale}
          fontFamily="sans-serif"
          fill={status === 'deceased' ? '#fff' : '#111'}
          stroke="none"
        >
          {person.age}
        </text>
      )}
      {person.name && (
        <text
          y={labelY}
          textAnchor="middle"
          fontSize={12 * fontScale}
          fontFamily="sans-serif"
          fill="#111"
          paintOrder="stroke"
          stroke="#fff"
          strokeWidth={3}
        >
          {person.name}
        </text>
      )}
      {subLine && (
        <text
          y={labelY + 14 * fontScale}
          textAnchor="middle"
          fontSize={10 * fontScale}
          fontFamily="sans-serif"
          fill="#64748b"
          paintOrder="stroke"
          stroke="#fff"
          strokeWidth={3}
        >
          {subLine}
        </text>
      )}
    </g>
  );
}
