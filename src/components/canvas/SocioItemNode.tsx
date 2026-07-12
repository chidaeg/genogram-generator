// 社会関係図の社会資源: 角丸の枠＋本人への関係線を1つの選択単位として描画。
// 線種はエコマップと同じ規約（strong=太実線 / weak=点線 / stressful=ギザギザ / tenuous=細実線）。
import type { SocioItem } from '../../domain/types';
import {
  SOCIO_LINE_H,
  socioItemRect,
  socioLinkGeometry,
  wrapSocioLabel,
} from '../../domain/geometry';
import { SOCIO_QUADRANT_COLORS } from './SociogramFrame';

export interface SocioItemNodeProps {
  item: SocioItem;
  selected: boolean;
  /** 図全体の文字サイズ倍率（枠も連動して拡縮） */
  fontScale?: number;
  /** モノクロ表示（枠の塗りを白にする） */
  mono?: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onDoubleClick: (e: React.MouseEvent) => void;
}

export function SocioItemNode({
  item,
  selected,
  fontScale = 1,
  mono = false,
  onPointerDown,
  onDoubleClick,
}: SocioItemNodeProps) {
  const rect = socioItemRect(item, fontScale);
  if (!rect || !item.position) return null;
  const link = socioLinkGeometry(item, fontScale);
  const stroke = selected ? '#2563eb' : '#64748b';
  const lineStroke = selected ? '#2563eb' : '#475569';
  const width = item.quality === 'strong' ? 3 : item.quality === 'tenuous' ? 1 : 1.8;
  const dash = item.quality === 'weak' ? '6 5' : undefined;
  // 線は本人（始点）→資源（終点）。forward=本人から資源への働きかけ
  const markerEnd =
    item.direction === 'forward' || item.direction === 'both'
      ? 'url(#eco-arrow)'
      : undefined;
  const markerStart =
    item.direction === 'backward' || item.direction === 'both'
      ? 'url(#eco-arrow-rev)'
      : undefined;

  const lineH = SOCIO_LINE_H * fontScale;
  const lines = wrapSocioLabel(item.label);
  const y0 = item.position.y - ((lines.length - 1) * lineH) / 2;

  return (
    <g onPointerDown={onPointerDown} onDoubleClick={onDoubleClick} style={{ cursor: 'pointer' }}>
      {link && (
        <>
          <path d={link.path} stroke="transparent" strokeWidth={14} fill="none" data-ui="true" />
          <path
            d={link.path}
            stroke={lineStroke}
            strokeWidth={width}
            strokeDasharray={dash}
            fill="none"
            markerEnd={markerEnd}
            markerStart={markerStart}
          />
          {item.linkLabel && (
            <text
              x={link.mid.x}
              y={link.mid.y - 8}
              textAnchor="middle"
              fontSize={11 * fontScale}
              fontFamily="sans-serif"
              fill="#475569"
              paintOrder="stroke"
              stroke="#fff"
              strokeWidth={4}
            >
              {item.linkLabel}
            </text>
          )}
        </>
      )}
      <rect
        x={rect.x}
        y={rect.y}
        width={rect.width}
        height={rect.height}
        rx={8}
        fill={mono ? '#fff' : SOCIO_QUADRANT_COLORS[item.quadrant]}
        stroke={stroke}
        strokeWidth={selected ? 3 : 1.5}
      />
      {lines.map((line, i) => (
        <text
          key={i}
          x={item.position!.x}
          y={y0 + i * lineH + 4 * fontScale}
          textAnchor="middle"
          fontSize={12 * fontScale}
          fontFamily="sans-serif"
          fill="#111"
        >
          {line}
        </text>
      ))}
      {item.note && (
        <text
          x={item.position.x}
          y={rect.y + rect.height + 14 * fontScale}
          textAnchor="middle"
          fontSize={10 * fontScale}
          fontFamily="sans-serif"
          fill="#64748b"
        >
          {item.note}
        </text>
      )}
    </g>
  );
}
