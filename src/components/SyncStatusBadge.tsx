import React from 'react';
import { Cloud, CloudOff, RefreshCw } from 'lucide-react';
import type { TranslationDict } from '../i18n';
import type { SyncState } from '../utils/cloudSync';

interface SyncStatusBadgeProps {
  state: SyncState;
  t: TranslationDict;
  variant?: 'header' | 'full';
  onClick?: () => void;
}

export const SyncStatusBadge: React.FC<SyncStatusBadgeProps> = ({
  state,
  t,
  variant = 'header',
  onClick,
}) => {
  const config =
    state === 'synced'
      ? {
          wrap: 'bg-[#E6F4F1] text-[#0F5C5C] border-[#B8DED4]',
          dot: 'bg-emerald-600',
          label: variant === 'header' ? t.sync.onlineSynced : t.sync.onlineSynced,
          Icon: Cloud,
        }
      : state === 'syncing'
        ? {
            wrap: 'bg-amber-50 text-amber-800 border-amber-200',
            dot: 'bg-amber-500 animate-pulse',
            label: t.sync.syncing,
            Icon: RefreshCw,
          }
        : state === 'error'
          ? {
              wrap: 'bg-red-50 text-red-700 border-red-200',
              dot: 'bg-red-600',
              label: t.sync.offline,
              Icon: CloudOff,
            }
          : {
              wrap: 'bg-slate-100 text-slate-700 border-slate-200',
              dot: 'bg-slate-500',
              label: t.sync.offline,
              Icon: CloudOff,
            };

  const Icon = config.Icon;

  const inner = (
    <>
      <span className={`h-2 w-2 shrink-0 rounded-full ${config.dot}`} aria-hidden="true" />
      <Icon className={`h-3.5 w-3.5 shrink-0 ${state === 'syncing' ? 'animate-spin' : ''}`} />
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
        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-2 md:px-2.5 text-[11px] font-semibold transition-opacity hover:opacity-90 ${config.wrap}`}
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
        variant === 'header' ? 'h-8 px-2 md:px-2.5 text-[11px]' : 'h-7 px-2.5 text-xs'
      } font-semibold ${config.wrap}`}
    >
      {inner}
    </span>
  );
};
