import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  Pause,
  Play,
} from 'lucide-react';
import { Department } from '../types/hr';
import {
  AppFontId,
  AppFontSizeId,
  AppearancePopover,
  AppSurfaceId,
  AppTextColorId,
} from './AppearancePopover';

export interface ServerAuthPayload {
  token: string;
  accountType: 'admin' | 'employee';
  user: {
    id: string;
    username: string;
    displayName: string;
    role: string;
    department: Department;
    email: string;
    phone?: string;
    avatarUrl?: string;
  };
}

interface LoginViewProps {
  authLoading: boolean;
  authError: string | null;
  onGoogleSignIn: () => Promise<void>;
  onServerAuthenticated: (payload: ServerAuthPayload) => void;
  fontId: AppFontId;
  surfaceId: AppSurfaceId;
  fontSizeId: AppFontSizeId;
  textColorId: AppTextColorId;
  customTextColor: string;
  onChangeFont: (fontId: AppFontId) => void;
  onChangeSurface: (surfaceId: AppSurfaceId) => void;
  onChangeFontSize: (fontSizeId: AppFontSizeId) => void;
  onChangeTextColor: (textColorId: AppTextColorId) => void;
  onChangeCustomTextColor: (hex: string) => void;
}

interface AdminStatusResponse {
  configured: boolean;
  mode: 'env' | 'claimed' | 'unclaimed';
  usernameHint?: string;
}

export const LoginView: React.FC<LoginViewProps> = ({
  authLoading,
  authError,
  onGoogleSignIn,
  onServerAuthenticated,
  fontId,
  surfaceId,
  fontSizeId,
  textColorId,
  customTextColor,
  onChangeFont,
  onChangeSurface,
  onChangeFontSize,
  onChangeTextColor,
  onChangeCustomTextColor,
}) => {
  const [authTab, setAuthTab] = useState<'account' | 'gmail'>('account');

  // Server password auth state (Admin & Admin-created Employees)
  const [adminStatus, setAdminStatus] = useState<AdminStatusResponse | null>(null);
  const [accountUsername, setAccountUsername] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [showAccountPassword, setShowAccountPassword] = useState(false);
  const [accountSubmitting, setAccountSubmitting] = useState(false);

  const [localError, setLocalError] = useState('');
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoPaused, setVideoPaused] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const bgVideoRef = useRef<HTMLVideoElement>(null);

  const handleToggleVideoPlayback = () => {
    const videoEl = bgVideoRef.current;
    if (!videoEl) return;
    if (videoEl.paused) {
      void videoEl.play().then(() => setVideoPaused(false)).catch(() => {});
    } else {
      videoEl.pause();
      setVideoPaused(true);
    }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AdminStatusResponse | null) => {
        if (!active || !data) return;
        setAdminStatus(data);
        if (!data.configured && data.usernameHint) {
          setAccountUsername(data.usernameHint);
        }
      })
      .catch(() => {
        // Fallback status if server is still booting
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');

    const trimmedUser = accountUsername.trim();
    if (!trimmedUser || !accountPassword) {
      setLocalError('សូមបញ្ចូល Username (ឬ Email) និង Password របស់អ្នក។');
      return;
    }

    const isSetupMode = adminStatus !== null && !adminStatus.configured;
    if (isSetupMode && accountPassword.length < 8) {
      setLocalError('ពាក្យសម្ងាត់ Admin ត្រូវមានយ៉ាងតិច ៨ តួអក្សរ។');
      return;
    }

    setAccountSubmitting(true);
    try {
      const endpoint = isSetupMode ? '/api/admin/setup' : '/api/auth/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: trimmedUser,
          password: accountPassword,
        }),
      });

      const data = (await response.json()) as Partial<ServerAuthPayload> & {
        admin?: ServerAuthPayload['user'];
        error?: string;
      };

      const resolvedUser = data.user || data.admin;
      if (!response.ok || !data.token || !resolvedUser) {
        setLocalError(
          data.error ||
            'មិនអាចចូលប្រើប្រាស់បានទេ។ សូមពិនិត្យ Username និង Password ម្តងទៀត។'
        );
        return;
      }

      setAccountPassword('');
      onServerAuthenticated({
        token: data.token,
        accountType: data.accountType || 'admin',
        user: resolvedUser,
      });
    } catch {
      setLocalError('មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេផ្ទៀងផ្ទាត់គណនីបានទេ។');
    } finally {
      setAccountSubmitting(false);
    }
  };

  const displayError = localError || authError;
  const isFirstRunAdminSetup = adminStatus !== null && !adminStatus.configured;

  return (
    <div className="min-h-screen app-shell-bg flex flex-col lg:flex-row">
      {/* Left Brand & Editorial Showcase Panel with Ambient Office Video */}
      <div className="relative hidden lg:flex lg:w-[48%] xl:w-[52%] bg-slate-900 overflow-hidden flex-col justify-between p-10 xl:p-14">
        {!videoFailed ? (
          <video
            ref={bgVideoRef}
            src="/assets/office-bg.mp4"
            poster="/assets/office-poster.jpg"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            onError={() => setVideoFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-60"
            aria-hidden="true"
          />
        ) : (
          !coverFailed && (
            <img
              src="/assets/office-poster.jpg"
              alt="ការិយាល័យ កម្មវិធី គ្រប់គ្រងបុគ្គលិក"
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
          )
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-900/62 to-slate-900/45"
          aria-hidden="true"
        />

        {/* Brand Header & Subtle Video Control */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-12 h-12 rounded-2xl bg-[#2563EB] shadow-md flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 32 32"
                className="w-10 h-10 text-white"
                aria-hidden="true"
              >
                <text
                  x="16"
                  y="22.5"
                  textAnchor="middle"
                  fill="currentColor"
                  fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
                  fontWeight="800"
                  fontSize="19"
                  letterSpacing="-0.5"
                >
                  CS
                </text>
              </svg>
            </span>
            <span className="text-xl font-bold tracking-tight text-white truncate">
              កម្មវិធី គ្រប់គ្រងបុគ្គលិក
            </span>
          </div>

          {!videoFailed && (
            <button
              type="button"
              onClick={handleToggleVideoPlayback}
              title={videoPaused ? 'ចាក់វីដេអូផ្ទៃខាងក្រោយ' : 'ផ្អាកវីដេអូផ្ទៃខាងក្រោយ'}
              aria-label={videoPaused ? 'ចាក់វីដេអូផ្ទៃខាងក្រោយ' : 'ផ្អាកវីដេអូផ្ទៃខាងក្រោយ'}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-sm border border-white/15 text-white/90 flex items-center justify-center transition-colors shrink-0"
            >
              {videoPaused ? (
                <Play className="w-4 h-4 translate-x-[1px]" />
              ) : (
                <Pause className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Bottom Editorial Statement */}
        <div className="relative z-10 max-w-lg space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-blue-200 tracking-wide">
              ប្រព័ន្ធគ្រប់គ្រងធនធានមនុស្សឌីជីថលសម្រាប់សហគ្រាសទំនើប
            </p>
            <h1 className="text-3xl xl:text-4xl font-bold text-white leading-snug">
              គ្រប់គ្រងវត្តមាន KPI និងការបណ្តុះបណ្តាលក្នុងវេទិកាតែមួយ
            </h1>
            <p className="text-sm text-slate-200/90 leading-relaxed">
              ចូលប្រើប្រាស់ដោយគណនី Admin ឬគណនីបុគ្គលិកដែលបង្កើត និងគ្រប់គ្រងផ្ទាល់ដោយផ្នែក HR ពីខាងក្នុងប្រព័ន្ធ។
            </p>
          </div>

          <div className="pt-5 border-t border-white/15 grid grid-cols-3 gap-4 text-white">
            <div>
              <p className="text-xl font-bold font-mono tabular-nums">48+</p>
              <p className="text-xs text-slate-300 mt-0.5">បុគ្គលិកក្នុងប្រព័ន្ធ</p>
            </div>
            <div>
              <p className="text-xl font-bold font-mono tabular-nums">86%</p>
              <p className="text-xs text-slate-300 mt-0.5">អត្រាសម្រេច KPI</p>
            </div>
            <div>
              <p className="text-xl font-bold font-mono tabular-nums">6</p>
              <p className="text-xs text-slate-300 mt-0.5">វគ្គសិក្សា LMS</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Login Panel (No Public Self-Registration — Accounts Created Inside by Admin) */}
      <div className="relative flex-1 flex flex-col justify-center items-center p-6 sm:p-10 lg:p-14">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
          <AppearancePopover
            fontId={fontId}
            surfaceId={surfaceId}
            fontSizeId={fontSizeId}
            textColorId={textColorId}
            customTextColor={customTextColor}
            onChangeFont={onChangeFont}
            onChangeSurface={onChangeSurface}
            onChangeFontSize={onChangeFontSize}
            onChangeTextColor={onChangeTextColor}
            onChangeCustomTextColor={onChangeCustomTextColor}
            compact
          />
        </div>
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Brand Mark */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="w-11 h-11 rounded-xl bg-[#2563EB] shadow-sm flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 32 32"
                className="w-9 h-9 text-white"
                aria-hidden="true"
              >
                <text
                  x="16"
                  y="22.5"
                  textAnchor="middle"
                  fill="currentColor"
                  fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
                  fontWeight="800"
                  fontSize="19"
                  letterSpacing="-0.5"
                >
                  CS
                </text>
              </svg>
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              កម្មវិធី គ្រប់គ្រងបុគ្គលិក
            </span>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
            {/* 2-Tab Login Mode Selector */}
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('account');
                  setLocalError('');
                }}
                className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap truncate ${
                  authTab === 'account'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ចូលដោយគណនី
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('gmail');
                  setLocalError('');
                }}
                className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap truncate ${
                  authTab === 'gmail'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ចូលប្រើ Gmail
              </button>
            </div>

            {displayError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2.5 leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{displayError}</span>
              </div>
            )}

            {authTab === 'account' ? (
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {isFirstRunAdminSetup
                      ? 'កំណត់គណនី Admin លើកដំបូង'
                      : 'ចូលប្រើប្រាស់ប្រព័ន្ធ'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
                    {isFirstRunAdminSetup
                      ? 'កំណត់ Username និងពាក្យសម្ងាត់ Admin ផ្ទាល់ខ្លួនរបស់អ្នកម្តងគត់ ដើម្បីចូលគ្រប់គ្រង និងបង្កើតគណនីឱ្យបុគ្គលិកពីខាងក្នុង។'
                      : 'បញ្ចូល Username ឬ Email និង Password របស់គណនី Admin ឬគណនីបុគ្គលិកដែល Admin បានបង្កើតជូន។'}
                  </p>
                </div>

                <form onSubmit={handleAccountSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="account-username"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      {isFirstRunAdminSetup
                        ? 'ឈ្មោះគណនី Admin (Username)'
                        : 'Username ឬ Email'}
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="account-username"
                        type="text"
                        autoComplete="username"
                        value={accountUsername}
                        onChange={(e) => {
                          setAccountUsername(e.target.value);
                          setLocalError('');
                        }}
                        placeholder={
                          isFirstRunAdminSetup
                            ? 'chhengsear'
                            : 'ឧ. chhengsear ឬ username បុគ្គលិក'
                        }
                        className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="account-password"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      {isFirstRunAdminSetup
                        ? 'កំណត់ពាក្យសម្ងាត់ Admin (Password)'
                        : 'ពាក្យសម្ងាត់ (Password)'}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="account-password"
                        type={showAccountPassword ? 'text' : 'password'}
                        autoComplete={
                          isFirstRunAdminSetup ? 'new-password' : 'current-password'
                        }
                        value={accountPassword}
                        onChange={(e) => {
                          setAccountPassword(e.target.value);
                          setLocalError('');
                        }}
                        placeholder={
                          isFirstRunAdminSetup
                            ? 'បញ្ចូលពាក្យសម្ងាត់យ៉ាងតិច ៨ តួអក្សរ'
                            : 'បញ្ចូលពាក្យសម្ងាត់របស់អ្នក'
                        }
                        className="w-full pl-10 pr-11 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowAccountPassword((prev) => !prev)}
                        aria-label={
                          showAccountPassword ? 'លាក់ពាក្យសម្ងាត់' : 'បង្ហាញពាក្យសម្ងាត់'
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition-colors"
                      >
                        {showAccountPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={accountSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-blue-700 disabled:bg-blue-400 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                  >
                    <span>
                      {accountSubmitting
                        ? 'កំពុងផ្ទៀងផ្ទាត់...'
                        : isFirstRunAdminSetup
                          ? 'កំណត់គណនី Admin និងចូលប្រើប្រាស់'
                          : 'ចូលប្រើប្រាស់ប្រព័ន្ធ'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                <div className="pt-3 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-500 leading-relaxed">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    គណនីបុគ្គលិកថ្មីត្រូវបានបង្កើត និងកំណត់សិទ្ធិដោយ Admin ពីខាងក្នុងប្រព័ន្ធប៉ុណ្ណោះ។
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    ចូលប្រើប្រាស់ដោយប្រើ Gmail
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1.5 leading-relaxed">
                    សម្រាប់គណនី Admin ឬគណនី Gmail របស់បុគ្គលិកដែលត្រូវបានបង្កើត និងអនុញ្ញាតដោយ Admin ពីខាងក្នុងប្រព័ន្ធរួចរាល់។
                  </p>
                </div>

                <button
                  type="button"
                  disabled={authLoading}
                  onClick={onGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-3 px-5 py-3.5 text-sm font-semibold rounded-xl transition-colors bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                >
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span>
                    {authLoading
                      ? 'កំពុងភ្ជាប់ជាមួយ Google...'
                      : 'ចូលប្រើប្រាស់ដោយប្រើ Google / Gmail'}
                  </span>
                </button>

                <div className="pt-3 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-500 leading-relaxed">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    ប្រសិនបើអ្នកមិនទាន់មានគណនី សូមទាក់ទងអ្នកគ្រប់គ្រងប្រព័ន្ធ (Admin) ដើម្បីបង្កើតគណនីឱ្យអ្នកជាមុនសិន។
                  </span>
                </div>
              </div>
            )}
          </div>

          <p className="text-center text-xs text-slate-400">
            © 2026 កម្មវិធី គ្រប់គ្រងបុគ្គលិក · ប្រព័ន្ធគ្រប់គ្រងធនធានមនុស្សឌីជីថល
          </p>
        </div>
      </div>
    </div>
  );
};
