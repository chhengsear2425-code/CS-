import React, { useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  LayoutDashboard,
  Clock,
  Target,
  GraduationCap,
  Award,
  Send,
  Users,
  UserCog,
  Search,
  Bell,
  Menu,
  X,
  CheckCircle2,
  LogOut,
  Loader2,
  FileBarChart2,
  FolderUp,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import {
  appendCompletedCourseToUser,
  checkIsAdmin,
  computeInitials,
  createKpiGoalDoc,
  createLeaveRequestDoc,
  createStaffByAdmin,
  createUserAccountAtomically,
  fetchUserProfile,
  loadWorkspaceData,
  reviewLeaveRequestDoc,
  saveAttendanceCheckIn,
  saveAttendanceCheckOut,
  saveLmsProgressDoc,
  updateKpiProgressDoc,
  updateUserAvatarUrl,
  updateUserProfileDoc,
} from './services/hrFirestore';
import {
  ActivityItem,
  AttendanceRecord,
  CertificateRecord,
  Department,
  EmployeeDocument,
  EmployeeDocumentStatus,
  EmployeeWorkReport,
  KpiGoal,
  LeaveRequest,
  LmsCourse,
  ManagedEmployeeAccount,
  NavTab,
  StaffMember,
  WorkReportStatus,
} from './types/hr';
import {
  INITIAL_ACTIVITIES,
  INITIAL_ATTENDANCE,
  INITIAL_CERTIFICATES,
  INITIAL_EMPLOYEE_DOCUMENTS,
  INITIAL_KPI_GOALS,
  INITIAL_LEAVE_REQUESTS,
  INITIAL_LMS_COURSES,
  INITIAL_STAFF,
  INITIAL_WORK_REPORTS,
} from './data/mockData';
import { DashboardView } from './components/DashboardView';
import { AttendanceView } from './components/AttendanceView';
import { KpiView } from './components/KpiView';
import { LmsView } from './components/LmsView';
import { CertificatesView } from './components/CertificatesView';
import { WorkReportsView } from './components/WorkReportsView';
import { DocumentsView } from './components/DocumentsView';
import { StaffProfileUpdates, StaffView } from './components/StaffView';
import { AccountsView } from './components/AccountsView';
import { ReportsView } from './components/ReportsView';
import { LoginView, ServerAuthPayload } from './components/LoginView';
import {
  deleteUploadedFileBlob,
  saveUploadedFileBlob,
} from './utils/documentStorage';
import {
  AppFontId,
  AppFontSizeId,
  AppearancePopover,
  AppSurfaceId,
  AppTextColorId,
  applyAppearanceToDocument,
  getSavedCustomTextColor,
  getSavedFont,
  getSavedFontSize,
  getSavedSurface,
  getSavedTextColor,
} from './components/AppearancePopover';

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  pageTitle: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}[] = [
  {
    id: 'dashboard',
    label: 'ផ្ទាំងគ្រប់គ្រង',
    pageTitle: 'ផ្ទាំងគ្រប់គ្រងទូទៅ',
    subtitle: 'សង្ខេបទិន្នន័យធនធានមនុស្ស វត្តមាន KPI និងការបណ្តុះបណ្តាលប្រចាំថ្ងៃ',
    icon: LayoutDashboard,
  },
  {
    id: 'attendance',
    label: 'វត្តមានបុគ្គលិក',
    pageTitle: 'គ្រប់គ្រងវត្តមានបុគ្គលិក',
    subtitle: 'កត់ត្រាម៉ោងចូល-ចេញ តាមដានវត្តមានប្រចាំថ្ងៃ និងគ្រប់គ្រងសំណើសុំច្បាប់',
    icon: Clock,
  },
  {
    id: 'kpi',
    label: 'KPI & OKRs',
    pageTitle: 'ការតាមដាន KPI & OKRs',
    subtitle: 'គ្រប់គ្រងគោលដៅក្រុមហ៊ុន ផ្នែក និងវឌ្ឍនភាពការងាររបស់បុគ្គលិក',
    icon: Target,
  },
  {
    id: 'lms',
    label: 'ការបណ្តុះបណ្តាល (LMS)',
    pageTitle: 'ប្រព័ន្ធបណ្តុះបណ្តាលឌីជីថល (LMS)',
    subtitle: 'វគ្គសិក្សាអភិវឌ្ឍសមត្ថភាព តេស្តវាយតម្លៃ និងវិញ្ញាបនបត្រឌីជីថល',
    icon: GraduationCap,
  },
  {
    id: 'certificates',
    label: 'វិញ្ញាបនបត្រ',
    pageTitle: 'វិញ្ញាបនបត្រឌីជីថល (E-Certificates)',
    subtitle: 'គ្រប់គ្រង ចេញវិញ្ញាបនបត្រផ្លូវការ បោះពុម្ព PDF និងទាញយកវិញ្ញាបនបត្របុគ្គលិក',
    icon: Award,
  },
  {
    id: 'work-reports',
    label: 'សរសេររបាយការណ៍',
    pageTitle: 'កន្លែងសរសេរ និងផ្ញើរបាយការណ៍ការងារ',
    subtitle: 'បុគ្គលិកសរសេររបាយការណ៍ប្រចាំថ្ងៃ សប្តាហ៍ ខែ ឬអាប់ឡូតឯកសារជូនផ្នែក HR និងថ្នាក់លើពិនិត្យ',
    icon: Send,
  },
  {
    id: 'staff',
    label: 'ប្រវត្តិរូបបុគ្គលិក',
    pageTitle: 'បញ្ជីប្រវត្តិរូបបុគ្គលិក',
    subtitle: 'ស្វែងរកព័ត៌មានបុគ្គលិក កិច្ចសន្យាការងារ និងប្រវត្តិសមិទ្ធផល',
    icon: Users,
  },
  {
    id: 'reports',
    label: 'របាយការណ៍សរុប',
    pageTitle: 'របាយការណ៍សរុបធនធានមនុស្ស',
    subtitle: 'សង្ខេបទិន្នន័យបុគ្គលិក វត្តមាន សំណើសុំច្បាប់ KPI និង LMS ព្រមទាំងទាញយក Excel / PDF',
    icon: FileBarChart2,
  },
  {
    id: 'accounts',
    label: 'បង្កើតគណនីបុគ្គលិក',
    pageTitle: 'បង្កើត និងគ្រប់គ្រងគណនីបុគ្គលិក',
    subtitle: 'បង្កើត Username, Password និងកំណត់សិទ្ធិចូលប្រើប្រាស់សម្រាប់បុគ្គលិក',
    icon: UserCog,
    adminOnly: true,
  },
];

const AVATAR_TONES = [
  'bg-blue-50 text-blue-700 border-blue-200',
  'bg-emerald-50 text-emerald-700 border-emerald-200',
  'bg-indigo-50 text-indigo-700 border-indigo-200',
  'bg-amber-50 text-amber-700 border-amber-200',
  'bg-sky-50 text-sky-700 border-sky-200',
];

const RESTRICTED_STAFF_REPORTS_DEPARTMENTS: ReadonlySet<Department> = new Set([
  'ផ្នែកលក់',
  'ផ្នែកគណនេយ្យ',
]);

const CUSTOM_CERTIFICATES_STORAGE_KEY = 'hrc_custom_certificates_v1';
const WORK_REPORTS_STORAGE_KEY = 'hrc_work_reports_v1';
const EMPLOYEE_DOCUMENTS_STORAGE_KEY = 'hrc_employee_documents_v1';
const SIDEBAR_OPEN_STORAGE_KEY = 'hr_sidebar_open';

function loadSavedSidebarOpen(): boolean {
  try {
    const raw = window.localStorage.getItem(SIDEBAR_OPEN_STORAGE_KEY);
    if (raw === 'false') return false;
  } catch {
    // Ignore storage read errors
  }
  return true;
}

function loadSavedCustomCertificates(): CertificateRecord[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_CERTIFICATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CertificateRecord[]) : [];
  } catch {
    return [];
  }
}

function saveCustomCertificates(list: CertificateRecord[]): void {
  try {
    const customOnly = list.filter((c) => c.id.startsWith('cert-custom-'));
    window.localStorage.setItem(CUSTOM_CERTIFICATES_STORAGE_KEY, JSON.stringify(customOnly));
  } catch {
    // Ignore storage quota errors
  }
}

function loadSavedWorkReports(): EmployeeWorkReport[] {
  try {
    const raw = window.localStorage.getItem(WORK_REPORTS_STORAGE_KEY);
    if (!raw) return INITIAL_WORK_REPORTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as EmployeeWorkReport[];
    }
  } catch {
    // Ignore storage read errors
  }
  return INITIAL_WORK_REPORTS;
}

function saveWorkReports(list: EmployeeWorkReport[]): void {
  try {
    window.localStorage.setItem(WORK_REPORTS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

function loadSavedEmployeeDocuments(): EmployeeDocument[] {
  try {
    const raw = window.localStorage.getItem(EMPLOYEE_DOCUMENTS_STORAGE_KEY);
    if (!raw) return INITIAL_EMPLOYEE_DOCUMENTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as EmployeeDocument[];
    }
  } catch {
    // Ignore storage read errors
  }
  return INITIAL_EMPLOYEE_DOCUMENTS;
}

function saveEmployeeDocuments(list: EmployeeDocument[]): void {
  try {
    window.localStorage.setItem(EMPLOYEE_DOCUMENTS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

function mergeById<T extends { id: string }>(primary: T[], fallback: T[]): T[] {
  const seen = new Set(primary.map((item) => item.id));
  return [...primary, ...fallback.filter((item) => !seen.has(item.id))];
}

export default function App() {
  // Firebase Authentication & Server Session Gate (tokens held strictly in React memory)
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [serverSessionToken, setServerSessionToken] = useState<string | null>(null);
  const [adminApiToken, setAdminApiToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<StaffMember | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Navigation & UI state
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [workReportsSubTab, setWorkReportsSubTab] = useState<'reports' | 'documents'>('reports');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => loadSavedSidebarOpen());
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [fontId, setFontId] = useState<AppFontId>(() => getSavedFont());
  const [surfaceId, setSurfaceId] = useState<AppSurfaceId>(() => getSavedSurface());
  const [fontSizeId, setFontSizeId] = useState<AppFontSizeId>(() => getSavedFontSize());
  const [textColorId, setTextColorId] = useState<AppTextColorId>(() => getSavedTextColor());
  const [customTextColor, setCustomTextColor] = useState<string>(() =>
    getSavedCustomTextColor()
  );

  const navIndicatorRef = useRef<HTMLDivElement>(null);
  const navButtonRefs = useRef<Partial<Record<NavTab, HTMLButtonElement | null>>>({});

  useEffect(() => {
    applyAppearanceToDocument(fontId, surfaceId, fontSizeId, textColorId, customTextColor);
  }, [fontId, surfaceId, fontSizeId, textColorId, customTextColor]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_OPEN_STORAGE_KEY, String(sidebarOpen));
    } catch {
      // Ignore storage write errors
    }
  }, [sidebarOpen]);

  useEffect(() => {
    const updateIndicator = () => {
      const indicator = navIndicatorRef.current;
      if (!indicator) return;
      const activeButton = navButtonRefs.current[activeTab];
      if (!activeButton) {
        indicator.style.opacity = '0';
        return;
      }
      indicator.style.setProperty('--nav-indicator-top', `${activeButton.offsetTop}px`);
      indicator.style.setProperty('--nav-indicator-height', `${activeButton.offsetHeight}px`);
      indicator.style.opacity = '1';
    };

    const rafId = window.requestAnimationFrame(updateIndicator);
    window.addEventListener('resize', updateIndicator);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateIndicator);
    };
  }, [activeTab, currentUser, isAdmin, fontId, fontSizeId, sidebarOpen, mobileMenuOpen]);

  const canViewStaffAndReports =
    isAdmin ||
    !currentUser ||
    !RESTRICTED_STAFF_REPORTS_DEPARTMENTS.has(currentUser.department);

  useEffect(() => {
    if (
      (!canViewStaffAndReports && (activeTab === 'staff' || activeTab === 'reports')) ||
      (!isAdmin && activeTab === 'accounts')
    ) {
      setActiveTab('dashboard');
    }
  }, [activeTab, canViewStaffAndReports, isAdmin]);

  // Core HR application state (Firestore-backed + Cambodian sample baseline)
  const [staff, setStaff] = useState<StaffMember[]>(INITIAL_STAFF);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(INITIAL_ATTENDANCE);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(INITIAL_LEAVE_REQUESTS);
  const [goals, setGoals] = useState<KpiGoal[]>(INITIAL_KPI_GOALS);
  const [courses, setCourses] = useState<LmsCourse[]>(INITIAL_LMS_COURSES);
  const [certificates, setCertificates] = useState<CertificateRecord[]>(() =>
    mergeById(loadSavedCustomCertificates(), INITIAL_CERTIFICATES)
  );
  const [workReports, setWorkReports] = useState<EmployeeWorkReport[]>(() =>
    loadSavedWorkReports()
  );
  const [employeeDocuments, setEmployeeDocuments] = useState<EmployeeDocument[]>(() =>
    loadSavedEmployeeDocuments()
  );
  const [activities, setActivities] = useState<ActivityItem[]>(INITIAL_ACTIVITIES);

  // Current user's interactive Check-in / Check-out state
  const presentCount = attendance.filter(
    (a) => a.status === 'មកទាន់ម៉ោង' || a.status === 'មកយឺត'
  ).length;
  const [activeAttendanceDocId, setActiveAttendanceDocId] = useState<string | null>(null);
  const [userCheckInState, setUserCheckInState] = useState<
    'not_checked_in' | 'checked_in' | 'checked_out'
  >('not_checked_in');
  const [userCheckInTime, setUserCheckInTime] = useState<string | null>(null);
  const [userCheckOutTime, setUserCheckOutTime] = useState<string | null>(null);

  // Signals for quick actions that open modals in child modules
  const [leaveModalSignal, setLeaveModalSignal] = useState(0);
  const [kpiModalSignal, setKpiModalSignal] = useState(0);
  const [workReportModalSignal, setWorkReportModalSignal] = useState(0);
  const [documentModalSignal, setDocumentModalSignal] = useState(0);
  const [staffModalSignal, setStaffModalSignal] = useState(0);
  const [accountsModalSignal, setAccountsModalSignal] = useState(0);
  const [selectedStaffIdExternal, setSelectedStaffIdExternal] = useState<string | null>(null);
  const [externalCertificateId, setExternalCertificateId] = useState<string | null>(null);

  const notifRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const kpiDebounceTimers = useRef<Record<string, number>>({});

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3600);
  };

  // Subscribe to Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);

      if (!user) {
        setAuthReady(true);
        return;
      }

      try {
        const [existingProfile, adminFlag] = await Promise.all([
          fetchUserProfile(user.uid),
          checkIsAdmin(user),
        ]);

        let resolvedProfile = existingProfile;

        // If this Gmail has no Firestore profile yet, only allow bootstrapped Admin
        // OR an employee whose Gmail was explicitly created by Admin inside the system.
        if (!resolvedProfile) {
          if (adminFlag) {
            resolvedProfile = await createUserAccountAtomically({
              user,
              name: user.displayName || 'ប្រធានផ្នែក HR (Admin)',
              department: 'ផ្នែកធនធានមនុស្ស',
              role: 'អ្នកគ្រប់គ្រងប្រព័ន្ធ (Admin)',
              phone: '012 888 999',
              location: 'ការិយាល័យកណ្តាល ភ្នំពេញ',
            });
          } else {
            const idToken = await user.getIdToken();
            const verifyRes = await fetch('/api/auth/gmail-verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ idToken }),
            });
            const verifyData = (await verifyRes.json().catch(() => ({}))) as {
              authorized?: boolean;
              account?: ManagedEmployeeAccount;
              error?: string;
            };

            if (!verifyRes.ok || !verifyData.authorized || !verifyData.account) {
              await signOut(auth);
              setFirebaseUser(null);
              setCurrentUser(null);
              setIsAdmin(false);
              setAuthError(
                verifyData.error ||
                  'គណនី Gmail នេះមិនទាន់ត្រូវបានបង្កើតដោយ Admin នៅឡើយទេ។ សូមទាក់ទង Admin ដើម្បីបង្កើតគណនីឱ្យអ្នកជាមុនសិន។'
              );
              return;
            }

            resolvedProfile = await createUserAccountAtomically({
              user,
              name: verifyData.account.name,
              department: verifyData.account.department,
              role: verifyData.account.role,
              phone: verifyData.account.phone,
              location: 'ការិយាល័យកណ្តាល ភ្នំពេញ',
            });
          }
        }

        setIsAdmin(adminFlag);
        setCurrentUser(resolvedProfile);

        // Also obtain a server session token so shared work reports sync across devices
        try {
          const idToken = await user.getIdToken();
          const sessionRes = await fetch('/api/auth/firebase-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken }),
          });
          if (sessionRes.ok) {
            const sessionData = (await sessionRes.json()) as { token?: string };
            if (sessionData.token) {
              setServerSessionToken(sessionData.token);
            }
          }
        } catch {
          // Non-fatal: continue with Firebase session
        }

        const cloudData = await loadWorkspaceData(user.uid, adminFlag);
        setStaff(mergeById([resolvedProfile, ...cloudData.users], INITIAL_STAFF));
        setAttendance(mergeById(cloudData.attendance, INITIAL_ATTENDANCE));
        setLeaveRequests(mergeById(cloudData.leaveRequests, INITIAL_LEAVE_REQUESTS));
        setGoals(mergeById(cloudData.kpiGoals, INITIAL_KPI_GOALS));
        setCourses(
          INITIAL_LMS_COURSES.map((course) => {
            const saved = cloudData.lmsProgress[course.id];
            return saved
              ? {
                  ...course,
                  progress: saved.progress,
                  certified: saved.certified,
                  quizScore: saved.quizScore ?? course.quizScore,
                }
              : course;
          })
        );

        // Restore active attendance status if checked in today
        const latestOwnAtt = cloudData.attendance.find(
          (a) => a.staffId === user.uid && a.date === 'ថ្ងៃនេះ'
        );
        if (latestOwnAtt) {
          setActiveAttendanceDocId(latestOwnAtt.id);
          setUserCheckInTime(latestOwnAtt.checkIn);
          if (latestOwnAtt.checkOut && latestOwnAtt.checkOut !== '—') {
            setUserCheckOutTime(latestOwnAtt.checkOut);
            setUserCheckInState('checked_out');
          } else {
            setUserCheckOutTime(null);
            setUserCheckInState('checked_in');
          }
        } else {
          setActiveAttendanceDocId(null);
          setUserCheckInState('not_checked_in');
          setUserCheckInTime(null);
          setUserCheckOutTime(null);
        }
      } catch (err) {
        console.error('Failed to load user workspace:', err);
        setAuthError('មិនអាចទាញយកទិន្នន័យគណនីបានទេ។ សូមព្យាយាមម្តងទៀត។');
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  // Sync shared employee work reports from server when authenticated or viewing work-reports
  useEffect(() => {
    if (!serverSessionToken) return;
    let cancelled = false;
    fetch('/api/work-reports', {
      headers: { Authorization: `Bearer ${serverSessionToken}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { reports?: EmployeeWorkReport[] } | null) => {
        if (cancelled || !data || !Array.isArray(data.reports)) return;
        setWorkReports((prev) => {
          const merged = mergeById(data.reports!, prev);
          saveWorkReports(merged);
          return merged;
        });
      })
      .catch(() => {
        // Keep local cache when offline
      });
    return () => {
      cancelled = true;
    };
  }, [serverSessionToken, activeTab]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      Object.values(kpiDebounceTimers.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('អ្នកបានបិទផ្ទាំងជ្រើសរើសគណនី Google។ សូមចុចម្តងទៀតដើម្បីបន្ត។');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('កម្មវិធីរុករកបានបិទ Popup។ សូមអនុញ្ញាត Popup រួចព្យាយាមម្តងទៀត។');
      } else if (code === 'auth/unauthorized-domain') {
        const host = window.location.hostname || 'domain នេះ';
        setAuthError(
          `Domain «${host}» មិនទាន់ត្រូវបានអនុញ្ញាតក្នុង Firebase ទេ។ សូមចូល Firebase Console → Authentication → Settings → Authorized domains ហើយបន្ថែម «${host}»។`
        );
      } else {
        setAuthError('មិនអាចភ្ជាប់ជាមួយ Google បានទេ។ សូមពិនិត្យអ៊ីនធឺណិត រួចសាកល្បងម្តងទៀត។');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleServerAuthenticated = (payload: ServerAuthPayload) => {
    const isAdminLogin = payload.accountType === 'admin';
    const existingStaffMatch = staff.find(
      (s) =>
        s.email.toLowerCase() === payload.user.email.toLowerCase() ||
        s.name === payload.user.displayName
    );

    const userProfile: StaffMember = existingStaffMatch
      ? {
          ...existingStaffMatch,
          name: payload.user.displayName,
          role: payload.user.role,
          department: payload.user.department,
          email: payload.user.email,
          phone: payload.user.phone || existingStaffMatch.phone,
          avatarUrl: payload.user.avatarUrl || existingStaffMatch.avatarUrl,
        }
      : {
          id: payload.user.id,
          employeeCode: isAdminLogin
            ? 'HRC-ADM'
            : `HRC-${String(staff.length + 1).padStart(3, '0')}`,
          name: payload.user.displayName,
          latinName: payload.user.username,
          initials: computeInitials(payload.user.displayName),
          avatarUrl: payload.user.avatarUrl,
          avatarTone: isAdminLogin
            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
            : AVATAR_TONES[(staff.length + 1) % AVATAR_TONES.length],
          role: payload.user.role,
          department: payload.user.department,
          email: payload.user.email,
          phone: payload.user.phone || '012 000 000',
          status: 'កំពុងបម្រើការ',
          contractDate: new Date().toLocaleDateString('en-GB'),
          manager: isAdminLogin ? 'អគ្គនាយកប្រតិបត្តិ' : 'ប្រធានផ្នែកធនធានមនុស្ស',
          location: 'ការិយាល័យកណ្តាល ភ្នំពេញ',
          kpiScore: isAdminLogin ? 95 : 85,
          completedCourses: isAdminLogin
            ? ['ការប្រើប្រាស់ប្រព័ន្ធឌីជីថលសម្រាប់ HR']
            : [],
        };

    setServerSessionToken(payload.token);
    setAdminApiToken(isAdminLogin ? payload.token : null);
    setCurrentUser(userProfile);
    setIsAdmin(isAdminLogin);
    setStaff((prev) => mergeById([userProfile], prev));
    setActiveTab('dashboard');
    setAuthError(null);
    showToast(`សូមស្វាគមន៍ ${userProfile.name} ចូលប្រើប្រាស់ប្រព័ន្ធ!`);
  };

  const handleEmployeeAccountCreated = (account: ManagedEmployeeAccount) => {
    const existingMatch = staff.find(
      (s) =>
        s.email.toLowerCase() === account.email.toLowerCase() ||
        s.name.trim() === account.name.trim()
    );

    if (existingMatch) {
      if (account.avatarUrl && existingMatch.avatarUrl !== account.avatarUrl) {
        setStaff((prev) =>
          prev.map((s) =>
            s.id === existingMatch.id ? { ...s, avatarUrl: account.avatarUrl } : s
          )
        );
      }
    } else {
      const nextNumber = staff.length + 1;
      const newMember: StaffMember = {
        id: account.id,
        employeeCode: `HRC-${String(nextNumber).padStart(3, '0')}`,
        name: account.name,
        latinName: account.username,
        initials: computeInitials(account.name),
        avatarUrl: account.avatarUrl,
        avatarTone: AVATAR_TONES[nextNumber % AVATAR_TONES.length],
        role: account.role,
        department: account.department,
        email: account.email,
        phone: account.phone,
        status: 'កំពុងបម្រើការ',
        contractDate: account.createdAt,
        manager: 'ប្រធានផ្នែកធនធានមនុស្ស',
        location: 'ការិយាល័យកណ្តាល ភ្នំពេញ',
        kpiScore: 80,
        completedCourses: [],
      };
      setStaff((prev) => [newMember, ...prev]);
    }

    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        title: `បានបង្កើតគណនីចូលប្រើប្រាស់សម្រាប់ ${account.name} (@${account.username})`,
        subtitle: `${account.department} · ${account.role}`,
        time: 'អម្បាញ់មិញ',
        category: 'staff',
        unread: true,
        targetTab: 'accounts',
      },
      ...prev,
    ]);
    showToast(`បានបង្កើតគណនី @${account.username} សម្រាប់ ${account.name} ដោយជោគជ័យ!`);
  };

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setSearchQuery('');
    setActiveAttendanceDocId(null);
    setUserCheckInState('not_checked_in');
    setUserCheckInTime(null);
    setUserCheckOutTime(null);
    setActiveTab('dashboard');

    const tokensToRevoke = Array.from(
      new Set([serverSessionToken, adminApiToken].filter((t): t is string => Boolean(t)))
    );
    setServerSessionToken(null);
    setAdminApiToken(null);

    if (tokensToRevoke.length > 0) {
      await Promise.all(
        tokensToRevoke.map((tokenToRevoke) =>
          fetch('/api/auth/logout', {
            method: 'POST',
            headers: { Authorization: `Bearer ${tokenToRevoke}` },
          }).catch(() => {
            // Ignore network errors on logout
          })
        )
      );
    }

    if (firebaseUser) {
      try {
        await signOut(auth);
      } catch (err) {
        console.error('Sign out error:', err);
      }
    }

    setCurrentUser(null);
    setIsAdmin(false);
  };

  // Loading splash while checking Firebase Auth session
  if (!authReady) {
    return (
      <div className="min-h-screen app-shell-bg flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <Loader2 className="w-7 h-7 text-[#2563EB] animate-spin" />
          <p className="text-sm font-medium">កំពុងពិនិត្យស្ថានភាពគណនី កម្មវិធី គ្រប់គ្រងបុគ្គលិក...</p>
        </div>
      </div>
    );
  }

  // Gate: Require either authenticated Firebase user with profile OR verified Server session
  if ((!firebaseUser && !serverSessionToken) || !currentUser) {
    return (
      <LoginView
        authLoading={authLoading}
        authError={authError}
        onGoogleSignIn={handleGoogleSignIn}
        onServerAuthenticated={handleServerAuthenticated}
        fontId={fontId}
        surfaceId={surfaceId}
        fontSizeId={fontSizeId}
        textColorId={textColorId}
        customTextColor={customTextColor}
        onChangeFont={setFontId}
        onChangeSurface={setSurfaceId}
        onChangeFontSize={setFontSizeId}
        onChangeTextColor={setTextColorId}
        onChangeCustomTextColor={setCustomTextColor}
      />
    );
  }

  const isOwnerRole = Boolean(
    currentUser.department === 'ផ្នែក Owner / Founder' ||
      /owner|founder|ceo|ម្ចាស់|អគ្គនាយក/i.test(currentUser.role)
  );
  const isHrRole = currentUser.department === 'ផ្នែកធនធានមនុស្ស';
  const canViewAndReviewAllSubmissions = isAdmin || isHrRole || isOwnerRole;

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.adminOnly && !isAdmin) return false;
    if (!canViewStaffAndReports && (item.id === 'staff' || item.id === 'reports')) {
      return false;
    }
    return true;
  });
  const currentNav = visibleNavItems.find((n) => n.id === activeTab) || visibleNavItems[0];
  const visibleActivities = activities.filter((act) => {
    if (!isAdmin && act.targetTab === 'accounts') return false;
    if (
      !canViewStaffAndReports &&
      (act.targetTab === 'staff' || act.targetTab === 'reports' || act.category === 'staff')
    ) {
      return false;
    }
    return true;
  });
  const unreadCount = visibleActivities.filter((a) => a.unread).length;

  const handleNavigate = (tab: NavTab) => {
    if (tab === 'accounts' && !isAdmin) return;
    if ((tab === 'staff' || tab === 'reports') && !canViewStaffAndReports) return;
    if (tab === 'documents') {
      setActiveTab('work-reports');
      setWorkReportsSubTab('documents');
      return;
    }
    setActiveTab(tab);
  };

  const pushActivity = (item: Omit<ActivityItem, 'id' | 'time'>) => {
    setActivities((prev) => [
      {
        ...item,
        id: `act-${Date.now()}`,
        time: 'អម្បាញ់មិញ',
        unread: true,
      },
      ...prev,
    ]);
  };

  const handleToggleCheckIn = async () => {
    const now = new Date();
    const hhmm = now.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    if (userCheckInState !== 'checked_in') {
      const isLate = now.getHours() > 8 || (now.getHours() === 8 && now.getMinutes() > 5);
      const status = isLate ? 'មកយឺត' : 'មកទាន់ម៉ោង';
      const draftRecord: Omit<AttendanceRecord, 'id'> = {
        staffId: currentUser.id,
        name: currentUser.name,
        department: currentUser.department,
        checkIn: hhmm,
        checkOut: '—',
        status,
        date: 'ថ្ងៃនេះ',
      };

      try {
        const docId = firebaseUser
          ? await saveAttendanceCheckIn(firebaseUser.uid, draftRecord)
          : `att-local-${Date.now()}`;
        const newRecord: AttendanceRecord = { id: docId, ...draftRecord };
        setActiveAttendanceDocId(docId);
        setAttendance((prev) => {
          const withoutCurrent = prev.filter((r) => r.staffId !== currentUser.id);
          return [newRecord, ...withoutCurrent];
        });
        setUserCheckInTime(hhmm);
        setUserCheckOutTime(null);
        setUserCheckInState('checked_in');
        pushActivity({
          title: `${currentUser.name} បានកត់ត្រាចូលធ្វើការនៅម៉ោង ${hhmm}`,
          subtitle: `${currentUser.department} · ${status}`,
          category: 'attendance',
          targetTab: 'attendance',
        });
        showToast(`បានកត់ត្រា Check-in នៅម៉ោង ${hhmm} ដោយជោគជ័យ។`);
      } catch {
        showToast('មិនអាចរក្សាទុកវត្តមានបានទេ។ សូមព្យាយាមម្តងទៀត។');
      }
    } else {
      try {
        if (firebaseUser && activeAttendanceDocId && activeAttendanceDocId.startsWith('att_')) {
          await saveAttendanceCheckOut(activeAttendanceDocId, hhmm);
        }
        setAttendance((prev) =>
          prev.map((r) =>
            r.id === activeAttendanceDocId || r.staffId === currentUser.id
              ? { ...r, checkOut: hhmm }
              : r
          )
        );
        setUserCheckOutTime(hhmm);
        setUserCheckInState('checked_out');
        pushActivity({
          title: `${currentUser.name} បានកត់ត្រាចេញពីធ្វើការនៅម៉ោង ${hhmm}`,
          subtitle: `${currentUser.department} · បញ្ចប់វេនការងារ`,
          category: 'attendance',
          targetTab: 'attendance',
        });
        showToast(`បានកត់ត្រា Check-out នៅម៉ោង ${hhmm} ដោយជោគជ័យ។`);
      } catch {
        showToast('មិនអាចរក្សាទុកម៉ោងចេញបានទេ។ សូមព្យាយាមម្តងទៀត។');
      }
    }
  };

  const handleSubmitLeave = async (
    req: Omit<LeaveRequest, 'id' | 'status' | 'submittedAt'>
  ) => {
    try {
      const docId = firebaseUser
        ? await createLeaveRequestDoc(firebaseUser.uid, req)
        : `lv-local-${Date.now()}`;
      const newReq: LeaveRequest = {
        ...req,
        id: docId,
        status: 'កំពុងរង់ចាំអនុម័ត',
        submittedAt: 'អម្បាញ់មិញ',
      };
      setLeaveRequests((prev) => [newReq, ...prev]);
      pushActivity({
        title: `${req.staffName} បានដាក់សំណើ ${req.leaveType} (${req.days} ថ្ងៃ)`,
        subtitle: `${req.department} · កំពុងរង់ចាំការអនុម័ត`,
        category: 'leave',
        targetTab: 'attendance',
      });
      showToast('សំណើសុំច្បាប់ត្រូវបានដាក់បញ្ជូនដោយជោគជ័យ។');
    } catch {
      showToast('មិនអាចបញ្ជូនសំណើសុំច្បាប់បានទេ។ សូមព្យាយាមម្តងទៀត។');
    }
  };

  const handleReviewLeave = async (id: string, decision: 'បានអនុម័ត' | 'បដិសេធ') => {
    const target = leaveRequests.find((l) => l.id === id);
    const isCloudDoc = id.startsWith('lv_') && !id.startsWith('lv-');

    if (isCloudDoc && (!firebaseUser || !isAdmin)) {
      showToast('មានតែប្រធានផ្នែក HR (Admin) ដែលចូលដោយ Gmail ប៉ុណ្ណោះដែលអាចអនុម័តសំណើលើ Cloud បាន។');
      return;
    }

    if (isCloudDoc && firebaseUser && isAdmin) {
      try {
        await reviewLeaveRequestDoc(id, decision);
      } catch {
        showToast('មិនអាចធ្វើបច្ចុប្បន្នភាពស្ថានភាពសំណើបានទេ។');
        return;
      }
    }

    setLeaveRequests((prev) =>
      prev.map((l) => (l.id === id ? { ...l, status: decision } : l))
    );
    if (target) {
      pushActivity({
        title: `សំណើសុំច្បាប់របស់ ${target.staffName} ត្រូវបាន${decision}`,
        subtitle: `${target.department} · ${target.leaveType}`,
        category: 'leave',
        targetTab: 'attendance',
      });
      showToast(`បាន${decision}សំណើសុំច្បាប់របស់ ${target.staffName}។`);
    }
  };

  const handleUpdateKpiProgress = (id: string, progress: number) => {
    setGoals((prev) =>
      prev.map((g) => (g.id === id ? { ...g, progress } : g))
    );

    // Debounce Cloud writes (>= 1s) when dragging sliders for Firestore-backed KPIs
    if (firebaseUser && id.startsWith('kpi_')) {
      if (kpiDebounceTimers.current[id]) {
        window.clearTimeout(kpiDebounceTimers.current[id]);
      }
      kpiDebounceTimers.current[id] = window.setTimeout(() => {
        void updateKpiProgressDoc(id, progress).catch(() => {
          // Silently ignore if user lacks permission on another user's KPI
        });
      }, 1000);
    }
  };

  const handleAddKpiGoal = async (goal: Omit<KpiGoal, 'id'>) => {
    try {
      const docId = firebaseUser
        ? await createKpiGoalDoc(firebaseUser.uid, goal)
        : `kpi-local-${Date.now()}`;
      const newGoal: KpiGoal = {
        ...goal,
        id: docId,
      };
      setGoals((prev) => [newGoal, ...prev]);
      pushActivity({
        title: `បន្ថែមគោលដៅថ្មី «${goal.title}»`,
        subtitle: `${goal.department} · អ្នកទទួលបន្ទុក ${goal.owner}`,
        category: 'kpi',
        targetTab: 'kpi',
      });
      showToast('បានបន្ថែមគោលដៅ KPI / OKR ថ្មីដោយជោគជ័យ។');
    } catch {
      showToast('មិនអាចរក្សាទុកគោលដៅថ្មីបានទេ។ សូមព្យាយាមម្តងទៀត។');
    }
  };

  const handleUpdateCourseProgress = async (courseId: string, progress: number) => {
    const course = courses.find((c) => c.id === courseId);
    setCourses((prev) =>
      prev.map((c) => (c.id === courseId ? { ...c, progress } : c))
    );
    if (firebaseUser && course) {
      try {
        await saveLmsProgressDoc(
          firebaseUser.uid,
          course,
          progress,
          course.certified,
          course.quizScore ?? 0
        );
      } catch {
        // Non-blocking sync error
      }
    }
  };

  const handleCompleteCourseQuiz = async (
    courseId: string,
    scorePercent: number,
    passed: boolean
  ) => {
    const course = courses.find((c) => c.id === courseId);
    const nextProgress = passed ? 100 : Math.max(course?.progress ?? 0, 80);
    const nextCertified = passed ? true : Boolean(course?.certified);

    setCourses((prev) =>
      prev.map((c) =>
        c.id === courseId
          ? {
              ...c,
              progress: nextProgress,
              certified: nextCertified,
              quizScore: scorePercent,
            }
          : c
      )
    );

    if (firebaseUser && course) {
      try {
        await saveLmsProgressDoc(
          firebaseUser.uid,
          course,
          nextProgress,
          nextCertified,
          scorePercent
        );
      } catch {
        // Non-blocking
      }
    }

    if (passed && course) {
      const updatedCompleted = currentUser.completedCourses.includes(course.title)
        ? currentUser.completedCourses
        : [...currentUser.completedCourses, course.title];

      setCurrentUser((prev) =>
        prev ? { ...prev, completedCourses: updatedCompleted } : prev
      );
      setStaff((prev) =>
        prev.map((m) =>
          m.id === currentUser.id ? { ...m, completedCourses: updatedCompleted } : m
        )
      );

      if (firebaseUser) {
        try {
          await appendCompletedCourseToUser(firebaseUser.uid, updatedCompleted);
        } catch {
          // Non-blocking
        }
      }

      pushActivity({
        title: `${currentUser.name} បានប្រឡងជាប់វគ្គ «${course.title}» (${scorePercent}%)`,
        subtitle: 'LMS · ទទួលបានវិញ្ញាបនបត្រឌីជីថល (E-Certificate)',
        category: 'lms',
        targetTab: 'certificates',
      });
      showToast(`អបអរសាទរ! អ្នកទទួលបានវិញ្ញាបនបត្រឌីជីថលសម្រាប់វគ្គ «${course.title}»។`);
    }
  };

  const handleIssueCertificate = (
    draft: Omit<CertificateRecord, 'id' | 'certificateCode'>
  ): CertificateRecord => {
    const year = new Date().getFullYear();
    const randomSuffix = String(Math.floor(1000 + Math.random() * 9000));
    const created: CertificateRecord = {
      ...draft,
      id: `cert-custom-${Date.now()}`,
      certificateCode: `CS-CERT-${year}-${randomSuffix}`,
    };

    setCertificates((prev) => {
      const next = [created, ...prev];
      saveCustomCertificates(next);
      return next;
    });

    pushActivity({
      title: `បានចេញវិញ្ញាបនបត្រ «${created.title}» ជូន ${created.recipientName}`,
      subtitle: `${created.department} · ${created.certificateCode}`,
      category: 'lms',
      targetTab: 'certificates',
    });
    showToast(`បានចេញវិញ្ញាបនបត្រជូន ${created.recipientName} ដោយជោគជ័យ។`);
    return created;
  };

  const handleDeleteCertificate = (id: string) => {
    setCertificates((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveCustomCertificates(next);
      return next;
    });
    showToast('បានលុបវិញ្ញាបនបត្រចេញពីបញ្ជីរួចរាល់។');
  };

  const handleAddStaff = async (
    member: Omit<StaffMember, 'id' | 'employeeCode' | 'initials' | 'avatarTone'>
  ) => {
    if (firebaseUser && isAdmin) {
      try {
        const created = await createStaffByAdmin(member);
        setStaff((prev) => [created, ...prev]);
        pushActivity({
          title: `បន្ថែមបុគ្គលិកថ្មី ${created.name} (${created.role})`,
          subtitle: `${created.department} · ${created.employeeCode}`,
          category: 'staff',
          targetTab: 'staff',
        });
        showToast(`បានរក្សាទុកប្រវត្តិរូប ${created.name} លើ Cloud ដោយជោគជ័យ។`);
        return;
      } catch {
        showToast('មិនអាចរក្សាទុកបុគ្គលិកថ្មីលើ Cloud បានទេ។');
        return;
      }
    }

    // Local preview addition for non-admin users
    const nextNumber = staff.length + 1;
    const code = `HRC-${String(nextNumber).padStart(3, '0')}`;
    const newMember: StaffMember = {
      ...member,
      id: `st-local-${Date.now()}`,
      employeeCode: code,
      initials: computeInitials(member.name),
      avatarTone: AVATAR_TONES[nextNumber % AVATAR_TONES.length],
    };
    setStaff((prev) => [newMember, ...prev]);
    pushActivity({
      title: `បន្ថែមបុគ្គលិកថ្មី ${member.name} (${member.role})`,
      subtitle: `${member.department} · ${code}`,
      category: 'staff',
      targetTab: 'staff',
    });
    showToast(`បានបន្ថែម ${member.name} ចូលក្នុងបញ្ជីបុគ្គលិកដោយជោគជ័យ។`);
  };

  const handleUpdateStaffAvatar = async (
    staffId: string,
    avatarUrl: string | null
  ) => {
    const nextAvatar = avatarUrl || undefined;

    // Persist to Cloud Firestore if this is a Firestore-backed profile
    const isLocalOrServerOnlyId =
      staffId.startsWith('st-') ||
      staffId.startsWith('emp_') ||
      staffId.startsWith('admin_');

    if (firebaseUser && !isLocalOrServerOnlyId && (staffId === firebaseUser.uid || isAdmin)) {
      await updateUserAvatarUrl(staffId, avatarUrl);
    } else if (serverSessionToken && staffId === currentUser.id) {
      const res = await fetch('/api/auth/me/avatar', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serverSessionToken}`,
        },
        body: JSON.stringify({ avatarUrl }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'មិនអាចរក្សាទុករូបភាព Profile បានទេ។');
      }
    } else if (adminApiToken && staffId.startsWith('emp_')) {
      const res = await fetch(`/api/accounts/${encodeURIComponent(staffId)}/avatar`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminApiToken}`,
        },
        body: JSON.stringify({ avatarUrl }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'មិនអាចរក្សាទុករូបភាព Profile បានទេ។');
      }
    }

    setStaff((prev) =>
      prev.map((m) => (m.id === staffId ? { ...m, avatarUrl: nextAvatar } : m))
    );
    if (currentUser.id === staffId) {
      setCurrentUser((prev) => (prev ? { ...prev, avatarUrl: nextAvatar } : prev));
    }

    showToast(
      avatarUrl
        ? 'បានធ្វើបច្ចុប្បន្នភាពរូបភាព Profile ដោយជោគជ័យ។'
        : 'បានលុបរូបភាព Profile រួចរាល់។'
    );
  };

  const handleUpdateStaffProfile = async (
    staffId: string,
    updates: StaffProfileUpdates
  ) => {
    const isLocalOrServerOnlyId =
      staffId.startsWith('st-') ||
      staffId.startsWith('emp_') ||
      staffId.startsWith('admin_');

    if (firebaseUser && !isLocalOrServerOnlyId && (staffId === firebaseUser.uid || isAdmin)) {
      await updateUserProfileDoc(staffId, updates, isAdmin);
    } else if (serverSessionToken && staffId === currentUser.id) {
      const res = await fetch('/api/auth/me/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serverSessionToken}`,
        },
        body: JSON.stringify({
          name: updates.name,
          role: updates.role,
          department: updates.department,
          phone: updates.phone,
          email: isAdmin ? updates.email : undefined,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'មិនអាចរក្សាទុកការកែប្រែប្រវត្តិរូបបានទេ។');
      }
    } else if (adminApiToken && staffId.startsWith('emp_')) {
      const res = await fetch(`/api/accounts/${encodeURIComponent(staffId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminApiToken}`,
        },
        body: JSON.stringify({
          name: updates.name,
          role: updates.role,
          department: updates.department,
          phone: updates.phone,
          email: updates.email,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'មិនអាចរក្សាទុកការកែប្រែប្រវត្តិរូបបានទេ។');
      }
    }

    const nextInitials = computeInitials(updates.name);
    const applyPatch = (member: StaffMember): StaffMember => ({
      ...member,
      name: updates.name,
      latinName: updates.latinName,
      initials: nextInitials,
      role: updates.role,
      phone: updates.phone,
      location: updates.location,
      ...(isAdmin
        ? {
            department: updates.department,
            email: updates.email,
            manager: updates.manager,
            contractDate: updates.contractDate,
            status: updates.status,
            kpiScore: updates.kpiScore,
          }
        : {}),
    });

    setStaff((prev) => prev.map((m) => (m.id === staffId ? applyPatch(m) : m)));
    if (currentUser.id === staffId) {
      setCurrentUser((prev) => (prev ? applyPatch(prev) : prev));
    }

    pushActivity({
      title: `បានកែសម្រួលប្រវត្តិរូបរបស់ ${updates.name}`,
      subtitle: `${updates.department} · ${updates.role}`,
      category: 'staff',
      targetTab: 'staff',
    });
    showToast(`បានធ្វើបច្ចុប្បន្នភាពប្រវត្តិរូបរបស់ ${updates.name} ដោយជោគជ័យ។`);
  };

  const handleSubmitWorkReport = async (
    draft: Omit<EmployeeWorkReport, 'id' | 'reportCode' | 'submittedAt' | 'status'>
  ): Promise<EmployeeWorkReport> => {
    if (serverSessionToken) {
      try {
        const res = await fetch('/api/work-reports', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${serverSessionToken}`,
          },
          body: JSON.stringify(draft),
        });
        const data = (await res.json().catch(() => ({}))) as {
          report?: EmployeeWorkReport;
          error?: string;
        };
        if (res.ok && data.report) {
          const created = data.report;
          setWorkReports((prev) => {
            const next = mergeById([created], prev);
            saveWorkReports(next);
            return next;
          });
          pushActivity({
            title: `${created.authorName} បានផ្ញើ${created.reportType} «${created.title}»`,
            subtitle: `${created.department} → ${created.recipientManager}`,
            category: 'kpi',
            targetTab: 'work-reports',
          });
          showToast(`បានផ្ញើរបាយការណ៍ ${created.reportCode} ជូនថ្នាក់លើដោយជោគជ័យ!`);
          return created;
        }
        if (data.error) {
          showToast(data.error);
        }
      } catch {
        // Fall back to local persistence if offline
      }
    }

    const now = new Date();
    const hhmm = now.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const year = now.getFullYear();
    const nextNum = String(workReports.length + 1).padStart(3, '0');
    const created: EmployeeWorkReport = {
      ...draft,
      id: `wr-${Date.now()}`,
      reportCode: `RPT-${year}-${nextNum}`,
      submittedAt: `ថ្ងៃនេះ · ${hhmm}`,
      status: 'កំពុងរង់ចាំពិនិត្យ',
    };

    setWorkReports((prev) => {
      const next = [created, ...prev];
      saveWorkReports(next);
      return next;
    });

    pushActivity({
      title: `${created.authorName} បានផ្ញើ${created.reportType} «${created.title}»`,
      subtitle: `${created.department} → ${created.recipientManager}`,
      category: 'kpi',
      targetTab: 'work-reports',
    });
    showToast(`បានផ្ញើរបាយការណ៍ ${created.reportCode} ជូនថ្នាក់លើដោយជោគជ័យ!`);
    return created;
  };

  const handleUpdateWorkReport = (
    id: string,
    draft: Omit<
      EmployeeWorkReport,
      'id' | 'reportCode' | 'submittedAt' | 'status'
    >
  ) => {
    const now = new Date();
    const hhmm = now.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    let updatedReport: EmployeeWorkReport | undefined;

    setWorkReports((prev) => {
      const next = prev.map((r) => {
        if (r.id !== id) return r;
        updatedReport = {
          ...r,
          ...draft,
          submittedAt: `កែសម្រួលថ្ងៃនេះ · ${hhmm}`,
          status: 'កំពុងរង់ចាំពិនិត្យ',
        };
        return updatedReport;
      });
      saveWorkReports(next);
      return next;
    });

    if (serverSessionToken && id.startsWith('wr_')) {
      void fetch(`/api/work-reports/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serverSessionToken}`,
        },
        body: JSON.stringify(draft),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { report?: EmployeeWorkReport } | null) => {
          if (!data?.report) return;
          setWorkReports((prev) => {
            const next = prev.map((r) => (r.id === id ? data.report! : r));
            saveWorkReports(next);
            return next;
          });
        })
        .catch(() => {
          // Keep optimistic local state
        });
    }

    if (updatedReport) {
      pushActivity({
        title: `${updatedReport.authorName} បានកែសម្រួល និងផ្ញើរបាយការណ៍ «${updatedReport.title}» ឡើងវិញ`,
        subtitle: `${updatedReport.department} → ${updatedReport.recipientManager}`,
        category: 'kpi',
        targetTab: 'work-reports',
      });
      showToast(
        `បានកែសម្រួល និងផ្ញើរបាយការណ៍ ${updatedReport.reportCode} ឡើងវិញដោយជោគជ័យ!`
      );
    }
  };

  const handleReviewWorkReport = (
    id: string,
    status: WorkReportStatus,
    feedback: string
  ) => {
    const reviewedAt = new Date().toLocaleDateString('en-GB');
    const reviewerName = currentUser.name;
    let targetReport: EmployeeWorkReport | undefined;

    setWorkReports((prev) => {
      const next = prev.map((r) => {
        if (r.id !== id) return r;
        targetReport = r;
        return {
          ...r,
          status,
          managerFeedback: feedback,
          reviewedBy: reviewerName,
          reviewedAt,
        };
      });
      saveWorkReports(next);
      return next;
    });

    if (serverSessionToken && id.startsWith('wr_')) {
      void fetch(`/api/work-reports/${encodeURIComponent(id)}/review`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serverSessionToken}`,
        },
        body: JSON.stringify({ status, feedback }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { report?: EmployeeWorkReport } | null) => {
          if (!data?.report) return;
          setWorkReports((prev) => {
            const next = prev.map((r) => (r.id === id ? data.report! : r));
            saveWorkReports(next);
            return next;
          });
        })
        .catch(() => {
          // Keep optimistic local state
        });
    }

    if (targetReport) {
      const reviewerLabel = isOwnerRole && !isHrRole ? 'Owner' : 'ផ្នែក HR';
      pushActivity({
        title: `${reviewerLabel} (${reviewerName}) បានពិនិត្យរបាយការណ៍ «${targetReport.title}»`,
        subtitle: `${targetReport.authorName} · ${status}`,
        category: 'kpi',
        targetTab: 'work-reports',
      });
    }
    showToast(
      `${isOwnerRole && !isHrRole ? 'Owner' : 'ផ្នែក HR'} បានធ្វើបច្ចុប្បន្នភាពស្ថានភាពរបាយការណ៍រួចរាល់។`
    );
  };

  const handleDeleteWorkReport = (id: string) => {
    const target = workReports.find((r) => r.id === id);
    if (target?.attachmentFileId) {
      void deleteUploadedFileBlob(target.attachmentFileId);
    }
    if (serverSessionToken && id.startsWith('wr_')) {
      void fetch(`/api/work-reports/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${serverSessionToken}` },
      }).catch(() => {
        // Ignore network errors
      });
    }
    setWorkReports((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveWorkReports(next);
      return next;
    });
    showToast('បានលុបរបាយការណ៍ចេញពីបញ្ជីរួចរាល់។');
  };

  const handleUploadEmployeeDocument = async (
    draft: Omit<
      EmployeeDocument,
      'id' | 'documentCode' | 'uploadedAt' | 'uploadedDate' | 'status' | 'hasStoredFile'
    >,
    file: File
  ): Promise<EmployeeDocument> => {
    const now = new Date();
    const hhmm = now.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const year = now.getFullYear();
    const docId = `doc-${Date.now()}`;
    const nextNum = String(employeeDocuments.length + 1).padStart(3, '0');

    await saveUploadedFileBlob(docId, file);

    const created: EmployeeDocument = {
      ...draft,
      id: docId,
      documentCode: `DOC-${year}-${nextNum}`,
      uploadedAt: `ថ្ងៃនេះ · ${hhmm}`,
      uploadedDate: now.toISOString().slice(0, 10),
      hasStoredFile: true,
      status: 'កំពុងរង់ចាំ HR ពិនិត្យ',
    };

    setEmployeeDocuments((prev) => {
      const next = [created, ...prev];
      saveEmployeeDocuments(next);
      return next;
    });

    pushActivity({
      title: `${created.uploaderName} បានអាប់ឡូតឯកសារ «${created.title}»`,
      subtitle: `${created.department} · ${created.category}`,
      category: 'documents',
      targetTab: 'documents',
    });
    showToast(`បានអាប់ឡូតឯកសារ ${created.documentCode} ជូនផ្នែក HR ដោយជោគជ័យ!`);
    return created;
  };

  const handleReviewEmployeeDocument = (
    id: string,
    status: EmployeeDocumentStatus,
    hrNote: string
  ) => {
    const reviewedAt = new Date().toLocaleDateString('en-GB');
    const reviewerName = currentUser.name;
    let targetDoc: EmployeeDocument | undefined;

    setEmployeeDocuments((prev) => {
      const next = prev.map((d) => {
        if (d.id !== id) return d;
        targetDoc = d;
        return {
          ...d,
          status,
          hrNote,
          reviewedBy: reviewerName,
          reviewedAt,
        };
      });
      saveEmployeeDocuments(next);
      return next;
    });

    if (targetDoc) {
      const reviewerLabel = isOwnerRole && !isHrRole ? 'Owner' : 'ផ្នែក HR';
      pushActivity({
        title: `${reviewerLabel} (${reviewerName}) បានពិនិត្យឯកសារ «${targetDoc.title}»`,
        subtitle: `${targetDoc.uploaderName} · ${status}`,
        category: 'documents',
        targetTab: 'documents',
      });
    }
    showToast(
      `${isOwnerRole && !isHrRole ? 'Owner' : 'ផ្នែក HR'} បានធ្វើបច្ចុប្បន្នភាពស្ថានភាពឯកសាររួចរាល់។`
    );
  };

  const handleDeleteEmployeeDocument = (id: string) => {
    void deleteUploadedFileBlob(id);
    setEmployeeDocuments((prev) => {
      const next = prev.filter((d) => d.id !== id);
      saveEmployeeDocuments(next);
      return next;
    });
    showToast('បានលុបឯកសារចេញពីប្រព័ន្ធរួចរាល់។');
  };

  const handleQuickAction = (
    action:
      | 'checkin'
      | 'leave'
      | 'kpi'
      | 'work-report'
      | 'upload-document'
      | 'staff'
      | 'reports'
      | 'create-account'
  ) => {
    if (action === 'checkin') {
      handleNavigate('attendance');
    } else if (action === 'leave') {
      handleNavigate('attendance');
      setLeaveModalSignal((s) => s + 1);
    } else if (action === 'kpi') {
      handleNavigate('kpi');
      setKpiModalSignal((s) => s + 1);
    } else if (action === 'work-report') {
      handleNavigate('work-reports');
      setWorkReportsSubTab('reports');
      setWorkReportModalSignal((s) => s + 1);
    } else if (action === 'upload-document') {
      handleNavigate('documents');
      setDocumentModalSignal((s) => s + 1);
    } else if (action === 'staff' && canViewStaffAndReports) {
      handleNavigate('staff');
      setStaffModalSignal((s) => s + 1);
    } else if (action === 'reports' && canViewStaffAndReports) {
      handleNavigate('reports');
    } else if (action === 'create-account' && isAdmin) {
      handleNavigate('accounts');
      setAccountsModalSignal((s) => s + 1);
    }
  };

  const handleToggleSidebarMenu = () => {
    if (window.innerWidth >= 1024) {
      setSidebarOpen((prev) => !prev);
    } else {
      setMobileMenuOpen((prev) => !prev);
    }
  };

  const handleOpenMyProfile = () => {
    setMobileMenuOpen(false);
    if (!canViewStaffAndReports) {
      return;
    }
    setActiveTab('staff');
    setSelectedStaffIdExternal(currentUser.id);
  };

  const markAllNotificationsRead = () => {
    setActivities((prev) => prev.map((a) => ({ ...a, unread: false })));
  };

  // Global search preview matches when searching from Dashboard
  const q = searchQuery.trim().toLowerCase();
  const dashboardSearchResults =
    activeTab === 'dashboard' && q.length > 0
      ? {
          staff: canViewStaffAndReports
            ? staff
                .filter(
                  (s) =>
                    s.name.toLowerCase().includes(q) ||
                    s.role.toLowerCase().includes(q) ||
                    s.department.toLowerCase().includes(q)
                )
                .slice(0, 3)
            : [],
          courses: courses
            .filter(
              (c) =>
                c.title.toLowerCase().includes(q) ||
                c.category.toLowerCase().includes(q)
            )
            .slice(0, 2),
          goals: goals
            .filter(
              (g) =>
                g.title.toLowerCase().includes(q) ||
                g.owner.toLowerCase().includes(q)
            )
            .slice(0, 2),
        }
      : null;

  const hasDashboardMatches =
    dashboardSearchResults &&
    (dashboardSearchResults.staff.length > 0 ||
      dashboardSearchResults.courses.length > 0 ||
      dashboardSearchResults.goals.length > 0);

  return (
    <div className="min-h-screen app-shell-bg text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Fixed Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 app-sidebar-surface border-r border-slate-200 flex flex-col transition-transform duration-200 ease-out ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } ${sidebarOpen ? 'lg:translate-x-0' : 'lg:-translate-x-full'}`}
        aria-label="ម៉ឺនុយរុករកចម្បង"
      >
        {/* Brand Header */}
        <div className="h-16 px-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('dashboard');
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-2.5 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
          >
            <span className="h-11 flex items-center justify-center shrink-0 overflow-hidden">
              <img
                src="/assets/aistudio/Logo___.______74f9758e.png"
                alt="សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ - អប់រំពេញមួយជីវិត"
                className="h-16 w-auto max-w-none object-contain"
              />
            </span>
            <span className="text-[14.5px] leading-[28px] font-bold tracking-tight text-slate-900 truncate">
              កម្មវិធី គ្រប់គ្រងបុគ្គលិក
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              if (window.innerWidth >= 1024) {
                setSidebarOpen(false);
              }
            }}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
            title="លាក់ម៉ឺនុយ"
            aria-label="លាក់ម៉ឺនុយ"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-3.5 overflow-y-auto">
          <div className="relative space-y-1">
            <div
              ref={navIndicatorRef}
              aria-hidden="true"
              className="sidebar-nav-indicator pointer-events-none absolute inset-x-0 top-0 z-0 rounded-xl bg-[#032561] shadow-sm opacity-0"
            />
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    navButtonRefs.current[item.id] = el;
                  }}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative z-10 w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-xl transition-colors duration-200 whitespace-nowrap ${
                    isActive
                      ? 'text-white'
                      : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`w-4.5 h-4.5 shrink-0 transition-colors duration-200 ${
                      isActive ? 'text-white' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Sidebar Profile Shortcut & Logout */}
        <div className="p-3.5 border-t border-slate-100 shrink-0 space-y-2">
          <button
            type="button"
            onClick={handleOpenMyProfile}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            {currentUser.avatarUrl ? (
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover ring-2 ring-indigo-500/80 shrink-0"
              />
            ) : (
              <div
                className={`w-9 h-9 rounded-full border-2 text-xs font-semibold flex items-center justify-center shrink-0 ${currentUser.avatarTone}`}
              >
                {currentUser.initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {currentUser.name}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {isAdmin ? 'អ្នកគ្រប់គ្រងប្រព័ន្ធ (Admin)' : currentUser.role}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>ចាកចេញ / ប្តូរគណនី</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area Wrapper */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ease-out ${
          sidebarOpen ? 'lg:pl-64' : 'lg:pl-0'
        }`}
      >
        {/* Clean Top Header */}
        <header className="sticky top-0 z-30 h-16 app-header-surface backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Left: 3-Line Hamburger Sidebar Toggle & Page Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleToggleSidebarMenu}
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              title={sidebarOpen ? 'លាក់ប៊ូតុងម៉ឺនុយ' : 'បង្ហាញប៊ូតុងម៉ឺនុយ'}
              aria-label={sidebarOpen ? 'លាក់ប៊ូតុងម៉ឺនុយ' : 'បង្ហាញប៊ូតុងម៉ឺនុយ'}
              aria-expanded={sidebarOpen}
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-[25.5px] leading-[38px] font-bold text-slate-900 truncate">
              {currentNav.pageTitle}
            </h1>
          </div>

          {/* Right: Search, Notifications, User Badge */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            {/* Search Input */}
            <div className="relative hidden md:block w-64 xl:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  canViewStaffAndReports
                    ? 'ស្វែងរកបុគ្គលិក វគ្គសិក្សា ឬ KPI...'
                    : 'ស្វែងរកវគ្គសិក្សា ឬ KPI...'
                }
                className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
              />

              {/* Instant Dashboard Search Dropdown */}
              {dashboardSearchResults && (
                <div className="absolute left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-40">
                  {!hasDashboardMatches ? (
                    <div className="p-4 text-xs text-slate-500 text-center">
                      មិនមានលទ្ធផលសម្រាប់ «{searchQuery}» ទេ។
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                      {dashboardSearchResults.staff.length > 0 && (
                        <div className="p-2">
                          <p className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                            ប្រវត្តិរូបបុគ្គលិក
                          </p>
                          {dashboardSearchResults.staff.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                setActiveTab('staff');
                                setSelectedStaffIdExternal(m.id);
                                setSearchQuery('');
                              }}
                              className="w-full text-left px-2.5 py-2 text-xs hover:bg-slate-50 rounded-lg flex items-center justify-between gap-2"
                            >
                              <span className="font-medium text-slate-800">{m.name}</span>
                              <span className="text-slate-400 truncate">{m.department}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {dashboardSearchResults.goals.length > 0 && (
                        <div className="p-2">
                          <p className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                            KPI & OKRs
                          </p>
                          {dashboardSearchResults.goals.map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => {
                                setActiveTab('kpi');
                              }}
                              className="w-full text-left px-2.5 py-2 text-xs hover:bg-slate-50 rounded-lg flex items-center justify-between gap-2"
                            >
                              <span className="font-medium text-slate-800 truncate">
                                {g.title}
                              </span>
                              <span className="font-mono text-[#2563EB] shrink-0">
                                {g.progress}%
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {dashboardSearchResults.courses.length > 0 && (
                        <div className="p-2">
                          <p className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                            វគ្គសិក្សា LMS
                          </p>
                          {dashboardSearchResults.courses.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setActiveTab('lms');
                              }}
                              className="w-full text-left px-2.5 py-2 text-xs hover:bg-slate-50 rounded-lg flex items-center justify-between gap-2"
                            >
                              <span className="font-medium text-slate-800 truncate">
                                {c.title}
                              </span>
                              <span className="font-mono text-slate-500 shrink-0">
                                {c.progress}%
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Font, Size, Text Color & Surface Theme Customizer */}
            <AppearancePopover
              fontId={fontId}
              surfaceId={surfaceId}
              fontSizeId={fontSizeId}
              textColorId={textColorId}
              customTextColor={customTextColor}
              onChangeFont={setFontId}
              onChangeSurface={setSurfaceId}
              onChangeFontSize={setFontSizeId}
              onChangeTextColor={setTextColorId}
              onChangeCustomTextColor={setCustomTextColor}
            />

            {/* Notifications Popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                aria-label="ការជូនដំណឹង"
                aria-expanded={notifOpen}
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-semibold flex items-center justify-center leading-none">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">
                      ការជូនដំណឹងថ្មីៗ
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-xs font-medium text-[#2563EB] hover:text-blue-700"
                      >
                        សម្គាល់ថាបានអានទាំងអស់
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                    {visibleActivities.slice(0, 6).map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => {
                          handleNavigate(act.targetTab);
                          setNotifOpen(false);
                          setActivities((prev) =>
                            prev.map((a) =>
                              a.id === act.id ? { ...a, unread: false } : a
                            )
                          );
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                          act.unread ? 'bg-blue-50/40' : 'bg-white'
                        }`}
                      >
                        <p className="text-xs font-medium text-slate-900 leading-snug">
                          {act.title}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="truncate">{act.subtitle}</span>
                          <span className="shrink-0 text-slate-400">{act.time}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Badge */}
            <button
              type="button"
              onClick={handleOpenMyProfile}
              className="flex items-center gap-2.5 pl-1 pr-2 pt-[8px] pb-[6px] mr-[14px] mb-[3px] ml-[47px] leading-[35px] rounded-lg hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover ring-2 ring-indigo-500/80 shrink-0"
                />
              ) : (
                <div
                  className={`w-9 h-9 rounded-full border-2 text-xs font-semibold flex items-center justify-center shrink-0 ${currentUser.avatarTone}`}
                >
                  {currentUser.initials}
                </div>
              )}
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-xs font-semibold text-slate-900 whitespace-nowrap">
                  {currentUser.name}
                </p>
                <p className="text-[11px] text-slate-500 whitespace-nowrap max-w-[140px] truncate">
                  {currentUser.email || currentUser.department}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="ចាកចេញពីប្រព័ន្ធ"
              aria-label="ចាកចេញពីប្រព័ន្ធ"
              className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <LogOut className="w-4.5 h-4.5" />
            </button>
          </div>
        </header>

        {/* Main Scrollable Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1400px] w-full mx-auto">
          <div className="mb-6">
            <p className="text-[21px] border-slate-200 border-dotted text-slate-600 ml-[0px] mr-[0px] min-h-[37px] max-w-full w-[1310px] pl-[0px] text-center font-bold no-underline leading-[35px]">{currentNav.subtitle}</p>
          </div>

          {activeTab === 'dashboard' && (
            <DashboardView
              staff={staff}
              presentCount={presentCount}
              goals={goals}
              courses={courses}
              leaveRequests={leaveRequests}
              activities={visibleActivities}
              isAdmin={isAdmin}
              canViewStaff={canViewStaffAndReports}
              canViewReports={canViewStaffAndReports}
              onNavigate={handleNavigate}
              onQuickAction={handleQuickAction}
              onReviewLeave={handleReviewLeave}
            />
          )}

          {activeTab === 'attendance' && (
            <AttendanceView
              currentUser={currentUser}
              records={attendance}
              leaveRequests={leaveRequests}
              userCheckInState={userCheckInState}
              userCheckInTime={userCheckInTime}
              userCheckOutTime={userCheckOutTime}
              onToggleCheckIn={handleToggleCheckIn}
              onSubmitLeave={handleSubmitLeave}
              onReviewLeave={handleReviewLeave}
              openLeaveModalSignal={leaveModalSignal}
              searchQuery={searchQuery}
            />
          )}

          {activeTab === 'kpi' && (
            <KpiView
              currentUser={currentUser}
              goals={goals}
              onUpdateProgress={handleUpdateKpiProgress}
              onAddGoal={handleAddKpiGoal}
              openAddModalSignal={kpiModalSignal}
              searchQuery={searchQuery}
            />
          )}

          {activeTab === 'lms' && (
            <LmsView
              currentUser={currentUser}
              courses={courses}
              onCompleteCourseQuiz={handleCompleteCourseQuiz}
              onUpdateCourseProgress={handleUpdateCourseProgress}
              onOpenCertificate={(courseId) => {
                setExternalCertificateId(courseId);
                setActiveTab('certificates');
              }}
              searchQuery={searchQuery}
            />
          )}

          {activeTab === 'certificates' && (
            <CertificatesView
              currentUser={currentUser}
              staff={staff}
              courses={courses}
              certificates={certificates}
              isAdmin={isAdmin}
              canViewAllStaffCertificates={canViewStaffAndReports}
              onIssueCertificate={handleIssueCertificate}
              onDeleteCertificate={isAdmin ? handleDeleteCertificate : undefined}
              externalCertificateId={externalCertificateId}
              onClearExternalCertificate={() => setExternalCertificateId(null)}
              searchQuery={searchQuery}
              onNotify={showToast}
            />
          )}

          {activeTab === 'work-reports' && (
            <div className="space-y-5">
              {/* Sub-tab Switcher: Work Reports & Document Uploads for HR */}
              <div className="bg-white border border-slate-200 rounded-xl p-1.5 inline-flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setWorkReportsSubTab('reports')}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    workReportsSubTab === 'reports'
                      ? 'bg-[#2563EB] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>សរសេររបាយការណ៍ការងារ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkReportsSubTab('documents')}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    workReportsSubTab === 'documents'
                      ? 'bg-[#2563EB] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <FolderUp className="w-4 h-4 shrink-0" />
                  <span>អាប់ឡូតឯកសារជូន HR</span>
                </button>
              </div>

              {workReportsSubTab === 'reports' ? (
                <WorkReportsView
                  currentUser={currentUser}
                  reports={workReports}
                  isAdmin={isAdmin}
                  isOwner={isOwnerRole}
                  canReviewAllReports={canViewAndReviewAllSubmissions}
                  onSubmitReport={handleSubmitWorkReport}
                  onUpdateReport={handleUpdateWorkReport}
                  onReviewReport={handleReviewWorkReport}
                  onDeleteReport={handleDeleteWorkReport}
                  openSubmitModalSignal={workReportModalSignal}
                  searchQuery={searchQuery}
                />
              ) : (
                <DocumentsView
                  currentUser={currentUser}
                  documents={employeeDocuments}
                  isAdmin={isAdmin}
                  isOwner={isOwnerRole}
                  canReviewAllDocuments={canViewAndReviewAllSubmissions}
                  onUploadDocument={handleUploadEmployeeDocument}
                  onReviewDocument={handleReviewEmployeeDocument}
                  onDeleteDocument={handleDeleteEmployeeDocument}
                  openUploadModalSignal={documentModalSignal}
                  searchQuery={searchQuery}
                  onNotify={showToast}
                />
              )}
            </div>
          )}

          {activeTab === 'staff' && canViewStaffAndReports && (
            <StaffView
              staff={staff}
              currentUserId={currentUser.id}
              isAdmin={isAdmin}
              canManageStaffCv={canViewAndReviewAllSubmissions}
              adminSessionToken={adminApiToken}
              onAdminTokenExpired={() => {
                setAdminApiToken(null);
                showToast('សម័យប្រើប្រាស់ Admin ផុតកំណត់។ សូមផ្ទៀងផ្ទាត់ពាក្យសម្ងាត់ Admin ម្តងទៀត។');
              }}
              onOpenAdminUnlock={() => setActiveTab('accounts')}
              onAddStaff={handleAddStaff}
              onUpdateStaffAvatar={handleUpdateStaffAvatar}
              onUpdateStaffProfile={handleUpdateStaffProfile}
              openAddModalSignal={staffModalSignal}
              selectedStaffIdExternal={selectedStaffIdExternal}
              onClearExternalStaff={() => setSelectedStaffIdExternal(null)}
              globalSearchQuery={searchQuery}
              onNotify={showToast}
            />
          )}

          {activeTab === 'reports' && canViewStaffAndReports && (
            <ReportsView
              currentUser={currentUser}
              staff={staff}
              attendance={attendance}
              leaveRequests={leaveRequests}
              goals={goals}
              courses={courses}
              searchQuery={searchQuery}
              onNavigate={handleNavigate}
              onSelectStaff={(staffId) => {
                if (!canViewStaffAndReports) return;
                setActiveTab('staff');
                setSelectedStaffIdExternal(staffId);
              }}
              onExportSuccess={showToast}
            />
          )}

          {activeTab === 'accounts' && isAdmin && (
            <AccountsView
              adminSessionToken={adminApiToken}
              staffList={staff}
              onAccountCreated={handleEmployeeAccountCreated}
              onAdminUnlocked={(token) => {
                setAdminApiToken(token);
                showToast('ផ្ទៀងផ្ទាត់សិទ្ធិ Admin ជោគជ័យ! អ្នកអាចបង្កើតគណនីបុគ្គលិកបានហើយ។');
              }}
              onAdminTokenExpired={() => {
                setAdminApiToken(null);
                showToast('សម័យប្រើប្រាស់ Admin ផុតកំណត់។ សូមផ្ទៀងផ្ទាត់ពាក្យសម្ងាត់ Admin ម្តងទៀត។');
              }}
              onNotify={showToast}
              openCreateModalSignal={accountsModalSignal}
              searchQuery={searchQuery}
            />
          )}
        </main>
      </div>

      {/* Subtle Action Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-md bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm"
        >
          <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
