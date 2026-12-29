import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  X,
} from 'lucide-react';
import type { Language } from '../types';
import type { TranslationDict } from '../i18n';
import {
  downloadElementAsPdf,
  downloadStandaloneHtml,
  openStandalonePrintTab,
  type PrintPaperSize,
} from '../utils/printExport';

interface PrintPreviewModalProps {
  title: string;
  filename: string;
  lang: Language;
  t: TranslationDict;
  paperSize?: PrintPaperSize;
  madrasahHeader?: string;
  headerExtra?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}

type ExportNotice =
  | { kind: 'info' | 'success' | 'fallback'; text: string; url?: string }
  | null;

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  title,
  filename,
  lang,
  t,
  paperSize = 'a4',
  madrasahHeader,
  headerExtra,
  onClose,
  children,
}) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [busyPdf, setBusyPdf] = useState(false);
  const [busyTab, setBusyTab] = useState(false);
  const [notice, setNotice] = useState<ExportNotice>(null);

  const isRtl = lang === 'ar';
  const paperMaxWidth = paperSize === 'a5' ? 'max-w-[560px]' : 'max-w-[820px]';

  const getOptions = () => ({
    title,
    filename,
    lang,
    paperSize,
    madrasahHeader: madrasahHeader || t.appName,
    printButtonLabel: t.printPreview.standalonePrintBtn,
    closeButtonLabel: t.close,
  });

  const handleOpenNewTab = async () => {
    if (!sheetRef.current || busyTab) return;
    setBusyTab(true);
    setNotice(null);
    try {
      const { url } = await openStandalonePrintTab(sheetRef.current, getOptions());
      setNotice({
        kind: 'info',
        text: t.printPreview.openedNewTabMsg,
        url,
      });
    } catch {
      await downloadStandaloneHtml(sheetRef.current, getOptions());
      setNotice({
        kind: 'fallback',
        text: t.printPreview.htmlFallbackMsg,
      });
    } finally {
      setBusyTab(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!sheetRef.current || busyPdf) return;
    setBusyPdf(true);
    setNotice(null);
    try {
      const result = await downloadElementAsPdf(sheetRef.current, getOptions());
      if (result === 'pdf') {
        setNotice({
          kind: 'success',
          text: t.printPreview.pdfDownloadedMsg,
        });
      } else {
        setNotice({
          kind: 'fallback',
          text: t.printPreview.htmlFallbackMsg,
        });
      }
    } catch {
      setNotice({
        kind: 'fallback',
        text: t.printPreview.exportErrorMsg,
      });
    } finally {
      setBusyPdf(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-2 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        lang={lang}
        className="animate-sheet-up flex max-h-[94vh] w-full max-w-[920px] flex-col overflow-hidden rounded-2xl bg-[#EEF4F2] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2.5 border-b border-[#CFE0DC] bg-white px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E6F4F1] text-[#0F5C5C]">
              <FileText className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-[#102A2A]">{t.printPreview.modalTitle}</h3>
              <p className="truncate text-[11px] text-[#4D6A6A]">{title}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {headerExtra}

            <button
              type="button"
              onClick={handleOpenNewTab}
              disabled={busyTab || busyPdf}
              className="hidden sm:inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#0F5C5C] bg-white px-3 text-xs font-semibold text-[#0F5C5C] transition-colors hover:bg-[#E6F4F1] disabled:opacity-60 whitespace-nowrap"
            >
              {busyTab ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ExternalLink className="h-3.5 w-3.5" />}
              <span>{t.printPreview.openNewTabBtn}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={busyPdf || busyTab}
              className="hidden sm:inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F5C5C] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0A4343] disabled:opacity-60 whitespace-nowrap"
            >
              {busyPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              <span>{busyPdf ? t.printPreview.generatingPdf : t.printPreview.downloadPdfBtn}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#4D6A6A] hover:bg-[#EBF5F2]"
              aria-label={t.close}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Inline Status Banner */}
        {notice && (
          <div
            className={`no-print flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs font-medium ${
              notice.kind === 'success'
                ? 'border-[#B9DDD4] bg-[#E6F4F1] text-[#0F5C5C]'
                : notice.kind === 'fallback'
                  ? 'border-[#E8D5A8] bg-[#FBF6EA] text-[#7A5B1F]'
                  : 'border-[#CFE0DC] bg-[#F4F8F7] text-[#315050]'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {notice.kind === 'success' && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
              <span>{notice.text}</span>
            </span>
            {notice.url && (
              <a
                href={notice.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F5C5C] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0A4343] whitespace-nowrap"
              >
                <ExternalLink className="h-3 w-3" />
                <span>{t.printPreview.openLinkFallback}</span>
              </a>
            )}
          </div>
        )}

        {/* Scrollable Paper Preview Canvas */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          <div
            className={`mx-auto w-full ${paperMaxWidth} rounded-lg border-2 border-[#0F5C5C]/25 bg-white shadow-lg`}
          >
            <div
              ref={sheetRef}
              dir={isRtl ? 'rtl' : 'ltr'}
              lang={lang}
              className="preview-hide-no-print bg-white text-[#102A2A]"
            >
              {children}
            </div>
          </div>
        </div>

        {/* Mobile Bottom Action Bar */}
        <div className="no-print flex flex-wrap gap-2 border-t border-[#CFE0DC] bg-white px-3 py-3 sm:hidden">
          <button
            type="button"
            onClick={handleOpenNewTab}
            disabled={busyTab || busyPdf}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#0F5C5C] bg-white px-2.5 text-xs font-semibold text-[#0F5C5C] disabled:opacity-60"
          >
            {busyTab ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : <ExternalLink className="h-4 w-4 shrink-0" />}
            <span className="truncate">{t.printPreview.openNewTabBtn}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={busyPdf || busyTab}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F5C5C] px-2.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            {busyPdf ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : <Download className="h-4 w-4 shrink-0" />}
            <span className="truncate">{busyPdf ? t.printPreview.generatingPdf : t.printPreview.downloadPdfBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
