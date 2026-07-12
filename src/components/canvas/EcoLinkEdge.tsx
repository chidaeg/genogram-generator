// エコマップの関係線。線種で関係の質を表す:
// strong=太実線 / weak=点線 / stressful=ギザギザ / tenuous=細実線、矢印=働きかけの方向
import type { EcoLink, GenogramDocument } from '../../domain/types';
import { ecoLinkGeometry } from '../../domain/geometry';

export interface EcoLinkEdgeProps {
  link: EcoLink;
  doc: GenogramDocument;
  selected: boolean;
  /** 図全体の文字サイズ倍率 */
  fontScale?: number;
  onSelect: (e: React.PointerEvent) => void;
}

export function EcoLinkEdge({
  link,
  doc,
  selected,
  fontScale = 1,
  onSelect,
}: EcoLinkEdgeProps) {
  const g = ecoLinkGeometry(link, doc);
  if (!g) return null;
  const stroke = selected ? '#2563eb' : '#475569';
  const width =
    link.quality === 'strong' ? 3 : link.quality === 'tenuous' ? 1 : 1.8;
  const dash = link.quality === 'weak' ? '6 5' : undefined;
  const markerEnd =
    link.direction === 'forward' || link.direction === 'both'
      ? 'url(#eco-arrow)'
      : undefined;
  const markerStart =
    link.direction === 'backward' || link.direction === 'both'
      ? 'url(#eco-arrow-rev)'
      : undefined;

  return (
    <g onPointerDown={onSelect} style={{ cursor: 'pointer' }}>
      <path d={g.path} stroke="transparent" strokeWidth={14} fill="none" data-ui="true" />
      <path
        d={g.path}
        stroke={stroke}
        strokeWidth={width}
        strokeDasharray={dash}
        fill="none"
        markerEnd={markerEnd}
        markerStart={markerStart}
      />
      {link.label && (
        <text
          x={g.mid.x}
          y={g.mid.y - 8}
          textAnchor="middle"
          fontSize={11 * fontScale}
          fontFamily="sans-serif"
          fill="#475569"
          paintOrder="stroke"
          stroke="#fff"
          strokeWidth={4}
        >
          {link.label}
        </text>
      )}
    </g>
  );
}
