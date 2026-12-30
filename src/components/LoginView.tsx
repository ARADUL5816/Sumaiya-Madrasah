import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  User,
  ArrowRight,
  ShieldCheck,
  Wallet,
  BookOpen,
} from 'lucide-react';
import type { HashedCredentialsMap, Language, MadrasahProfile, RoleCredentialsMap, UserRole } from '../types';
import type { TranslationDict } from '../i18n';
import { verifyPassword } from '../utils/passwordHash';
import { EmblemImage } from './EmblemImage';
import { MadrasahHeaderBanner } from './MadrasahHeaderBanner';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PWAInstallButton } from './PWAInstallBanner';
import { DeveloperCredit } from './DeveloperCredit';

interface LoginViewProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  t: TranslationDict;
  profile: MadrasahProfile;
  credentials: RoleCredentialsMap;
  hashedCredentials: Partial<HashedCredentialsMap>;
  onLogin: (username: string, role: UserRole) => void;
}

const BANNER_SRC = '/src/assets/images/madrasah_banner_1798470044182.jpg';

export const LoginView: React.FC<LoginViewProps> = ({
  lang,
  onChangeLang,
  t,
  profile,
  credentials,
  hashedCredentials,
  onLogin,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('admin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const madrasahName =
    lang === 'ar' ? profile.nameAr : lang === 'en' ? profile.nameEn : profile.nameBn;

  const expectedUsername =
    hashedCredentials[selectedRole]?.username || credentials[selectedRole].username;

  const roles: Array<{
    id: UserRole;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'admin', label: t.auth.roleAdmin, desc: t.auth.roleAdminDesc, icon: ShieldCheck },
    { id: 'accountant', label: t.auth.roleAccountant, desc: t.auth.roleAccountantDesc, icon: Wallet },
    { id: 'teacher', label: t.auth.roleTeacher, desc: t.auth.roleTeacherDesc, icon: BookOpen },
  ];

  const activeRoleInfo = roles.find((r) => r.id === selectedRole) ?? roles[0];

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying) return;
    const u = username.trim().toLowerCase();
    const p = password.trim();
    const hashed = hashedCredentials[selectedRole];
    const targetUsername = hashed?.username || credentials[selectedRole].username;

    if (u !== targetUsername.toLowerCase()) {
      setError(t.loginError);
      return;
    }

    setVerifying(true);
    try {
      let ok = false;
      if (hashed) {
        ok = await verifyPassword(p, hashed);
      } else {
        ok = credentials[selectedRole].password.length > 0 && p === credentials[selectedRole].password;
      }

      if (ok) {
        setError('');
        onLogin(targetUsername, selectedRole);
      } else {
        setError(t.loginError);
      }
    } catch {
      setError(
        lang === 'ar'
          ? 'تعذر التحقق من كلمة المرور في هذا المتصفح (يتطلب HTTPS).'
          : lang === 'en'
            ? 'Unable to verify password in this browser context (HTTPS required).'
            : 'এই ব্রাউজারে পাসওয়ার্ড যাচাই করা যায়নি (নিরাপদ HTTPS সংযোগ প্রয়োজন)।',
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      lang={lang}
      className="min-h-screen bg-[#F4F8F7] lg:grid lg:grid-cols-12"
    >
      {/* Architectural Brand Panel */}
      <div className="relative overflow-hidden bg-[#0F5C5C] text-white lg:col-span-6 lg:flex lg:min-h-screen lg:flex-col lg:justify-between">
        {!imgFailed && (
          <img
            src={BANNER_SRC}
            alt={madrasahName}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(160deg, rgba(10,67,67,0.92) 0%, rgba(15,92,92,0.82) 55%, rgba(10,67,67,0.94) 100%)',
          }}
        />
        <div className="islamic-pattern absolute inset-0 opacity-70" />

        <div className="relative z-10 flex items-center justify-between gap-4 px-5 pt-5 lg:px-10 lg:pt-8">
          <p className="text-xs font-medium text-[#D6EDE8] truncate">{t.authorityLabel}</p>
          <LanguageSwitcher value={lang} onChange={onChangeLang} variant="light-on-dark" />
        </div>

        <div className="relative z-10 px-5 py-8 text-center lg:px-12 lg:py-16 lg:text-start">
          <div className="mb-4 flex justify-center lg:justify-start">
            <EmblemImage size={72} alt={madrasahName} className="rounded-full ring-2 ring-white/40 p-0.5 shadow-lg" />
          </div>
          <div className="mx-auto mb-4 max-w-sm rounded-xl bg-white px-3 py-2 shadow-sm lg:mx-0">
            <MadrasahHeaderBanner variant="app" alt={madrasahName} className="mx-auto lg:mx-0" />
          </div>
          <p className="font-arabic-display text-lg text-[#F0DFB8] lg:text-xl">{t.bismillah}</p>
        </div>

        <div className="relative z-10 hidden px-10 pb-8 text-xs text-[#C7E4DE] lg:block">
          <span>{profile.principalName}</span>
          <span className="mx-2 opacity-50" aria-hidden="true">·</span>
          <span dir="ltr" className="inline-block tabular-nums">{profile.phone}</span>
        </div>
      </div>

      {/* Sign-In Form Panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 lg:col-span-6 lg:px-12">
        <div className="animate-fade-up w-full max-w-md">
          <div className="surface-card p-6 sm:p-8">
            <div className="mb-5">
              <h2 className="text-xl font-bold text-[#102A2A] sm:text-2xl">{t.loginTitle}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4D6A6A]">{t.loginSubtitle}</p>
            </div>

            {/* Role Selection */}
            <div className="mb-5">
              <p className="mb-2 text-xs font-semibold text-[#315050]">{t.auth.selectRoleLabel}</p>
              <div className="grid grid-cols-3 gap-2">
                {roles.map((r) => {
                  const Icon = r.icon;
                  const active = selectedRole === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleSelectRole(r.id)}
                      className={`flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition-colors ${
                        active
                          ? 'border-[#0F5C5C] bg-[#0F5C5C] text-white'
                          : 'border-[#DCEAE7] bg-[#F7FBFA] text-[#315050] hover:bg-[#EBF5F2]'
                      }`}
                      aria-pressed={active}
                    >
                      <Icon className="h-4.5 w-4.5 shrink-0" />
                      <span className="text-[11px] font-semibold leading-tight">{r.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-[#0F5C5C] font-medium text-center">
                {activeRoleInfo.desc}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-username" className="mb-1.5 block text-sm font-medium text-[#102A2A]">
                  {t.username}
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#4D6A6A]" />
                  <input
                    id="login-username"
                    type="text"
                    dir="ltr"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={expectedUsername}
                    className="min-h-[48px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] ps-10 pe-4 text-base text-[#102A2A] placeholder:text-[#7B9898] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-[#102A2A]">
                  {t.password}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#4D6A6A]" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.passwordPlaceholder}
                    className="min-h-[48px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] ps-10 pe-12 text-base text-[#102A2A] placeholder:text-[#7B9898] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 end-1.5 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#4D6A6A] hover:bg-[#E6F4F1]"
                    aria-label={
                      showPassword
                        ? lang === 'ar'
                          ? 'إخفاء كلمة المرور'
                          : lang === 'en'
                            ? 'Hide password'
                            : 'পাসওয়ার্ড লুকান'
                        : lang === 'ar'
                          ? 'إظهار كلمة المرور'
                          : lang === 'en'
                            ? 'Show password'
                            : 'পাসওয়ার্ড দেখুন'
                    }
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700" role="alert">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={verifying}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-5 text-base font-semibold text-white transition-colors hover:bg-[#0A4343] active:scale-[0.99] disabled:opacity-70"
              >
                <span>
                  {verifying
                    ? lang === 'ar'
                      ? 'جارٍ التحقق...'
                      : lang === 'en'
                        ? 'Checking...'
                        : 'যাচাই হচ্ছে...'
                    : t.loginButton}
                </span>
                <ArrowRight className={`h-4 w-4 ${lang === 'ar' ? 'rotate-180' : ''}`} />
              </button>
            </form>
          </div>

          <div className="mt-4 flex justify-center">
            <PWAInstallButton t={t} mode="inline" />
          </div>

          <DeveloperCredit lang={lang} variant="footer" />
        </div>
      </div>
    </div>
  );
};
