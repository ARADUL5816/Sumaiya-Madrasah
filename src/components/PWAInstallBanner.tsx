import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, CheckCircle2, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import type { TranslationDict } from '../i18n';

interface PWAInstallButtonProps {
  t: TranslationDict;
  mode?: 'inline' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ t, mode = 'inline' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (mode === 'card') {
    return (
      <>
        <div className="surface-card flex items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
              {isInstalled ? <CheckCircle2 className="h-5 w-5" /> : <Smartphone className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#102A2A] truncate">{t.menu.installTitle}</p>
              <p className="text-xs text-[#4D6A6A] line-clamp-2">
                {isInstalled ? t.menu.installedLabel : t.menu.installDesc}
              </p>
            </div>
          </div>
          {!isInstalled && (isInstallable || isIOS) && (
            <button
              type="button"
              onClick={() => (isInstallable ? void install() : setShowIOSGuide(true))}
              className="min-h-[44px] shrink-0 rounded-xl bg-[#0F5C5C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A4343] whitespace-nowrap"
            >
              {isInstallable ? t.installApp : t.installIOS}
            </button>
          )}
        </div>

        {showIOSGuide && <IOSGuideModal t={t} onClose={() => setShowIOSGuide(false)} />}
      </>
    );
  }

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#E6F4F1] px-3 py-2 text-xs font-semibold text-[#0F5C5C] transition-colors hover:bg-[#D4EAE5] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{t.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#E6F4F1] px-3 py-2 text-xs font-semibold text-[#0F5C5C] transition-colors hover:bg-[#D4EAE5] whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>{t.installIOS}</span>
        </button>
        {showIOSGuide && <IOSGuideModal t={t} onClose={() => setShowIOSGuide(false)} />}
      </>
    );
  }

  return null;
};

const IOSGuideModal: React.FC<{ t: TranslationDict; onClose: () => void }> = ({ t, onClose }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 no-print"
    onClick={onClose}
  >
    <div
      className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-bold text-[#102A2A]">{t.iosGuideTitle}</h3>
        <button
          type="button"
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#4D6A6A] hover:bg-[#EBF5F2]"
          aria-label={t.close}
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#315050]">
        <p>{t.iosGuideStep1}</p>
        <p>{t.iosGuideStep2}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="mt-5 min-h-[44px] w-full rounded-xl bg-[#0F5C5C] text-sm font-semibold text-white transition-colors hover:bg-[#0A4343]"
      >
        {t.close}
      </button>
    </div>
  </div>
);

export const OfflineIndicator: React.FC<{ t: TranslationDict }> = ({ t }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed inset-x-0 bottom-20 z-50 mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-2 rounded-xl bg-[#92400E] px-4 py-2 text-xs font-medium text-white shadow-lg no-print">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{t.offlineBanner}</span>
    </div>
  );
};
