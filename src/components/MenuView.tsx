import React, { useState } from 'react';
import {
  Users,
  Bell,
  Settings,
  RotateCcw,
  LogOut,
  ChevronRight,
  Globe,
  CheckCircle2,
  FileSpreadsheet,
  Wallet,
  UserCheck,
  Printer,
  Lock,
  Receipt,
  CalendarCheck,
  HardDrive,
  QrCode,
  Sparkles,
} from 'lucide-react';
import type { Language, MadrasahProfile, MenuView, TabId, UserRole } from '../types';
import { toLocaleDigits, type TranslationDict } from '../i18n';
import { getQrStrings } from '../i18n/qrStrings';
import { getQpStrings } from '../i18n/questionPaperStrings';
import { EmblemImage } from './EmblemImage';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PWAInstallButton } from './PWAInstallBanner';
import { DeveloperCredit } from './DeveloperCredit';

interface MenuRootViewProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  t: TranslationDict;
  profile: MadrasahProfile;
  userRole: UserRole;
  studentCount: number;
  staffCount: number;
  examCount: number;
  accountsCount: number;
  noticeCount: number;
  username: string;
  onOpenSubView: (view: MenuView) => void;
  onNavigateTab: (tab: TabId) => void;
  onResetDemoData: () => void;
  onLockApp: () => void;
  onLogout: () => void;
}

export const MenuRootView: React.FC<MenuRootViewProps> = ({
  lang,
  onChangeLang,
  t,
  profile,
  userRole,
  studentCount,
  staffCount,
  examCount,
  accountsCount,
  noticeCount,
  username,
  onOpenSubView,
  onNavigateTab,
  onResetDemoData,
  onLockApp,
  onLogout,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetToast, setResetToast] = useState(false);

  const madrasahName =
    lang === 'ar' ? profile.nameAr : lang === 'en' ? profile.nameEn : profile.nameBn;
  const madrasahAddress =
    lang === 'ar' ? profile.addressAr : lang === 'en' ? profile.addressEn : profile.addressBn;

  const roleLabel =
    userRole === 'admin'
      ? t.auth.roleAdmin
      : userRole === 'accountant'
        ? t.auth.roleAccountant
        : t.auth.roleTeacher;

  const isAdmin = userRole === 'admin';
  const isAccountant = userRole === 'accountant';
  const isTeacher = userRole === 'teacher';

  const viewOnlyTag =
    lang === 'bn' ? 'শুধু দেখার জন্য' : lang === 'ar' ? 'للعرض فقط' : 'View only';
  const qs = getQrStrings(lang);
  const qp = getQpStrings(lang);

  return (
    <div className="animate-fade-up space-y-3.5 pb-6">
      <div>
        <h2 className="text-lg font-bold text-[#102A2A] sm:text-xl">{t.menu.title}</h2>
        <p className="text-xs text-[#4D6A6A]">{t.menu.subtitle}</p>
      </div>

      {/* Authority Identity Card */}
      <div className="surface-card flex items-center gap-3 p-3.5">
        <EmblemImage size={48} alt={madrasahName} />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-[#102A2A] truncate sm:text-base">{madrasahName}</h3>
          <p className="mt-0.5 text-xs text-[#4D6A6A] truncate">{madrasahAddress}</p>
          <p className="mt-0.5 text-xs font-semibold text-[#0F5C5C]">
            <span>{roleLabel}</span>
            <span className="mx-1.5 opacity-60" aria-hidden="true">·</span>
            <span dir="ltr" className="inline-block font-medium text-[#4D6A6A]">{username}</span>
          </p>
        </div>
      </div>

      {/* Management Section (Role Filtered) */}
      <section className="space-y-1.5">
        <h3 className="px-1 text-xs font-semibold text-[#4D6A6A]">{t.menu.managementSection}</h3>
        <div className="surface-card divide-y divide-[#EEF5F3] overflow-hidden">
          <button
            type="button"
            onClick={() => onOpenSubView('students')}
            className="flex min-h-[60px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-start transition-colors hover:bg-[#F7FBFA]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
                <Users className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102A2A]">{t.menu.studentsItem}</p>
                <p className="text-xs text-[#4D6A6A] truncate">
                  {t.menu.studentsDesc} · {toLocaleDigits(studentCount, lang)}
                  {!isAdmin && ` · ${viewOnlyTag}`}
                </p>
              </div>
            </div>
            <ChevronRight className={`h-4.5 w-4.5 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('staff')}
            className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F7FBFA]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
                <UserCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102A2A]">{t.menu.staffItem}</p>
                <p className="text-xs text-[#4D6A6A] truncate">
                  {t.menu.staffDesc} · {toLocaleDigits(staffCount, lang)}
                  {!isAdmin && ` · ${viewOnlyTag}`}
                </p>
              </div>
            </div>
            <ChevronRight className={`h-4.5 w-4.5 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`} />
          </button>

          {!isTeacher && (
            <button
              type="button"
              onClick={() => onNavigateTab('attendance')}
              className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F7FBFA]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
                  <CalendarCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#102A2A]">{t.attendance.title}</p>
                  <p className="text-xs text-[#4D6A6A] truncate">
                    {t.attendance.subtitle}
                    {isAccountant && ` · ${viewOnlyTag}`}
                  </p>
                </div>
              </div>
              <ChevronRight className={`h-4.5 w-4.5 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`} />
            </button>
          )}

          {isTeacher && (
            <button
              type="button"
              onClick={() => onNavigateTab('attendance')}
              className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F7FBFA]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
                  <CalendarCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#102A2A]">{t.attendance.title}</p>
                  <p className="text-xs text-[#4D6A6A] truncate">{t.attendance.subtitle}</p>
                </div>
              </div>
              <ChevronRight className={`h-4.5 w-4.5 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`} />
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenSubView('qr')}
            className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F7FBFA]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F5C5C] text-white">
                <QrCode className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102A2A]">{qs.menuTitle}</p>
                <p className="text-xs text-[#4D6A6A] truncate">
                  {qs.menuDesc}
                  {isAccountant && ` · ${viewOnlyTag}`}
                </p>
              </div>
            </div>
            <ChevronRight className={`h-4.5 w-4.5 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('fees')}
            className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F7FBFA]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
                <Receipt className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102A2A]">{t.fees.title}</p>
                <p className="text-xs text-[#4D6A6A] truncate">
                  {t.fees.subtitle}
                  {isTeacher && ` · ${viewOnlyTag}`}
                </p>
              </div>
            </div>
            <ChevronRight className={`h-4.5 w-4.5 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('exams')}
            className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F7FBFA]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102A2A]">
                  {isTeacher ? t.auth.marksEntryLabel : t.menu.examsItem}
                </p>
                <p className="text-xs text-[#4D6A6A] truncate">
                  {t.menu.examsDesc} · {toLocaleDigits(examCount, lang)}
                  {isAccountant && ` · ${viewOnlyTag}`}
                </p>
              </div>
            </div>
            <ChevronRight className={`h-4.5 w-4.5 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('questionPaper')}
            className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F7FBFA]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F5C5C] to-[#1A7A7A] text-white">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102A2A]">{qp.menuTitle}</p>
                <p className="text-xs text-[#4D6A6A] truncate">
                  {qp.menuDesc}
                  {isAccountant && ` · ${viewOnlyTag}`}
                </p>
              </div>
            </div>
            <ChevronRight className={`h-4.5 w-4.5 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('accounts')}
            className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F7FBFA]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
                <Wallet className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102A2A]">{t.menu.accountsItem}</p>
                <p className="text-xs text-[#4D6A6A] truncate">
                  {t.menu.accountsDesc} · {toLocaleDigits(accountsCount, lang)}
                  {isTeacher && ` · ${viewOnlyTag}`}
                </p>
              </div>
            </div>
            <ChevronRight className={`h-4.5 w-4.5 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('reports')}
            className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F7FBFA]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
                <Printer className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102A2A]">{t.menu.reportsItem}</p>
                <p className="text-xs text-[#4D6A6A] truncate">
                  {t.menu.reportsDesc}
                  {!isAdmin && ` · ${viewOnlyTag}`}
                </p>
              </div>
            </div>
            <ChevronRight className={`h-4.5 w-4.5 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('notices')}
            className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F7FBFA]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
                <Bell className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102A2A]">{t.menu.noticesItem}</p>
                <p className="text-xs text-[#4D6A6A] truncate">
                  {t.menu.noticesDesc} · {toLocaleDigits(noticeCount, lang)}
                  {!isAdmin && ` · ${viewOnlyTag}`}
                </p>
              </div>
            </div>
            <ChevronRight className={`h-4.5 w-4.5 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('backup')}
            className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F7FBFA]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
                <HardDrive className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102A2A]">
                  {lang === 'bn'
                    ? 'ব্যাকআপ ও Google Drive'
                    : lang === 'ar'
                      ? 'النسخ الاحتياطي و Google Drive'
                      : 'Backup & Google Drive'}
                </p>
                <p className="text-xs text-[#4D6A6A] truncate">
                  {lang === 'bn'
                    ? 'Google Drive-এ ব্যাকআপ সেভ, রিস্টোর ও JSON ডাউনলোড'
                    : lang === 'ar'
                      ? 'حفظ واستعادة النسخ عبر Google Drive و JSON'
                      : 'Save & restore backups via Google Drive or JSON'}
                  {!isAdmin && ` · ${viewOnlyTag}`}
                </p>
              </div>
            </div>
            <ChevronRight className={`h-4.5 w-4.5 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('settings')}
            className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F7FBFA]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
                <Settings className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102A2A]">{t.menu.settingsItem}</p>
                <p className="text-xs text-[#4D6A6A] truncate">
                  {t.menu.settingsDesc}
                  {!isAdmin && ` · ${viewOnlyTag}`}
                </p>
              </div>
            </div>
            <ChevronRight className={`h-4.5 w-4.5 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </section>

      {/* Language & Install Section */}
      <section className="space-y-2.5">
        <h3 className="px-1 text-xs font-semibold text-[#4D6A6A]">{t.menu.appSection}</h3>
        <div className="surface-card space-y-3 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#102A2A]">
            <Globe className="h-4.5 w-4.5 text-[#0F5C5C]" />
            <span>{t.menu.languageItem}</span>
          </div>
          <LanguageSwitcher value={lang} onChange={onChangeLang} variant="expanded" />
        </div>

        <PWAInstallButton t={t} mode="card" />
      </section>

      {/* Account, Lock App & Reset */}
      <section className="space-y-2">
        <h3 className="px-1 text-xs font-semibold text-[#4D6A6A]">{t.menu.accountSection}</h3>

        {resetToast && (
          <div className="flex items-center gap-2 rounded-xl bg-[#E6F4F1] px-4 py-3 text-sm font-semibold text-[#0F5C5C]">
            <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
            <span>{t.menu.resetDone}</span>
          </div>
        )}

        <div className="surface-card divide-y divide-[#EEF5F3] overflow-hidden">
          <button
            type="button"
            onClick={onLockApp}
            className="flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-start transition-colors hover:bg-[#FDF6F0]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDF2EC] text-[#B45309]">
              <Lock className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#102A2A]">{t.auth.lockApp}</p>
              <p className="text-xs text-[#4D6A6A]">{t.auth.lockAppDesc}</p>
            </div>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F7FBFA]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF5F2] text-[#0F5C5C]">
                <RotateCcw className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#102A2A]">{t.menu.resetDataItem}</p>
                <p className="text-xs text-[#4D6A6A]">{t.menu.resetDataDesc}</p>
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-[58px] w-full items-center gap-3 px-4 py-3 text-start transition-colors hover:bg-red-50/70"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <LogOut className="h-4.5 w-4.5" />
            </div>
            <p className="text-sm font-semibold text-red-600">{t.logout}</p>
          </button>
        </div>
      </section>

      <DeveloperCredit lang={lang} variant="card" />

      {confirmReset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setConfirmReset(false)}
        >
          <div
            className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#102A2A]">{t.menu.resetDataItem}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4D6A6A]">{t.menu.resetConfirm}</p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmReset(false);
                  setResetToast(true);
                  window.setTimeout(() => setResetToast(false), 3000);
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-[#B45309] text-sm font-semibold text-white hover:bg-[#92400E]"
              >
                {t.confirmDelete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
