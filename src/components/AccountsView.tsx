import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  UserPlus,
  Search,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  Copy,
  Check,
  ShieldCheck,
  UserCheck,
  UserX,
  Trash2,
  X,
  AlertCircle,
  RefreshCw,
  Wand2,
  Users,
  CheckCircle2,
  Camera,
  Upload,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import { Department, ManagedEmployeeAccount, StaffMember } from '../types/hr';
import { DEPARTMENTS } from '../data/mockData';
import { processAvatarImageFile } from '../utils/avatar';

interface AccountsViewProps {
  adminSessionToken: string | null;
  staffList: StaffMember[];
  onAccountCreated: (account: ManagedEmployeeAccount) => void;
  onAdminUnlocked: (token: string) => void;
  onAdminTokenExpired: () => void;
  onNotify?: (message: string) => void;
  openCreateModalSignal?: number;
  searchQuery: string;
}

interface AdminStatusResponse {
  configured: boolean;
  mode: 'env' | 'claimed' | 'unclaimed';
  usernameHint?: string;
}

interface NewlyCreatedCredentials {
  name: string;
  username: string;
  password: string;
  department: Department;
}

function generateSecurePassword(length = 10): string {
  const charset = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789@#$';
  const randomBytes = new Uint32Array(length);
  window.crypto.getRandomValues(randomBytes);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += charset[randomBytes[i] % charset.length];
  }
  return out;
}

function suggestUsernameFromStaff(member: StaffMember): string {
  const emailPrefix = member.email?.split('@')[0] || '';
  const source = emailPrefix || member.latinName || member.employeeCode;
  const cleaned = source
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 32);
  return cleaned.length >= 3 ? cleaned : `staff.${member.employeeCode.toLowerCase()}`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const AccountsView: React.FC<AccountsViewProps> = ({
  adminSessionToken,
  staffList,
  onAccountCreated,
  onAdminUnlocked,
  onAdminTokenExpired,
  onNotify,
  openCreateModalSignal = 0,
  searchQuery,
}) => {
  const [accounts, setAccounts] = useState<ManagedEmployeeAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filter state
  const [localSearch, setLocalSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');

  // Create Account Modal state
  const avatarFileInputRef = useRef<HTMLInputElement>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState<Department>('ផ្នែកធនធានមនុស្ស');
  const [role, setRole] = useState('បុគ្គលិក');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [showPassword, setShowPassword] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // One-time confirmation card with copyable credentials
  const [recentCredentials, setRecentCredentials] =
    useState<NewlyCreatedCredentials | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Action states per row
  const [busyAccountId, setBusyAccountId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Inline Admin Unlock state (used if Admin logged in via Google without server Admin token)
  const [adminStatus, setAdminStatus] = useState<AdminStatusResponse | null>(null);
  const [unlockUsername, setUnlockUsername] = useState('chhengsear');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [showUnlockPassword, setShowUnlockPassword] = useState(false);
  const [unlockSubmitting, setUnlockSubmitting] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  const fetchAccounts = useCallback(async () => {
    if (!adminSessionToken) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetch('/api/accounts', {
        headers: { Authorization: `Bearer ${adminSessionToken}` },
      });
      if (response.status === 401) {
        onAdminTokenExpired();
        return;
      }
      const data = (await response.json()) as {
        accounts?: ManagedEmployeeAccount[];
        error?: string;
      };
      if (!response.ok) {
        setErrorMessage(data.error || 'មិនអាចទាញយកបញ្ជីគណនីបុគ្គលិកបានទេ។');
        return;
      }
      setAccounts(data.accounts || []);
    } catch {
      setErrorMessage('មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមព្យាយាមម្តងទៀត។');
    } finally {
      setLoading(false);
    }
  }, [adminSessionToken, onAdminTokenExpired]);

  useEffect(() => {
    if (adminSessionToken) {
      void fetchAccounts();
    } else {
      let active = true;
      fetch('/api/admin/status')
        .then((res) => (res.ok ? res.json() : null))
        .then((data: AdminStatusResponse | null) => {
          if (!active || !data) return;
          setAdminStatus(data);
          if (data.usernameHint) {
            setUnlockUsername(data.usernameHint);
          }
        })
        .catch(() => {
          // Ignore status probe error
        });
      return () => {
        active = false;
      };
    }
  }, [adminSessionToken, fetchAccounts]);

  useEffect(() => {
    if (openCreateModalSignal > 0 && adminSessionToken) {
      setModalOpen(true);
    }
  }, [openCreateModalSignal, adminSessionToken]);

  const handleUnlockAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError('');

    const trimmed = unlockUsername.trim();
    if (!trimmed || !unlockPassword) {
      setUnlockError('សូមបញ្ចូល Username និង Password របស់គណនី Admin។');
      return;
    }

    const isSetup = adminStatus !== null && !adminStatus.configured;
    if (isSetup && unlockPassword.length < 8) {
      setUnlockError('ពាក្យសម្ងាត់ Admin ត្រូវមានយ៉ាងតិច ៨ តួអក្សរ។');
      return;
    }

    setUnlockSubmitting(true);
    try {
      const endpoint = isSetup ? '/api/admin/setup' : '/api/admin/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: trimmed,
          password: unlockPassword,
        }),
      });
      const data = (await response.json()) as {
        token?: string;
        accountType?: 'admin' | 'employee';
        error?: string;
      };
      if (!response.ok || !data.token || data.accountType !== 'admin') {
        setUnlockError(
          data.error || 'តម្រូវឱ្យប្រើគណនី Admin ត្រឹមត្រូវ ដើម្បីបើកសិទ្ធិគ្រប់គ្រងគណនីបុគ្គលិក។'
        );
        return;
      }
      setUnlockPassword('');
      onAdminUnlocked(data.token);
    } catch {
      setUnlockError('មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេផ្ទៀងផ្ទាត់បានទេ។');
    } finally {
      setUnlockSubmitting(false);
    }
  };

  const resetModalForm = () => {
    setSelectedStaffId('');
    setName('');
    setDepartment('ផ្នែកធនធានមនុស្ស');
    setRole('បុគ្គលិក');
    setEmail('');
    setPhone('');
    setUsername('');
    setPassword('');
    setAvatarUrl(undefined);
    setShowPassword(true);
    setFormError('');
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    try {
      const compressed = await processAvatarImageFile(file);
      setAvatarUrl(compressed);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'មិនអាចអានរូបភាព Profile បានទេ។');
    }
  };

  const handleSelectExistingStaff = (staffId: string) => {
    setSelectedStaffId(staffId);
    setFormError('');
    if (!staffId) return;
    const found = staffList.find((s) => s.id === staffId);
    if (!found) return;
    setName(found.name);
    setDepartment(found.department);
    setRole(found.role);
    setEmail(found.email);
    setPhone(found.phone);
    setAvatarUrl(found.avatarUrl);
    setUsername(suggestUsernameFromStaff(found));
    if (!password) {
      setPassword(generateSecurePassword(10));
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminSessionToken) return;
    setFormError('');

    const trimmedName = name.trim();
    const trimmedUser = username.trim().toLowerCase();

    if (!trimmedName) {
      setFormError('សូមបញ្ចូលឈ្មោះបុគ្គលិក។');
      return;
    }
    if (!/^[a-zA-Z0-9._-]{3,50}$/.test(trimmedUser)) {
      setFormError('Username ត្រូវមាន ៣ ដល់ ៥០ តួអក្សរ (អក្សរឡាតាំង លេខ . _ -)។');
      return;
    }
    if (password.length < 6) {
      setFormError('ពាក្យសម្ងាត់សម្រាប់បុគ្គលិកត្រូវមានយ៉ាងតិច ៦ តួអក្សរ។');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSessionToken}`,
        },
        body: JSON.stringify({
          name: trimmedName,
          department,
          role: role.trim() || 'បុគ្គលិក',
          email: email.trim(),
          phone: phone.trim(),
          username: trimmedUser,
          password,
          avatarUrl,
        }),
      });

      if (response.status === 401) {
        onAdminTokenExpired();
        setModalOpen(false);
        return;
      }

      const data = (await response.json()) as {
        account?: ManagedEmployeeAccount;
        error?: string;
      };

      if (!response.ok || !data.account) {
        setFormError(data.error || 'មិនអាចបង្កើតគណនីបុគ្គលិកបានទេ។');
        return;
      }

      setAccounts((prev) => [data.account!, ...prev]);
      setRecentCredentials({
        name: data.account.name,
        username: data.account.username,
        password,
        department: data.account.department,
      });
      setCopiedCreds(false);
      onAccountCreated(data.account);
      setModalOpen(false);
      resetModalForm();
    } catch {
      setFormError('មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមព្យាយាមម្តងទៀត។');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (account: ManagedEmployeeAccount) => {
    if (!adminSessionToken) return;
    const nextStatus = account.status === 'active' ? 'disabled' : 'active';
    setBusyAccountId(account.id);
    setErrorMessage(null);
    try {
      const response = await fetch(`/api/accounts/${encodeURIComponent(account.id)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSessionToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (response.status === 401) {
        onAdminTokenExpired();
        return;
      }
      const data = (await response.json()) as {
        account?: ManagedEmployeeAccount;
        error?: string;
      };
      if (!response.ok || !data.account) {
        setErrorMessage(data.error || 'មិនអាចប្តូរស្ថានភាពគណនីបានទេ។');
        return;
      }
      setAccounts((prev) =>
        prev.map((item) => (item.id === account.id ? data.account! : item))
      );
    } catch {
      setErrorMessage('មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។');
    } finally {
      setBusyAccountId(null);
    }
  };

  const handleDeleteAccount = async (id: string) => {
    if (!adminSessionToken) return;
    setBusyAccountId(id);
    setErrorMessage(null);
    try {
      const response = await fetch(`/api/accounts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminSessionToken}` },
      });
      if (response.status === 401) {
        onAdminTokenExpired();
        return;
      }
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setErrorMessage(data.error || 'មិនអាចលុបគណនីនេះបានទេ។');
        return;
      }
      setAccounts((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
    } catch {
      setErrorMessage('មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។');
    } finally {
      setBusyAccountId(null);
    }
  };

  const handleCopyCredentials = async () => {
    if (!recentCredentials) return;
    const text = `${recentCredentials.username}\n${recentCredentials.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      window.setTimeout(() => setCopiedCreds(false), 2500);
    } catch {
      // Clipboard blocked in iframe fallback
    }
  };

  const handleDownloadRecentCredentials = () => {
    if (!recentCredentials) return;
    const content = [
      `Username: ${recentCredentials.username}`,
      `Password: ${recentCredentials.password}`,
    ].join('\r\n');
    triggerFileDownload(
      content,
      `${recentCredentials.username}-username-password.txt`,
      'text/plain;charset=utf-8;'
    );
    onNotify?.(`បានទាញយក Username & Password (@${recentCredentials.username}) រួចរាល់។`);
  };

  const handleDownloadSingleAccount = (acc: ManagedEmployeeAccount) => {
    const content = [
      '============================================',
      'កម្មវិធី គ្រប់គ្រងបុគ្គលិក — ព័ត៌មានគណនីបុគ្គលិក',
      '============================================',
      `ឈ្មោះបុគ្គលិក : ${acc.name}`,
      `Username     : ${acc.username}`,
      `អ៊ីមែល       : ${acc.email || '—'}`,
      `លេខទូរស័ព្ទ   : ${acc.phone || '—'}`,
      `មុខតំណែង     : ${acc.role}`,
      `ផ្នែកការងារ   : ${acc.department}`,
      `ស្ថានភាពគណនី : ${acc.status === 'active' ? 'សកម្ម' : 'បានផ្អាក'}`,
      `ថ្ងៃបង្កើត    : ${acc.createdAt}`,
      `តំណចូលប្រើ   : ${window.location.origin}`,
      '============================================',
      'សម្គាល់៖ ពាក្យសម្ងាត់ត្រូវបានអ៊ិនគ្រីបដោយសុវត្ថិភាពលើ Server។',
    ].join('\r\n');
    triggerFileDownload(
      '\uFEFF' + content,
      `account-${acc.username}.txt`,
      'text/plain;charset=utf-8;'
    );
    onNotify?.(`បានទាញយកព័ត៌មានគណនី @${acc.username} រួចរាល់។`);
  };

  const handleExportAccountsCsv = (list: ManagedEmployeeAccount[]) => {
    if (list.length === 0) return;
    const lines: string[] = [];
    lines.push(
      ['បញ្ជីគណនីបុគ្គលិក — កម្មវិធី គ្រប់គ្រងបុគ្គលិក'].map(escapeCsvCell).join(',')
    );
    lines.push(
      [
        `កាលបរិច្ឆេទទាញយក: ${new Date().toLocaleDateString('en-GB')}`,
        `ផ្នែក: ${deptFilter === 'ALL' ? 'គ្រប់ផ្នែកទាំងអស់' : deptFilter}`,
        `ចំនួនសរុប: ${list.length} គណនី`,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    lines.push('');
    lines.push(
      [
        'ល.រ',
        'ឈ្មោះបុគ្គលិក',
        'Username',
        'អ៊ីមែល',
        'លេខទូរស័ព្ទ',
        'មុខតំណែង',
        'ផ្នែកការងារ',
        'ស្ថានភាពគណនី',
        'ថ្ងៃបង្កើត',
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    list.forEach((acc, idx) => {
      lines.push(
        [
          idx + 1,
          acc.name,
          acc.username,
          acc.email || '',
          acc.phone || '',
          acc.role,
          acc.department,
          acc.status === 'active' ? 'សកម្ម' : 'បានផ្អាក',
          acc.createdAt,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });

    triggerFileDownload(
      '\uFEFF' + lines.join('\r\n'),
      `employee-accounts-${new Date().toISOString().slice(0, 10)}.csv`,
      'text/csv;charset=utf-8;'
    );
    onNotify?.(`បានទាញយកបញ្ជីគណនីបុគ្គលិកចំនួន ${list.length} គណនី (Excel / CSV) ដោយជោគជ័យ។`);
  };

  // Inline Admin Unlock screen if Admin signed in via Google without server Admin token
  if (!adminSessionToken) {
    const isSetup = adminStatus !== null && !adminStatus.configured;
    return (
      <div className="max-w-lg mx-auto">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#2563EB]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {isSetup
                  ? 'កំណត់ពាក្យសម្ងាត់ Admin ដើម្បីបង្កើតគណនីបុគ្គលិក'
                  : 'ផ្ទៀងផ្ទាត់សិទ្ធិ Admin លើ Server'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
                {isSetup
                  ? 'សូមកំណត់ពាក្យសម្ងាត់គណនី Admin លើកដំបូង ដើម្បីអាចបង្កើត និងគ្រប់គ្រងគណនីបុគ្គលិកដោយសុវត្ថិភាព។'
                  : 'បញ្ចូល Username និង Password របស់គណនី Admin ដើម្បីបើកសិទ្ធិបង្កើត និងគ្រប់គ្រងគណនីបុគ្គលិក។'}
              </p>
            </div>
          </div>

          {unlockError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{unlockError}</span>
            </div>
          )}

          <form onSubmit={handleUnlockAdmin} className="space-y-4">
            <div>
              <label
                htmlFor="unlock-admin-user"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                ឈ្មោះគណនី Admin (Username)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="unlock-admin-user"
                  type="text"
                  value={unlockUsername}
                  onChange={(e) => setUnlockUsername(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="unlock-admin-pass"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {isSetup ? 'កំណត់ពាក្យសម្ងាត់ Admin' : 'ពាក្យសម្ងាត់ Admin'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="unlock-admin-pass"
                  type={showUnlockPassword ? 'text' : 'password'}
                  value={unlockPassword}
                  onChange={(e) => setUnlockPassword(e.target.value)}
                  placeholder={isSetup ? 'យ៉ាងតិច ៨ តួអក្សរ' : 'បញ្ចូលពាក្យសម្ងាត់ Admin'}
                  className="w-full pl-10 pr-11 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowUnlockPassword((prev) => !prev)}
                  aria-label={showUnlockPassword ? 'លាក់ពាក្យសម្ងាត់' : 'បង្ហាញពាក្យសម្ងាត់'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  {showUnlockPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={unlockSubmitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#2563EB] hover:bg-blue-700 disabled:bg-blue-400 rounded-xl transition-colors whitespace-nowrap"
            >
              {unlockSubmitting
                ? 'កំពុងផ្ទៀងផ្ទាត់...'
                : isSetup
                  ? 'កំណត់ និងបើកសិទ្ធិគ្រប់គ្រងគណនី'
                  : 'ផ្ទៀងផ្ទាត់សិទ្ធិ Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const effectiveSearch = (localSearch || searchQuery).trim().toLowerCase();
  const filteredAccounts = accounts.filter((acc) => {
    const matchesDept = deptFilter === 'ALL' || acc.department === deptFilter;
    const matchesSearch =
      !effectiveSearch ||
      acc.name.toLowerCase().includes(effectiveSearch) ||
      acc.username.toLowerCase().includes(effectiveSearch) ||
      acc.email.toLowerCase().includes(effectiveSearch) ||
      acc.role.toLowerCase().includes(effectiveSearch) ||
      acc.department.toLowerCase().includes(effectiveSearch);
    return matchesDept && matchesSearch;
  });

  const activeCount = accounts.filter((a) => a.status === 'active').length;
  const disabledCount = accounts.length - activeCount;

  return (
    <div className="space-y-6">
      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">គណនីបុគ្គលិកសរុប</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {accounts.length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">គណនីកំពុងសកម្ម</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
              {activeCount}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">គណនីបានផ្អាក</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">
              {disabledCount}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <UserX className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* One-time Created Credentials Banner */}
      {recentCredentials && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-emerald-950">
                  បានបង្កើតគណនីសម្រាប់ {recentCredentials.name} ដោយជោគជ័យ!
                </h3>
                <p className="text-xs text-emerald-800 mt-0.5">
                  សូមចម្លង Username និង Password ខាងក្រោមផ្ញើជូនបុគ្គលិក។ ពាក្យសម្ងាត់នេះនឹងបង្ហាញតែម្តងប៉ុណ្ណោះដើម្បីសុវត្ថិភាព។
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRecentCredentials(null)}
              aria-label="បិទផ្ទាំងព័ត៌មាន"
              className="p-1 text-emerald-700 hover:text-emerald-950 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-white border border-emerald-200/80 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
              <div>
                <span className="text-slate-500">Username: </span>
                <span className="font-mono font-semibold text-slate-900 select-all">
                  {recentCredentials.username}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Password: </span>
                <span className="font-mono font-semibold text-slate-900 select-all">
                  {recentCredentials.password}
                </span>
              </div>
              <div>
                <span className="text-slate-500">ផ្នែក: </span>
                <span className="font-medium text-slate-800">
                  {recentCredentials.department}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyCredentials}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {copiedCreds ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>បានចម្លងរួចរាល់</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>ចម្លងព័ត៌មានចូលប្រើ</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadRecentCredentials}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>ទាញយកគណនី (.txt)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toolbar & Account List Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="ស្វែងរកតាមឈ្មោះ Username ឬអ៊ីមែល..."
                className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
              />
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="ច្រោះតាមផ្នែក"
              className="px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
            >
              <option value="ALL">គ្រប់ផ្នែកទាំងអស់</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchAccounts()}
              disabled={loading}
              title="ផ្ទុកបញ្ជីឡើងវិញ"
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              disabled={filteredAccounts.length === 0}
              onClick={() => handleExportAccountsCsv(filteredAccounts)}
              title="ទាញយកបញ្ជីគណនីបុគ្គលិកជា Excel (CSV)"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-45 disabled:hover:bg-emerald-50 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span>ទាញយកគណនី ({filteredAccounts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                resetModalForm();
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>បង្កើតគណនីបុគ្គលិកថ្មី</span>
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="mx-5 mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {loading && accounts.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            កំពុងទាញយកបញ្ជីគណនីបុគ្គលិក...
          </div>
        ) : filteredAccounts.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <KeyRound className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-800">
                {accounts.length === 0
                  ? 'មិនទាន់មានគណនីបុគ្គលិកដែលបានបង្កើតនៅឡើយទេ'
                  : 'រកមិនឃើញគណនីដែលត្រូវនឹងការស្វែងរកទេ'}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {accounts.length === 0
                  ? 'ចុចប៊ូតុង «បង្កើតគណនីបុគ្គលិកថ្មី» ដើម្បីកំណត់ Username និងពាក្យសម្ងាត់ឱ្យបុគ្គលិកអាចចូលប្រើប្រាស់ប្រព័ន្ធបានភ្លាមៗ។'
                  : 'សូមសាកល្បងប្តូរពាក្យស្វែងរក ឬជ្រើសរើសផ្នែកផ្សេង។'}
              </p>
            </div>
            {accounts.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  resetModalForm();
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                <span>បង្កើតគណនីដំបូង</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">បុគ្គលិក</th>
                  <th className="py-3 px-4">Username / អ៊ីមែល</th>
                  <th className="py-3 px-4">ផ្នែកការងារ</th>
                  <th className="py-3 px-4">ថ្ងៃបង្កើត</th>
                  <th className="py-3 px-4">ស្ថានភាព</th>
                  <th className="py-3 px-5 text-right">សកម្មភាព</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredAccounts.map((acc) => {
                  const isBusy = busyAccountId === acc.id;
                  const isConfirmingDelete = confirmDeleteId === acc.id;
                  return (
                    <tr
                      key={acc.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          {acc.avatarUrl ? (
                            <img
                              src={acc.avatarUrl}
                              alt={acc.name}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 rounded-full object-cover ring-2 ring-indigo-500/75 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-blue-50 text-[#2563EB] border-2 border-blue-200/80 text-xs font-semibold flex items-center justify-center shrink-0">
                              {Array.from(acc.name.trim()).slice(0, 2).join('') || 'HR'}
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-slate-900">{acc.name}</p>
                            <p className="text-xs text-slate-500 mt-0.5">{acc.role}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-mono text-xs font-semibold text-slate-800">
                          @{acc.username}
                        </p>
                        <p className="font-mono text-xs text-slate-500 mt-0.5">
                          {acc.email}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700">
                        {acc.department}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-500">
                        {acc.createdAt}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium whitespace-nowrap ${
                            acc.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                              : 'bg-rose-50 text-rose-700 border border-rose-200/70'
                          }`}
                        >
                          {acc.status === 'active' ? 'សកម្ម' : 'បានផ្អាក'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteAccount(acc.id)}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md whitespace-nowrap"
                            >
                              បញ្ជាក់លុប
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md whitespace-nowrap"
                            >
                              បោះបង់
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDownloadSingleAccount(acc)}
                              title={`ទាញយកព័ត៌មានគណនី ${acc.name}`}
                              aria-label={`ទាញយកព័ត៌មានគណនី ${acc.name}`}
                              className="p-1.5 text-slate-500 hover:text-[#2563EB] hover:bg-blue-50 rounded-lg transition-colors"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleStatus(acc)}
                              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                                acc.status === 'active'
                                  ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                                  : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {acc.status === 'active' ? 'ផ្អាកគណនី' : 'បើកដំណើរការ'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(acc.id)}
                              aria-label={`លុបគណនី ${acc.name}`}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Employee Account Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-emp-account-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden my-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="create-emp-account-title"
                  className="text-base font-bold text-slate-900"
                >
                  បង្កើតគណនីចូលប្រើប្រាស់សម្រាប់បុគ្គលិក
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  បុគ្គលិកអាចប្រើ Username និងពាក្យសម្ងាត់នេះដើម្បីចូល កម្មវិធី គ្រប់គ្រងបុគ្គលិក ភ្លាមៗ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="បិទផ្ទាំង"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Profile Photo Picker */}
              <div className="flex items-center gap-3.5 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="រូប Profile បុគ្គលិក"
                    className="w-12 h-12 rounded-full object-cover ring-2 ring-indigo-500/75 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-white border border-dashed border-slate-300 text-slate-400 flex items-center justify-center shrink-0">
                    <Camera className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-semibold text-slate-800">
                    រូបភាព Profile បុគ្គលិក (ជម្រើស)
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={avatarFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAvatarFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => avatarFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#2563EB] bg-white hover:bg-blue-50 border border-blue-200 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{avatarUrl ? 'ប្តូររូបភាព' : 'ជ្រើសរើសរូបភាព'}</span>
                    </button>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl(undefined)}
                        className="px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        លុបរូប
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Quick-fill from existing staff directory */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <label
                  htmlFor="pick-existing-staff"
                  className="block text-xs font-medium text-slate-700"
                >
                  ជ្រើសរើសពីបញ្ជីបុគ្គលិកដែលមានស្រាប់ (ជម្រើស)
                </label>
                <select
                  id="pick-existing-staff"
                  value={selectedStaffId}
                  onChange={(e) => handleSelectExistingStaff(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                >
                  <option value="">-- ឬវាយបញ្ចូលបុគ្គលិកថ្មីដោយផ្ទាល់ --</option>
                  {staffList.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name} · {member.department} ({member.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="emp-name"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    ឈ្មោះបុគ្គលិក <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="emp-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="ឧ. សុខ វិបុល"
                    maxLength={100}
                    required
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="emp-dept"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    ផ្នែកការងារ <span className="text-rose-600">*</span>
                  </label>
                  <select
                    id="emp-dept"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value as Department)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="emp-role"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    មុខតំណែង
                  </label>
                  <input
                    id="emp-role"
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="ឧ. មន្ត្រីធនធានមនុស្ស"
                    maxLength={100}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="emp-phone"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    លេខទូរស័ព្ទ
                  </label>
                  <input
                    id="emp-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="012 345 678"
                    maxLength={40}
                    className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="emp-email"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  អ៊ីមែល / Gmail បុគ្គលិក (ជម្រើស)
                </label>
                <input
                  id="emp-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ឧ. employee@gmail.com"
                  maxLength={160}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  បើបញ្ចូល Gmail របស់បុគ្គលិក បុគ្គលិកអាចចូលប្រើបានទាំង Username/Password និងតាមប៊ូតុង «ចូលប្រើ Gmail»។
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-3.5">
                <div>
                  <label
                    htmlFor="emp-username"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Username សម្រាប់ចូលប្រើប្រាស់ <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="emp-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="ឧ. vibol.sok"
                      maxLength={50}
                      required
                      className="w-full pl-9 pr-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="emp-password"
                      className="block text-xs font-medium text-slate-700"
                    >
                      ពាក្យសម្ងាត់ (Password) <span className="text-rose-600">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setPassword(generateSecurePassword(10));
                        setShowPassword(true);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-blue-700 whitespace-nowrap"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>បង្កើតស្វ័យប្រវត្តិ</span>
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="emp-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="យ៉ាងតិច ៦ តួអក្សរ"
                      minLength={6}
                      maxLength={128}
                      required
                      className="w-full pl-9 pr-10 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'លាក់ពាក្យសម្ងាត់' : 'បង្ហាញពាក្យសម្ងាត់'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs sm:text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  បោះបង់
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-blue-700 disabled:bg-blue-400 rounded-lg transition-colors whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>{submitting ? 'កំពុងបង្កើត...' : 'បង្កើតគណនីបុគ្គលិក'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
