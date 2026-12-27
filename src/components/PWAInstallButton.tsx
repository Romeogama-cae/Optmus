import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Monitor,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../lib/usePWAInstall';
import { useProfileI18n } from '../i18n/profile';

interface PWAInstallButtonProps {
  variant?: 'hero' | 'card' | 'compact';
  className?: string;
}

export function PWAInstallButton({
  variant = 'hero',
  className = '',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { tp } = useProfileI18n();
  const [showGuide, setShowGuide] = useState(false);

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(false);
      }
      return;
    }
    setShowGuide(true);
  };

  // On hero/compact variants, hide when already running as an installed standalone app
  if (isInstalled && variant !== 'card') {
    return null;
  }

  return (
    <>
      {variant === 'card' ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#DCE4F0] bg-white p-4 shadow-[0_12px_30px_-22px_rgba(7,11,46,0.22)] dark:border-[#22326B] dark:bg-[#0D163D] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]">
              {isInstalled ? (
                <CheckCircle2 className="h-5 w-5 text-[#15803D] dark:text-[#4ADE80]" />
              ) : (
                <Download className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {tp('pwa.cardTitle')}
                </span>
                {isInstalled && (
                  <span className="inline-flex items-center rounded-full bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-semibold text-[#15803D] dark:bg-[#052E16]/70 dark:text-[#4ADE80]">
                    {tp('pwa.installedBadge')}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[#52607A] dark:text-[#94A3B8]">
                {tp('pwa.cardSubtitle')}
              </p>
            </div>
          </div>

          {!isInstalled && (
            <button
              type="button"
              onClick={() => void handleClick()}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0040CC] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#000073] dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] cursor-pointer whitespace-nowrap"
            >
              <Download className="h-4 w-4 shrink-0" />
              {tp('pwa.button')}
            </button>
          )}
        </div>
      ) : variant === 'compact' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-[#DCE4F0] bg-[#F4F7FC] px-2.5 py-2 text-xs font-semibold text-[#1E293B] transition-colors hover:border-[#1D5BFF] hover:text-[#1D5BFF] whitespace-nowrap shrink-0 cursor-pointer ${className}`}
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span>{tp('pwa.buttonShort')}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className={`inline-flex items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer ${className}`}
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>{tp('pwa.button')}</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#02082A]/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#DCE4F0] bg-white p-6 text-left shadow-2xl dark:border-[#22326B] dark:bg-[#0D163D]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Optimus Stock"
                  className="h-11 w-11 shrink-0 rounded-xl shadow-xs ring-1 ring-[#DCE4F0] dark:ring-[#22326B]"
                />
                <div>
                  <h3
                    id="pwa-install-title"
                    className="font-display text-base font-bold text-[#070B2E] dark:text-[#F1F5F9]"
                  >
                    {tp('pwa.modalTitle')}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#52607A] dark:text-[#94A3B8]">
                    {tp('pwa.modalSubtitle')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={tp('pwa.close')}
                className="rounded-lg p-1.5 text-[#52607A] transition-colors hover:bg-[#F4F7FC] hover:text-[#070B2E] dark:text-[#94A3B8] dark:hover:bg-[#132052] dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {isIOS ? (
                <div className="rounded-xl border border-[#DCE4F0] bg-[#F4F7FC] p-4 dark:border-[#22326B] dark:bg-[#132052]/60">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#070B2E] dark:text-[#F1F5F9]">
                    <Share className="h-4 w-4 text-[#0040CC] dark:text-[#38BDF8]" />
                    <span>{tp('pwa.iosTitle')}</span>
                  </div>
                  <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#52607A] dark:text-[#CBD5E1]">
                    <li>{tp('pwa.iosStep1')}</li>
                    <li>{tp('pwa.iosStep2')}</li>
                    <li>{tp('pwa.iosStep3')}</li>
                  </ol>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-[#DCE4F0] bg-[#F4F7FC] p-3.5 dark:border-[#22326B] dark:bg-[#132052]/60">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#070B2E] dark:text-[#F1F5F9]">
                      <Smartphone className="h-4 w-4 text-[#0040CC] dark:text-[#38BDF8]" />
                      <span>{tp('pwa.androidTitle')}</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#52607A] dark:text-[#CBD5E1]">
                      {tp('pwa.androidSteps')}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#DCE4F0] bg-[#F4F7FC] p-3.5 dark:border-[#22326B] dark:bg-[#132052]/60">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#070B2E] dark:text-[#F1F5F9]">
                      <Monitor className="h-4 w-4 text-[#0040CC] dark:text-[#38BDF8]" />
                      <span>{tp('pwa.desktopTitle')}</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#52607A] dark:text-[#CBD5E1]">
                      {tp('pwa.desktopSteps')}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#DCE4F0] bg-[#F4F7FC] p-3.5 dark:border-[#22326B] dark:bg-[#132052]/60">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#070B2E] dark:text-[#F1F5F9]">
                      <Share className="h-4 w-4 text-[#0040CC] dark:text-[#38BDF8]" />
                      <span>{tp('pwa.iosTitle')}</span>
                    </div>
                    <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[#52607A] dark:text-[#CBD5E1]">
                      <li>{tp('pwa.iosStep1')}</li>
                      <li>{tp('pwa.iosStep2')}</li>
                      <li>{tp('pwa.iosStep3')}</li>
                    </ol>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-xl bg-[#0040CC] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#000073] dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] cursor-pointer"
            >
              {tp('pwa.close')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
