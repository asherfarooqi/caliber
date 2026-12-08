/**
 * PNG export helpers shared by every share surface (result card, head-to-head,
 * Wrapped). html-to-image renders a DOM node; the caller decides whether the
 * file goes to the OS share sheet or downloads.
 */
import { toBlob } from 'html-to-image';

export async function nodeToBlob(node: HTMLElement, pixelRatio: number): Promise<Blob> {
  // Fonts must be loaded or the PNG falls back to system fonts (§6.1).
  await document.fonts.ready;
  // No cacheBust: it appends ?t=… to font URLs and re-downloads every webfont.
  const blob = await toBlob(node, { pixelRatio, backgroundColor: '#09090A' });
  if (!blob) throw new Error('empty export');
  return blob;
}

export function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Can this browser hand an image file to the OS share sheet (→ Instagram, etc.)? */
export function canShareFiles(): boolean {
  try {
    const probe = new File([new Blob(['x'], { type: 'image/png' })], 'x.png', { type: 'image/png' });
    return typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [probe] });
  } catch {
    return false;
  }
}
