import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronUp,
  Clock,
  Download,
  Eye,
  FileText,
  ListPlus,
  MessageSquare,
  Paperclip,
  PenLine,
  Printer,
  RotateCcw,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Department,
  EmployeeWorkReport,
  StaffMember,
  WorkReportPriority,
  WorkReportStatus,
  WorkReportType,
} from '../types/hr';
import {
  DEPARTMENTS,
  WORK_REPORT_RECIPIENTS,
  WORK_REPORT_TYPES,
} from '../data/mockData';
import {
  ACCEPTED_DOCUMENT_EXTENSIONS,
  formatFileSize,
  getFileExtensionBadge,
  getUploadedFileBlob,
  isImageFile,
  MAX_DOCUMENT_FILE_SIZE_BYTES,
  saveUploadedFileBlob,
  triggerBlobDownload,
} from '../utils/documentStorage';

interface WorkReportsViewProps {
  currentUser: StaffMember;
  reports: EmployeeWorkReport[];
  isAdmin: boolean;
  isOwner?: boolean;
  canReviewAllReports: boolean;
  onSubmitReport: (
    draft: Omit<
      EmployeeWorkReport,
      'id' | 'reportCode' | 'submittedAt' | 'status'
    >
  ) => Promise<EmployeeWorkReport> | EmployeeWorkReport;
  onUpdateReport?: (
    id: string,
    draft: Omit<
      EmployeeWorkReport,
      'id' | 'reportCode' | 'submittedAt' | 'status'
    >
  ) => void;
  onReviewReport: (
    id: string,
    status: WorkReportStatus,
    feedback: string
  ) => void;
  onDeleteReport: (id: string) => void;
  openSubmitModalSignal?: number;
  searchQuery: string;
}

interface WorkReportDraftStorage {
  reportType: WorkReportType;
  priority: WorkReportPriority;
  recipientManager: string;
  reportDate: string;
  title: string;
  completedTasks: string;
  challenges: string;
  nextPlan: string;
  savedAt: string;
}

const WORK_REPORT_TEMPLATES: Record<
  WorkReportType,
  {
    label: string;
    titleSample: string;
    completedTasks: string;
    challenges: string;
    nextPlan: string;
  }
> = {
  'របាយការណ៍ប្រចាំថ្ងៃ': {
    label: 'គំរូប្រចាំថ្ងៃ',
    titleSample: 'របាយការណ៍ការងារប្រចាំថ្ងៃ',
    completedTasks:
      '- ការងារទី ១៖ \n- ការងារទី ២៖ \n- ការងារសម្រេចបន្ថែម៖ ',
    challenges: '- បញ្ហាប្រឈម ឬចំណុចត្រូវការជំនួយ៖ ',
    nextPlan: '- ផែនការការងារថ្ងៃស្អែក៖ ',
  },
  'របាយការណ៍ប្រចាំសប្តាហ៍': {
    label: 'គំរូប្រចាំសប្តាហ៍',
    titleSample: 'សង្ខេបលទ្ធផលការងារប្រចាំសប្តាហ៍',
    completedTasks:
      '- សមិទ្ធផលសំខាន់ៗប្រចាំសប្តាហ៍៖ \n- លទ្ធផល KPI / តួលេខសម្រេចបាន៖ \n- កិច្ចប្រជុំ និងការសម្របសម្រួល៖ ',
    challenges: '- ឧបសគ្គ និងសំណូមពរជូនថ្នាក់លើ៖ ',
    nextPlan: '- គោលដៅអនុវត្តសម្រាប់សប្តាហ៍បន្ទាប់៖ ',
  },
  'របាយការណ៍ប្រចាំខែ': {
    label: 'គំរូប្រចាំខែ',
    titleSample: 'របាយការណ៍បូកសរុបការងារប្រចាំខែ',
    completedTasks:
      '- សរុបលទ្ធផលការងារ និងគម្រោងសម្រេចបានក្នុងខែ៖ \n- ការប្រៀបធៀបលទ្ធផលធៀបនឹងគោលដៅ៖ \n- ចំណុចខ្លាំង និងបទពិសោធន៍ទទួលបាន៖ ',
    challenges: '- បញ្ហាប្រឈម និងដំណោះស្រាយស្នើសុំ៖ ',
    nextPlan: '- ផែនការយុទ្ធសាស្ត្រសម្រាប់ខែថ្មី៖ ',
  },
  'របាយការណ៍បន្ទាន់ / បញ្ហាការងារ': {
    label: 'គំរូបញ្ហាបន្ទាន់',
    titleSample: 'របាយការណ៍បន្ទាន់អំពីបញ្ហាការងារ',
    completedTasks:
      '- សង្ខេបហេតុការណ៍ ឬបញ្ហាដែលបានកើតឡើង៖ \n- ផលប៉ះពាល់បច្ចុប្បន្ន៖ \n- វិធានការដោះស្រាយបឋមដែលបានអនុវត្ត៖ ',
    challenges: '- ជំនួយ ឬការសម្រេចចិត្តបន្ទាន់ដែលត្រូវការពីថ្នាក់លើ៖ ',
    nextPlan: '- ជំហានតាមដាន និងបង្ការបន្ត៖ ',
  },
};

function getDraftStorageKey(userId: string): string {
  return `hrc_work_report_draft_v1_${userId}`;
}

function loadSavedDraft(userId: string): WorkReportDraftStorage | null {
  try {
    const raw = window.localStorage.getItem(getDraftStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkReportDraftStorage>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      reportType: parsed.reportType || 'របាយការណ៍ប្រចាំថ្ងៃ',
      priority: parsed.priority || 'ធម្មតា',
      recipientManager: parsed.recipientManager || WORK_REPORT_RECIPIENTS[0],
      reportDate: parsed.reportDate || new Date().toISOString().slice(0, 10),
      title: typeof parsed.title === 'string' ? parsed.title : '',
      completedTasks:
        typeof parsed.completedTasks === 'string' ? parsed.completedTasks : '',
      challenges: typeof parsed.challenges === 'string' ? parsed.challenges : '',
      nextPlan: typeof parsed.nextPlan === 'string' ? parsed.nextPlan : '',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    };
  } catch {
    return null;
  }
}

function persistDraft(userId: string, draft: WorkReportDraftStorage): void {
  try {
    window.localStorage.setItem(
      getDraftStorageKey(userId),
      JSON.stringify(draft)
    );
  } catch {
    // Ignore storage quota errors
  }
}

function removeSavedDraft(userId: string): void {
  try {
    window.localStorage.removeItem(getDraftStorageKey(userId));
  } catch {
    // Ignore storage errors
  }
}

function compressAttachmentImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('មិនអាចអានឯកសាររូបភាពបានទេ។'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ទម្រង់រូបភាពមិនត្រឹមត្រូវទេ។'));
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('មិនអាចដំណើរការរូបភាពបានទេ។'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const WorkReportsView: React.FC<WorkReportsViewProps> = ({
  currentUser,
  reports,
  isAdmin,
  isOwner = false,
  canReviewAllReports,
  onSubmitReport,
  onUpdateReport,
  onReviewReport,
  onDeleteReport,
  openSubmitModalSignal = 0,
  searchQuery,
}) => {
  const [localSearch, setLocalSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | WorkReportType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkReportStatus>('all');
  const [deptFilter, setDeptFilter] = useState<'all' | Department>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'hr' | 'staff' | 'mine'>(
    canReviewAllReports ? 'all' : 'mine'
  );

  // Inline Employee Report Writer state (always open by default for staff, toggleable for all)
  const initialDraft = useMemo(
    () => loadSavedDraft(currentUser.id),
    [currentUser.id]
  );
  const [isComposerOpen, setIsComposerOpen] = useState<boolean>(
    () => !canReviewAllReports || Boolean(initialDraft?.title || initialDraft?.completedTasks)
  );
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [reportType, setReportType] = useState<WorkReportType>(
    initialDraft?.reportType || 'របាយការណ៍ប្រចាំថ្ងៃ'
  );
  const [priority, setPriority] = useState<WorkReportPriority>(
    initialDraft?.priority || 'ធម្មតា'
  );
  const [recipientManager, setRecipientManager] = useState<string>(
    initialDraft?.recipientManager || WORK_REPORT_RECIPIENTS[0]
  );
  const [reportDate, setReportDate] = useState<string>(
    () => initialDraft?.reportDate || new Date().toISOString().slice(0, 10)
  );
  const [title, setTitle] = useState(initialDraft?.title || '');
  const [completedTasks, setCompletedTasks] = useState(
    initialDraft?.completedTasks || ''
  );
  const [challenges, setChallenges] = useState(initialDraft?.challenges || '');
  const [nextPlan, setNextPlan] = useState(initialDraft?.nextPlan || '');
  const [draftSavedLabel, setDraftSavedLabel] = useState<string | null>(
    initialDraft?.savedAt ? `បានផ្ទុកព្រាង (${initialDraft.savedAt})` : null
  );
  const [attachmentUrl, setAttachmentUrl] = useState<string | undefined>(undefined);
  const [attachmentName, setAttachmentName] = useState<string | undefined>(undefined);
  const [attachmentMimeType, setAttachmentMimeType] = useState<string | undefined>(undefined);
  const [attachmentSize, setAttachmentSize] = useState<number | undefined>(undefined);
  const [attachmentFileId, setAttachmentFileId] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState('');

  // Detail & Manager Review modal state
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const composerRef = useRef<HTMLElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const openAndFocusComposer = () => {
    setIsComposerOpen(true);
    window.requestAnimationFrame(() => {
      composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      titleInputRef.current?.focus();
    });
  };

  useEffect(() => {
    if (openSubmitModalSignal > 0) {
      openAndFocusComposer();
    }
  }, [openSubmitModalSignal]);

  const recipientOptions = useMemo(() => {
    const set = new Set<string>(WORK_REPORT_RECIPIENTS);
    if (currentUser.manager && currentUser.manager.trim()) {
      set.add(currentUser.manager.trim());
    }
    return Array.from(set);
  }, [currentUser.manager]);

  const isOwnReport = (report: EmployeeWorkReport) =>
    report.authorId === currentUser.id ||
    report.authorName.trim() === currentUser.name.trim();

  const canEditReport = (report: EmployeeWorkReport) =>
    Boolean(onUpdateReport) &&
    isOwnReport(report) &&
    (report.status === 'កំពុងរង់ចាំពិនិត្យ' ||
      report.status === 'ត្រូវកែសម្រួលបន្ថែម');

  // Privacy scoping: Owner, HR & Admin see all employee & HR reports; regular employees see only their own reports
  const scopedReports = useMemo(() => {
    if (!canReviewAllReports || scopeFilter === 'mine') {
      return reports.filter(
        (r) =>
          r.authorId === currentUser.id ||
          r.authorName.trim() === currentUser.name.trim()
      );
    }
    if (scopeFilter === 'hr') {
      return reports.filter((r) => r.department === 'ផ្នែកធនធានមនុស្ស');
    }
    if (scopeFilter === 'staff') {
      return reports.filter(
        (r) =>
          r.department !== 'ផ្នែកធនធានមនុស្ស' &&
          r.department !== 'ផ្នែក Owner / Founder'
      );
    }
    return reports;
  }, [reports, canReviewAllReports, scopeFilter, currentUser]);

  const effectiveQuery = (localSearch || searchQuery).trim().toLowerCase();
  const filteredReports = useMemo(() => {
    return scopedReports.filter((r) => {
      const matchesType = typeFilter === 'all' || r.reportType === typeFilter;
      const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
      const matchesDept =
        !canReviewAllReports || deptFilter === 'all' || r.department === deptFilter;
      const matchesQuery =
        !effectiveQuery ||
        r.title.toLowerCase().includes(effectiveQuery) ||
        r.authorName.toLowerCase().includes(effectiveQuery) ||
        r.department.toLowerCase().includes(effectiveQuery) ||
        r.completedTasks.toLowerCase().includes(effectiveQuery) ||
        r.reportCode.toLowerCase().includes(effectiveQuery);
      return matchesType && matchesStatus && matchesDept && matchesQuery;
    });
  }, [
    scopedReports,
    typeFilter,
    statusFilter,
    deptFilter,
    canReviewAllReports,
    effectiveQuery,
  ]);

  const selectedReport =
    reports.find((r) => r.id === selectedReportId) || null;

  const pendingCount = scopedReports.filter(
    (r) => r.status === 'កំពុងរង់ចាំពិនិត្យ'
  ).length;
  const reviewedCount = scopedReports.filter(
    (r) => r.status === 'ថ្នាក់លើបានពិនិត្យ'
  ).length;
  const revisionCount = scopedReports.filter(
    (r) => r.status === 'ត្រូវកែសម្រួលបន្ថែម'
  ).length;

  const openReportDetail = (report: EmployeeWorkReport) => {
    setSelectedReportId(report.id);
    setFeedbackDraft(report.managerFeedback || '');
  };

  const handleAttachmentChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');

    if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
      setFormError('ទំហំឯកសារធំពេក (អតិបរមា 10MB)។');
      return;
    }

    try {
      const fileId = `wr-file-${Date.now()}`;
      await saveUploadedFileBlob(fileId, file);
      setAttachmentFileId(fileId);
      setAttachmentName(file.name);
      setAttachmentMimeType(file.type || 'application/octet-stream');
      setAttachmentSize(file.size);

      if (isImageFile(file.type, file.name)) {
        const compressed = await compressAttachmentImage(file);
        setAttachmentUrl(compressed);
      } else {
        setAttachmentUrl(undefined);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'មិនអាចភ្ជាប់ឯកសារបានទេ។'
      );
    }
  };

  const handleDownloadReportAttachment = async (report: EmployeeWorkReport) => {
    if (report.attachmentFileId) {
      const stored = await getUploadedFileBlob(report.attachmentFileId);
      if (stored?.blob) {
        triggerBlobDownload(stored.blob, report.attachmentName || stored.name);
        return;
      }
    }
    if (report.attachmentUrl) {
      const link = document.createElement('a');
      link.href = report.attachmentUrl;
      link.download = report.attachmentName || `${report.reportCode}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const resetComposerForm = () => {
    setEditingReportId(null);
    setReportType('របាយការណ៍ប្រចាំថ្ងៃ');
    setPriority('ធម្មតា');
    setRecipientManager(WORK_REPORT_RECIPIENTS[0]);
    setReportDate(new Date().toISOString().slice(0, 10));
    setTitle('');
    setCompletedTasks('');
    setChallenges('');
    setNextPlan('');
    setAttachmentUrl(undefined);
    setAttachmentName(undefined);
    setAttachmentMimeType(undefined);
    setAttachmentSize(undefined);
    setAttachmentFileId(undefined);
    setFormError('');
    setDraftSavedLabel(null);
  };

  const handleSaveDraft = () => {
    const nowLabel = new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    persistDraft(currentUser.id, {
      reportType,
      priority,
      recipientManager,
      reportDate,
      title,
      completedTasks,
      challenges,
      nextPlan,
      savedAt: nowLabel,
    });
    setDraftSavedLabel(`បានរក្សាទុកព្រាងនៅម៉ោង ${nowLabel}`);
  };

  const handleApplyTemplate = (templateType: WorkReportType) => {
    const tpl = WORK_REPORT_TEMPLATES[templateType];
    setReportType(templateType);
    setFormError('');
    if (!title.trim()) {
      setTitle(`${tpl.titleSample} (${reportDate})`);
    }
    if (!completedTasks.trim()) {
      setCompletedTasks(tpl.completedTasks);
    }
    if (!challenges.trim()) {
      setChallenges(tpl.challenges);
    }
    if (!nextPlan.trim()) {
      setNextPlan(tpl.nextPlan);
    }
  };

  const handleAppendBullet = () => {
    setCompletedTasks((prev) => {
      if (!prev.trim()) return '- ';
      return prev.endsWith('\n') ? `${prev}- ` : `${prev}\n- `;
    });
  };

  const handleEditReport = (report: EmployeeWorkReport) => {
    setEditingReportId(report.id);
    setReportType(report.reportType);
    setPriority(report.priority);
    setRecipientManager(report.recipientManager);
    setReportDate(report.reportDate);
    setTitle(report.title);
    setCompletedTasks(report.completedTasks);
    setChallenges(report.challenges || '');
    setNextPlan(report.nextPlan || '');
    setAttachmentUrl(report.attachmentUrl);
    setAttachmentName(report.attachmentName);
    setAttachmentMimeType(report.attachmentMimeType);
    setAttachmentSize(report.attachmentSize);
    setAttachmentFileId(report.attachmentFileId);
    setFormError('');
    setDraftSavedLabel(null);
    setSelectedReportId(null);
    openAndFocusComposer();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!title.trim() || !completedTasks.trim()) {
      setFormError('សូមបំពេញប្រធានបទ និងលទ្ធផលការងារសម្រេចបានជាមុនសិន។');
      return;
    }

    const payload: Omit<
      EmployeeWorkReport,
      'id' | 'reportCode' | 'submittedAt' | 'status'
    > = {
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
      department: currentUser.department,
      recipientManager: recipientManager.trim() || WORK_REPORT_RECIPIENTS[0],
      reportType,
      priority,
      reportDate: reportDate || new Date().toISOString().slice(0, 10),
      title: title.trim(),
      completedTasks: completedTasks.trim(),
      challenges: challenges.trim() || undefined,
      nextPlan: nextPlan.trim() || undefined,
      attachmentUrl,
      attachmentName,
      attachmentMimeType,
      attachmentSize,
      attachmentFileId,
    };

    if (editingReportId && onUpdateReport) {
      onUpdateReport(editingReportId, payload);
      resetComposerForm();
      if (canReviewAllReports) {
        setIsComposerOpen(false);
      }
      return;
    }

    const created = await onSubmitReport(payload);
    removeSavedDraft(currentUser.id);
    resetComposerForm();
    if (canReviewAllReports) {
      setIsComposerOpen(false);
    }
    openReportDetail(created);
  };

  const getStatusMeta = (status: WorkReportStatus) => {
    if (status === 'ថ្នាក់លើបានពិនិត្យ') {
      return {
        dot: 'bg-emerald-500',
        text: 'text-emerald-700',
        label: 'HR បានពិនិត្យ',
      };
    }
    if (status === 'ត្រូវកែសម្រួលបន្ថែម') {
      return {
        dot: 'bg-rose-500',
        text: 'text-rose-700',
        label: 'ត្រូវកែសម្រួលបន្ថែម',
      };
    }
    return {
      dot: 'bg-amber-500',
      text: 'text-amber-700',
      label: 'កំពុងរង់ចាំ HR ពិនិត្យ',
    };
  };

  const getPriorityClass = (p: WorkReportPriority) => {
    if (p === 'បន្ទាន់') return 'text-rose-700 font-semibold';
    if (p === 'សំខាន់') return 'text-amber-700 font-semibold';
    return 'text-slate-500';
  };

  return (
    <div className="space-y-6">
      {/* Top Summary & Action Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <div>
              <p className="text-xs text-slate-500">
                {!canReviewAllReports || scopeFilter === 'mine'
                  ? 'របាយការណ៍របស់ខ្ញុំសរុប'
                  : scopeFilter === 'hr'
                    ? 'របាយការណ៍ពីផ្នែក HR សរុប'
                    : scopeFilter === 'staff'
                      ? 'របាយការណ៍ពីបុគ្គលិកសរុប'
                      : isOwner || isAdmin
                        ? 'របាយការណ៍ពីបុគ្គលិក និង HR សរុប'
                        : 'របាយការណ៍បុគ្គលិកសរុប'}
              </p>
              <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {scopedReports.length}
              </p>
            </div>
            <div className="h-9 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-500">កំពុងរង់ចាំ HR ពិនិត្យ</p>
              <p className="text-2xl font-bold text-amber-600 font-mono tabular-nums mt-0.5">
                {pendingCount}
              </p>
            </div>
            <div className="h-9 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-500">HR បានពិនិត្យរួច</p>
              <p className="text-2xl font-bold text-emerald-600 font-mono tabular-nums mt-0.5">
                {reviewedCount}
              </p>
            </div>
            {revisionCount > 0 && (
              <>
                <div className="h-9 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
                <div>
                  <p className="text-xs text-slate-500">ត្រូវកែសម្រួលបន្ថែម</p>
                  <p className="text-2xl font-bold text-rose-600 font-mono tabular-nums mt-0.5">
                    {revisionCount}
                  </p>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (isComposerOpen && !editingReportId) {
                setIsComposerOpen(false);
              } else {
                setFormError('');
                openAndFocusComposer();
              }
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            {isComposerOpen && !editingReportId ? (
              <>
                <ChevronUp className="w-4 h-4" />
                <span>បង្រួមកន្លែងសរសេរ</span>
              </>
            ) : (
              <>
                <PenLine className="w-4 h-4" />
                <span>សរសេររបាយការណ៍ថ្មី</span>
              </>
            )}
          </button>
        </div>

        {/* Filter Controls */}
        <div className="pt-4 border-t border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {canReviewAllReports && (
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setScopeFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    scopeFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isOwner || isAdmin ? 'ទាំងអស់ (បុគ្គលិក + HR)' : 'របាយការណ៍ទាំងអស់'}
                </button>
                {(isOwner || isAdmin) && (
                  <>
                    <button
                      type="button"
                      onClick={() => setScopeFilter('hr')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        scopeFilter === 'hr'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ពីផ្នែក HR
                    </button>
                    <button
                      type="button"
                      onClick={() => setScopeFilter('staff')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        scopeFilter === 'staff'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ពីបុគ្គលិក
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setScopeFilter('mine')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    scopeFilter === 'mine'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  របស់ខ្ញុំ
                </button>
              </div>
            )}

            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="ស្វែងរកតាមប្រធានបទ ឈ្មោះ ឬលេខកូដ..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as 'all' | WorkReportType)
              }
              aria-label="ត្រងតាមប្រភេទរបាយការណ៍"
              className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
            >
              <option value="all">គ្រប់ប្រភេទរបាយការណ៍</option>
              {WORK_REPORT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | WorkReportStatus)
              }
              aria-label="ត្រងតាមស្ថានភាពពិនិត្យ"
              className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
            >
              <option value="all">គ្រប់ស្ថានភាព</option>
              <option value="កំពុងរង់ចាំពិនិត្យ">កំពុងរង់ចាំ HR ពិនិត្យ</option>
              <option value="ថ្នាក់លើបានពិនិត្យ">HR បានពិនិត្យ</option>
              <option value="ត្រូវកែសម្រួលបន្ថែម">ត្រូវកែសម្រួលបន្ថែម</option>
            </select>

            {canReviewAllReports && scopeFilter === 'all' && (
              <select
                value={deptFilter}
                onChange={(e) =>
                  setDeptFilter(e.target.value as 'all' | Department)
                }
                aria-label="ត្រងតាមផ្នែក"
                className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
              >
                <option value="all">គ្រប់ផ្នែកទាំងអស់</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </section>

      {/* Inline Employee Report Writing Workspace */}
      {isComposerOpen && (
        <section
          ref={composerRef}
          aria-labelledby="report-composer-title"
          className="bg-white border border-blue-200 rounded-2xl shadow-xs overflow-hidden"
        >
          <div className="px-6 py-4 bg-gradient-to-r from-blue-50/80 to-slate-50 border-b border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                <PenLine className="w-5 h-5" />
              </div>
              <div>
                <h2
                  id="report-composer-title"
                  className="text-base font-bold text-slate-900"
                >
                  {editingReportId
                    ? 'កែសម្រួល និងផ្ញើរបាយការណ៍ឡើងវិញ'
                    : 'កន្លែងបុគ្គលិកសរសេររបាយការណ៍ការងារ'}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  អ្នកសរសេរ៖ <strong className="font-semibold">{currentUser.name}</strong> ·{' '}
                  {currentUser.role} ({currentUser.department})
                  {draftSavedLabel && (
                    <span className="ml-2 text-emerald-700 font-medium">
                      · {draftSavedLabel}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 mr-1">
                <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>គំរូរហ័ស៖</span>
              </span>
              {WORK_REPORT_TYPES.map((tplType) => (
                <button
                  key={tplType}
                  type="button"
                  onClick={() => handleApplyTemplate(tplType)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    reportType === tplType
                      ? 'bg-blue-50 border-blue-300 text-[#2563EB]'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-blue-200 hover:text-[#2563EB]'
                  }`}
                >
                  {WORK_REPORT_TEMPLATES[tplType].label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
            {formError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ប្រភេទរបាយការណ៍ <span className="text-rose-600">*</span>
                </label>
                <select
                  value={reportType}
                  onChange={(e) =>
                    setReportType(e.target.value as WorkReportType)
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                >
                  {WORK_REPORT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ផ្ញើជូនថ្នាក់លើ <span className="text-rose-600">*</span>
                </label>
                <select
                  value={recipientManager}
                  onChange={(e) => setRecipientManager(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                >
                  {recipientOptions.map((mgr) => (
                    <option key={mgr} value={mgr}>
                      {mgr}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  កាលបរិច្ឆេទរបាយការណ៍
                </label>
                <input
                  type="date"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  កម្រិតអាទិភាព
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['ធម្មតា', 'សំខាន់', 'បន្ទាន់'] as WorkReportPriority[]).map(
                    (level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setPriority(level)}
                        className={`py-2 px-2 text-xs font-medium rounded-lg border transition-colors ${
                          priority === level
                            ? level === 'បន្ទាន់'
                              ? 'border-rose-500 bg-rose-50 text-rose-700'
                              : level === 'សំខាន់'
                                ? 'border-amber-500 bg-amber-50 text-amber-700'
                                : 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {level}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  ប្រធានបទរបាយការណ៍ <span className="text-rose-600">*</span>
                </label>
                <span className="text-[11px] font-mono text-slate-400">
                  {title.length}/160
                </span>
              </div>
              <input
                ref={titleInputRef}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="ឧ. របាយការណ៍លទ្ធផលការងារប្រចាំថ្ងៃ ឬ សង្ខេបការងារប្រចាំសប្តាហ៍"
                required
                maxLength={160}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  ខ្លឹមសារ និងលទ្ធផលការងារសម្រេចបាន{' '}
                  <span className="text-rose-600">*</span>
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleAppendBullet}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:text-blue-700"
                  >
                    <ListPlus className="w-3.5 h-3.5" />
                    <span>បន្ថែមចំណុច (-)</span>
                  </button>
                  <span className="text-[11px] font-mono text-slate-400">
                    {completedTasks.length}/2000
                  </span>
                </div>
              </div>
              <textarea
                rows={6}
                value={completedTasks}
                onChange={(e) => setCompletedTasks(e.target.value)}
                placeholder="- សរសេរលម្អិតពីការងារដែលអ្នកបានអនុវត្តសម្រេច តួលេខលទ្ធផល ឬវឌ្ឍនភាពគម្រោង..."
                required
                maxLength={2000}
                className="w-full px-3.5 py-2.5 text-sm leading-relaxed border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  បញ្ហាប្រឈម ឬសំណូមពរជូនថ្នាក់លើ (បើមាន)
                </label>
                <textarea
                  rows={3}
                  value={challenges}
                  onChange={(e) => setChallenges(e.target.value)}
                  placeholder="បញ្ជាក់បញ្ហាដែលជួបប្រទះ ឬជំនួយដែលត្រូវការពីថ្នាក់លើ..."
                  maxLength={1000}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ផែនការការងារបន្ទាប់ (បើមាន)
                </label>
                <textarea
                  rows={3}
                  value={nextPlan}
                  onChange={(e) => setNextPlan(e.target.value)}
                  placeholder="គម្រោងការងារដែលនឹងអនុវត្តនៅថ្ងៃស្អែក ឬសប្តាហ៍ក្រោយ..."
                  maxLength={1000}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
              </div>
            </div>

            {/* Optional Document / Photo Attachment */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                អាប់ឡូតឯកសារ ឬរូបភាពភ្ជាប់ (PDF, Word, Excel, PowerPoint, PNG/JPG)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_DOCUMENT_EXTENSIONS}
                onChange={(e) => void handleAttachmentChange(e)}
                className="hidden"
              />
              {attachmentUrl || attachmentFileId ? (
                <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="flex items-center gap-3 min-w-0">
                    {attachmentUrl ? (
                      <img
                        src={attachmentUrl}
                        alt={attachmentName || 'ឯកសារភ្ជាប់'}
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-[#2563EB]" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {attachmentName || 'ឯកសារភ្ជាប់'}
                      </p>
                      <p className="text-[11px] text-emerald-700">
                        បានអាប់ឡូតភ្ជាប់រួចរាល់
                        {attachmentSize ? ` · ${formatFileSize(attachmentSize)}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachmentUrl(undefined);
                      setAttachmentName(undefined);
                      setAttachmentMimeType(undefined);
                      setAttachmentSize(undefined);
                      setAttachmentFileId(undefined);
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                    aria-label="ដកឯកសារភ្ជាប់"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2.5 px-4 border border-dashed border-slate-300 hover:border-[#2563EB] rounded-xl text-xs font-medium text-slate-600 hover:text-[#2563EB] flex items-center justify-center gap-2 transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>ជ្រើសរើសឯកសារអាប់ឡូត (PDF / Word / Excel / រូបភាព)</span>
                </button>
              )}
            </div>

            <div className="pt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                {!editingReportId && (
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>រក្សាទុកព្រាង</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!editingReportId) {
                      removeSavedDraft(currentUser.id);
                    }
                    resetComposerForm();
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  {editingReportId ? 'បោះបង់ការកែសម្រួល' : 'សម្អាតទម្រង់'}
                </button>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-xl transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>
                  {editingReportId
                    ? 'រក្សាទុក និងផ្ញើឡើងវិញ'
                    : 'បញ្ជូនរបាយការណ៍ជូនថ្នាក់លើ'}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Reports List */}
      {filteredReports.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <FileText className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">
            មិនទាន់មានរបាយការណ៍ជូនថ្នាក់លើនៅឡើយទេ
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            សរសេររបាយការណ៍នៅប្រអប់ខាងលើ ឬចុចប៊ូតុង «សរសេររបាយការណ៍ថ្មី» ដើម្បីរាយការណ៍លទ្ធផលការងារប្រចាំថ្ងៃ ប្រចាំសប្តាហ៍ ឬបញ្ហាការងារជូនគណៈគ្រប់គ្រង។
          </p>
          <button
            type="button"
            onClick={openAndFocusComposer}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors"
          >
            <PenLine className="w-3.5 h-3.5" />
            <span>សរសេររបាយការណ៍ដំបូង</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReports.map((report) => {
            const statusMeta = getStatusMeta(report.status);
            const isOwn = isOwnReport(report);
            const canEdit = canEditReport(report);
            const canDelete =
              isAdmin || (isOwn && report.status === 'កំពុងរង់ចាំពិនិត្យ');

            return (
              <article
                key={report.id}
                className="bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-5 transition-colors space-y-3.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-400">
                        {report.reportCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#2563EB]">
                        {report.reportType}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={getPriorityClass(report.priority)}>
                        កម្រិត៖ {report.priority}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {report.reportDate}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 leading-snug">
                      {report.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span>
                        អ្នករាយការណ៍៖{' '}
                        <strong className="font-semibold text-slate-800">
                          {report.authorName}
                        </strong>{' '}
                        ({report.department})
                      </span>
                      <span aria-hidden="true">→</span>
                      <span>
                        ជូនថ្នាក់លើ៖{' '}
                        <strong className="font-medium text-slate-700">
                          {report.recipientManager}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-semibold shrink-0">
                    <span
                      className={`w-2 h-2 rounded-full ${statusMeta.dot}`}
                      aria-hidden="true"
                    />
                    <span className={statusMeta.text}>{statusMeta.label}</span>
                  </div>
                </div>

                {/* Summary Preview of Completed Tasks */}
                <p className="text-xs sm:text-sm text-slate-600 whitespace-pre-line line-clamp-3 leading-relaxed bg-slate-50/70 border border-slate-100 rounded-lg px-3.5 py-2.5">
                  {report.completedTasks}
                </p>

                {/* HR Reviewer Feedback Highlight if Reviewed */}
                {report.managerFeedback && (
                  <div className="flex items-start gap-2.5 text-xs bg-blue-50/50 border border-blue-100 rounded-lg px-3.5 py-2.5">
                    <MessageSquare className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900">
                        មតិយោបល់ពីផ្នែក HR
                        {report.reviewedBy ? ` (${report.reviewedBy})` : ''}៖{' '}
                      </span>
                      <span className="text-slate-700">{report.managerFeedback}</span>
                    </div>
                  </div>
                )}

                {/* Footer Actions */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>ផ្ញើនៅ {report.submittedAt}</span>
                    </span>
                    {(report.attachmentUrl || report.attachmentFileId) && (
                      <span className="inline-flex items-center gap-1 text-[#2563EB] font-medium">
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>{report.attachmentName || 'មានឯកសារភ្ជាប់'}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleEditReport(report)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <PenLine className="w-3.5 h-3.5" />
                        <span>កែសម្រួល</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openReportDetail(report)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>
                        {canReviewAllReports && report.status === 'កំពុងរង់ចាំពិនិត្យ'
                          ? 'HR ពិនិត្យ & ផ្តល់មតិ'
                          : 'មើលលម្អិត'}
                      </span>
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => onDeleteReport(report.id)}
                        title="លុបរបាយការណ៍"
                        aria-label={`លុបរបាយការណ៍ ${report.title}`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Report Detail & Management Review Modal */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-detail-title"
          onClick={() => setSelectedReportId(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="no-print px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-400">
                    {selectedReport.reportCode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#2563EB]">
                    {selectedReport.reportType}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{selectedReport.reportDate}</span>
                </div>
                <h3
                  id="report-detail-title"
                  className="text-base sm:text-lg font-bold text-slate-900 mt-1 leading-snug"
                >
                  {selectedReport.title}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {canEditReport(selectedReport) && (
                  <button
                    type="button"
                    onClick={() => handleEditReport(selectedReport)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2563EB] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <PenLine className="w-3.5 h-3.5" />
                    <span>កែសម្រួល</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>បោះពុម្ព</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedReportId(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                  aria-label="បិទ"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto flex-1">
              {/* Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                <div>
                  <span className="text-slate-500">អ្នករាយការណ៍៖ </span>
                  <strong className="font-semibold text-slate-900">
                    {selectedReport.authorName}
                  </strong>
                  <p className="text-slate-500 mt-0.5">
                    {selectedReport.authorRole} · {selectedReport.department}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">ជូនថ្នាក់លើ៖ </span>
                  <strong className="font-semibold text-slate-900">
                    {selectedReport.recipientManager}
                  </strong>
                  <p className="text-slate-500 mt-0.5">
                    ស្ថានភាព៖{' '}
                    <span
                      className={`font-semibold ${getStatusMeta(selectedReport.status).text}`}
                    >
                      {getStatusMeta(selectedReport.status).label}
                    </span>
                  </p>
                </div>
              </div>

              {/* Completed Tasks */}
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-slate-700">
                  លទ្ធផលការងារសម្រេចបាន
                </h4>
                <div className="text-sm text-slate-800 whitespace-pre-line leading-relaxed p-4 rounded-xl border border-slate-200 bg-white">
                  {selectedReport.completedTasks}
                </div>
              </div>

              {selectedReport.challenges && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-slate-700">
                    បញ្ហាប្រឈម ឬសំណូមពរជូនថ្នាក់លើ
                  </h4>
                  <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed p-4 rounded-xl border border-amber-200/80 bg-amber-50/40">
                    {selectedReport.challenges}
                  </div>
                </div>
              )}

              {selectedReport.nextPlan && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-slate-700">
                    ផែនការការងារបន្ទាប់
                  </h4>
                  <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed p-4 rounded-xl border border-slate-200 bg-slate-50/60">
                    {selectedReport.nextPlan}
                  </div>
                </div>
              )}

              {(selectedReport.attachmentUrl || selectedReport.attachmentFileId) && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-700">
                      ឯកសារ / រូបភាពភ្ជាប់
                    </h4>
                    <button
                      type="button"
                      onClick={() => void handleDownloadReportAttachment(selectedReport)}
                      className="no-print inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#2563EB] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>ទាញយកឯកសារ</span>
                    </button>
                  </div>
                  {selectedReport.attachmentUrl ? (
                    <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 p-2">
                      <img
                        src={selectedReport.attachmentUrl}
                        alt={selectedReport.attachmentName || 'ឯកសារភ្ជាប់'}
                        className="max-h-72 mx-auto rounded-lg object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 text-[#2563EB]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {selectedReport.attachmentName || 'ឯកសារភ្ជាប់'}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span
                              className={`px-1.5 py-0.5 text-[10px] font-mono font-bold border rounded ${
                                getFileExtensionBadge(
                                  selectedReport.attachmentName || '',
                                  selectedReport.attachmentMimeType || ''
                                ).toneClass
                              }`}
                            >
                              {
                                getFileExtensionBadge(
                                  selectedReport.attachmentName || '',
                                  selectedReport.attachmentMimeType || ''
                                ).label
                              }
                            </span>
                            {selectedReport.attachmentSize && (
                              <span className="text-[11px] font-mono text-slate-500">
                                {formatFileSize(selectedReport.attachmentSize)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* HR Review Section */}
              {canReviewAllReports ? (
                <div className="no-print pt-4 border-t border-slate-200 space-y-3">
                  <label className="block text-xs font-bold text-slate-800">
                    ការពិនិត្យ និងមតិយោបល់ពីផ្នែក HR
                  </label>
                  <textarea
                    rows={3}
                    value={feedbackDraft}
                    onChange={(e) => setFeedbackDraft(e.target.value)}
                    placeholder="សរសេរមតិយោបល់ ការវាយតម្លៃ ឬការណែនាំពីផ្នែក HR ជូនបុគ្គលិក..."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onReviewReport(
                          selectedReport.id,
                          'ត្រូវកែសម្រួលបន្ថែម',
                          feedbackDraft.trim() ||
                            'ផ្នែក HR ស្នើឱ្យបំពេញព័ត៌មានលម្អិតបន្ថែម រួចផ្ញើម្តងទៀត។'
                        );
                        setSelectedReportId(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>ស្នើកែសម្រួលបន្ថែម</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onReviewReport(
                          selectedReport.id,
                          'ថ្នាក់លើបានពិនិត្យ',
                          feedbackDraft.trim() || 'ផ្នែក HR បានពិនិត្យ និងទទួលស្គាល់របាយការណ៍រួចរាល់។'
                        );
                        setSelectedReportId(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>HR បញ្ជាក់ថាបានពិនិត្យ</span>
                    </button>
                  </div>
                </div>
              ) : (
                selectedReport.managerFeedback && (
                  <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1">
                    <p className="text-xs font-bold text-[#2563EB]">
                      មតិយោបល់ពីផ្នែក HR
                      {selectedReport.reviewedBy
                        ? ` · ${selectedReport.reviewedBy}`
                        : ''}
                      {selectedReport.reviewedAt
                        ? ` (${selectedReport.reviewedAt})`
                        : ''}
                    </p>
                    <p className="text-sm text-slate-800 leading-relaxed">
                      {selectedReport.managerFeedback}
                    </p>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
