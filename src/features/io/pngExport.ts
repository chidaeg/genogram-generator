// PNG 出力: エクスポート用 SVG → Image → Canvas（3x 解像度・白背景）→ PNG
import type { GenogramDocument } from '../../domain/types';
import { buildExportSvg, exportBBox, type ExportScope } from './svgExport';
import { triggerDownload } from './jsonIo';

const SCALE = 3;

export async function exportPng(
  doc: GenogramDocument,
  scope: ExportScope,
): Promise<boolean> {
  const svgText = buildExportSvg(doc, scope);
  const bbox = exportBBox(doc, scope);
  if (!svgText || !bbox) return false;

  const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('SVG画像の生成に失敗しました'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bbox.width * SCALE);
    canvas.height = Math.round(bbox.height * SCALE);
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    );
    if (!blob) return false;
    triggerDownload(blob, `${doc.meta.title || 'genogram'}.png`);
    return true;
  } finally {
    URL.revokeObjectURL(url);
  }
}
