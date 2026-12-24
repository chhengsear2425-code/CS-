import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  UserPlus,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Award,
  X,
  LayoutGrid,
  List,
  CheckCircle2,
  UserCheck,
  Camera,
  Upload,
  Trash2,
  AlertCircle,
  Pencil,
  Save,
  Download,
  FileSpreadsheet,
  KeyRound,
  Copy,
  Check,
  ShieldCheck,
  Loader2,
  FileText,
  Eye,
  UploadCloud,
} from 'lucide-react';
import { Department, StaffCvAttachment, StaffMember, StaffStatus } from '../types/hr';
import { DEPARTMENTS } from '../data/mockData';
import { processAvatarImageFile } from '../utils/avatar';
import {
  deleteUploadedFileBlob,
  formatFileSize,
  getFileExtensionBadge,
  getUploadedFileBlob,
  isImageFile,
  isPdfFile,
  MAX_DOCUMENT_FILE_SIZE_BYTES,
  saveUploadedFileBlob,
  triggerBlobDownload,
} from '../utils/documentStorage';

const STAFF_CV_STORAGE_KEY = 'hrc_staff_cv_map_v1';
const ACCEPTED_CV_EXTENSIONS = '.pdf,.doc,.docx,.png,.jpg,.jpeg,.webp';

const INITIAL_STAFF_CV_MAP: Record<string, StaffCvAttachment> = {
  'st-001': {
    fileId: 'cv-init-st-001',
    fileName: 'Sok_Vibol_CV_2026.pdf',
    fileType: 'application/pdf',
    fileSize: 486200,
    uploadedAt: '21/12/2026',
    hasStoredFile: false,
  },
  'st-002': {
    fileId: 'cv-init-st-002',
    fileName: 'Chan_Thida_HR_Director_CV_2026.pdf',
    fileType: 'application/pdf',
    fileSize: 524800,
    uploadedAt: '18/12/2026',
    hasStoredFile: false,
  },
};

function loadSavedStaffCvMap(): Record<string, StaffCvAttachment> {
  try {
    const raw = window.localStorage.getItem(STAFF_CV_STORAGE_KEY);
    if (!raw) return INITIAL_STAFF_CV_MAP;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, StaffCvAttachment>;
    }
  } catch {
    // Ignore storage read errors
  }
  return INITIAL_STAFF_CV_MAP;
}

function saveStaffCvMap(map: Record<string, StaffCvAttachment>): void {
  try {
    window.localStorage.setItem(STAFF_CV_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export interface StaffProfileUpdates {
  name: string;
  latinName: string;
  role: string;
  department: Department;
  email: string;
  phone: string;
  location: string;
  manager: string;
  contractDate: string;
  status: StaffStatus;
  kpiScore: number;
}

interface StaffViewProps {
  staff: StaffMember[];
  currentUserId: string;
  isAdmin: boolean;
  canManageStaffCv?: boolean;
  adminSessionToken: string | null;
  onAdminTokenExpired: () => void;
  onOpenAdminUnlock: () => void;
  onAddStaff: (member: Omit<StaffMember, 'id' | 'employeeCode' | 'initials' | 'avatarTone'>) => void;
  onUpdateStaffAvatar: (staffId: string, avatarUrl: string | null) => Promise<void> | void;
  onUpdateStaffProfile: (staffId: string, updates: StaffProfileUpdates) => Promise<void> | void;
  openAddModalSignal: number;
  selectedStaffIdExternal: string | null;
  onClearExternalStaff: () => void;
  globalSearchQuery: string;
  onNotify?: (message: string) => void;
}

interface IssuedCredentialRow {
  employeeCode: string;
  name: string;
  role: string;
  department: string;
  email: string;
  phone: string;
  username: string;
  password: string;
  action: 'created' | 'reset';
}

function escapeCsvCell(value: string | number, preventFormula = true): string {
  let str = String(value ?? '');
  if (preventFormula && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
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

export const StaffView: React.FC<StaffViewProps> = ({
  staff,
  currentUserId,
  isAdmin,
  canManageStaffCv = false,
  adminSessionToken,
  onAdminTokenExpired,
  onOpenAdminUnlock,
  onAddStaff,
  onUpdateStaffAvatar,
  onUpdateStaffProfile,
  openAddModalSignal,
  selectedStaffIdExternal,
  onClearExternalStaff,
  globalSearchQuery,
  onNotify,
}) => {
  const [localSearch, setLocalSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<'all' | Department>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);

  // Admin-only one-time Username & Password issuance/download modal state (in-memory only)
  const [credModalMode, setCredModalMode] = useState<'single' | 'bulk' | null>(null);
  const [credTargetMember, setCredTargetMember] = useState<StaffMember | null>(null);
  const [credLoading, setCredLoading] = useState(false);
  const [credError, setCredError] = useState('');
  const [issuedList, setIssuedList] = useState<IssuedCredentialRow[] | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Drawer photo & profile edit state
  const drawerFileInputRef = useRef<HTMLInputElement>(null);
  const [drawerPhotoBusy, setDrawerPhotoBusy] = useState(false);
  const [drawerPhotoError, setDrawerPhotoError] = useState('');
  const [drawerQuickCopying, setDrawerQuickCopying] = useState(false);
  const [drawerQuickCopied, setDrawerQuickCopied] = useState(false);
  const [drawerQuickCred, setDrawerQuickCred] = useState<{
    username: string;
    password: string;
  } | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [editName, setEditName] = useState('');
  const [editLatinName, setEditLatinName] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editDepartment, setEditDepartment] = useState<Department>('ផ្នែកធនធានមនុស្ស');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editManager, setEditManager] = useState('');
  const [editContractDate, setEditContractDate] = useState('');
  const [editStatus, setEditStatus] = useState<StaffStatus>('កំពុងបម្រើការ');
  const [editKpiScore, setEditKpiScore] = useState(85);

  // Add staff form
  const addFileInputRef = useRef<HTMLInputElement>(null);
  const addCvFileInputRef = useRef<HTMLInputElement>(null);
  const drawerCvFileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [latinName, setLatinName] = useState('');
  const [role, setRole] = useState('');
  const [department, setDepartment] = useState<Department>('ផ្នែកបច្ចេកវិទ្យា');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [manager, setManager] = useState('ចាន់ ធីតា');
  const [contractDate, setContractDate] = useState('២២ ធ្នូ ២០២៦');
  const [status, setStatus] = useState<StaffStatus>('កំពុងបម្រើការ');
  const [newAvatarUrl, setNewAvatarUrl] = useState<string | undefined>(undefined);
  const [newCvFile, setNewCvFile] = useState<File | null>(null);
  const [addPhotoError, setAddPhotoError] = useState('');

  // Staff CV storage & inline preview state
  const [staffCvMap, setStaffCvMap] = useState<Record<string, StaffCvAttachment>>(() =>
    loadSavedStaffCvMap()
  );
  const [drawerCvBusy, setDrawerCvBusy] = useState(false);
  const [drawerCvError, setDrawerCvError] = useState('');
  const [showCvPreview, setShowCvPreview] = useState(false);
  const [cvPreviewUrl, setCvPreviewUrl] = useState<string | null>(null);
  const [cvPreviewLoading, setCvPreviewLoading] = useState(false);

  const selectedStaff = selectedStaffId
    ? staff.find((s) => s.id === selectedStaffId) || null
    : null;

  const getStaffCv = (member: StaffMember): StaffCvAttachment | null => {
    const emailKey = member.email ? `email:${member.email.trim().toLowerCase()}` : '';
    return staffCvMap[member.id] || (emailKey ? staffCvMap[emailKey] : undefined) || member.cv || null;
  };

  const selectedStaffCv = selectedStaff ? getStaffCv(selectedStaff) : null;

  useEffect(() => {
    if (openAddModalSignal > 0) {
      setIsAddOpen(true);
    }
  }, [openAddModalSignal]);

  useEffect(() => {
    if (selectedStaffIdExternal) {
      const found = staff.find((s) => s.id === selectedStaffIdExternal);
      if (found) {
        setSelectedStaffId(found.id);
        setDrawerPhotoError('');
        setIsEditingProfile(false);
        setEditError('');
      }
      onClearExternalStaff();
    }
  }, [selectedStaffIdExternal, staff, onClearExternalStaff]);

  useEffect(() => {
    setDrawerQuickCred(null);
    setDrawerQuickCopied(false);
    setDrawerCvError('');
    setShowCvPreview(false);
  }, [selectedStaffId]);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    if (!showCvPreview || !selectedStaffCv || !selectedStaffCv.hasStoredFile) {
      setCvPreviewUrl(null);
      setCvPreviewLoading(false);
      return;
    }

    setCvPreviewLoading(true);
    void getUploadedFileBlob(selectedStaffCv.fileId)
      .then((stored) => {
        if (!active) return;
        if (stored?.blob) {
          createdUrl = URL.createObjectURL(stored.blob);
          setCvPreviewUrl(createdUrl);
        } else {
          setCvPreviewUrl(null);
        }
      })
      .finally(() => {
        if (active) setCvPreviewLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [showCvPreview, selectedStaffCv?.fileId, selectedStaffCv?.hasStoredFile]);

  const startEditingProfile = (member: StaffMember) => {
    setEditName(member.name);
    setEditLatinName(member.latinName);
    setEditRole(member.role);
    setEditDepartment(member.department);
    setEditEmail(member.email);
    setEditPhone(member.phone);
    setEditLocation(member.location);
    setEditManager(member.manager);
    setEditContractDate(member.contractDate);
    setEditStatus(member.status);
    setEditKpiScore(member.kpiScore);
    setEditError('');
    setIsEditingProfile(true);
  };

  const handleSaveProfileEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;
    setEditError('');

    if (!editName.trim()) {
      setEditError('សូមបញ្ចូលឈ្មោះបុគ្គលិក។');
      return;
    }
    if (!editRole.trim()) {
      setEditError('សូមបញ្ចូលមុខតំណែង។');
      return;
    }

    setEditSaving(true);
    try {
      await onUpdateStaffProfile(selectedStaff.id, {
        name: editName.trim(),
        latinName: editLatinName.trim() || editName.trim(),
        role: editRole.trim(),
        department: editDepartment,
        email: editEmail.trim() || selectedStaff.email,
        phone: editPhone.trim() || '012 000 000',
        location: editLocation.trim() || 'ការិយាល័យកណ្តាល ភ្នំពេញ',
        manager: editManager.trim() || selectedStaff.manager,
        contractDate: editContractDate.trim() || selectedStaff.contractDate,
        status: editStatus,
        kpiScore: Math.max(0, Math.min(100, Math.round(editKpiScore))),
      });
      setIsEditingProfile(false);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : 'មិនអាចរក្សាទុកការកែប្រែប្រវត្តិរូបបានទេ។'
      );
    } finally {
      setEditSaving(false);
    }
  };

  const effectiveQuery = (localSearch || globalSearchQuery).trim().toLowerCase();

  const filteredStaff = staff.filter((member) => {
    const matchesDept = deptFilter === 'all' || member.department === deptFilter;
    const matchesQuery =
      !effectiveQuery ||
      member.name.toLowerCase().includes(effectiveQuery) ||
      member.latinName.toLowerCase().includes(effectiveQuery) ||
      member.role.toLowerCase().includes(effectiveQuery) ||
      member.department.toLowerCase().includes(effectiveQuery) ||
      member.email.toLowerCase().includes(effectiveQuery);
    return matchesDept && matchesQuery;
  });

  const handleDrawerAvatarSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedStaff) return;

    setDrawerPhotoError('');
    setDrawerPhotoBusy(true);
    try {
      const compressed = await processAvatarImageFile(file);
      await onUpdateStaffAvatar(selectedStaff.id, compressed);
    } catch (err) {
      setDrawerPhotoError(
        err instanceof Error ? err.message : 'មិនអាចដាក់រូបភាព Profile បានទេ។'
      );
    } finally {
      setDrawerPhotoBusy(false);
    }
  };

  const handleDrawerAvatarRemove = async () => {
    if (!selectedStaff) return;
    setDrawerPhotoError('');
    setDrawerPhotoBusy(true);
    try {
      await onUpdateStaffAvatar(selectedStaff.id, null);
    } catch {
      setDrawerPhotoError('មិនអាចលុបរូបភាព Profile បានទេ។');
    } finally {
      setDrawerPhotoBusy(false);
    }
  };

  const handleAddAvatarSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAddPhotoError('');
    try {
      const compressed = await processAvatarImageFile(file);
      setNewAvatarUrl(compressed);
    } catch (err) {
      setAddPhotoError(
        err instanceof Error ? err.message : 'មិនអាចអានរូបភាព Profile បានទេ។'
      );
    }
  };

  const handleDrawerCvSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedStaff) return;

    setDrawerCvError('');
    if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
      setDrawerCvError('ទំហំឯកសារ CV ធំពេក (អតិបរមា 10MB)។');
      return;
    }

    setDrawerCvBusy(true);
    try {
      const fileId = `cv-${selectedStaff.id}-${Date.now()}`;
      await saveUploadedFileBlob(fileId, file);
      const todayLabel = new Date().toLocaleDateString('en-GB');
      const nextAttachment: StaffCvAttachment = {
        fileId,
        fileName: file.name,
        fileType: file.type || 'application/octet-stream',
        fileSize: file.size,
        uploadedAt: todayLabel,
        hasStoredFile: true,
      };
      setStaffCvMap((prev) => {
        const next = { ...prev, [selectedStaff.id]: nextAttachment };
        saveStaffCvMap(next);
        return next;
      });
      setShowCvPreview(isPdfFile(nextAttachment.fileType, nextAttachment.fileName) || isImageFile(nextAttachment.fileType, nextAttachment.fileName));
      onNotify?.(`បានអាប់ឡូតឯកសារ CV របស់ ${selectedStaff.name} ដោយជោគជ័យ។`);
    } catch {
      setDrawerCvError('មិនអាចរក្សាទុកឯកសារ CV បានទេ។ សូមព្យាយាមម្តងទៀត។');
    } finally {
      setDrawerCvBusy(false);
    }
  };

  const handleDrawerCvDownload = async (member: StaffMember, cv: StaffCvAttachment) => {
    if (cv.hasStoredFile) {
      const stored = await getUploadedFileBlob(cv.fileId);
      if (stored?.blob) {
        triggerBlobDownload(stored.blob, cv.fileName);
        onNotify?.(`កំពុងទាញយក CV «${cv.fileName}»`);
        return;
      }
    }

    const summary = [
      `ប្រវត្តិរូបសង្ខេប (CV) — ${member.name}`,
      `លេខកូដបុគ្គលិក៖ ${member.employeeCode}`,
      `មុខតំណែង៖ ${member.role}`,
      `ផ្នែក៖ ${member.department}`,
      `អ៊ីមែល៖ ${member.email}`,
      `លេខទូរស័ព្ទ៖ ${member.phone}`,
      `ថ្ងៃចូលបម្រើការ៖ ${member.contractDate}`,
      `ឈ្មោះឯកសារ CV៖ ${cv.fileName}`,
      `កាលបរិច្ឆេទអាប់ឡូត៖ ${cv.uploadedAt}`,
    ].join('\n');
    const blob = new Blob([summary], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, `${member.employeeCode}_CV_summary.txt`);
    onNotify?.('បានទាញយកព័ត៌មានសង្ខេប CV គំរូរួចរាល់។');
  };

  const handleDrawerCvRemove = async (member: StaffMember, cv: StaffCvAttachment) => {
    setDrawerCvError('');
    setDrawerCvBusy(true);
    try {
      if (cv.hasStoredFile) {
        await deleteUploadedFileBlob(cv.fileId);
      }
      setStaffCvMap((prev) => {
        const next = { ...prev };
        delete next[member.id];
        if (member.email) {
          delete next[`email:${member.email.trim().toLowerCase()}`];
        }
        saveStaffCvMap(next);
        return next;
      });
      setShowCvPreview(false);
      onNotify?.(`បានលុបឯកសារ CV របស់ ${member.name} រួចរាល់។`);
    } catch {
      setDrawerCvError('មិនអាចលុបឯកសារ CV បានទេ។');
    } finally {
      setDrawerCvBusy(false);
    }
  };

  const handleAddCvSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
      setAddPhotoError('ទំហំឯកសារ CV ធំពេក (អតិបរមា 10MB)។');
      return;
    }
    setAddPhotoError('');
    setNewCvFile(file);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !role.trim() || !email.trim()) return;
    const cleanEmail = email.trim();
    let attachedCv: StaffCvAttachment | undefined;
    if (newCvFile) {
      const fileId = `cv-new-${Date.now()}`;
      await saveUploadedFileBlob(fileId, newCvFile);
      attachedCv = {
        fileId,
        fileName: newCvFile.name,
        fileType: newCvFile.type || 'application/octet-stream',
        fileSize: newCvFile.size,
        uploadedAt: new Date().toLocaleDateString('en-GB'),
        hasStoredFile: true,
      };
      const emailKey = `email:${cleanEmail.toLowerCase()}`;
      setStaffCvMap((prev) => {
        const next = { ...prev, [emailKey]: attachedCv! };
        saveStaffCvMap(next);
        return next;
      });
    }

    onAddStaff({
      name: name.trim(),
      latinName: latinName.trim() || name.trim(),
      avatarUrl: newAvatarUrl,
      role: role.trim(),
      department,
      email: cleanEmail,
      phone: phone.trim() || '012 000 000',
      status,
      contractDate: contractDate.trim() || '២២ ធ្នូ ២០២៦',
      manager: manager.trim() || 'ចាន់ ធីតា',
      location: 'ការិយាល័យកណ្តាល ភ្នំពេញ',
      kpiScore: 85,
      completedCourses: ['ការប្រើប្រាស់ប្រព័ន្ធឌីជីថលសម្រាប់ HR'],
      cv: attachedCv,
    });
    setName('');
    setLatinName('');
    setRole('');
    setEmail('');
    setPhone('');
    setNewAvatarUrl(undefined);
    setNewCvFile(null);
    setAddPhotoError('');
    setIsAddOpen(false);
  };

  const eligibleCredentialStaff = filteredStaff.filter(
    (m) => !m.id.startsWith('admin_')
  );

  const openSingleCredentialModal = (member: StaffMember) => {
    setCredTargetMember(member);
    setCredModalMode('single');
    setIssuedList(null);
    setCredError('');
    setCopiedKey(null);
  };

  const openBulkCredentialModal = () => {
    setCredTargetMember(null);
    setCredModalMode('bulk');
    setIssuedList(null);
    setCredError('');
    setCopiedKey(null);
  };

  const closeCredentialModal = () => {
    setCredModalMode(null);
    setCredTargetMember(null);
    setIssuedList(null);
    setCredError('');
    setCopiedKey(null);
  };

  const downloadSingleCredentialTxt = (row: IssuedCredentialRow) => {
    const content = [`Username: ${row.username}`, `Password: ${row.password}`].join('\r\n');

    const safeUser = row.username.replace(/[^a-zA-Z0-9._-]/g, '') || 'staff';
    triggerFileDownload(
      content,
      `${safeUser}-username-password.txt`,
      'text/plain;charset=utf-8;'
    );
  };

  const downloadBulkCredentialsCsv = (rows: IssuedCredentialRow[]) => {
    const lines: string[] = ['Username,Password'];
    rows.forEach((row) => {
      lines.push(
        [escapeCsvCell(row.username, false), escapeCsvCell(row.password, false)].join(',')
      );
    });

    triggerFileDownload(
      '\uFEFF' + lines.join('\r\n'),
      `username-password-${new Date().toISOString().slice(0, 10)}.csv`,
      'text/csv;charset=utf-8;'
    );
  };

  const handleIssueAndDownloadCredentials = async () => {
    if (!adminSessionToken) return;
    setCredError('');
    setCredLoading(true);

    try {
      if (credModalMode === 'single' && credTargetMember) {
        const res = await fetch('/api/accounts/issue-credentials', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminSessionToken}`,
          },
          body: JSON.stringify({
            id: credTargetMember.id,
            employeeCode: credTargetMember.employeeCode,
            name: credTargetMember.name,
            latinName: credTargetMember.latinName,
            email: credTargetMember.email,
            phone: credTargetMember.phone,
            role: credTargetMember.role,
            department: credTargetMember.department,
            avatarUrl: credTargetMember.avatarUrl,
          }),
        });

        if (res.status === 401) {
          closeCredentialModal();
          onAdminTokenExpired();
          return;
        }

        const data = (await res.json().catch(() => ({}))) as {
          account?: {
            name: string;
            role: string;
            department: string;
            email: string;
            phone: string;
          };
          username?: string;
          password?: string;
          action?: 'created' | 'reset';
          error?: string;
        };

        if (!res.ok || !data.username || !data.password || !data.account) {
          setCredError(data.error || 'មិនអាចបង្កើត Username និង Password បានទេ។');
          return;
        }

        const row: IssuedCredentialRow = {
          employeeCode: credTargetMember.employeeCode,
          name: data.account.name,
          role: data.account.role,
          department: data.account.department,
          email: data.account.email,
          phone: data.account.phone,
          username: data.username,
          password: data.password,
          action: data.action || 'created',
        };

        setIssuedList([row]);
        downloadSingleCredentialTxt(row);
        onNotify?.(`បានទាញយក Username & Password របស់ ${row.name} (@${row.username}) ដោយជោគជ័យ។`);
      } else if (credModalMode === 'bulk') {
        const list = eligibleCredentialStaff.slice(0, 100);
        if (list.length === 0) {
          setCredError('មិនមានបុគ្គលិកដែលអាចទាញយក Username & Password បានទេ។');
          return;
        }

        const res = await fetch('/api/accounts/bulk-issue-credentials', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminSessionToken}`,
          },
          body: JSON.stringify({
            staff: list.map((m) => ({
              id: m.id,
              employeeCode: m.employeeCode,
              name: m.name,
              latinName: m.latinName,
              email: m.email,
              phone: m.phone,
              role: m.role,
              department: m.department,
              avatarUrl: m.avatarUrl,
            })),
          }),
        });

        if (res.status === 401) {
          closeCredentialModal();
          onAdminTokenExpired();
          return;
        }

        const data = (await res.json().catch(() => ({}))) as {
          credentials?: IssuedCredentialRow[];
          error?: string;
        };

        if (!res.ok || !Array.isArray(data.credentials) || data.credentials.length === 0) {
          setCredError(data.error || 'មិនអាចទាញយកបញ្ជី Username & Password បានទេ។');
          return;
        }

        setIssuedList(data.credentials);
        downloadBulkCredentialsCsv(data.credentials);
        onNotify?.(
          `បានទាញយក Username & Password បុគ្គលិកចំនួន ${data.credentials.length} នាក់ (Excel / CSV) ដោយជោគជ័យ។`
        );
      }
    } catch {
      setCredError('មានបញ្ហាក្នុងការភ្ជាប់ទៅម៉ាស៊ីនមេ។ សូមព្យាយាមម្តងទៀត។');
    } finally {
      setCredLoading(false);
    }
  };

  const handleCopyCredential = async (row: IssuedCredentialRow) => {
    const text = `${row.username}\n${row.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(row.username);
      window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      setCredError('មិនអាចចម្លងបានទេ សូមចម្លងដោយដៃ។');
    }
  };

  const handleQuickCopyStaffCredential = async (member: StaffMember) => {
    if (!adminSessionToken) {
      openSingleCredentialModal(member);
      return;
    }

    setDrawerPhotoError('');
    setDrawerQuickCopying(true);
    setDrawerQuickCopied(false);

    try {
      const res = await fetch('/api/accounts/issue-credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSessionToken}`,
        },
        body: JSON.stringify({
          id: member.id,
          employeeCode: member.employeeCode,
          name: member.name,
          latinName: member.latinName,
          email: member.email,
          phone: member.phone,
          role: member.role,
          department: member.department,
          avatarUrl: member.avatarUrl,
        }),
      });

      if (res.status === 401) {
        onAdminTokenExpired();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        username?: string;
        password?: string;
        error?: string;
      };

      if (!res.ok || !data.username || !data.password) {
        setDrawerPhotoError(data.error || 'មិនអាចចម្លង Username និង Password បានទេ។');
        return;
      }

      setDrawerQuickCred({ username: data.username, password: data.password });

      const rawText = `${data.username}\n${data.password}`;
      try {
        await navigator.clipboard.writeText(rawText);
        setDrawerQuickCopied(true);
        onNotify?.(`បានចម្លង Username & Password របស់ ${member.name} រួចរាល់!`);
        window.setTimeout(() => setDrawerQuickCopied(false), 2500);
      } catch {
        onNotify?.('បានបង្ហាញ Username & Password ខាងក្រោម — សូមចុចចម្លង។');
      }
    } catch {
      setDrawerPhotoError('មានបញ្ហាក្នុងការភ្ជាប់ទៅម៉ាស៊ីនមេ។ សូមព្យាយាមម្តងទៀត។');
    } finally {
      setDrawerQuickCopying(false);
    }
  };

  const renderAvatar = (member: StaffMember, size: 'md' | 'lg' = 'md') => {
    const dims = size === 'lg' ? 'w-14 h-14 text-lg' : 'w-11 h-11 text-sm';
    if (member.avatarUrl) {
      return (
        <img
          src={member.avatarUrl}
          alt={member.name}
          referrerPolicy="no-referrer"
          className={`${dims} rounded-full object-cover ring-2 ring-indigo-500/75 shrink-0`}
        />
      );
    }
    return (
      <div
        className={`${dims} rounded-full border-2 font-semibold flex items-center justify-center shrink-0 ${member.avatarTone}`}
      >
        {member.initials}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Search, Department Filter, and Add Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="ស្វែងរកតាមឈ្មោះ មុខតំណែង ឬអ៊ីមែល..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
              />
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as 'all' | Department)}
              aria-label="ត្រងតាមផ្នែក"
              className="px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
            >
              <option value="all">គ្រប់ផ្នែកទាំងអស់</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
                aria-label="បង្ហាញជាកាត"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
                aria-label="បង្ហាញជាតារាង"
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            {isAdmin && (
              <button
                type="button"
                disabled={eligibleCredentialStaff.length === 0}
                onClick={openBulkCredentialModal}
                title="ទាញយក Username & Password បុគ្គលិកទាំងអស់ជា Excel (CSV)"
                className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-45 border border-emerald-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>ទាញយក Username &amp; Password ({eligibleCredentialStaff.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>បន្ថែមបុគ្គលិកថ្មី</span>
            </button>
          </div>
        </div>
      </section>

      {/* Directory Content */}
      {filteredStaff.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm text-slate-500">
            មិនមានបុគ្គលិកដែលត្រូវនឹងការស្វែងរកទេ។
          </p>
          <button
            type="button"
            onClick={() => {
              setLocalSearch('');
              setDeptFilter('all');
            }}
            className="mt-3 text-xs font-medium text-[#2563EB] hover:underline"
          >
            បង្ហាញបុគ្គលិកទាំងអស់ឡើងវិញ
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredStaff.map((member) => (
            <article
              key={member.id}
              onClick={() => {
                setSelectedStaffId(member.id);
                setDrawerPhotoError('');
                setIsEditingProfile(false);
                setEditError('');
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedStaffId(member.id);
                  setDrawerPhotoError('');
                  setIsEditingProfile(false);
                  setEditError('');
                }
              }}
              className="group bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-5 flex flex-col justify-between gap-4 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <div className="flex items-start gap-3.5">
                {renderAvatar(member)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900 group-hover:text-[#2563EB] transition-colors truncate">
                      {member.name}
                    </h3>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                      {member.employeeCode}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-600 mt-0.5 truncate">
                    {member.role}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                    <span className="truncate">{member.department}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        member.status === 'កំពុងបម្រើការ'
                          ? 'text-emerald-700 font-medium whitespace-nowrap'
                          : 'text-amber-700 font-medium whitespace-nowrap'
                      }
                    >
                      {member.status}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-2 truncate">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate font-mono">{member.email}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{member.phone}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    {getStaffCv(member) && (
                      <span
                        title={`មានឯកសារ CV៖ ${getStaffCv(member)?.fileName}`}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#032561] bg-blue-50 border border-blue-200/80 rounded"
                      >
                        <FileText className="w-2.5 h-2.5" />
                        <span>CV</span>
                      </span>
                    )}
                    <span className="text-xs font-mono tabular-nums font-semibold text-slate-700">
                      KPI {member.kpiScore}%
                    </span>
                    {isAdmin && !member.id.startsWith('admin_') && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openSingleCredentialModal(member);
                        }}
                        title={`ទាញយក Username & Password — ${member.name}`}
                        aria-label={`ទាញយក Username និង Password របស់ ${member.name}`}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#2563EB] bg-blue-50 hover:bg-blue-100 border border-blue-200/70 rounded-lg transition-colors"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>ទាញយក</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6 whitespace-nowrap">បុគ្គលិក</th>
                  <th className="py-3 px-4 whitespace-nowrap">មុខតំណែង</th>
                  <th className="py-3 px-4 whitespace-nowrap">ផ្នែក</th>
                  <th className="py-3 px-4 whitespace-nowrap">ទំនាក់ទំនង</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">KPI</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">ស្ថានភាព</th>
                  {isAdmin && (
                    <th className="py-3 px-5 whitespace-nowrap text-right">Username / Pass</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStaff.map((member) => (
                  <tr
                    key={member.id}
                    onClick={() => {
                      setSelectedStaffId(member.id);
                      setDrawerPhotoError('');
                      setIsEditingProfile(false);
                      setEditError('');
                    }}
                    className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-6 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        {renderAvatar(member)}
                        <div>
                          <p className="font-medium text-slate-900">{member.name}</p>
                          <p className="text-xs font-mono text-slate-400">
                            {member.employeeCode}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {member.role}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {member.department}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="text-xs font-mono text-slate-700">{member.email}</p>
                      <p className="text-xs font-mono tabular-nums text-slate-400">
                        {member.phone}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {member.kpiScore}%
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border ${
                          member.status === 'កំពុងបម្រើការ'
                            ? 'bg-emerald-50 border-emerald-200/70 text-emerald-700'
                            : 'bg-amber-50 border-amber-200/70 text-amber-700'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {member.status}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {!member.id.startsWith('admin_') ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openSingleCredentialModal(member);
                            }}
                            title={`ទាញយក Username & Password — ${member.name}`}
                            aria-label={`ទាញយក Username និង Password របស់ ${member.name}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#2563EB] bg-blue-50 hover:bg-blue-100 border border-blue-200/70 rounded-lg transition-colors"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>ទាញយក</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Admin</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Profile Detail Slide-Over Drawer */}
      {selectedStaff && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="staff-drawer-title"
          onClick={() => setSelectedStaffId(null)}
        >
          <div
            className="bg-white w-full max-w-md h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <span className="text-xs font-mono text-slate-500">
                ប្រវត្តិរូបបុគ្គលិក · {selectedStaff.employeeCode}
              </span>
              <button
                type="button"
                onClick={() => setSelectedStaffId(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                aria-label="បិទ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Header Identity & Profile Photo Upload */}
              <div className="space-y-3">
                <div className="flex items-start gap-4">
                  <div className="relative shrink-0">
                    {renderAvatar(selectedStaff, 'lg')}
                    {(isAdmin || selectedStaff.id === currentUserId) && (
                      <button
                        type="button"
                        disabled={drawerPhotoBusy}
                        onClick={() => drawerFileInputRef.current?.click()}
                        title="ដាក់ ឬប្តូររូបភាព Profile"
                        aria-label="ដាក់ ឬប្តូររូបភាព Profile"
                        className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:bg-blue-400 text-white border-2 border-white flex items-center justify-center shadow-xs transition-colors"
                      >
                        <Camera className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3
                      id="staff-drawer-title"
                      className="text-xl font-bold text-slate-900"
                    >
                      {selectedStaff.name}
                    </h3>
                    <p className="text-sm text-slate-600 mt-0.5">{selectedStaff.role}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {selectedStaff.department} ·{' '}
                      <span
                        className={
                          selectedStaff.status === 'កំពុងបម្រើការ'
                            ? 'text-emerald-700 font-medium'
                            : 'text-amber-700 font-medium'
                        }
                      >
                        {selectedStaff.status}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(isAdmin || selectedStaff.id === currentUserId) && (
                    <>
                      <input
                        ref={drawerFileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleDrawerAvatarSelect}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={drawerPhotoBusy}
                        onClick={() => drawerFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2563EB] bg-blue-50 hover:bg-blue-100 disabled:opacity-60 border border-blue-200/80 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {drawerPhotoBusy
                            ? 'កំពុងរក្សាទុករូប...'
                            : selectedStaff.avatarUrl
                              ? 'ប្តូររូប Profile'
                              : 'ដាក់រូប Profile'}
                        </span>
                      </button>
                      {selectedStaff.avatarUrl && (
                        <button
                          type="button"
                          disabled={drawerPhotoBusy}
                          onClick={() => void handleDrawerAvatarRemove()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 disabled:opacity-60 border border-rose-200/80 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>លុបរូប</span>
                        </button>
                      )}
                      {!isEditingProfile && (
                        <button
                          type="button"
                          onClick={() => startEditingProfile(selectedStaff)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>កែប្រវត្តិរូប</span>
                        </button>
                      )}
                    </>
                  )}
                  {isAdmin && !selectedStaff.id.startsWith('admin_') && (
                    <>
                      <button
                        type="button"
                        disabled={drawerQuickCopying}
                        onClick={() => void handleQuickCopyStaffCredential(selectedStaff)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-60 border border-emerald-200/80 rounded-lg transition-colors whitespace-nowrap"
                      >
                        {drawerQuickCopying ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>កំពុងចម្លង...</span>
                          </>
                        ) : drawerQuickCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>បានចម្លងរួច</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>ចម្លង Username &amp; Password</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openSingleCredentialModal(selectedStaff)}
                        title="ទាញយកឯកសារ (.txt)"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>ទាញយក</span>
                      </button>
                    </>
                  )}
                </div>

                {drawerQuickCred && (
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3">
                    <div className="min-w-0 font-mono text-xs space-y-0.5">
                      <p className="text-slate-800 font-semibold truncate select-all">
                        {drawerQuickCred.username}
                      </p>
                      <p className="text-emerald-700 font-bold truncate select-all">
                        {drawerQuickCred.password}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(
                              `${drawerQuickCred.username}\n${drawerQuickCred.password}`
                            );
                            setDrawerQuickCopied(true);
                            window.setTimeout(() => setDrawerQuickCopied(false), 2000);
                          } catch {
                            // Ignore if clipboard is blocked
                          }
                        }}
                        title="ចម្លងម្តងទៀត"
                        className="p-1.5 text-emerald-700 hover:bg-emerald-100 rounded-lg transition-colors"
                      >
                        {drawerQuickCopied ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDrawerQuickCred(null)}
                        title="បិទ"
                        className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {drawerPhotoError && (
                  <div
                    role="alert"
                    className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{drawerPhotoError}</span>
                  </div>
                )}
              </div>

              {isEditingProfile ? (
                <form
                  onSubmit={handleSaveProfileEdit}
                  className="border-t border-slate-100 pt-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold text-slate-700">
                      កែសម្រួលព័ត៌មានប្រវត្តិរូប
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingProfile(false);
                        setEditError('');
                      }}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      បោះបង់
                    </button>
                  </div>

                  {editError && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{editError}</span>
                    </div>
                  )}

                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="edit-staff-name"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        ឈ្មោះពេញ <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="edit-staff-name"
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        maxLength={100}
                        required
                        className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="edit-staff-latin"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        ឈ្មោះឡាតាំង / Username
                      </label>
                      <input
                        id="edit-staff-latin"
                        type="text"
                        value={editLatinName}
                        onChange={(e) => setEditLatinName(e.target.value)}
                        maxLength={100}
                        className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="edit-staff-role"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          មុខតំណែង <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="edit-staff-role"
                          type="text"
                          value={editRole}
                          onChange={(e) => setEditRole(e.target.value)}
                          maxLength={100}
                          required
                          className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="edit-staff-dept"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          ផ្នែក
                        </label>
                        <select
                          id="edit-staff-dept"
                          value={editDepartment}
                          onChange={(e) => setEditDepartment(e.target.value as Department)}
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="edit-staff-phone"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          លេខទូរស័ព្ទ
                        </label>
                        <input
                          id="edit-staff-phone"
                          type="tel"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          maxLength={40}
                          className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="edit-staff-location"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          ទីតាំងការងារ
                        </label>
                        <input
                          id="edit-staff-location"
                          type="text"
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          maxLength={120}
                          className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                        />
                      </div>
                    </div>

                    {isAdmin && (
                      <>
                        <div>
                          <label
                            htmlFor="edit-staff-email"
                            className="block text-xs font-medium text-slate-700 mb-1"
                          >
                            អ៊ីមែល
                          </label>
                          <input
                            id="edit-staff-email"
                            type="email"
                            value={editEmail}
                            onChange={(e) => setEditEmail(e.target.value)}
                            maxLength={160}
                            className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor="edit-staff-manager"
                              className="block text-xs font-medium text-slate-700 mb-1"
                            >
                              អ្នកគ្រប់គ្រងផ្ទាល់
                            </label>
                            <input
                              id="edit-staff-manager"
                              type="text"
                              value={editManager}
                              onChange={(e) => setEditManager(e.target.value)}
                              maxLength={100}
                              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="edit-staff-contract"
                              className="block text-xs font-medium text-slate-700 mb-1"
                            >
                              ថ្ងៃចូលបម្រើការ
                            </label>
                            <input
                              id="edit-staff-contract"
                              type="text"
                              value={editContractDate}
                              onChange={(e) => setEditContractDate(e.target.value)}
                              maxLength={60}
                              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor="edit-staff-status"
                              className="block text-xs font-medium text-slate-700 mb-1"
                            >
                              ស្ថានភាពការងារ
                            </label>
                            <select
                              id="edit-staff-status"
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value as StaffStatus)}
                              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                            >
                              <option value="កំពុងបម្រើការ">កំពុងបម្រើការ</option>
                              <option value="សាកល្បងការងារ">សាកល្បងការងារ</option>
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor="edit-staff-kpi"
                              className="block text-xs font-medium text-slate-700 mb-1"
                            >
                              ពិន្ទុ KPI (%)
                            </label>
                            <input
                              id="edit-staff-kpi"
                              type="number"
                              min={0}
                              max={100}
                              value={editKpiScore}
                              onChange={(e) => setEditKpiScore(Number(e.target.value) || 0)}
                              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                            />
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={editSaving}
                      onClick={() => {
                        setIsEditingProfile(false);
                        setEditError('');
                      }}
                      className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                    >
                      បោះបង់
                    </button>
                    <button
                      type="submit"
                      disabled={editSaving}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 disabled:bg-blue-400 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{editSaving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកការកែប្រែ'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  {/* Personal & Contract Details */}
                  <div className="border-t border-slate-100 pt-5 space-y-3.5">
                <h4 className="text-xs font-semibold text-slate-500">
                  ព័ត៌មានផ្ទាល់ខ្លួន និងកិច្ចសន្យាការងារ
                </h4>
                <dl className="space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="inline-flex items-center gap-2 text-slate-500">
                      <Mail className="w-4 h-4 text-slate-400" />
                      អ៊ីមែល
                    </dt>
                    <dd className="font-mono text-xs text-slate-900 truncate">
                      {selectedStaff.email}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="inline-flex items-center gap-2 text-slate-500">
                      <Phone className="w-4 h-4 text-slate-400" />
                      លេខទូរស័ព្ទ
                    </dt>
                    <dd className="font-mono tabular-nums text-slate-900">
                      {selectedStaff.phone}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="inline-flex items-center gap-2 text-slate-500">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      ថ្ងៃចូលបម្រើការ
                    </dt>
                    <dd className="text-slate-900 font-medium">
                      {selectedStaff.contractDate}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="inline-flex items-center gap-2 text-slate-500">
                      <UserCheck className="w-4 h-4 text-slate-400" />
                      អ្នកគ្រប់គ្រងផ្ទាល់ (Manager)
                    </dt>
                    <dd className="text-slate-900 font-medium">
                      {selectedStaff.manager}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="inline-flex items-center gap-2 text-slate-500">
                      <MapPin className="w-4 h-4 text-slate-400" />
                      ទីតាំងការងារ
                    </dt>
                    <dd className="text-slate-900">{selectedStaff.location}</dd>
                  </div>
                </dl>
              </div>

              {/* Employee CV / Resume Section */}
              <div className="border-t border-slate-100 pt-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#032561]" />
                    <h4 className="text-xs font-semibold text-slate-700">
                      ប្រវត្តិរូបសង្ខេប (CV / Resume)
                    </h4>
                  </div>

                  {(isAdmin || canManageStaffCv || selectedStaff.id === currentUserId) && (
                    <>
                      <input
                        ref={drawerCvFileInputRef}
                        type="file"
                        accept={ACCEPTED_CV_EXTENSIONS}
                        onChange={(e) => void handleDrawerCvSelect(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={drawerCvBusy}
                        onClick={() => drawerCvFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#032561] bg-blue-50 hover:bg-blue-100 disabled:opacity-60 border border-blue-200/80 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {drawerCvBusy
                            ? 'កំពុងរក្សាទុក...'
                            : selectedStaffCv
                              ? 'ប្តូរឯកសារ CV'
                              : 'អាប់ឡូត CV'}
                        </span>
                      </button>
                    </>
                  )}
                </div>

                {drawerCvError && (
                  <div
                    role="alert"
                    className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{drawerCvError}</span>
                  </div>
                )}

                {selectedStaffCv ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 text-[#032561]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {selectedStaffCv.fileName}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 mt-0.5">
                            <span
                              className={`px-1.5 py-0.5 text-[10px] font-mono font-bold border rounded ${
                                getFileExtensionBadge(
                                  selectedStaffCv.fileName,
                                  selectedStaffCv.fileType
                                ).toneClass
                              }`}
                            >
                              {
                                getFileExtensionBadge(
                                  selectedStaffCv.fileName,
                                  selectedStaffCv.fileType
                                ).label
                              }
                            </span>
                            <span className="font-mono">
                              {formatFileSize(selectedStaffCv.fileSize)}
                            </span>
                            <span>· អាប់ឡូត {selectedStaffCv.uploadedAt}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(isPdfFile(selectedStaffCv.fileType, selectedStaffCv.fileName) ||
                        isImageFile(selectedStaffCv.fileType, selectedStaffCv.fileName)) && (
                        <button
                          type="button"
                          onClick={() => setShowCvPreview((prev) => !prev)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#032561] hover:bg-[#043282] rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{showCvPreview ? 'បិទការមើល CV' : 'មើល CV ផ្ទាល់'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void handleDrawerCvDownload(selectedStaff, selectedStaffCv)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>ទាញយក CV</span>
                      </button>
                      {(isAdmin || canManageStaffCv || selectedStaff.id === currentUserId) && (
                        <button
                          type="button"
                          disabled={drawerCvBusy}
                          onClick={() =>
                            void handleDrawerCvRemove(selectedStaff, selectedStaffCv)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>លុប CV</span>
                        </button>
                      )}
                    </div>

                    {showCvPreview && (
                      <div className="pt-2 border-t border-slate-200">
                        {cvPreviewLoading ? (
                          <div className="p-6 text-center text-xs text-slate-500 rounded-lg bg-white border border-slate-200">
                            កំពុងផ្ទុកឯកសារ CV...
                          </div>
                        ) : cvPreviewUrl &&
                          isImageFile(selectedStaffCv.fileType, selectedStaffCv.fileName) ? (
                          <div className="rounded-lg border border-slate-200 bg-white p-2 text-center">
                            <img
                              src={cvPreviewUrl}
                              alt={selectedStaffCv.fileName}
                              className="max-h-72 mx-auto rounded object-contain"
                            />
                          </div>
                        ) : cvPreviewUrl &&
                          isPdfFile(selectedStaffCv.fileType, selectedStaffCv.fileName) ? (
                          <iframe
                            src={cvPreviewUrl}
                            title={selectedStaffCv.fileName}
                            className="w-full h-80 rounded-lg border border-slate-200 bg-white"
                          />
                        ) : (
                          <p className="p-4 text-xs text-slate-500 rounded-lg bg-white border border-slate-200 leading-relaxed">
                            នេះជាឯកសារ CV គំរូក្នុងប្រព័ន្ធ។ សូមចុច «ប្តូរឯកសារ CV» ដើម្បីអាប់ឡូតឯកសារ PDF ឬរូបភាព CV ពិត ហើយមើលផ្ទាល់នៅទីនេះបានភ្លាមៗ។
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ) : isAdmin || canManageStaffCv || selectedStaff.id === currentUserId ? (
                  <button
                    type="button"
                    disabled={drawerCvBusy}
                    onClick={() => drawerCvFileInputRef.current?.click()}
                    className="w-full p-4 rounded-xl border-2 border-dashed border-slate-200 hover:border-[#2563EB] bg-slate-50/70 hover:bg-blue-50/30 transition-colors flex flex-col items-center justify-center gap-1.5 text-center"
                  >
                    <UploadCloud className="w-6 h-6 text-[#2563EB]" />
                    <span className="text-xs font-semibold text-slate-800">
                      ចុចដើម្បីអាប់ឡូតឯកសារ CV បុគ្គលិក
                    </span>
                    <span className="text-[11px] text-slate-500">
                      គាំទ្រ PDF, Word (.doc/.docx), PNG, JPG (អតិបរមា 10MB)
                    </span>
                  </button>
                ) : (
                  <p className="text-xs text-slate-500 bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-3">
                    មិនទាន់មានឯកសារ CV ភ្ជាប់ក្នុងប្រវត្តិរូបនេះនៅឡើយទេ។
                  </p>
                )}
              </div>

              {/* KPI Score Summary */}
              <div className="border-t border-slate-100 pt-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-slate-500">
                    សង្ខេបពិន្ទុវាយតម្លៃ KPI
                  </h4>
                  <span className="text-base font-bold font-mono tabular-nums text-[#2563EB]">
                    {selectedStaff.kpiScore}%
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      selectedStaff.kpiScore >= 85 ? 'bg-emerald-500' : 'bg-[#2563EB]'
                    }`}
                    style={{ width: `${selectedStaff.kpiScore}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500">
                  {selectedStaff.kpiScore >= 90
                    ? 'លទ្ធផលល្អប្រសើរខ្លាំង — លើសគោលដៅកំណត់ប្រចាំត្រីមាស។'
                    : selectedStaff.kpiScore >= 80
                      ? 'លទ្ធផលល្អ — សម្រេចតាមផែនការការងារប្រចាំត្រីមាស។'
                      : 'កំពុងអភិវឌ្ឍ — ត្រូវការការគាំទ្របន្ថែមពីអ្នកគ្រប់គ្រង។'}
                </p>
              </div>

              {/* Completed LMS Courses */}
              <div className="border-t border-slate-100 pt-5 space-y-3">
                <h4 className="text-xs font-semibold text-slate-500">
                  វគ្គសិក្សា LMS ដែលបានបញ្ចប់ ({selectedStaff.completedCourses.length})
                </h4>
                {selectedStaff.completedCourses.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    មិនទាន់មានវគ្គសិក្សាដែលបានបញ្ចប់នៅឡើយទេ។
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {selectedStaff.completedCourses.map((courseTitle) => (
                      <li
                        key={courseTitle}
                        className="flex items-center gap-2.5 text-sm text-slate-800 bg-slate-50 border border-slate-200/80 rounded-lg px-3.5 py-2.5"
                      >
                        <Award className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{courseTitle}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add New Staff Modal */}
      {isAddOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-staff-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 id="add-staff-title" className="text-base font-semibold text-slate-900">
                បន្ថែមបុគ្គលិកថ្មីចូលក្នុងប្រព័ន្ធ
              </h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                aria-label="បិទ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              {/* Profile Photo Picker */}
              <div className="flex items-center gap-4 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                {newAvatarUrl ? (
                  <img
                    src={newAvatarUrl}
                    alt="រូប Profile ថ្មី"
                    className="w-14 h-14 rounded-full object-cover ring-2 ring-indigo-500/75 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-white border border-dashed border-slate-300 text-slate-400 flex items-center justify-center shrink-0">
                    <Camera className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-xs font-semibold text-slate-800">
                    រូបភាព Profile បុគ្គលិក (ជម្រើស)
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={addFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAddAvatarSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => addFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2563EB] bg-white hover:bg-blue-50 border border-blue-200 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{newAvatarUrl ? 'ប្តូររូបភាព' : 'ជ្រើសរើសរូបភាព'}</span>
                    </button>
                    {newAvatarUrl && (
                      <button
                        type="button"
                        onClick={() => setNewAvatarUrl(undefined)}
                        className="px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        លុបរូប
                      </button>
                    )}
                  </div>
                  {addPhotoError && (
                    <p className="text-[11px] text-rose-600">{addPhotoError}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ឈ្មោះជាភាសាខ្មែរ
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="ឧ. ម៉ៅ សុភា"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ឈ្មោះឡាតាំង (ជម្រើស)
                  </label>
                  <input
                    type="text"
                    value={latinName}
                    onChange={(e) => setLatinName(e.target.value)}
                    placeholder="ឧ. Mao Sophea"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    មុខតំណែង
                  </label>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="ឧ. មន្ត្រីធនធានមនុស្ស"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ផ្នែក
                  </label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value as Department)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    អ៊ីមែលការងារ
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="sophea.mao@hrconnect.com.kh"
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    លេខទូរស័ព្ទ
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="012 345 678"
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    អ្នកគ្រប់គ្រងផ្ទាល់
                  </label>
                  <input
                    type="text"
                    value={manager}
                    onChange={(e) => setManager(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ថ្ងៃចូលបម្រើការ
                  </label>
                  <input
                    type="text"
                    value={contractDate}
                    onChange={(e) => setContractDate(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ស្ថានភាព
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as StaffStatus)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  >
                    <option value="កំពុងបម្រើការ">កំពុងបម្រើការ</option>
                    <option value="សាកល្បងការងារ">សាកល្បងការងារ</option>
                  </select>
                </div>
              </div>

              {/* Optional CV Upload in Add New Staff Form */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#032561]" />
                    <span>ឯកសារប្រវត្តិរូបសង្ខេប CV (ជម្រើស)</span>
                  </label>
                  <input
                    ref={addCvFileInputRef}
                    type="file"
                    accept={ACCEPTED_CV_EXTENSIONS}
                    onChange={handleAddCvSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => addCvFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#2563EB] bg-white hover:bg-blue-50 border border-blue-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{newCvFile ? 'ប្តូរ CV' : 'ជ្រើសរើស CV'}</span>
                  </button>
                </div>
                {newCvFile ? (
                  <div className="flex items-center justify-between gap-2 bg-white border border-blue-200/80 rounded-lg px-3 py-2 text-xs">
                    <span className="font-medium text-slate-800 truncate">
                      {newCvFile.name} ({formatFileSize(newCvFile.size)})
                    </span>
                    <button
                      type="button"
                      onClick={() => setNewCvFile(null)}
                      className="text-rose-600 hover:text-rose-700 font-medium shrink-0"
                    >
                      ដកចេញ
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    គាំទ្រឯកសារ PDF, Word (.doc/.docx), PNG, JPG អតិបរមា 10MB
                  </p>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 rounded-lg transition-colors"
                >
                  បោះបង់
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors"
                >
                  រក្សាទុកបុគ្គលិក
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Admin-Only Username & Password Issuance & Download Modal */}
      {credModalMode && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cred-modal-title"
          onClick={closeCredentialModal}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </span>
                <h3 id="cred-modal-title" className="text-base font-semibold text-slate-900 truncate">
                  {credModalMode === 'single' && credTargetMember
                    ? `ទាញយក Username & Password — ${credTargetMember.name}`
                    : `ទាញយក Username & Password (${eligibleCredentialStaff.length} នាក់)`}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeCredentialModal}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                aria-label="បិទ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {!adminSessionToken ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 space-y-1.5">
                    <p className="font-semibold flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>ត្រូវការផ្ទៀងផ្ទាត់សិទ្ធិ Admin ជាមុនសិន</span>
                    </p>
                    <p className="text-xs leading-relaxed text-amber-800">
                      ដើម្បីសុវត្ថិភាពពាក្យសម្ងាត់បុគ្គលិក សូមផ្ទៀងផ្ទាត់ពាក្យសម្ងាត់ Admin នៅក្នុងផ្នែក «បង្កើតគណនីបុគ្គលិក» ជាមុនសិន រួចត្រឡប់មកទាញយក Username និង Password បានភ្លាមៗ។
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={closeCredentialModal}
                      className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200/70 rounded-lg transition-colors"
                    >
                      បិទ
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closeCredentialModal();
                        onOpenAdminUnlock();
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>ទៅផ្ទៀងផ្ទាត់សិទ្ធិ Admin</span>
                    </button>
                  </div>
                </div>
              ) : !issuedList ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm text-slate-700 space-y-2">
                    {credModalMode === 'single' && credTargetMember ? (
                      <>
                        <p className="font-semibold text-slate-900">
                          បុគ្គលិក៖ {credTargetMember.name} ({credTargetMember.employeeCode})
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          ប្រព័ន្ធនឹងបង្កើតគណនីចូលប្រើប្រាស់ (ឬកំណត់ពាក្យសម្ងាត់បណ្តោះអាសន្នថ្មី ប្រសិនបើមានគណនីរួចហើយ) ដែលអាចប្រើចូលកម្មវិធីបានភ្លាមៗ រួចទាញយកឯកសារ <span className="font-mono font-semibold">.txt</span> មាន Username និង Password ជូនអ្នក។
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-semibold text-slate-900">
                          បុគ្គលិកសរុបចំនួន {Math.min(eligibleCredentialStaff.length, 100)} នាក់
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          ប្រព័ន្ធនឹងបង្កើត ឬកំណត់ពាក្យសម្ងាត់ថ្មីជូនបុគ្គលិកគ្រប់រូបក្នុងបញ្ជីនេះ ដោយអ៊ិនគ្រីបសុវត្ថិភាពលើម៉ាស៊ីនមេ រួចទាញយកឯកសារ Excel (<span className="font-mono font-semibold">.csv</span>) មាន Username និង Password ពេញលេញ។
                        </p>
                      </>
                    )}
                    <p className="text-[11px] text-emerald-700 flex items-center gap-1.5 pt-1">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>ពាក្យសម្ងាត់ត្រូវបានបង្ហាញតែម្តងគត់ និងមិនរក្សាទុកជាអក្សរធម្មតាលើម៉ាស៊ីនមេឡើយ។</span>
                    </p>
                  </div>

                  {credError && (
                    <div
                      role="alert"
                      className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{credError}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={credLoading}
                      onClick={closeCredentialModal}
                      className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200/70 rounded-lg transition-colors"
                    >
                      បោះបង់
                    </button>
                    <button
                      type="button"
                      disabled={credLoading}
                      onClick={() => void handleIssueAndDownloadCredentials()}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors"
                    >
                      {credLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>កំពុងបង្កើត និងទាញយក...</span>
                        </>
                      ) : (
                        <>
                          {credModalMode === 'bulk' ? (
                            <FileSpreadsheet className="w-4 h-4" />
                          ) : (
                            <Download className="w-4 h-4" />
                          )}
                          <span>បង្កើត និងទាញយក Username &amp; Password</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      ឯកសារ Username &amp; Password ត្រូវបានទាញយកដោយជោគជ័យ! អ្នកក៏អាចចម្លង ឬទាញយកម្តងទៀតមុនពេលបិទផ្ទាំងនេះ។
                    </span>
                  </div>

                  {issuedList.length === 1 ? (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-500">Username</span>
                        <span className="font-mono font-semibold text-slate-900 select-all">
                          {issuedList[0].username}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-500">Password</span>
                        <span className="font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md select-all">
                          {issuedList[0].password}
                        </span>
                      </div>
                      <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyCredential(issuedList[0])}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                        >
                          {copiedKey === issuedList[0].username ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span>បានចម្លងរួច</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>ចម្លង Username &amp; Password</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadSingleCredentialTxt(issuedList[0])}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2563EB] bg-blue-50 hover:bg-blue-100 border border-blue-200/80 rounded-lg transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>ទាញយកឯកសារ (.txt) ម្តងទៀត</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                            <tr className="text-slate-600">
                              <th className="py-2 px-3">Username</th>
                              <th className="py-2 px-3">Password</th>
                              <th className="py-2 px-3 text-right">ចម្លង</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {issuedList.map((row) => (
                              <tr key={row.username} className="hover:bg-slate-50/70">
                                <td className="py-2 px-3 font-mono text-slate-700 select-all whitespace-nowrap">
                                  {row.username}
                                </td>
                                <td className="py-2 px-3 font-mono font-semibold text-emerald-700 select-all whitespace-nowrap">
                                  {row.password}
                                </td>
                                <td className="py-2 px-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyCredential(row)}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-[#2563EB] bg-slate-100 hover:bg-blue-50 rounded-md transition-colors"
                                  >
                                    {copiedKey === row.username ? (
                                      <Check className="w-3 h-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <button
                        type="button"
                        onClick={() => downloadBulkCredentialsCsv(issuedList)}
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                        <span>ទាញយកឯកសារ Excel (.csv) ម្តងទៀត</span>
                      </button>
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={closeCredentialModal}
                      className="px-5 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      រួចរាល់ និងបិទ
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
