// SVG / PNG 画像出力。
// 描画中の #canvas-content をクローンし、UI 専用要素（data-ui）を除去、
// ドキュメントのバウンディングボックスに viewBox をフィットさせる。
// スタイルは全て SVG 属性直指定なのでインライン化は不要（描画規約）。
import type { GenogramDocument } from '../../domain/types';
import { documentBBox, sociogramBBox, type Rect } from '../../domain/geometry';
import { triggerDownload } from './jsonIo';

/** 出力範囲＝現在の表示モード（キャンバスに描画中の図をそのまま切り出す） */
export type ExportScope = 'genogram' | 'ecomap' | 'sociogram';

export function exportBBox(doc: GenogramDocument, scope: ExportScope): Rect | null {
  if (scope === 'sociogram') return sociogramBBox(doc);
  return documentBBox(doc, { includeEcomap: scope === 'ecomap' });
}

export function buildExportSvg(
  doc: GenogramDocument,
  scope: ExportScope,
): string | null {
  const content = document.getElementById('canvas-content');
  if (!content) return null;
  const bbox = exportBBox(doc, scope);
  if (!bbox) return null;

  const clone = content.cloneNode(true) as SVGGElement;
  clone.removeAttribute('transform');
  clone.removeAttribute('id');
  clone.querySelectorAll('[data-ui="true"]').forEach((el) => el.remove());
  clone.querySelectorAll('foreignObject').forEach((el) => el.remove());
  // 選択ハイライト色を通常色に戻す
  clone.querySelectorAll('[stroke="#2563eb"]').forEach((el) => {
    el.setAttribute('stroke', '#334155');
  });
  // エコマップ薄表示を解除
  clone.removeAttribute('opacity');

  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('xmlns', svgNs);
  svg.setAttribute(
    'viewBox',
    `${bbox.x} ${bbox.y} ${bbox.width} ${bbox.height}`,
  );
  svg.setAttribute('width', String(Math.round(bbox.width)));
  svg.setAttribute('height', String(Math.round(bbox.height)));

  // 矢印マーカー定義を複製
  const liveDefs = document.querySelector('svg defs');
  if (liveDefs) {
    const defs = liveDefs.cloneNode(true) as SVGDefsElement;
    defs.querySelectorAll('pattern').forEach((el) => el.remove());
    svg.appendChild(defs);
  }
  svg.appendChild(clone);
  return new XMLSerializer().serializeToString(svg);
}

export function exportSvg(doc: GenogramDocument, scope: ExportScope): boolean {
  const text = buildExportSvg(doc, scope);
  if (!text) return false;
  const blob = new Blob([text], { type: 'image/svg+xml' });
  triggerDownload(blob, `${doc.meta.title || 'genogram'}.svg`);
  return true;
}
