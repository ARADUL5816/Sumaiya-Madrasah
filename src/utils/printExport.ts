import type { Language } from '../types';

export type PrintPaperSize = 'a4' | 'a5';

export interface PrintExportOptions {
  title: string;
  filename: string;
  lang: Language;
  paperSize?: PrintPaperSize;
  madrasahHeader?: string;
  printButtonLabel?: string;
  closeButtonLabel?: string;
  autoPrint?: boolean;
}

const GOOGLE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400&family=Cairo:wght@400;500;600;700&family=Noto+Sans+Bengali:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';
const KALPURUSH_FONTS_HREF = 'https://fonts.maateen.me/kalpurush/font.css';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '_')
    .slice(0, 80);
  return cleaned || 'madrasah-document';
}

function getFontFamily(lang: Language): string {
  if (lang === 'ar') {
    return '"Cairo", "Amiri", "Kalpurush", "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
  }
  if (lang === 'en') {
    return '"Plus Jakarta Sans", "Kalpurush", "Noto Sans Bengali", "Amiri", sans-serif';
  }
  return '"Kalpurush", "Noto Sans Bengali", "Plus Jakarta Sans", "Amiri", sans-serif';
}

async function resolveImageToDataUrl(img: HTMLImageElement): Promise<string> {
  const rawSrc = img.getAttribute('src') || '';
  if (!rawSrc) return '';
  if (rawSrc.startsWith('data:')) return rawSrc;

  let absoluteUrl = rawSrc;
  try {
    absoluteUrl = new URL(rawSrc, window.location.href).href;
  } catch {
    return rawSrc;
  }

  try {
    const res = await fetch(absoluteUrl);
    if (!res.ok) return absoluteUrl;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : absoluteUrl);
      reader.onerror = () => resolve(absoluteUrl);
      reader.readAsDataURL(blob);
    });
  } catch {
    return absoluteUrl;
  }
}

async function prepareCleanClone(sourceEl: HTMLElement): Promise<HTMLElement> {
  const clone = sourceEl.cloneNode(true) as HTMLElement;

  // Strip interactive/screen-only controls and unsafe tags
  clone.querySelectorAll('.no-print, script, iframe, object, embed').forEach((el) => el.remove());

  // Expand scrollable containers so wide tables never clip on paper/PDF
  clone.querySelectorAll<HTMLElement>('.print-overflow-visible, [class*="overflow-x-auto"], [class*="overflow-y-auto"]').forEach((el) => {
    el.style.overflow = 'visible';
    el.style.maxHeight = 'none';
    el.style.maxWidth = '100%';
  });

  // Remove modal height constraints & shadows on the root sheet
  clone.style.maxHeight = 'none';
  clone.style.overflow = 'visible';
  clone.style.boxShadow = 'none';
  clone.style.width = '100%';
  clone.style.maxWidth = '100%';

  // Inline local images as data URLs so blob tabs & offline HTML downloads always display the emblem
  const sourceImgs = Array.from(sourceEl.querySelectorAll('img'));
  const clonedImgs = Array.from(clone.querySelectorAll('img'));
  await Promise.all(
    clonedImgs.map(async (clonedImg, idx) => {
      const refImg = sourceImgs[idx] ?? clonedImg;
      const dataUrl = await resolveImageToDataUrl(refImg);
      if (dataUrl) {
        clonedImg.setAttribute('src', dataUrl);
      }
      clonedImg.removeAttribute('srcset');
      clonedImg.setAttribute('loading', 'eager');
    }),
  );

  return clone;
}

function collectSameOriginStyles(): string {
  const parts: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        parts.push(rule.cssText);
      }
    } catch {
      // Cross-origin stylesheet (e.g. Google Fonts) cannot be read — linked separately via <link>
    }
  }
  return parts.join('\n');
}

export async function buildStandalonePrintHtml(
  sourceEl: HTMLElement,
  options: PrintExportOptions,
): Promise<string> {
  const paperSize = options.paperSize ?? 'a4';
  const isRtl = options.lang === 'ar';
  const dir = isRtl ? 'rtl' : 'ltr';
  const fontFamily = getFontFamily(options.lang);
  const safeTitle = escapeHtml(options.title);
  const safeHeader = escapeHtml(options.madrasahHeader || 'হযরত সুমাইয়া (রা.) নূরানী মাদরাসা');
  const safePrintLabel = escapeHtml(
    options.printButtonLabel || (options.lang === 'ar' ? 'طباعة / حفظ PDF' : options.lang === 'en' ? 'Print / Save PDF' : 'প্রিন্ট / PDF সংরক্ষণ'),
  );
  const safeCloseLabel = escapeHtml(
    options.closeButtonLabel || (options.lang === 'ar' ? 'إغلاق' : options.lang === 'en' ? 'Close' : 'বন্ধ করুন'),
  );

  const cleanClone = await prepareCleanClone(sourceEl);
  const collectedCss = collectSameOriginStyles();

  const pageWidthMm = paperSize === 'a5' ? '148mm' : '210mm';
  const pagePaddingMm = paperSize === 'a5' ? '8mm' : '10mm';
  const autoPrintScript = options.autoPrint
    ? `
      window.addEventListener('load', function () {
        var ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
        ready.then(function () {
          setTimeout(function () {
            try { window.print(); } catch (e) {}
          }, 420);
        });
      });`
    : '';

  return `<!doctype html>
<html lang="${options.lang}" dir="${dir}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="preconnect" href="https://fonts.maateen.me" crossorigin />
  <link href="${GOOGLE_FONTS_HREF}" rel="stylesheet" />
  <link href="${KALPURUSH_FONTS_HREF}" rel="stylesheet" />
  <style>
${collectedCss}
  </style>
  <style>
    @font-face {
      font-family: 'Kalpurush';
      src: url('https://fonts.maateen.me/kalpurush/kalpurush.woff2') format('woff2'),
           url('https://fonts.maateen.me/kalpurush/kalpurush.ttf') format('truetype');
      font-weight: 400 700;
      font-style: normal;
      font-display: swap;
    }

    @page {
      size: ${paperSize === 'a5' ? 'A5 portrait' : 'A4 portrait'};
      margin: ${pagePaddingMm};
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #EEF4F2;
      color: #102A2A;
      font-family: ${fontFamily};
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    .standalone-toolbar {
      position: sticky;
      top: 0;
      z-index: 100;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: #0F5C5C;
      color: #ffffff;
      padding: 10px 18px;
      font-family: ${fontFamily};
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.14);
    }

    .standalone-toolbar-title {
      font-size: 13px;
      font-weight: 700;
      margin: 0;
      line-height: 1.3;
    }

    .standalone-toolbar-sub {
      font-size: 11px;
      opacity: 0.85;
      margin: 2px 0 0;
    }

    .standalone-toolbar-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .standalone-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 36px;
      padding: 0 14px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.35);
      background: transparent;
      color: #ffffff;
      font-family: ${fontFamily};
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    .standalone-btn-primary {
      background: #ffffff;
      color: #0F5C5C;
      border-color: #ffffff;
    }

    .standalone-page-wrap {
      padding: 20px 14px 36px;
      display: flex;
      justify-content: center;
    }

    .standalone-paper {
      width: 100%;
      max-width: ${pageWidthMm};
      background: #ffffff;
      border: 1.5px solid #0F5C5C;
      border-radius: 6px;
      padding: ${paperSize === 'a5' ? '14px 16px' : '18px 22px'};
      box-shadow: 0 6px 28px rgba(15, 92, 92, 0.12);
    }

    .standalone-paper table {
      width: 100%;
      border-collapse: collapse;
    }

    .standalone-paper thead {
      display: table-header-group;
    }

    .standalone-paper tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .print-keep-together {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .no-print {
      display: none !important;
    }

    .madrasah-header-a4 {
      display: block !important;
      width: 100% !important;
      max-width: 100% !important;
      max-height: 95px !important;
      height: auto !important;
      object-fit: contain !important;
      margin: 0 auto !important;
    }

    .madrasah-header-receipt,
    .madrasah-header-app {
      display: block !important;
      max-height: 55px !important;
      width: auto !important;
      max-width: 100% !important;
      height: auto !important;
      object-fit: contain !important;
      margin: 0 auto !important;
    }

    @media print {
      html, body {
        background: #ffffff !important;
      }
      .standalone-toolbar {
        display: none !important;
      }
      .standalone-page-wrap {
        padding: 0 !important;
        display: block !important;
      }
      .standalone-paper {
        max-width: 100% !important;
        width: 100% !important;
        border: 1.5px solid #0F5C5C !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        padding: ${paperSize === 'a5' ? '10px 12px' : '12px 14px'} !important;
      }
      .madrasah-header-a4 {
        max-height: 95px !important;
        width: 100% !important;
        object-fit: contain !important;
      }
      .madrasah-header-receipt,
      .madrasah-header-app {
        max-height: 55px !important;
        width: auto !important;
        object-fit: contain !important;
      }
    }
  </style>
</head>
<body>
  <div class="standalone-toolbar no-print">
    <div>
      <p class="standalone-toolbar-title">${safeHeader}</p>
      <p class="standalone-toolbar-sub">${safeTitle}</p>
    </div>
    <div class="standalone-toolbar-actions">
      <button type="button" class="standalone-btn standalone-btn-primary" onclick="window.print()">${safePrintLabel}</button>
      <button type="button" class="standalone-btn" onclick="window.close()">${safeCloseLabel}</button>
    </div>
  </div>
  <div class="standalone-page-wrap">
    <div class="standalone-paper" dir="${dir}" lang="${options.lang}">
      ${cleanClone.outerHTML}
    </div>
  </div>
  <script>${autoPrintScript}</script>
</body>
</html>`;
}

export async function createStandalonePrintUrl(
  sourceEl: HTMLElement,
  options: PrintExportOptions,
): Promise<string> {
  const html = await buildStandalonePrintHtml(sourceEl, {
    ...options,
    autoPrint: options.autoPrint ?? true,
  });
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  return URL.createObjectURL(blob);
}

export async function openStandalonePrintTab(
  sourceEl: HTMLElement,
  options: PrintExportOptions,
): Promise<{ url: string }> {
  const url = await createStandalonePrintUrl(sourceEl, { ...options, autoPrint: true });
  // Use a real anchor target="_blank" click so sandboxed iframes & popup blockers cooperate better
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  // Keep Blob URL alive long enough for the new tab to read and print it
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 120_000);

  return { url };
}

export async function downloadStandaloneHtml(
  sourceEl: HTMLElement,
  options: PrintExportOptions,
): Promise<void> {
  const html = await buildStandalonePrintHtml(sourceEl, { ...options, autoPrint: false });
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${sanitizeFilename(options.filename)}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function waitForFontsReady(timeoutMs = 2500): Promise<void> {
  if (!('fonts' in document) || !document.fonts?.ready) return;
  await Promise.race([
    document.fonts.ready.catch(() => undefined),
    new Promise((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}

export async function downloadElementAsPdf(
  sourceEl: HTMLElement,
  options: PrintExportOptions,
): Promise<'pdf' | 'html-fallback'> {
  const paperSize = options.paperSize ?? 'a4';
  const targetWidthPx = paperSize === 'a5' ? 560 : 794;
  const pageWidthMm = paperSize === 'a5' ? 148 : 210;
  const pageHeightMm = paperSize === 'a5' ? 210 : 297;
  const marginMm = paperSize === 'a5' ? 6 : 8;
  const printableWidthMm = pageWidthMm - marginMm * 2;
  const printableHeightMm = pageHeightMm - marginMm * 2;

  let wrapper: HTMLDivElement | null = null;

  try {
    await waitForFontsReady(2500);
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import('html2canvas-pro'),
      import('jspdf'),
    ]);

    const cleanClone = await prepareCleanClone(sourceEl);

    wrapper = document.createElement('div');
    wrapper.setAttribute('dir', options.lang === 'ar' ? 'rtl' : 'ltr');
    wrapper.setAttribute('lang', options.lang);
    wrapper.style.position = 'fixed';
    wrapper.style.left = '-10000px';
    wrapper.style.top = '0';
    wrapper.style.width = `${targetWidthPx}px`;
    wrapper.style.backgroundColor = '#ffffff';
    wrapper.style.color = '#102A2A';
    wrapper.style.padding = paperSize === 'a5' ? '14px 16px' : '18px 22px';
    wrapper.style.boxSizing = 'border-box';
    wrapper.style.fontFamily = getFontFamily(options.lang);
    wrapper.style.zIndex = '-1';
    wrapper.appendChild(cleanClone);
    document.body.appendChild(wrapper);

    // Wait briefly for inlined data URL images inside the offscreen clone to decode
    const imgs = Array.from(wrapper.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              img.addEventListener('load', () => resolve(), { once: true });
              img.addEventListener('error', () => resolve(), { once: true });
              window.setTimeout(resolve, 1500);
            }),
      ),
    );

    const canvas = await html2canvas(wrapper, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      allowTaint: false,
      logging: false,
      windowWidth: targetWidthPx,
      width: targetWidthPx,
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: paperSize,
      compress: true,
    });

    const imgWidthPx = canvas.width;
    const imgHeightPx = canvas.height;
    const pxPerMm = imgWidthPx / printableWidthMm;
    const pageSliceHeightPx = Math.floor(printableHeightMm * pxPerMm);

    let offsetY = 0;
    let pageIndex = 0;

    while (offsetY < imgHeightPx) {
      const sliceHeightPx = Math.min(pageSliceHeightPx, imgHeightPx - offsetY);
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = imgWidthPx;
      pageCanvas.height = sliceHeightPx;
      const ctx = pageCanvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not initialize canvas context for PDF export');
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      ctx.drawImage(
        canvas,
        0,
        offsetY,
        imgWidthPx,
        sliceHeightPx,
        0,
        0,
        imgWidthPx,
        sliceHeightPx,
      );

      const pageDataUrl = pageCanvas.toDataURL('image/jpeg', 0.94);
      const renderedHeightMm = sliceHeightPx / pxPerMm;

      if (pageIndex > 0) {
        pdf.addPage(paperSize, 'portrait');
      }
      pdf.addImage(pageDataUrl, 'JPEG', marginMm, marginMm, printableWidthMm, renderedHeightMm);

      offsetY += sliceHeightPx;
      pageIndex += 1;
    }

    pdf.save(`${sanitizeFilename(options.filename)}.pdf`);
    return 'pdf';
  } catch {
    // Graceful offline / canvas-error fallback: download clean standalone printable HTML
    await downloadStandaloneHtml(sourceEl, options);
    return 'html-fallback';
  } finally {
    if (wrapper && wrapper.parentNode) {
      wrapper.parentNode.removeChild(wrapper);
    }
  }
}
