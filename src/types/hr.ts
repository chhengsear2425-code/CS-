export type NavTab =
  | 'dashboard'
  | 'attendance'
  | 'kpi'
  | 'lms'
  | 'certificates'
  | 'work-reports'
  | 'documents'
  | 'staff'
  | 'reports'
  | 'accounts';

export interface ManagedEmployeeAccount {
  id: string;
  username: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  department: Department;
  avatarUrl?: string;
  status: 'active' | 'disabled';
  createdAt: string;
}

export type Department =
  | 'ផ្នែក Owner / Founder'
  | 'ផ្នែកធនធានមនុស្ស'
  | 'ផ្នែកបច្ចេកវិទ្យា'
  | 'ផ្នែកលក់'
  | 'ផ្នែកគណនេយ្យ';

export type AttendanceStatus = 'មកទាន់ម៉ោង' | 'មកយឺត' | 'សុំច្បាប់';

export interface AttendanceRecord {
  id: string;
  staffId: string;
  name: string;
  department: Department;
  checkIn: string;
  checkOut: string;
  status: AttendanceStatus;
  date: string;
}

export type LeaveType = 'ច្បាប់ឈប់សម្រាកប្រចាំឆ្នាំ' | 'ច្បាប់ឈឺ' | 'ច្បាប់ធុរៈផ្ទាល់ខ្លួន';
export type LeaveStatus = 'កំពុងរង់ចាំអនុម័ត' | 'បានអនុម័ត' | 'បដិសេធ';

export interface LeaveRequest {
  id: string;
  staffName: string;
  department: Department;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  submittedAt: string;
}

export type GoalScope = 'company' | 'individual';

export interface KpiGoal {
  id: string;
  title: string;
  description: string;
  scope: GoalScope;
  owner: string;
  department: Department;
  targetMetric: string;
  deadline: string;
  progress: number;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CourseLesson {
  id: string;
  title: string;
  duration: string;
  summary: string;
}

export interface LmsCourse {
  id: string;
  title: string;
  category: string;
  instructor: string;
  duration: string;
  lessonCount: number;
  enrolledCount: number;
  progress: number;
  image?: string;
  accentTone: 'blue' | 'emerald' | 'slate' | 'amber';
  description: string;
  lessons: CourseLesson[];
  quiz: QuizQuestion[];
  certified: boolean;
  quizScore?: number;
}

export type StaffStatus = 'កំពុងបម្រើការ' | 'សាកល្បងការងារ';

export interface StaffCvAttachment {
  fileId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  uploadedAt: string;
  hasStoredFile: boolean;
}

export interface StaffMember {
  id: string;
  employeeCode: string;
  name: string;
  latinName: string;
  initials: string;
  avatarUrl?: string;
  avatarTone: string;
  role: string;
  department: Department;
  email: string;
  phone: string;
  status: StaffStatus;
  contractDate: string;
  manager: string;
  location: string;
  kpiScore: number;
  completedCourses: string[];
  cv?: StaffCvAttachment;
}

export interface ActivityItem {
  id: string;
  title: string;
  subtitle: string;
  time: string;
  category: 'leave' | 'lms' | 'attendance' | 'kpi' | 'staff' | 'documents';
  unread?: boolean;
  targetTab: NavTab;
}

export type CertificateCategory =
  | 'វិញ្ញាបនបត្របញ្ចប់ការបណ្តុះបណ្តាល'
  | 'វិញ្ញាបនបត្រសរសើរស្នាដៃឆ្នើម'
  | 'បុគ្គលិកគំរូប្រចាំខែ'
  | 'បញ្ជាក់បទពិសោធន៍ការងារ';

export interface CertificateRecord {
  id: string;
  certificateCode: string;
  recipientId: string;
  recipientName: string;
  recipientRole: string;
  department: Department;
  title: string;
  category: CertificateCategory;
  description: string;
  issuedDate: string;
  issuerName: string;
  issuerTitle: string;
  signatureDataUrl?: string;
  scorePercent?: number;
  courseId?: string;
}

export type WorkReportType =
  | 'របាយការណ៍ប្រចាំថ្ងៃ'
  | 'របាយការណ៍ប្រចាំសប្តាហ៍'
  | 'របាយការណ៍ប្រចាំខែ'
  | 'របាយការណ៍បន្ទាន់ / បញ្ហាការងារ';

export type WorkReportStatus =
  | 'កំពុងរង់ចាំពិនិត្យ'
  | 'ថ្នាក់លើបានពិនិត្យ'
  | 'ត្រូវកែសម្រួលបន្ថែម';

export type WorkReportPriority = 'ធម្មតា' | 'សំខាន់' | 'បន្ទាន់';

export interface EmployeeWorkReport {
  id: string;
  reportCode: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  department: Department;
  recipientManager: string;
  reportType: WorkReportType;
  priority: WorkReportPriority;
  reportDate: string;
  submittedAt: string;
  title: string;
  completedTasks: string;
  challenges?: string;
  nextPlan?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentSize?: number;
  attachmentFileId?: string;
  status: WorkReportStatus;
  managerFeedback?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export type EmployeeDocumentCategory =
  | 'ឯកសារផ្ទាល់ខ្លួន (អត្តសញ្ញាណប័ណ្ណ / CV)'
  | 'កិច្ចសន្យា និងលិខិតរដ្ឋបាល'
  | 'ឯកសារការងារ / របាយការណ៍'
  | 'វិក្កយបត្រ និងហិរញ្ញវត្ថុ'
  | 'សញ្ញាបត្រ / វិញ្ញាបនបត្រ'
  | 'ឯកសារផ្សេងៗ';

export type EmployeeDocumentStatus =
  | 'កំពុងរង់ចាំ HR ពិនិត្យ'
  | 'HR បានផ្ទៀងផ្ទាត់'
  | 'ស្នើអាប់ឡូតឡើងវិញ';

export interface EmployeeDocument {
  id: string;
  documentCode: string;
  uploaderId: string;
  uploaderName: string;
  uploaderRole: string;
  department: Department;
  recipientDepartment?: string;
  title: string;
  category: EmployeeDocumentCategory;
  description?: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  uploadedAt: string;
  uploadedDate: string;
  hasStoredFile: boolean;
  status: EmployeeDocumentStatus;
  hrNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}
