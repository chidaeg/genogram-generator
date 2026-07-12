// 社会関係図の下地: 四象限の淡い色分け・十字軸・象限ラベル・中央の本人（二重円）。
// 本人は原点 (0,0) 固定。ドキュメントの IP（本人）の氏名があれば表示する。
import type { GenogramDocument, SocioQuadrant } from '../../domain/types';
import { SOCIO_AXIS, SOCIO_CENTER_R } from '../../domain/geometry';

export const SOCIO_QUADRANT_COLORS: Record<SocioQuadrant, string> = {
  welfare: '#fff2cc',
  family: '#f6e0d2',
  medical: '#fbd5d5',
  community: '#e6f2d9',
};

export const SOCIO_QUADRANT_LABELS: Record<SocioQuadrant, string> = {
  welfare: '福祉',
  family: '家族',
  medical: '医療',
  community: '地域',
};

export interface SociogramFrameProps {
  doc: GenogramDocument;
  /** 図全体の文字サイズ倍率 */
  fontScale?: number;
  /** モノクロ表示（象限の色分け背景を描かない） */
  mono?: boolean;
}

export function SociogramFrame({ doc, fontScale = 1, mono = false }: SociogramFrameProps) {
  const A = SOCIO_AXIS;
  const ip = doc.persons.find((p) => p.isIP);
  const name = ip?.name;
  const qFont = 20 * fontScale;

  return (
    <g>
      {/* 象限の淡い背景（モノクロ時は塗らない） */}
      {!mono && (
        <>
          <rect x={0} y={-A} width={A} height={A} fill={SOCIO_QUADRANT_COLORS.welfare} opacity={0.3} />
          <rect x={0} y={0} width={A} height={A} fill={SOCIO_QUADRANT_COLORS.family} opacity={0.3} />
          <rect x={-A} y={-A} width={A} height={A} fill={SOCIO_QUADRANT_COLORS.medical} opacity={0.3} />
          <rect x={-A} y={0} width={A} height={A} fill={SOCIO_QUADRANT_COLORS.community} opacity={0.3} />
        </>
      )}

      {/* 十字軸 */}
      <line x1={-A} y1={0} x2={A} y2={0} stroke="#94a3b8" strokeWidth={1.5} />
      <line x1={0} y1={-A} x2={0} y2={A} stroke="#94a3b8" strokeWidth={1.5} />

      {/* 象限ラベル（外側の角） */}
      <text x={A - 16} y={-A + 32} textAnchor="end" fontSize={qFont} fontWeight="bold" fontFamily="sans-serif" fill="#475569">
        {SOCIO_QUADRANT_LABELS.welfare}
      </text>
      <text x={A - 16} y={A - 16} textAnchor="end" fontSize={qFont} fontWeight="bold" fontFamily="sans-serif" fill="#475569">
        {SOCIO_QUADRANT_LABELS.family}
      </text>
      <text x={-A + 16} y={-A + 32} textAnchor="start" fontSize={qFont} fontWeight="bold" fontFamily="sans-serif" fill="#475569">
        {SOCIO_QUADRANT_LABELS.medical}
      </text>
      <text x={-A + 16} y={A - 16} textAnchor="start" fontSize={qFont} fontWeight="bold" fontFamily="sans-serif" fill="#475569">
        {SOCIO_QUADRANT_LABELS.community}
      </text>

      {/* 中央の本人（二重円） */}
      <circle r={SOCIO_CENTER_R} fill="#fff" stroke="#334155" strokeWidth={2} />
      <circle r={SOCIO_CENTER_R - 6} fill="none" stroke="#334155" strokeWidth={2} />
      <text y={5} textAnchor="middle" fontSize={name ? 13 * fontScale : 14 * fontScale} fontWeight="bold" fontFamily="sans-serif" fill="#111">
        {name ?? '本人'}
      </text>
    </g>
  );
}
