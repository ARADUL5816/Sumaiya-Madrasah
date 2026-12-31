import React from 'react';
import { Cloud, CloudOff, RefreshCw } from 'lucide-react';
import type { TranslationDict } from '../i18n';
import type { SyncState } from '../utils/cloudSync';

interface SyncStatusBadgeProps {
  state: SyncState;
  t: TranslationDict;
  variant?: 'header' | 'full';
  tone?: 'light' | 'dark';
  onClick?: () => void;
}

export const SyncStatusBadge: React.FC<SyncStatusBadgeProps> = ({
  state,
  t,
  variant = 'header',
  tone = 'light',
  onClick,
}) => {
  const isDark = tone === 'dark';

  const config =
    state === 'synced'
      ? {
          wrap: isDark
            ? 'bg-white/15 text-white border-white/25'
            : 'bg-[#E6F4F1] text-[#0F5C5C] border-[#B8DED4]',
          dot: isDark ? 'bg-emerald-300' : 'bg-emerald-600',
          label: t.sync.onlineSynced,
          Icon: Cloud,
        }
      : state === 'syncing'
        ? {
            wrap: isDark
              ? 'bg-amber-400/20 text-amber-100 border-amber-300/35'
              : 'bg-amber-50 text-amber-800 border-amber-200',
            dot: isDark ? 'bg-amber-300 animate-pulse' : 'bg-amber-500 animate-pulse',
            label: t.sync.syncing,
            Icon: RefreshCw,
          }
        : state === 'error'
          ? {
              wrap: isDark
                ? 'bg-red-500/25 text-red-100 border-red-300/40'
                : 'bg-red-50 text-red-700 border-red-200',
              dot: isDark ? 'bg-red-300' : 'bg-red-600',
              label: t.sync.offline,
              Icon: CloudOff,
            }
          : {
              wrap: isDark
                ? 'bg-white/12 text-white/85 border-white/20'
                : 'bg-slate-100 text-slate-700 border-slate-200',
              dot: isDark ? 'bg-slate-300' : 'bg-slate-500',
              label: t.sync.offline,
              Icon: CloudOff,
            };

  const Icon = config.Icon;

  const inner = (
    <>
      <span className={`${isDark ? 'h-1.5 w-1.5' : 'h-2 w-2'} shrink-0 rounded-full ${config.dot}`} aria-hidden="true" />
      <Icon className={`${isDark ? 'h-3 w-3' : 'h-3.5 w-3.5'} shrink-0 ${state === 'syncing' ? 'animate-spin' : ''}`} />
      <span className={variant === 'header' ? 'hidden md:inline whitespace-nowrap' : 'whitespace-nowrap'}>
        {config.label}
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={config.label}
        aria-label={config.label}
        className={`inline-flex ${isDark ? 'h-7 px-2 text-[10px]' : 'h-8 px-2 md:px-2.5 text-[11px]'} shrink-0 items-center gap-1 rounded-full border font-semibold transition-opacity hover:opacity-90 ${config.wrap}`}
      >
        {inner}
      </button>
    );
  }

  return (
    <span
      title={config.label}
      aria-label={config.label}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border ${
        variant === 'header'
          ? isDark
            ? 'h-7 px-2 text-[10px]'
            : 'h-8 px-2 md:px-2.5 text-[11px]'
          : 'h-7 px-2.5 text-xs'
      } font-semibold ${config.wrap}`}
    >
      {inner}
    </span>
  );
};
