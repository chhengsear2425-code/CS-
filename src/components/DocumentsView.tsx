import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Lock,
  MessageSquare,
  RotateCcw,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  Department,
  EmployeeDocument,
  EmployeeDocumentCategory,
  EmployeeDocumentStatus,
  StaffMember,
} from '../types/hr';
import { DEPARTMENTS, DOCUMENT_CATEGORIES } from '../data/mockData';
import {
  ACCEPTED_DOCUMENT_EXTENSIONS,
  formatFileSize,
  getFileExtensionBadge,
  getUploadedFileBlob,
  isImageFile,
  isPdfFile,
  MAX_DOCUMENT_FILE_SIZE_BYTES,
  triggerBlobDownload,
} from '../utils/documentStorage';

interface DocumentsViewProps {
  currentUser: StaffMember;
  documents: EmployeeDocument[];
  isAdmin: boolean;
  isOwner?: boolean;
  canReviewAllDocuments: boolean;
  onUploadDocument: (
    draft: Omit<
      EmployeeDocument,
      'id' | 'documentCode' | 'uploadedAt' | 'uploadedDate' | 'status' | 'hasStoredFile'
    >,
    file: File
  ) => Promise<EmployeeDocument>;
  onReviewDocument: (
    id: string,
    status: EmployeeDocumentStatus,
    hrNote: string
  ) => void;
  onDeleteDocument: (id: string) => void;
  openUploadModalSignal?: number;
  searchQuery: string;
  onNotify: (msg: string) => void;
}

const HR_DEPARTMENT: Department = 'ផ្នែកធនធានមនុស្ស';
const OWNER_DEPARTMENT: Department = 'ផ្នែក Owner / Founder';
const MANDATORY_HR_RECIPIENT = 'ផ្នែកធនធានមនុស្ស (HR)';
const OWNER_RECIPIENT = 'Owner / ថ្នាក់លើ';

function getDocumentRecipient(doc: EmployeeDocument): string {
  if (doc.recipientDepartment) return doc.recipientDepartment;
  return doc.department === HR_DEPARTMENT ? OWNER_RECIPIENT : MANDATORY_HR_RECIPIENT;
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  currentUser,
  documents,
  isAdmin,
  isOwner = false,
  canReviewAllDocuments,
  onUploadDocument,
  onReviewDocument,
  onDeleteDocument,
  openUploadModalSignal = 0,
  searchQuery,
  onNotify,
}) => {
  const [localSearch, setLocalSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | EmployeeDocumentCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | EmployeeDocumentStatus>('all');
  const [deptFilter, setDeptFilter] = useState<'all' | Department>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'hr' | 'staff' | 'mine'>(
    canReviewAllDocuments ? 'all' : 'mine'
  );
  const [layoutMode, setLayoutMode] = useState<'grouped' | 'table'>(
    canReviewAllDocuments ? 'grouped' : 'table'
  );

  // Upload modal state
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<EmployeeDocumentCategory>(DOCUMENT_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isDraggingPage, setIsDraggingPage] = useState(false);
  const [isDraggingModal, setIsDraggingModal] = useState(false);

  // Preview & HR/Owner review modal state
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [hrNoteDraft, setHrNoteDraft] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isHrUploader = currentUser.department === HR_DEPARTMENT;
  const mandatoryRecipientLabel = isHrUploader ? OWNER_RECIPIENT : MANDATORY_HR_RECIPIENT;

  useEffect(() => {
    if (openUploadModalSignal > 0) {
      setFormError('');
      setIsUploadOpen(true);
    }
  }, [openUploadModalSignal]);

  const selectedDoc = documents.find((d) => d.id === selectedDocId) || null;

  // Load real Blob from IndexedDB when opening preview modal
  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    if (!selectedDoc || !selectedDoc.hasStoredFile) {
      setPreviewObjectUrl(null);
      setPreviewLoading(false);
      return;
    }

    setPreviewLoading(true);
    void getUploadedFileBlob(selectedDoc.id)
      .then((stored) => {
        if (!active) return;
        if (stored?.blob) {
          createdUrl = URL.createObjectURL(stored.blob);
          setPreviewObjectUrl(createdUrl);
        } else {
          setPreviewObjectUrl(null);
        }
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [selectedDoc?.id, selectedDoc?.hasStoredFile]);

  // Privacy scoping: Owner, HR & Admin can see all documents (Owner sees both Employees and HR);
  // regular employees see only their own documents submitted to HR
  const scopedDocuments = useMemo(() => {
    if (!canReviewAllDocuments || scopeFilter === 'mine') {
      return documents.filter(
        (d) =>
          d.uploaderId === currentUser.id ||
          d.uploaderName.trim() === currentUser.name.trim()
      );
    }
    if (scopeFilter === 'hr') {
      return documents.filter((d) => d.department === HR_DEPARTMENT);
    }
    if (scopeFilter === 'staff') {
      return documents.filter(
        (d) => d.department !== HR_DEPARTMENT && d.department !== OWNER_DEPARTMENT
      );
    }
    return documents;
  }, [documents, canReviewAllDocuments, scopeFilter, currentUser]);

  // Department folder stats for HR / Owner / Admin to see submission status across every team
  const departmentFolderStats = useMemo(() => {
    const teamDepts: Department[] =
      isOwner || isAdmin
        ? DEPARTMENTS.filter((d) => d !== OWNER_DEPARTMENT)
        : DEPARTMENTS.filter((d) => d !== OWNER_DEPARTMENT && d !== HR_DEPARTMENT);

    return teamDepts.map((dept) => {
      const deptDocs = documents.filter((d) => d.department === dept);
      const pending = deptDocs.filter((d) => d.status === 'កំពុងរង់ចាំ HR ពិនិត្យ').length;
      const verified = deptDocs.filter((d) => d.status === 'HR បានផ្ទៀងផ្ទាត់').length;
      const reupload = deptDocs.filter((d) => d.status === 'ស្នើអាប់ឡូតឡើងវិញ').length;
      return {
        department: dept,
        recipient: dept === HR_DEPARTMENT ? OWNER_RECIPIENT : MANDATORY_HR_RECIPIENT,
        total: deptDocs.length,
        pending,
        verified,
        reupload,
      };
    });
  }, [documents, isOwner, isAdmin]);

  const effectiveQuery = (localSearch || searchQuery).trim().toLowerCase();
  const filteredDocuments = useMemo(() => {
    return scopedDocuments.filter((d) => {
      const matchesCategory = categoryFilter === 'all' || d.category === categoryFilter;
      const matchesStatus = statusFilter === 'all' || d.status === statusFilter;
      const matchesDept =
        !canReviewAllDocuments || deptFilter === 'all' || d.department === deptFilter;
      const matchesQuery =
        !effectiveQuery ||
        d.title.toLowerCase().includes(effectiveQuery) ||
        d.fileName.toLowerCase().includes(effectiveQuery) ||
        d.uploaderName.toLowerCase().includes(effectiveQuery) ||
        d.department.toLowerCase().includes(effectiveQuery) ||
        d.documentCode.toLowerCase().includes(effectiveQuery) ||
        (d.description || '').toLowerCase().includes(effectiveQuery);
      return matchesCategory && matchesStatus && matchesDept && matchesQuery;
    });
  }, [
    scopedDocuments,
    categoryFilter,
    statusFilter,
    deptFilter,
    canReviewAllDocuments,
    effectiveQuery,
  ]);

  // Group filtered documents neatly by department for the structured folder view
  const groupedByDepartment = useMemo(() => {
    const order: Department[] = [
      'ផ្នែកលក់',
      'ផ្នែកគណនេយ្យ',
      'ផ្នែកបច្ចេកវិទ្យា',
      'ផ្នែកធនធានមនុស្ស',
      'ផ្នែក Owner / Founder',
    ];
    const map = new Map<Department, EmployeeDocument[]>();
    for (const doc of filteredDocuments) {
      const existing = map.get(doc.department) || [];
      existing.push(doc);
      map.set(doc.department, existing);
    }

    const sortedEntries: Array<{ department: Department; docs: EmployeeDocument[] }> = [];
    for (const dept of order) {
      const list = map.get(dept);
      if (list && list.length > 0) {
        sortedEntries.push({ department: dept, docs: list });
        map.delete(dept);
      }
    }
    for (const [department, docs] of map.entries()) {
      sortedEntries.push({ department, docs });
    }
    return sortedEntries;
  }, [filteredDocuments]);

  const pendingCount = scopedDocuments.filter(
    (d) => d.status === 'កំពុងរង់ចាំ HR ពិនិត្យ'
  ).length;
  const verifiedCount = scopedDocuments.filter(
    (d) => d.status === 'HR បានផ្ទៀងផ្ទាត់'
  ).length;
  const reuploadCount = scopedDocuments.filter(
    (d) => d.status === 'ស្នើអាប់ឡូតឡើងវិញ'
  ).length;

  const pickFileForUpload = (file: File, openModalIfClosed = false) => {
    setFormError('');
    if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
      setFormError('ទំហំឯកសារធំពេក (អតិបរមា 10MB ក្នុងមួយឯកសារ)។');
      if (openModalIfClosed) setIsUploadOpen(true);
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setTitle(baseName || file.name);
    }
    if (openModalIfClosed) {
      setIsUploadOpen(true);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    pickFileForUpload(file, false);
  };

  const handleSubmitUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!selectedFile) {
      setFormError('សូមជ្រើសរើសឯកសារដែលត្រូវផ្ញើជាមុនសិន។');
      return;
    }
    if (!title.trim()) {
      setFormError('សូមបញ្ចូលចំណងជើងឯកសារជាមុនសិន។');
      return;
    }

    setIsUploading(true);
    try {
      await onUploadDocument(
        {
          uploaderId: currentUser.id,
          uploaderName: currentUser.name,
          uploaderRole: currentUser.role,
          department: currentUser.department,
          recipientDepartment: mandatoryRecipientLabel,
          title: title.trim(),
          category,
          description: description.trim() || undefined,
          fileName: selectedFile.name,
          fileType: selectedFile.type || 'application/octet-stream',
          fileSize: selectedFile.size,
        },
        selectedFile
      );
      setSelectedFile(null);
      setTitle('');
      setDescription('');
      setIsUploadOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'មិនអាចផ្ញើឯកសារបានទេ។ សូមព្យាយាមម្តងទៀត។'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownloadDocument = async (doc: EmployeeDocument) => {
    if (doc.hasStoredFile) {
      const stored = await getUploadedFileBlob(doc.id);
      if (stored?.blob) {
        triggerBlobDownload(stored.blob, doc.fileName);
        onNotify(`កំពុងទាញយកឯកសារ «${doc.fileName}»`);
        return;
      }
    }

    const summaryText = [
      `លេខកូដឯកសារ: ${doc.documentCode}`,
      `ចំណងជើង: ${doc.title}`,
      `ឈ្មោះឯកសារ: ${doc.fileName}`,
      `ប្រភេទ: ${doc.category}`,
      `អ្នកផ្ញើ: ${doc.uploaderName} (${doc.department})`,
      `ផ្ញើជូន: ${getDocumentRecipient(doc)}`,
      `កាលបរិច្ឆេទ: ${doc.uploadedDate}`,
      `ស្ថានភាព: ${doc.status}`,
      doc.description ? `ការពិពណ៌នា: ${doc.description}` : '',
      doc.hrNote ? `មតិយោបល់ HR: ${doc.hrNote}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, `${doc.documentCode}_summary.txt`);
    onNotify('បានទាញយកព័ត៌មានសង្ខេបនៃឯកសារគំរូរួចរាល់។');
  };

  const openDocumentModal = (doc: EmployeeDocument) => {
    setSelectedDocId(doc.id);
    setHrNoteDraft(doc.hrNote || '');
  };

  const getStatusMeta = (status: EmployeeDocumentStatus) => {
    if (status === 'HR បានផ្ទៀងផ្ទាត់') {
      return {
        dot: 'bg-emerald-500',
        text: 'text-emerald-700',
        bg: 'bg-emerald-50 border-emerald-200',
        label: 'HR បានផ្ទៀងផ្ទាត់',
      };
    }
    if (status === 'ស្នើអាប់ឡូតឡើងវិញ') {
      return {
        dot: 'bg-rose-500',
        text: 'text-rose-700',
        bg: 'bg-rose-50 border-rose-200',
        label: 'ស្នើផ្ញើឡើងវិញ',
      };
    }
    return {
      dot: 'bg-amber-500',
      text: 'text-amber-700',
      bg: 'bg-amber-50 border-amber-200',
      label: 'កំពុងរង់ចាំ HR ពិនិត្យ',
    };
  };

  const renderFileIcon = (fileName: string, fileType: string) => {
    if (isImageFile(fileType, fileName)) {
      return <ImageIcon className="w-4.5 h-4.5 text-indigo-600" />;
    }
    if (/\.(xls|xlsx|csv)$/i.test(fileName)) {
      return <FileSpreadsheet className="w-4.5 h-4.5 text-emerald-600" />;
    }
    return <FileText className="w-4.5 h-4.5 text-[#2563EB]" />;
  };

  const handleSelectDepartmentFolder = (dept: Department) => {
    if (deptFilter === dept) {
      setDeptFilter('all');
    } else {
      setScopeFilter('all');
      setDeptFilter(dept);
    }
  };

  const renderDocumentRow = (doc: EmployeeDocument) => {
    const statusMeta = getStatusMeta(doc.status);
    const badge = getFileExtensionBadge(doc.fileName, doc.fileType);
    const recipient = getDocumentRecipient(doc);
    const isOwn =
      doc.uploaderId === currentUser.id ||
      doc.uploaderName.trim() === currentUser.name.trim();
    const canDelete = isAdmin || (isOwn && doc.status !== 'HR បានផ្ទៀងផ្ទាត់');

    return (
      <div
        key={doc.id}
        className="px-4 py-3.5 hover:bg-slate-50/80 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3.5"
      >
        {/* Left: File icon + Title + Meta */}
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 mt-0.5">
            {renderFileIcon(doc.fileName, doc.fileType)}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[11px] font-mono font-semibold text-slate-400">
                {doc.documentCode}
              </span>
              <span
                className={`px-1.5 py-0.5 text-[10px] font-mono font-bold border rounded ${badge.toneClass}`}
              >
                {badge.label}
              </span>
              <span className="text-[11px] font-medium text-[#2563EB]">
                {doc.category}
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                · {formatFileSize(doc.fileSize)}
              </span>
            </div>

            <h4 className="text-sm font-bold text-slate-900 leading-snug">
              {doc.title}
            </h4>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span>
                អ្នកផ្ញើ៖{' '}
                <strong className="font-semibold text-slate-700">{doc.uploaderName}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                <span>{doc.department}</span>
                <ArrowRight className="w-3 h-3 text-[#2563EB] shrink-0" />
                <span className="text-[#032561] font-semibold">{recipient}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-slate-400">
                <Clock className="w-3 h-3" />
                <span>{doc.uploadedAt}</span>
              </span>
            </div>

            {doc.hrNote && (
              <div className="mt-1.5 inline-flex items-start gap-1.5 text-xs bg-blue-50/60 border border-blue-100 rounded-lg px-2.5 py-1.5 max-w-full">
                <MessageSquare className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" />
                <span className="text-slate-700">
                  <strong className="font-semibold text-slate-900">
                    មតិយោបល់{doc.reviewedBy ? ` (${doc.reviewedBy})` : ' HR'}៖{' '}
                  </strong>
                  {doc.hrNote}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Status + Action Buttons */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-2.5 shrink-0 pl-13 lg:pl-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border whitespace-nowrap ${statusMeta.bg} ${statusMeta.text}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} aria-hidden="true" />
            <span>{statusMeta.label}</span>
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openDocumentModal(doc)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#032561] hover:bg-[#043282] rounded-lg transition-colors whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>
                {canReviewAllDocuments && doc.status === 'កំពុងរង់ចាំ HR ពិនិត្យ'
                  ? isOwner
                    ? 'ពិនិត្យ'
                    : 'HR ពិនិត្យ'
                  : 'មើលលម្អិត'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadDocument(doc)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap"
              title="ទាញយកឯកសារ"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ទាញយក</span>
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={() => onDeleteDocument(doc.id)}
                title="លុបឯកសារ"
                aria-label={`លុបឯកសារ ${doc.title}`}
                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* 1. Mandatory Department -> HR Submission Workflow Header & Metrics */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Mandatory Routing Strip */}
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#032561] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4.5 h-4.5" />
            </span>
            <div>
              <p className="text-xs sm:text-sm font-bold text-slate-900">
                គោលការណ៍ផ្ញើឯកសារផ្លូវការ៖ ក្រុមការងារគ្រប់ផ្នែកត្រូវតែផ្ញើជូនផ្នែក HR
              </p>
              <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                <span className="font-medium text-slate-700">១. ក្រុមការងារគ្រប់ផ្នែកផ្ញើឯកសារ</span>
                <ArrowRight className="w-3 h-3 text-[#2563EB]" />
                <span className="font-semibold text-[#032561]">២. ផ្នែក HR ទទួល និងផ្ទៀងផ្ទាត់</span>
                <ArrowRight className="w-3 h-3 text-[#2563EB]" />
                <span className="font-medium text-slate-700">៣. Owner ពិនិត្យតាមដានរួម</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setFormError('');
              setIsUploadOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#032561] hover:bg-[#043282] rounded-xl transition-colors whitespace-nowrap shrink-0 self-start md:self-auto shadow-xs"
          >
            <Upload className="w-4 h-4" />
            <span>
              {isHrUploader ? 'ផ្ញើឯកសារ HR ជូន Owner' : 'ផ្ញើឯកសារជូន HR'}
            </span>
          </button>
        </div>

        {/* Metrics + Compact Drag & Drop Strip */}
        <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
          <div className="xl:col-span-5 flex flex-wrap items-center gap-x-6 gap-y-2.5">
            <div>
              <p className="text-xs text-slate-500">
                {!canReviewAllDocuments || scopeFilter === 'mine'
                  ? 'ឯកសាររបស់ខ្ញុំ'
                  : scopeFilter === 'hr'
                    ? 'ឯកសារពីផ្នែក HR'
                    : scopeFilter === 'staff'
                      ? 'ឯកសារពីក្រុមការងារ'
                      : isOwner || isAdmin
                        ? 'ឯកសារសរុប (គ្រប់ផ្នែក + HR)'
                        : 'ឯកសារគ្រប់ផ្នែកសរុប'}
              </p>
              <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {scopedDocuments.length}
              </p>
            </div>
            <div className="h-8 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-500">រង់ចាំ HR ពិនិត្យ</p>
              <p className="text-2xl font-bold text-amber-600 font-mono tabular-nums mt-0.5">
                {pendingCount}
              </p>
            </div>
            <div className="h-8 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-500">បានផ្ទៀងផ្ទាត់</p>
              <p className="text-2xl font-bold text-emerald-600 font-mono tabular-nums mt-0.5">
                {verifiedCount}
              </p>
            </div>
            {reuploadCount > 0 && (
              <>
                <div className="h-8 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
                <div>
                  <p className="text-xs text-slate-500">ស្នើផ្ញើឡើងវិញ</p>
                  <p className="text-2xl font-bold text-rose-600 font-mono tabular-nums mt-0.5">
                    {reuploadCount}
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Compact Drag & Drop Quick Upload Box */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingPage(true);
            }}
            onDragLeave={() => setIsDraggingPage(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingPage(false);
              const droppedFile = e.dataTransfer.files?.[0];
              if (droppedFile) {
                pickFileForUpload(droppedFile, true);
              }
            }}
            onClick={() => {
              setFormError('');
              setIsUploadOpen(true);
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFormError('');
                setIsUploadOpen(true);
              }
            }}
            className={`xl:col-span-7 cursor-pointer rounded-xl border-2 border-dashed px-4 py-3 transition-colors flex flex-col sm:flex-row items-center justify-between gap-3 ${
              isDraggingPage
                ? 'border-[#2563EB] bg-blue-50/70'
                : 'border-slate-200 bg-slate-50/70 hover:border-[#2563EB]/60 hover:bg-blue-50/30'
            }`}
          >
            <div className="flex items-center gap-3 text-center sm:text-left min-w-0">
              <span className="w-9 h-9 rounded-lg bg-blue-50 text-[#2563EB] border border-blue-100 flex items-center justify-center shrink-0">
                <UploadCloud className="w-4.5 h-4.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                  អូសទម្លាក់ ឬចុចទីនេះ ដើម្បីផ្ញើឯកសារជូន {mandatoryRecipientLabel}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                  ពីផ្នែក៖ {currentUser.department} · គាំទ្រ PDF, Word, Excel, PPT, រូបភាព (≤ 10MB)
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 text-xs font-semibold text-[#2563EB] bg-white border border-blue-200 rounded-lg whitespace-nowrap shrink-0">
              ជ្រើសរើសឯកសារ
            </span>
          </div>
        </div>
      </section>

      {/* 2. Organized Department Submission Folders (Visible to HR, Owner, Admin) */}
      {canReviewAllDocuments && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#032561]" />
              <h3 className="text-sm font-bold text-slate-900">
                ស្ថានភាពផ្ញើឯកសារតាមផ្នែកនីមួយៗ → ជូន HR
              </h3>
            </div>
            {deptFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setDeptFilter('all')}
                className="text-xs font-semibold text-[#2563EB] hover:underline"
              >
                បង្ហាញគ្រប់ផ្នែកទាំងអស់
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {departmentFolderStats.map((folder) => {
              const isSelected = deptFilter === folder.department;
              return (
                <button
                  key={folder.department}
                  type="button"
                  onClick={() => handleSelectDepartmentFolder(folder.department)}
                  className={`text-left p-4 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-blue-50/60 border-[#032561] ring-1 ring-[#032561]/25 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {folder.department}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1 truncate">
                        <ArrowRight className="w-3 h-3 text-[#2563EB] shrink-0" />
                        <span className="truncate">{folder.recipient}</span>
                      </p>
                    </div>
                    <span className="px-2 py-0.5 text-xs font-mono font-bold rounded-md bg-slate-100 text-slate-800 shrink-0">
                      {folder.total}
                    </span>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <span className="text-amber-700 font-medium">
                      រង់ចាំ៖ <strong className="font-mono">{folder.pending}</strong>
                    </span>
                    <span className="text-emerald-700 font-medium">
                      ផ្ទៀងផ្ទាត់៖ <strong className="font-mono">{folder.verified}</strong>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Filter Bar & View Switcher */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            {canReviewAllDocuments && (
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setScopeFilter('all');
                    setDeptFilter('all');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    scopeFilter === 'all' && deptFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isOwner || isAdmin ? 'ទាំងអស់ (គ្រប់ផ្នែក + HR)' : 'គ្រប់ផ្នែកទាំងអស់'}
                </button>
                {(isOwner || isAdmin) && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setScopeFilter('staff');
                        setDeptFilter('all');
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        scopeFilter === 'staff'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ពីក្រុមការងារគ្រប់ផ្នែក
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScopeFilter('hr');
                        setDeptFilter('all');
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        scopeFilter === 'hr'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ពីផ្នែក HR
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setScopeFilter('mine');
                    setDeptFilter('all');
                  }}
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

            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="ស្វែងរកតាមចំណងជើង ឈ្មោះឯកសារ ឬអ្នកផ្ញើ..."
                className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | EmployeeDocumentCategory)
              }
              aria-label="ត្រងតាមប្រភេទឯកសារ"
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
            >
              <option value="all">គ្រប់ប្រភេទឯកសារ</option>
              {DOCUMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | EmployeeDocumentStatus)
              }
              aria-label="ត្រងតាមស្ថានភាពពិនិត្យ"
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
            >
              <option value="all">គ្រប់ស្ថានភាព</option>
              <option value="កំពុងរង់ចាំ HR ពិនិត្យ">កំពុងរង់ចាំ HR ពិនិត្យ</option>
              <option value="HR បានផ្ទៀងផ្ទាត់">HR បានផ្ទៀងផ្ទាត់</option>
              <option value="ស្នើអាប់ឡូតឡើងវិញ">ស្នើផ្ញើឡើងវិញ</option>
            </select>

            {canReviewAllDocuments && (
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setLayoutMode('grouped')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    layoutMode === 'grouped'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="បង្ហាញរៀបតាមផ្នែក"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>តាមផ្នែក</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('table')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    layoutMode === 'table'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="បង្ហាញជាតារាងរួម"
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>តារាងរួម</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. Organized Documents Display (Grouped by Department or Clean List/Table) */}
      {filteredDocuments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <FolderOpen className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">
            មិនទាន់មានឯកសារក្នុងផ្នែក ឬលក្ខខណ្ឌនេះនៅឡើយទេ
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            ក្រុមការងារគ្រប់ផ្នែកត្រូវផ្ញើឯកសារការងារ កិច្ចសន្យា វិក្កយបត្រ ឬឯកសារផ្ទាល់ខ្លួនជូនផ្នែក HR តាមប្រព័ន្ធនេះ ដើម្បីងាយស្រួលពិនិត្យ និងរក្សាទុកជាប្រព័ន្ធ។
          </p>
          <button
            type="button"
            onClick={() => {
              setFormError('');
              setIsUploadOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#032561] hover:bg-[#043282] rounded-lg transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>ផ្ញើឯកសារជូន {mandatoryRecipientLabel}</span>
          </button>
        </div>
      ) : layoutMode === 'grouped' && canReviewAllDocuments ? (
        <div className="space-y-4">
          {groupedByDepartment.map(({ department, docs }) => {
            const deptRecipient =
              department === HR_DEPARTMENT ? OWNER_RECIPIENT : MANDATORY_HR_RECIPIENT;
            const deptPending = docs.filter(
              (d) => d.status === 'កំពុងរង់ចាំ HR ពិនិត្យ'
            ).length;

            return (
              <section
                key={department}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 text-[#032561] flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                        <span>{department}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#2563EB]" />
                        <span className="text-[#032561]">ផ្ញើជូន {deptRecipient}</span>
                      </h4>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-md bg-white border border-slate-200 font-semibold text-slate-700 font-mono">
                      {docs.length} ឯកសារ
                    </span>
                    {deptPending > 0 && (
                      <span className="px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 font-semibold text-amber-700">
                        រង់ចាំពិនិត្យ {deptPending}
                      </span>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {docs.map((doc) => renderDocumentRow(doc))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-200 flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-800">
              {canReviewAllDocuments
                ? `បញ្ជីឯកសារសរុប (${filteredDocuments.length})`
                : `ឯកសាររបស់ខ្ញុំដែលបានផ្ញើជូន ${mandatoryRecipientLabel} (${filteredDocuments.length})`}
            </p>
            <span className="text-[11px] text-slate-500">
              រៀបតាមលំដាប់ឯកសារថ្មីបំផុត
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {filteredDocuments.map((doc) => renderDocumentRow(doc))}
          </div>
        </section>
      )}

      {/* Upload New Document Modal (Enforces Mandatory Department -> HR Submission) */}
      {isUploadOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-doc-modal-title"
          onClick={() => !isUploading && setIsUploadOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3
                  id="upload-doc-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  {isHrUploader
                    ? 'ផ្ញើឯកសារពីផ្នែក HR ជូន Owner'
                    : 'ផ្ញើឯកសារជូនផ្នែកធនធានមនុស្ស (HR)'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  អ្នកផ្ញើ៖ {currentUser.name} · {currentUser.department}
                </p>
              </div>
              <button
                type="button"
                disabled={isUploading}
                onClick={() => setIsUploadOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="បិទ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSubmitUpload(e)}
              className="p-6 space-y-4 overflow-y-auto flex-1"
            >
              {/* Mandatory Routing Box */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <p className="text-[11px] text-slate-500">ផ្ញើពីផ្នែក (ក្រុមការងារ)</p>
                  <p className="font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span>{currentUser.department}</span>
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">ផ្ញើជូន (អ្នកទទួលកាតព្វកិច្ច)</p>
                  <p className="font-bold text-[#032561] mt-0.5 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                    <span>{mandatoryRecipientLabel}</span>
                  </p>
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* File Picker / Dropzone */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ជ្រើសរើសឯកសារ <span className="text-rose-600">*</span>
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_DOCUMENT_EXTENSIONS}
                  onChange={handleFileInputChange}
                  className="hidden"
                />

                {selectedFile ? (
                  <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-blue-200 bg-blue-50/40">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                        {renderFileIcon(selectedFile.name, selectedFile.type)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {selectedFile.name}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {formatFileSize(selectedFile.size)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2.5 py-1 text-xs font-medium text-[#2563EB] hover:bg-blue-100/70 rounded-lg transition-colors"
                      >
                        ប្តូរឯកសារ
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedFile(null)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-lg"
                        aria-label="ដកឯកសារ"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingModal(true);
                    }}
                    onDragLeave={() => setIsDraggingModal(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingModal(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) pickFileForUpload(file, false);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    className={`cursor-pointer p-6 rounded-xl border-2 border-dashed text-center space-y-2 transition-colors ${
                      isDraggingModal
                        ? 'border-[#2563EB] bg-blue-50/70'
                        : 'border-slate-300 hover:border-[#2563EB] bg-slate-50/60'
                    }`}
                  >
                    <UploadCloud className="w-8 h-8 text-[#2563EB] mx-auto" />
                    <p className="text-xs sm:text-sm font-semibold text-slate-800">
                      ចុចជ្រើសរើសឯកសារ ឬអូសទម្លាក់នៅទីនេះ
                    </p>
                    <p className="text-[11px] text-slate-500">
                      PDF, Word, Excel, PowerPoint, PNG, JPG, TXT (អតិបរមា 10MB)
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ចំណងជើងឯកសារ <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ឧ. របាយការណ៍លក់ប្រចាំខែ / កិច្ចសន្យា / វិក្កយបត្រ..."
                  required
                  maxLength={160}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ប្រភេទឯកសារ <span className="text-rose-600">*</span>
                </label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as EmployeeDocumentCategory)
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                >
                  {DOCUMENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  កំណត់ចំណាំជូន {mandatoryRecipientLabel} (បើមាន)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={`បញ្ជាក់ព័ត៌មានបន្ថែមអំពីឯកសារនេះជូន ${mandatoryRecipientLabel}...`}
                  maxLength={800}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => setIsUploadOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors"
                >
                  បោះបង់
                </button>
                <button
                  type="submit"
                  disabled={isUploading}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#032561] hover:bg-[#043282] disabled:opacity-60 rounded-lg transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {isUploading
                      ? 'កំពុងផ្ញើ...'
                      : `ផ្ញើជូន ${mandatoryRecipientLabel}`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Document Preview & HR / Owner Verification Modal */}
      {selectedDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="doc-detail-modal-title"
          onClick={() => setSelectedDocId(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-400">
                    {selectedDoc.documentCode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#2563EB]">
                    {selectedDoc.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{selectedDoc.uploadedDate}</span>
                </div>
                <h3
                  id="doc-detail-modal-title"
                  className="text-base sm:text-lg font-bold text-slate-900 mt-1 leading-snug"
                >
                  {selectedDoc.title}
                </h3>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDownloadDocument(selectedDoc)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#032561] hover:bg-[#043282] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ទាញយក</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDocId(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                  aria-label="បិទ"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto flex-1">
              {/* Metadata Grid with Explicit Sender -> Recipient Routing */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                <div>
                  <span className="text-slate-500">អ្នកផ្ញើ៖ </span>
                  <strong className="font-semibold text-slate-900">
                    {selectedDoc.uploaderName}
                  </strong>
                  <p className="text-slate-500 mt-0.5">
                    {selectedDoc.uploaderRole} · {selectedDoc.department}
                  </p>
                  <p className="text-[#032561] font-semibold mt-1 flex items-center gap-1">
                    <ArrowRight className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>ផ្ញើជូន៖ {getDocumentRecipient(selectedDoc)}</span>
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">ឯកសារ៖ </span>
                  <strong className="font-mono font-semibold text-slate-900 break-all">
                    {selectedDoc.fileName}
                  </strong>
                  <p className="text-slate-500 mt-0.5">
                    ទំហំ {formatFileSize(selectedDoc.fileSize)} · ស្ថានភាព៖{' '}
                    <span
                      className={`font-semibold ${getStatusMeta(selectedDoc.status).text}`}
                    >
                      {getStatusMeta(selectedDoc.status).label}
                    </span>
                  </p>
                </div>
              </div>

              {selectedDoc.description && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-slate-700">
                    ការពិពណ៌នាឯកសារ
                  </h4>
                  <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed p-3.5 rounded-xl border border-slate-200 bg-white">
                    {selectedDoc.description}
                  </p>
                </div>
              )}

              {/* File Preview Area */}
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-slate-700">
                  ការមើលឯកសារជាមុន (Preview)
                </h4>
                {previewLoading ? (
                  <div className="p-10 text-center text-xs text-slate-500 rounded-xl border border-slate-200 bg-slate-50">
                    កំពុងផ្ទុកឯកសារ...
                  </div>
                ) : previewObjectUrl &&
                  isImageFile(selectedDoc.fileType, selectedDoc.fileName) ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                    <img
                      src={previewObjectUrl}
                      alt={selectedDoc.fileName}
                      className="max-h-80 mx-auto rounded-lg object-contain"
                    />
                  </div>
                ) : previewObjectUrl &&
                  isPdfFile(selectedDoc.fileType, selectedDoc.fileName) ? (
                  <iframe
                    src={previewObjectUrl}
                    title={selectedDoc.fileName}
                    className="w-full h-[400px] rounded-xl border border-slate-200 bg-slate-50"
                  />
                ) : (
                  <div className="p-6 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                        {renderFileIcon(selectedDoc.fileName, selectedDoc.fileType)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">
                          {selectedDoc.fileName}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {selectedDoc.hasStoredFile
                            ? 'ចុចប៊ូតុង «ទាញយក» ដើម្បីបើកមើលឯកសារនេះលើកុំព្យូទ័រ ឬទូរស័ព្ទរបស់អ្នក។'
                            : 'នេះជាឯកសារគំរូក្នុងប្រព័ន្ធ។ ឯកសារថ្មីដែលបុគ្គលិកផ្ញើអាចមើលផ្ទាល់ និងទាញយកបានពេញលេញ។'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDownloadDocument(selectedDoc)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#2563EB] bg-white hover:bg-blue-50 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>ទាញយកឯកសារ</span>
                    </button>
                  </div>
                )}
              </div>

              {/* HR / Owner Verification Section */}
              {canReviewAllDocuments ? (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <label className="block text-xs font-bold text-slate-800">
                    {isOwner
                      ? 'ការពិនិត្យ និងមតិយោបល់ដោយ Owner / ថ្នាក់លើ'
                      : 'ការពិនិត្យ និងផ្ទៀងផ្ទាត់ឯកសារដោយផ្នែក HR'}
                  </label>
                  <textarea
                    rows={3}
                    value={hrNoteDraft}
                    onChange={(e) => setHrNoteDraft(e.target.value)}
                    placeholder={
                      isOwner
                        ? 'សរសេរមតិយោបល់ ឬការណែនាំពី Owner ជូនក្រុមការងារ ឬផ្នែក HR...'
                        : 'សរសេរមតិយោបល់ ឬបញ្ជាក់ការទទួលឯកសារពីផ្នែក HR...'
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onReviewDocument(
                          selectedDoc.id,
                          'ស្នើអាប់ឡូតឡើងវិញ',
                          hrNoteDraft.trim() ||
                            (isOwner
                              ? 'Owner ស្នើឱ្យផ្ញើឯកសារដែលច្បាស់លាស់ ឬត្រឹមត្រូវម្តងទៀត។'
                              : 'ផ្នែក HR ស្នើឱ្យផ្ញើឯកសារដែលច្បាស់លាស់ ឬត្រឹមត្រូវម្តងទៀត។')
                        );
                        setSelectedDocId(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>ស្នើផ្ញើឡើងវិញ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onReviewDocument(
                          selectedDoc.id,
                          'HR បានផ្ទៀងផ្ទាត់',
                          hrNoteDraft.trim() ||
                            (isOwner
                              ? 'Owner បានពិនិត្យ និងទទួលស្គាល់ឯកសាររួចរាល់។'
                              : 'ផ្នែក HR បានទទួល និងផ្ទៀងផ្ទាត់ឯកសាររួចរាល់។')
                        );
                        setSelectedDocId(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {isOwner ? 'Owner បញ្ជាក់ថាបានពិនិត្យ' : 'HR ផ្ទៀងផ្ទាត់ថាត្រឹមត្រូវ'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                selectedDoc.hrNote && (
                  <div className="pt-4 border-t border-slate-200">
                    <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100 space-y-1">
                      <p className="text-xs font-bold text-slate-900">
                        មតិយោបល់ពីផ្នែក HR
                        {selectedDoc.reviewedBy ? ` (${selectedDoc.reviewedBy})` : ''}
                      </p>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {selectedDoc.hrNote}
                      </p>
                    </div>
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
