import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  Eye,
  PenTool,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CertificateCategory,
  CertificateRecord,
  Department,
  LmsCourse,
  StaffMember,
} from '../types/hr';
import { CERTIFICATE_CATEGORIES } from '../data/mockData';
import { SignaturePad } from './SignaturePad';

const DEFAULT_SIGNATURE_STORAGE_KEY = 'hrc_default_signature_v1';
const CERT_SIGNATURES_MAP_STORAGE_KEY = 'hrc_cert_signatures_map_v1';

function loadDefaultSignature(): string | undefined {
  try {
    return window.localStorage.getItem(DEFAULT_SIGNATURE_STORAGE_KEY) || undefined;
  } catch {
    return undefined;
  }
}

function saveDefaultSignature(dataUrl: string | undefined): void {
  try {
    if (dataUrl) {
      window.localStorage.setItem(DEFAULT_SIGNATURE_STORAGE_KEY, dataUrl);
    } else {
      window.localStorage.removeItem(DEFAULT_SIGNATURE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function loadCertSignatureMap(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(CERT_SIGNATURES_MAP_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveCertSignatureMap(map: Record<string, string>): void {
  try {
    window.localStorage.setItem(CERT_SIGNATURES_MAP_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load signature image'));
    img.src = src;
  });
}

interface CertificatesViewProps {
  currentUser: StaffMember;
  staff: StaffMember[];
  courses: LmsCourse[];
  certificates: CertificateRecord[];
  isAdmin: boolean;
  canViewAllStaffCertificates: boolean;
  onIssueCertificate: (
    cert: Omit<CertificateRecord, 'id' | 'certificateCode'>
  ) => CertificateRecord;
  onDeleteCertificate?: (id: string) => void;
  externalCertificateId: string | null;
  onClearExternalCertificate: () => void;
  searchQuery: string;
  onNotify?: (message: string) => void;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [text];
}

async function downloadCertificatePng(cert: CertificateRecord): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const width = 1600;
  const height = 1130;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fontSans =
    getComputedStyle(document.documentElement)
      .getPropertyValue('--app-font-sans')
      .trim() || '"Kantumruy Pro", sans-serif';

  // Paper background
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(0, 0, width, height);

  // Outer deep navy border
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 8;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  // Inner gold double border
  ctx.strokeStyle = '#B88934';
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 56, width - 112, height - 112);

  ctx.strokeStyle = '#E5D3A8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(68, 68, width - 136, height - 136);

  // Subtle corner ornaments
  const cornerLen = 36;
  ctx.strokeStyle = '#B88934';
  ctx.lineWidth = 4;
  const corners: Array<[number, number, number, number]> = [
    [68, 68, 1, 1],
    [width - 68, 68, -1, 1],
    [68, height - 68, 1, -1],
    [width - 68, height - 68, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * cornerLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * cornerLen, cy);
    ctx.stroke();
  }

  // CS Brand Badge at top center
  const badgeSize = 72;
  const bx = width / 2 - badgeSize / 2;
  const by = 104;
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.roundRect(bx, by, badgeSize, badgeSize, 16);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 36px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CS', width / 2, by + badgeSize / 2 + 2);

  // Organization Name
  ctx.fillStyle = '#1E293B';
  ctx.font = `700 24px ${fontSans}`;
  ctx.fillText('កម្មវិធី គ្រប់គ្រងបុគ្គលិក', width / 2, 210);

  // Gold horizontal divider
  ctx.strokeStyle = '#C9A24B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 140, 240);
  ctx.lineTo(width / 2 + 140, 240);
  ctx.stroke();

  // Main Certificate Heading
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 52px ${fontSans}`;
  ctx.fillText('វិញ្ញាបនបត្រ', width / 2, 306);

  ctx.fillStyle = '#9A6E26';
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('CERTIFICATE OF ACHIEVEMENT', width / 2, 352);

  // Category label
  ctx.fillStyle = '#1D4ED8';
  ctx.font = `600 24px ${fontSans}`;
  ctx.fillText(cert.category, width / 2, 405);

  // Presented to
  ctx.fillStyle = '#475569';
  ctx.font = `400 22px ${fontSans}`;
  ctx.fillText('សូមប្រគល់ជូនដោយក្តីគោរពដល់', width / 2, 464);

  // Recipient Name
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 58px ${fontSans}`;
  ctx.fillText(cert.recipientName, width / 2, 536);

  // Name underline
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 260, 578);
  ctx.lineTo(width / 2 + 260, 578);
  ctx.stroke();

  // Role & Department
  ctx.fillStyle = '#475569';
  ctx.font = `500 22px ${fontSans}`;
  ctx.fillText(`${cert.recipientRole} · ${cert.department}`, width / 2, 616);

  // Achievement / Course Title
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 32px ${fontSans}`;
  const titleLines = wrapCanvasText(ctx, `«${cert.title}»`, 1120);
  titleLines.slice(0, 2).forEach((line, idx) => {
    ctx.fillText(line, width / 2, 682 + idx * 42);
  });

  // Description
  ctx.fillStyle = '#475569';
  ctx.font = `400 21px ${fontSans}`;
  const descStartY = 682 + Math.min(titleLines.length, 2) * 42 + 16;
  const descLines = wrapCanvasText(ctx, cert.description, 1080);
  descLines.slice(0, 2).forEach((line, idx) => {
    ctx.fillText(line, width / 2, descStartY + idx * 34);
  });

  // Optional Score & Issue Date
  const metaY = 842;
  const metaParts: string[] = [`កាលបរិច្ឆេទចេញផ្សាយ៖ ${cert.issuedDate}`];
  if (cert.scorePercent !== undefined) {
    metaParts.push(`ពិន្ទុវាយតម្លៃ៖ ${cert.scorePercent}%`);
  }
  ctx.fillStyle = '#334155';
  ctx.font = `600 20px ${fontSans}`;
  ctx.fillText(metaParts.join('   ·   '), width / 2, metaY);

  // Bottom Signature Row
  const sigY = 964;

  // Left signature image (drawn cleanly above signature line if present)
  if (cert.signatureDataUrl) {
    try {
      const sigImg = await loadImageElement(cert.signatureDataUrl);
      const maxSigW = 280;
      const maxSigH = 92;
      const scale = Math.min(maxSigW / sigImg.width, maxSigH / sigImg.height, 1);
      const drawW = sigImg.width * scale;
      const drawH = sigImg.height * scale;
      const drawX = 380 - drawW / 2;
      const drawY = sigY - drawH - 10;
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(sigImg, drawX, drawY, drawW, drawH);
      ctx.restore();
    } catch {
      // Skip drawing signature if image fails to load
    }
  }

  // Left signature line & signer info
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(220, sigY);
  ctx.lineTo(540, sigY);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 21px ${fontSans}`;
  ctx.fillText(cert.issuerName, 380, sigY + 32);
  ctx.fillStyle = '#64748B';
  ctx.font = `400 18px ${fontSans}`;
  ctx.fillText(cert.issuerTitle, 380, sigY + 62);

  // Center Official Gold Seal
  ctx.fillStyle = '#FEF3C7';
  ctx.strokeStyle = '#B88934';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(width / 2, sigY + 12, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(width / 2, sigY + 12, 44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#92400E';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('CS', width / 2, sigY + 4);
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('VERIFIED', width / 2, sigY + 28);

  // Right verification block
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width - 540, sigY);
  ctx.lineTo(width - 220, sigY);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(cert.certificateCode, width - 380, sigY + 32);
  ctx.fillStyle = '#64748B';
  ctx.font = `400 18px ${fontSans}`;
  ctx.fillText('លេខកូដផ្ទៀងផ្ទាត់វិញ្ញាបនបត្រ', width - 380, sigY + 62);

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  const safeCode = cert.certificateCode.replace(/[^a-zA-Z0-9_-]/g, '');
  link.download = `certificate-${safeCode}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export const CertificatesView: React.FC<CertificatesViewProps> = ({
  currentUser,
  staff,
  courses,
  certificates,
  isAdmin,
  canViewAllStaffCertificates,
  onIssueCertificate,
  onDeleteCertificate,
  externalCertificateId,
  onClearExternalCertificate,
  searchQuery,
  onNotify,
}) => {
  const [localSearch, setLocalSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CertificateCategory>('all');
  const [selectedCert, setSelectedCert] = useState<CertificateRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Signature state (per-certificate overrides + saved default signature)
  const [defaultSignature, setDefaultSignature] = useState<string | undefined>(() =>
    loadDefaultSignature()
  );
  const [certSignatures, setCertSignatures] = useState<Record<string, string>>(() =>
    loadCertSignatureMap()
  );
  const [isSignPanelOpen, setIsSignPanelOpen] = useState(false);
  const [draftPreviewSignature, setDraftPreviewSignature] = useState<string | undefined>(
    undefined
  );
  const [savePreviewAsDefault, setSavePreviewAsDefault] = useState(true);

  // Issue New Certificate modal state (Admin only)
  const [isIssueOpen, setIsIssueOpen] = useState(false);
  const [recipientId, setRecipientId] = useState<string>(staff[0]?.id || currentUser.id);
  const [category, setCategory] = useState<CertificateCategory>(
    'វិញ្ញាបនបត្របញ្ចប់ការបណ្តុះបណ្តាល'
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState(
    'បានបញ្ចប់ការបណ្តុះបណ្តាល និងបំពេញលក្ខខណ្ឌវាយតម្លៃប្រកបដោយគុណភាព និងស្នាដៃល្អប្រសើរ។'
  );
  const [scoreInput, setScoreInput] = useState('95');
  const [issuedDate, setIssuedDate] = useState(() =>
    new Date().toLocaleDateString('en-GB')
  );
  const [issuerName, setIssuerName] = useState(currentUser.name);
  const [issuerTitle, setIssuerTitle] = useState(
    isAdmin ? 'អគ្គនាយកប្រតិបត្តិ / HR Admin' : currentUser.role
  );
  const [issueSignature, setIssueSignature] = useState<string | undefined>(() =>
    loadDefaultSignature()
  );
  const [saveIssueAsDefault, setSaveIssueAsDefault] = useState(true);

  const resolveSignature = (cert: CertificateRecord): string | undefined => {
    if (Object.prototype.hasOwnProperty.call(certSignatures, cert.id)) {
      return certSignatures[cert.id] || undefined;
    }
    return cert.signatureDataUrl;
  };

  const openCertPreview = (cert: CertificateRecord) => {
    setSelectedCert(cert);
    setIsSignPanelOpen(false);
    setDraftPreviewSignature(resolveSignature(cert) || defaultSignature);
  };

  const handleSavePreviewSignature = () => {
    if (!selectedCert) return;
    const nextMap = { ...certSignatures };
    if (draftPreviewSignature) {
      nextMap[selectedCert.id] = draftPreviewSignature;
    } else {
      nextMap[selectedCert.id] = '';
    }
    setCertSignatures(nextMap);
    saveCertSignatureMap(nextMap);

    if (savePreviewAsDefault && draftPreviewSignature) {
      setDefaultSignature(draftPreviewSignature);
      saveDefaultSignature(draftPreviewSignature);
    }

    setIsSignPanelOpen(false);
    onNotify?.(
      draftPreviewSignature
        ? 'បានដាក់ហត្ថលេខាលើវិញ្ញាបនបត្រដោយជោគជ័យ។'
        : 'បានដកហត្ថលេខាចេញពីវិញ្ញាបនបត្ររួចរាល់។'
    );
  };

  // Combine explicitly stored certificates + dynamically earned LMS course certificates for currentUser
  const allCertificates = useMemo(() => {
    const map = new Map<string, CertificateRecord>();
    certificates.forEach((c) => map.set(c.id, c));

    courses.forEach((course) => {
      if (!course.certified) return;
      const alreadyExists = Array.from(map.values()).some(
        (c) =>
          c.courseId === course.id &&
          (c.recipientId === currentUser.id || c.recipientName === currentUser.name)
      );
      if (!alreadyExists) {
        const autoId = `cert-lms-${currentUser.id}-${course.id}`;
        map.set(autoId, {
          id: autoId,
          certificateCode: `CS-CERT-${course.id.toUpperCase()}`,
          recipientId: currentUser.id,
          recipientName: currentUser.name,
          recipientRole: currentUser.role,
          department: currentUser.department,
          title: course.title,
          category: 'វិញ្ញាបនបត្របញ្ចប់ការបណ្តុះបណ្តាល',
          description: `បានបញ្ចប់វគ្គសិក្សា «${course.title}» (${course.duration}) និងប្រឡងជាប់តេស្តវាយតម្លៃដោយជោគជ័យ។`,
          issuedDate: new Date().toLocaleDateString('en-GB'),
          issuerName: course.instructor,
          issuerTitle: 'គ្រូបង្រៀន និងប្រធានកម្មវិធីបណ្តុះបណ្តាល',
          scorePercent: course.quizScore ?? 100,
          courseId: course.id,
        });
      }
    });

    return Array.from(map.values());
  }, [certificates, courses, currentUser]);

  // Respect department privacy: restricted departments only see their own certificates
  const scopedCertificates = useMemo(() => {
    if (isAdmin || canViewAllStaffCertificates) {
      return allCertificates;
    }
    return allCertificates.filter(
      (c) =>
        c.recipientId === currentUser.id ||
        c.recipientName.trim() === currentUser.name.trim()
    );
  }, [allCertificates, isAdmin, canViewAllStaffCertificates, currentUser]);

  useEffect(() => {
    if (!externalCertificateId) return;
    const match =
      scopedCertificates.find(
        (c) => c.id === externalCertificateId || c.courseId === externalCertificateId
      ) || null;
    if (match) {
      setSelectedCert(match);
    }
    onClearExternalCertificate();
  }, [externalCertificateId, scopedCertificates, onClearExternalCertificate]);

  const effectiveQuery = (localSearch || searchQuery).trim().toLowerCase();
  const filteredCertificates = scopedCertificates.filter((cert) => {
    const matchesCategory = categoryFilter === 'all' || cert.category === categoryFilter;
    const matchesQuery =
      !effectiveQuery ||
      cert.title.toLowerCase().includes(effectiveQuery) ||
      cert.recipientName.toLowerCase().includes(effectiveQuery) ||
      cert.department.toLowerCase().includes(effectiveQuery) ||
      cert.certificateCode.toLowerCase().includes(effectiveQuery);
    return matchesCategory && matchesQuery;
  });

  const trainingCount = scopedCertificates.filter(
    (c) => c.category === 'វិញ្ញាបនបត្របញ្ចប់ការបណ្តុះបណ្តាល'
  ).length;
  const awardCount = scopedCertificates.length - trainingCount;

  const handlePrintCertificate = () => {
    document.body.classList.add('printing-certificate');
    const cleanup = () => {
      document.body.classList.remove('printing-certificate');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1500);
  };

  const handleDownloadPng = async (cert: CertificateRecord) => {
    setDownloadingId(cert.id);
    try {
      const effectiveSig = resolveSignature(cert);
      await downloadCertificatePng({
        ...cert,
        signatureDataUrl: effectiveSig,
      });
      onNotify?.(`បានទាញយកវិញ្ញាបនបត្រ ${cert.certificateCode} ជារូបភាព (.png) រួចរាល់។`);
    } catch {
      onNotify?.('មិនអាចទាញយករូបភាពវិញ្ញាបនបត្របានទេ សូមសាកល្បងបោះពុម្ពជា PDF ជំនួសវិញ។');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore if clipboard is blocked
    }
  };

  const handleIssueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const recipient = staff.find((s) => s.id === recipientId) || currentUser;
    const parsedScore = scoreInput.trim() === '' ? undefined : Number(scoreInput);
    const validScore =
      parsedScore !== undefined && !Number.isNaN(parsedScore)
        ? Math.max(0, Math.min(100, Math.round(parsedScore)))
        : undefined;

    const created = onIssueCertificate({
      recipientId: recipient.id,
      recipientName: recipient.name,
      recipientRole: recipient.role,
      department: recipient.department as Department,
      title: title.trim(),
      category,
      description:
        description.trim() ||
        'សូមបញ្ជាក់ និងសរសើរចំពោះស្នាដៃ និងការចូលរួមចំណែកដ៏ល្អប្រសើរក្នុងអង្គភាព។',
      issuedDate: issuedDate.trim() || new Date().toLocaleDateString('en-GB'),
      issuerName: issuerName.trim() || currentUser.name,
      issuerTitle: issuerTitle.trim() || 'ប្រធានផ្នែកធនធានមនុស្ស',
      signatureDataUrl: issueSignature,
      scorePercent: validScore,
    });

    if (saveIssueAsDefault && issueSignature) {
      setDefaultSignature(issueSignature);
      saveDefaultSignature(issueSignature);
    }

    setTitle('');
    setIsIssueOpen(false);
    openCertPreview(created);
  };

  return (
    <div className="space-y-6">
      {/* Summary Metrics & Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <div>
              <p className="text-xs text-slate-500">វិញ្ញាបនបត្រសរុប</p>
              <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {scopedCertificates.length}
              </p>
            </div>
            <div className="h-9 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-500">បញ្ចប់ការបណ្តុះបណ្តាល (LMS)</p>
              <p className="text-2xl font-bold text-[#2563EB] font-mono tabular-nums mt-0.5">
                {trainingCount}
              </p>
            </div>
            <div className="h-9 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-500">វិញ្ញាបនបត្រសរសើរ &amp; ឆ្នើម</p>
              <p className="text-2xl font-bold text-emerald-600 font-mono tabular-nums mt-0.5">
                {awardCount}
              </p>
            </div>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                if (staff.length > 0 && !staff.some((s) => s.id === recipientId)) {
                  setRecipientId(staff[0].id);
                }
                setIssueSignature(defaultSignature);
                setIsIssueOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>ចេញវិញ្ញាបនបត្រថ្មី</span>
            </button>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="ស្វែងរកតាមឈ្មោះបុគ្គលិក ចំណងជើង ឬលេខកូដ..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | CertificateCategory)
            }
            aria-label="ត្រងតាមប្រភេទវិញ្ញាបនបត្រ"
            className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
          >
            <option value="all">គ្រប់ប្រភេទវិញ្ញាបនបត្រ</option>
            {CERTIFICATE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Certificates Grid */}
      {filteredCertificates.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <Award className="w-9 h-9 text-slate-300 mx-auto" />
          <p className="text-sm font-medium text-slate-700">
            មិនទាន់មានវិញ្ញាបនបត្រដែលត្រូវនឹងការស្វែងរកទេ។
          </p>
          <p className="text-xs text-slate-500">
            បញ្ចប់វគ្គសិក្សា និងប្រឡងជាប់តេស្តក្នុង LMS ដើម្បីទទួលបានវិញ្ញាបនបត្រឌីជីថលដោយស្វ័យប្រវត្តិ។
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredCertificates.map((cert) => {
            const isManual = cert.id.startsWith('cert-custom-');
            return (
              <article
                key={cert.id}
                className="bg-white border border-slate-200 hover:border-blue-300 rounded-xl overflow-hidden flex flex-col justify-between transition-colors"
              >
                <div className="h-1.5 w-full bg-gradient-to-r from-[#1E293B] via-[#B88934] to-[#2563EB]" />

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                        <span className="font-medium text-[#2563EB]">{cert.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{cert.issuedDate}</span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                        {cert.certificateCode}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 leading-snug">
                      {cert.title}
                    </h3>

                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                      {cert.description}
                    </p>

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="text-slate-500">ប្រគល់ជូន៖ </span>
                        <strong className="font-semibold text-slate-900">
                          {cert.recipientName}
                        </strong>
                        <span className="text-slate-400"> · {cert.department}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {resolveSignature(cert) && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700">
                            <PenTool className="w-3 h-3" />
                            <span>មានហត្ថលេខា</span>
                          </span>
                        )}
                        {cert.scorePercent !== undefined && (
                          <span className="font-mono tabular-nums font-semibold text-emerald-700">
                            ពិន្ទុ {cert.scorePercent}%
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openCertPreview(cert)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>មើល &amp; បោះពុម្ព</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloadingId === cert.id}
                        onClick={() => void handleDownloadPng(cert)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-60 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          {downloadingId === cert.id ? 'កំពុងទាញយក...' : 'ទាញយក PNG'}
                        </span>
                      </button>
                    </div>

                    {isAdmin && isManual && onDeleteCertificate && (
                      <button
                        type="button"
                        onClick={() => onDeleteCertificate(cert.id)}
                        title="លុបវិញ្ញាបនបត្រ"
                        aria-label={`លុបវិញ្ញាបនបត្រ ${cert.title}`}
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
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

      {/* Official Printable Certificate Preview Modal */}
      {selectedCert && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-[1px] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cert-preview-title"
          onClick={() => setSelectedCert(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Action Bar */}
            <div className="no-print px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Award className="w-4.5 h-4.5 text-amber-600 shrink-0" />
                <h3
                  id="cert-preview-title"
                  className="text-sm font-semibold text-slate-900 truncate"
                >
                  វិញ្ញាបនបត្រផ្លូវការ · {selectedCert.certificateCode}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!isSignPanelOpen) {
                      setDraftPreviewSignature(
                        resolveSignature(selectedCert) || defaultSignature
                      );
                    }
                    setIsSignPanelOpen((prev) => !prev);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    isSignPanelOpen
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border-indigo-200'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>
                    {resolveSignature(selectedCert) ? 'កែហត្ថលេខា' : 'ដាក់ហត្ថលេខា'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyCode(selectedCert.certificateCode)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>បានចម្លងកូដ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>ចម្លងកូដ</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={downloadingId === selectedCert.id}
                  onClick={() => void handleDownloadPng(selectedCert)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ទាញយករូបភាព (.png)</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintCertificate}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>បោះពុម្ព / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsSignPanelOpen(false);
                    setSelectedCert(null);
                  }}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                  aria-label="បិទ"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Inline Signature Pad Drawer (Screen Only) */}
            {isSignPanelOpen && (
              <div className="no-print px-5 py-4 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      ដាក់ហត្ថលេខាផ្លូវការលើវិញ្ញាបនបត្រ
                    </p>
                    <p className="text-[11px] text-slate-500">
                      គូរហត្ថលេខាដោយផ្ទាល់ ឬផ្ទុករូបភាពហត្ថលេខា ដើម្បីបង្ហាញលើវិញ្ញាបនបត្រ និងឯកសារបោះពុម្ព
                    </p>
                  </div>
                </div>

                <SignaturePad
                  value={draftPreviewSignature}
                  onChange={setDraftPreviewSignature}
                  compact
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={savePreviewAsDefault}
                      onChange={(e) => setSavePreviewAsDefault(e.target.checked)}
                      className="rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                    />
                    <span>រក្សាទុកជាហត្ថលេខាលំនាំដើមសម្រាប់វិញ្ញាបនបត្រថ្មី</span>
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsSignPanelOpen(false)}
                      className="px-3.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      បោះបង់
                    </button>
                    <button
                      type="button"
                      onClick={handleSavePreviewSignature}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>រក្សាទុកហត្ថលេខា</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Formal Certificate Stationery Canvas */}
            <div className="p-4 sm:p-6 overflow-y-auto bg-slate-100/70">
              <div className="certificate-paper certificate-print-target mx-auto bg-[#FFFDF8] text-[#0F172A] p-4 sm:p-6 rounded-xl shadow-md border border-amber-200/80">
                {/* Outer Navy Frame */}
                <div className="border-[4px] border-[#1E293B] p-2 sm:p-3">
                  {/* Inner Gold Frame */}
                  <div className="relative border-[2px] border-[#B88934] px-6 py-8 sm:px-12 sm:py-10 text-center space-y-5">
                    {/* Corner Flourishes */}
                    <span
                      className="absolute top-2 left-2 w-5 h-5 border-t-2 border-l-2 border-[#B88934]"
                      aria-hidden="true"
                    />
                    <span
                      className="absolute top-2 right-2 w-5 h-5 border-t-2 border-r-2 border-[#B88934]"
                      aria-hidden="true"
                    />
                    <span
                      className="absolute bottom-2 left-2 w-5 h-5 border-b-2 border-l-2 border-[#B88934]"
                      aria-hidden="true"
                    />
                    <span
                      className="absolute bottom-2 right-2 w-5 h-5 border-b-2 border-r-2 border-[#B88934]"
                      aria-hidden="true"
                    />

                    {/* Brand Crest */}
                    <div className="flex flex-col items-center gap-2">
                      <span className="w-12 h-12 rounded-xl bg-[#2563EB] flex items-center justify-center shadow-xs">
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
                            fontFamily="system-ui, -apple-system, sans-serif"
                            fontWeight="800"
                            fontSize="19"
                            letterSpacing="-0.5"
                          >
                            CS
                          </text>
                        </svg>
                      </span>
                      <p className="text-sm font-bold tracking-wide cert-ink-primary">
                        កម្មវិធី គ្រប់គ្រងបុគ្គលិក
                      </p>
                      <div className="w-28 h-0.5 bg-[#C9A24B]" />
                    </div>

                    {/* Certificate Title */}
                    <div className="space-y-1">
                      <h2 className="text-3xl sm:text-4xl font-bold cert-ink-primary">
                        វិញ្ញាបនបត្រ
                      </h2>
                      <p className="text-[11px] font-semibold tracking-[0.22em] cert-ink-gold">
                        CERTIFICATE OF ACHIEVEMENT
                      </p>
                      <p className="text-sm font-semibold cert-ink-blue pt-1">
                        {selectedCert.category}
                      </p>
                    </div>

                    {/* Recipient */}
                    <div className="space-y-2 py-1">
                      <p className="text-xs sm:text-sm cert-ink-secondary">
                        សូមប្រគល់ជូនដោយក្តីគោរពដល់
                      </p>
                      <p className="text-2xl sm:text-4xl font-bold cert-ink-primary pb-2 border-b border-slate-300/80 max-w-md mx-auto">
                        {selectedCert.recipientName}
                      </p>
                      <p className="text-xs sm:text-sm font-medium cert-ink-secondary">
                        {selectedCert.recipientRole} · {selectedCert.department}
                      </p>
                    </div>

                    {/* Achievement Details */}
                    <div className="max-w-xl mx-auto space-y-2">
                      <p className="text-lg sm:text-xl font-bold cert-ink-primary leading-snug">
                        «{selectedCert.title}»
                      </p>
                      <p className="text-xs sm:text-sm cert-ink-secondary leading-relaxed">
                        {selectedCert.description}
                      </p>
                      <p className="text-xs font-semibold cert-ink-primary pt-1 font-mono tabular-nums">
                        កាលបរិច្ឆេទចេញផ្សាយ៖ {selectedCert.issuedDate}
                        {selectedCert.scorePercent !== undefined
                          ? ` · ពិន្ទុវាយតម្លៃ៖ ${selectedCert.scorePercent}%`
                          : ''}
                      </p>
                    </div>

                    {/* Signatures & Official Seal */}
                    <div className="pt-4 grid grid-cols-1 sm:grid-cols-3 items-end gap-6">
                      <div className="space-y-1">
                        {/* Dedicated Signature Space Above Line */}
                        <div className="h-16 sm:h-20 flex items-end justify-center pb-1">
                          {resolveSignature(selectedCert) ? (
                            <button
                              type="button"
                              onClick={() => {
                                setDraftPreviewSignature(resolveSignature(selectedCert));
                                setIsSignPanelOpen(true);
                              }}
                              title="ចុចដើម្បីកែហត្ថលេខា"
                              className="group relative flex items-end justify-center max-h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
                            >
                              <img
                                src={resolveSignature(selectedCert)}
                                alt={`ហត្ថលេខារបស់ ${selectedCert.issuerName}`}
                                className="max-h-16 sm:max-h-20 max-w-[200px] object-contain mix-blend-multiply"
                              />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setDraftPreviewSignature(defaultSignature);
                                setIsSignPanelOpen(true);
                              }}
                              className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-slate-500 hover:text-[#2563EB] border border-dashed border-slate-300 hover:border-[#2563EB] rounded-lg transition-colors mb-1"
                            >
                              <PenTool className="w-3 h-3" />
                              <span>ចុចដើម្បីដាក់ហត្ថលេខា</span>
                            </button>
                          )}
                        </div>
                        <div className="border-t border-slate-400 pt-2">
                          <p className="text-xs sm:text-sm font-bold cert-ink-primary">
                            {selectedCert.issuerName}
                          </p>
                          <p className="text-[11px] cert-ink-secondary">
                            {selectedCert.issuerTitle}
                          </p>
                        </div>
                      </div>

                      {/* Official Seal Emblem */}
                      <div className="flex justify-center">
                        <div className="w-20 h-20 rounded-full bg-amber-100/90 border-2 border-[#B88934] flex items-center justify-center p-1">
                          <div className="w-full h-full rounded-full border border-amber-600/60 flex flex-col items-center justify-center">
                            <span className="text-base font-extrabold text-amber-900 leading-none">
                              CS
                            </span>
                            <span className="text-[8px] font-bold tracking-widest text-amber-800 mt-0.5">
                              VERIFIED
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="border-t border-slate-400 pt-2">
                          <p className="text-xs font-mono font-semibold cert-ink-primary tabular-nums">
                            {selectedCert.certificateCode}
                          </p>
                          <p className="text-[11px] cert-ink-secondary">
                            លេខកូដផ្ទៀងផ្ទាត់វិញ្ញាបនបត្រ
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin Issue New Certificate Modal */}
      {isIssueOpen && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="issue-cert-title"
          onClick={() => setIsIssueOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 id="issue-cert-title" className="text-base font-semibold text-slate-900">
                ចេញវិញ្ញាបនបត្រថ្មីជូនបុគ្គលិក
              </h3>
              <button
                type="button"
                onClick={() => setIsIssueOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="បិទ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleIssueSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ជ្រើសរើសបុគ្គលិកទទួលវិញ្ញាបនបត្រ <span className="text-rose-600">*</span>
                </label>
                <select
                  value={recipientId}
                  onChange={(e) => setRecipientId(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                >
                  {staff.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.department} ({m.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ប្រភេទវិញ្ញាបនបត្រ
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CertificateCategory)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                >
                  {CERTIFICATE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ចំណងជើងវិញ្ញាបនបត្រ / វគ្គសិក្សា <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ឧ. បុគ្គលិកគំរូប្រចាំខែធ្នូ ឬ វគ្គជំនាញដឹកនាំ"
                  required
                  maxLength={140}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ខ្លឹមសារបញ្ជាក់
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={320}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    កាលបរិច្ឆេទចេញ
                  </label>
                  <input
                    type="text"
                    value={issuedDate}
                    onChange={(e) => setIssuedDate(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ពិន្ទុវាយតម្លៃ % (ដាក់ទទេបើមិនមាន)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={scoreInput}
                    onChange={(e) => setScoreInput(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ឈ្មោះអ្នកចុះហត្ថលេខា
                  </label>
                  <input
                    type="text"
                    value={issuerName}
                    onChange={(e) => setIssuerName(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    តួនាទីអ្នកចុះហត្ថលេខា
                  </label>
                  <input
                    type="text"
                    value={issuerTitle}
                    onChange={(e) => setIssuerTitle(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="block text-xs font-medium text-slate-700">
                  ហត្ថលេខាអ្នកចេញវិញ្ញាបនបត្រ (គូរ ឬផ្ទុករូបភាព)
                </label>
                <SignaturePad
                  value={issueSignature}
                  onChange={setIssueSignature}
                  compact
                />
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={saveIssueAsDefault}
                    onChange={(e) => setSaveIssueAsDefault(e.target.checked)}
                    className="rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                  />
                  <span>រក្សាទុកជាហត្ថលេខាលំនាំដើមសម្រាប់លើកក្រោយ</span>
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsIssueOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200/70 rounded-lg transition-colors"
                >
                  បោះបង់
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors"
                >
                  បង្កើតវិញ្ញាបនបត្រ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
