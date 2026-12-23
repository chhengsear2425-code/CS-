export type NavTab =
  | 'dashboard'
  | 'attendance'
  | 'kpi'
  | 'lms'
  | 'certificates'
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
}

export interface ActivityItem {
  id: string;
  title: string;
  subtitle: string;
  time: string;
  category: 'leave' | 'lms' | 'attendance' | 'kpi' | 'staff';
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
