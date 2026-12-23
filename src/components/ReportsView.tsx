import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Printer,
  Users,
  Clock,
  Target,
  GraduationCap,
  CheckCircle2,
  AlertTriangle,
  CalendarOff,
  HelpCircle,
  Award,
  Building2,
  ArrowUpRight,
} from 'lucide-react';
import {
  AttendanceRecord,
  Department,
  KpiGoal,
  LeaveRequest,
  LmsCourse,
  NavTab,
  StaffMember,
} from '../types/hr';
import { DEPARTMENTS } from '../data/mockData';

interface ReportsViewProps {
  currentUser: StaffMember;
  staff: StaffMember[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  goals: KpiGoal[];
  courses: LmsCourse[];
  searchQuery: string;
  onNavigate: (tab: NavTab) => void;
  onSelectStaff: (staffId: string) => void;
  onExportSuccess: (message: string) => void;
}

type ReportPeriod = 'all' | 'today' | 'week' | 'month' | 'quarter';

const PERIOD_LABELS: Record<ReportPeriod, string> = {
  all: 'ទាំងអស់',
  today: 'ថ្ងៃនេះ',
  week: 'សប្តាហ៍នេះ',
  month: 'ខែនេះ',
  quarter: 'ត្រីមាសនេះ',
};

const DEPT_ACCENTS: Record<Department, string> = {
  'ផ្នែក Owner / Founder': 'bg-violet-600',
  'ផ្នែកធនធានមនុស្ស': 'bg-[#2563EB]',
  'ផ្នែកបច្ចេកវិទ្យា': 'bg-indigo-600',
  'ផ្នែកលក់': 'bg-emerald-600',
  'ផ្នែកគណនេយ្យ': 'bg-amber-500',
};

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function parseIsoDate(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(year, month, day);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getPeriodBounds(period: ReportPeriod, today: Date): { start: Date; end: Date } | null {
  if (period === 'all') return null;

  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endOfDay = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
    23,
    59,
    59,
    999
  );

  if (period === 'today') {
    return { start: startOfDay, end: endOfDay };
  }

  if (period === 'week') {
    // Monday through Sunday of the current week
    const dayOfWeek = startOfDay.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const start = new Date(startOfDay);
    start.setDate(startOfDay.getDate() + diffToMonday);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  if (period === 'month') {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);
    return { start, end };
  }

  // Quarter
  const quarterStartMonth = Math.floor(today.getMonth() / 3) * 3;
  const start = new Date(today.getFullYear(), quarterStartMonth, 1);
  const end = new Date(today.getFullYear(), quarterStartMonth + 3, 0, 23, 59, 59, 999);
  return { start, end };
}

function attendanceMatchesPeriod(
  record: AttendanceRecord,
  period: ReportPeriod,
  today: Date
): boolean {
  const bounds = getPeriodBounds(period, today);
  if (!bounds) return true;
  if (record.date === 'ថ្ងៃនេះ') return true;
  const parsed = parseIsoDate(record.date);
  if (!parsed) return true;
  return parsed >= bounds.start && parsed <= bounds.end;
}

function leaveMatchesPeriod(
  leave: LeaveRequest,
  period: ReportPeriod,
  today: Date
): boolean {
  const bounds = getPeriodBounds(period, today);
  if (!bounds) return true;
  const start = parseIsoDate(leave.startDate);
  const end = parseIsoDate(leave.endDate) || start;
  if (!start || !end) return true;
  const endWithTime = new Date(
    end.getFullYear(),
    end.getMonth(),
    end.getDate(),
    23,
    59,
    59,
    999
  );
  // Overlap check: leave range overlaps period range
  return start <= bounds.end && endWithTime >= bounds.start;
}

function deduplicateAttendanceByStaff(records: AttendanceRecord[]): AttendanceRecord[] {
  const seen = new Set<string>();
  const unique: AttendanceRecord[] = [];
  for (const rec of records) {
    const key = rec.staffId || rec.id;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(rec);
    }
  }
  return unique;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  currentUser,
  staff,
  attendance,
  leaveRequests,
  goals,
  courses,
  searchQuery,
  onNavigate,
  onSelectStaff,
  onExportSuccess,
}) => {
  const [selectedDept, setSelectedDept] = useState<'all' | Department>('all');
  const [period, setPeriod] = useState<ReportPeriod>('all');

  const today = useMemo(() => new Date(), []);
  const q = searchQuery.trim().toLowerCase();

  // Department-scoped datasets (used for executive KPIs & Department table so search does not skew totals)
  const deptScopedStaff = useMemo(
    () =>
      selectedDept === 'all'
        ? staff
        : staff.filter((m) => m.department === selectedDept),
    [staff, selectedDept]
  );

  // Search-filtered roster for the bottom Staff Performance table
  const filteredRoster = useMemo(
    () =>
      deptScopedStaff.filter((m) => {
        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          m.role.toLowerCase().includes(q) ||
          m.employeeCode.toLowerCase().includes(q) ||
          m.department.toLowerCase().includes(q)
        );
      }),
    [deptScopedStaff, q]
  );

  const filteredAttendanceRaw = useMemo(
    () =>
      attendance.filter(
        (r) =>
          (selectedDept === 'all' || r.department === selectedDept) &&
          attendanceMatchesPeriod(r, period, today)
      ),
    [attendance, selectedDept, period, today]
  );

  // One latest attendance status per employee for exact headcount reconciliation
  const uniqueAttendance = useMemo(
    () => deduplicateAttendanceByStaff(filteredAttendanceRaw),
    [filteredAttendanceRaw]
  );

  const attendanceByStaffId = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    uniqueAttendance.forEach((rec) => {
      if (rec.staffId) map.set(rec.staffId, rec);
    });
    return map;
  }, [uniqueAttendance]);

  const filteredLeaves = useMemo(
    () =>
      leaveRequests.filter(
        (l) =>
          (selectedDept === 'all' || l.department === selectedDept) &&
          leaveMatchesPeriod(l, period, today)
      ),
    [leaveRequests, selectedDept, period, today]
  );

  const filteredGoals = useMemo(
    () =>
      goals.filter((g) =>
        selectedDept === 'all' ? true : g.department === selectedDept
      ),
    [goals, selectedDept]
  );

  // 100% Reconciled Executive KPIs
  const totalStaff = deptScopedStaff.length;
  const permanentCount = deptScopedStaff.filter(
    (s) => s.status === 'កំពុងបម្រើការ'
  ).length;
  const probationCount = deptScopedStaff.filter(
    (s) => s.status === 'សាកល្បងការងារ'
  ).length;

  const onTimeCount = uniqueAttendance.filter((a) => a.status === 'មកទាន់ម៉ោង').length;
  const lateCount = uniqueAttendance.filter((a) => a.status === 'មកយឺត').length;
  const onLeaveAttCount = uniqueAttendance.filter((a) => a.status === 'សុំច្បាប់').length;
  const presentTotal = onTimeCount + lateCount;
  const unrecordedCount = Math.max(
    0,
    totalStaff - (onTimeCount + lateCount + onLeaveAttCount)
  );
  const attendanceDenominator = Math.max(
    totalStaff,
    onTimeCount + lateCount + onLeaveAttCount,
    1
  );
  const attendancePercent =
    totalStaff > 0 ? ((presentTotal / totalStaff) * 100).toFixed(1) : '0.0';

  const avgKpiGoals =
    filteredGoals.length > 0
      ? Math.round(
          filteredGoals.reduce((sum, g) => sum + g.progress, 0) / filteredGoals.length
        )
      : 0;

  const avgStaffKpi =
    totalStaff > 0
      ? Math.round(
          deptScopedStaff.reduce((sum, s) => sum + s.kpiScore, 0) / totalStaff
        )
      : 0;

  const highPerformingGoals = filteredGoals.filter((g) => g.progress >= 80).length;

  const avgCourseProgress =
    courses.length > 0
      ? Math.round(courses.reduce((sum, c) => sum + c.progress, 0) / courses.length)
      : 0;
  const certifiedCoursesCount = courses.filter((c) => c.certified).length;
  const totalStaffCompletions = deptScopedStaff.reduce(
    (sum, s) => sum + s.completedCourses.length,
    0
  );

  // Leave breakdown (strictly from period & department filtered leaves)
  const approvedLeaves = filteredLeaves.filter((l) => l.status === 'បានអនុម័ត');
  const pendingLeaves = filteredLeaves.filter((l) => l.status === 'កំពុងរង់ចាំអនុម័ត');
  const rejectedLeaves = filteredLeaves.filter((l) => l.status === 'បដិសេធ');
  const totalLeaveDays = filteredLeaves.reduce((sum, l) => sum + l.days, 0);
  const approvedLeaveDays = approvedLeaves.reduce((sum, l) => sum + l.days, 0);

  const leaveByType = useMemo(() => {
    const types = [
      'ច្បាប់ឈប់សម្រាកប្រចាំឆ្នាំ',
      'ច្បាប់ឈឺ',
      'ច្បាប់ធុរៈផ្ទាល់ខ្លួន',
    ] as const;
    return types.map((leaveType) => {
      const matches = filteredLeaves.filter((l) => l.leaveType === leaveType);
      return {
        leaveType,
        count: matches.length,
        days: matches.reduce((s, m) => s + m.days, 0),
      };
    });
  }, [filteredLeaves]);

  // Department Comparison Matrix — every column sums EXACTLY to the footer
  const activeDepartments =
    selectedDept === 'all' ? DEPARTMENTS : ([selectedDept] as Department[]);

  const deptRows = useMemo(() => {
    return activeDepartments.map((dept) => {
      const deptStaff = staff.filter((s) => s.department === dept);
      const headcount = deptStaff.length;
      const deptAtt = uniqueAttendance.filter((a) => a.department === dept);
      const deptOnTime = deptAtt.filter((a) => a.status === 'មកទាន់ម៉ោង').length;
      const deptLate = deptAtt.filter((a) => a.status === 'មកយឺត').length;
      const deptOnLeave = deptAtt.filter((a) => a.status === 'សុំច្បាប់').length;
      const deptPresent = deptOnTime + deptLate;
      const deptLeaves = filteredLeaves.filter((l) => l.department === dept);
      const deptLeaveDays = deptLeaves.reduce((sum, l) => sum + l.days, 0);
      const deptGoals = goals.filter((g) => g.department === dept);
      const deptGoalKpi =
        deptGoals.length > 0
          ? Math.round(deptGoals.reduce((sum, g) => sum + g.progress, 0) / deptGoals.length)
          : null;
      const deptStaffKpi =
        headcount > 0
          ? Math.round(deptStaff.reduce((sum, s) => sum + s.kpiScore, 0) / headcount)
          : 0;
      const deptCompletedCourses = deptStaff.reduce(
        (sum, s) => sum + s.completedCourses.length,
        0
      );

      return {
        department: dept,
        headcount,
        sharePercent: totalStaff > 0 ? Math.round((headcount / totalStaff) * 100) : 0,
        present: deptPresent,
        onTime: deptOnTime,
        late: deptLate,
        onLeave: deptOnLeave,
        leaveCount: deptLeaves.length,
        leaveDays: deptLeaveDays,
        goalCount: deptGoals.length,
        goalKpi: deptGoalKpi,
        staffKpi: deptStaffKpi,
        completedCourses: deptCompletedCourses,
      };
    });
  }, [activeDepartments, staff, uniqueAttendance, filteredLeaves, goals, totalStaff]);

  const companyGoals = filteredGoals.filter((g) => g.scope === 'company');
  const individualGoals = filteredGoals.filter((g) => g.scope === 'individual');
  const avgCompanyKpi =
    companyGoals.length > 0
      ? Math.round(companyGoals.reduce((s, g) => s + g.progress, 0) / companyGoals.length)
      : 0;
  const avgIndividualKpi =
    individualGoals.length > 0
      ? Math.round(
          individualGoals.reduce((s, g) => s + g.progress, 0) / individualGoals.length
        )
      : 0;

  const todayFormatted = today.toLocaleDateString('en-GB');

  const handleExportCsv = () => {
    const lines: string[] = [];
    lines.push(
      ['របាយការណ៍សរុប — កម្មវិធី គ្រប់គ្រងបុគ្គលិក'].map(escapeCsvCell).join(',')
    );
    lines.push(
      [
        `កាលបរិច្ឆេទ: ${todayFormatted}`,
        `រយៈពេល: ${PERIOD_LABELS[period]}`,
        `ផ្នែក: ${selectedDept === 'all' ? 'ផ្នែកទាំងអស់' : selectedDept}`,
        `រៀបចំដោយ: ${currentUser.name}`,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    lines.push('');

    // Section 1: Executive Summary
    lines.push(['សង្ខេបតួលេខរួម', 'តម្លៃ', 'ព័ត៌មានលម្អិត'].map(escapeCsvCell).join(','));
    lines.push(
      [
        'បុគ្គលិកសរុប',
        `${totalStaff} នាក់`,
        `កំពុងបម្រើការ ${permanentCount} · សាកល្បង ${probationCount}`,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    lines.push(
      [
        'អត្រាវត្តមាន',
        `${presentTotal} / ${totalStaff} (${attendancePercent}%)`,
        `ទាន់ម៉ោង ${onTimeCount} · យឺត ${lateCount} · សុំច្បាប់ ${onLeaveAttCount} · មិនទាន់កត់ត្រា ${unrecordedCount}`,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    lines.push(
      [
        'KPI គោលដៅមធ្យម',
        `${avgKpiGoals}%`,
        `${highPerformingGoals}/${filteredGoals.length} គោលដៅ ≥ 80% · KPI បុគ្គលិកមធ្យម ${avgStaffKpi}%`,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    lines.push(
      [
        'ការបណ្តុះបណ្តាល LMS',
        `${avgCourseProgress}%`,
        `${courses.length} វគ្គ · វិញ្ញាបនបត្រ ${certifiedCoursesCount} វគ្គ · បញ្ចប់សរុប ${totalStaffCompletions} លើក`,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    lines.push('');

    // Section 2: Department Summary Table + Grand Total
    lines.push(
      [
        'ផ្នែក',
        'បុគ្គលិក',
        'សមាមាត្រ (%)',
        'មកធ្វើការ',
        'មកទាន់ម៉ោង',
        'មកយឺត',
        'សុំច្បាប់ (វត្តមាន)',
        'សំណើសុំច្បាប់',
        'ថ្ងៃឈប់សម្រាក',
        'KPI គោលដៅ (%)',
        'KPI បុគ្គលិក (%)',
        'វគ្គសិក្សាបញ្ចប់',
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    deptRows.forEach((row) => {
      lines.push(
        [
          row.department,
          row.headcount,
          `${row.sharePercent}%`,
          row.present,
          row.onTime,
          row.late,
          row.onLeave,
          row.leaveCount,
          row.leaveDays,
          row.goalKpi !== null ? `${row.goalKpi}%` : '—',
          `${row.staffKpi}%`,
          row.completedCourses,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });

    lines.push(
      [
        'សរុបរួម / មធ្យម',
        totalStaff,
        totalStaff > 0 ? '100%' : '0%',
        presentTotal,
        onTimeCount,
        lateCount,
        onLeaveAttCount,
        filteredLeaves.length,
        totalLeaveDays,
        filteredGoals.length > 0 ? `${avgKpiGoals}%` : '—',
        `${avgStaffKpi}%`,
        totalStaffCompletions,
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    lines.push('');

    // Section 3: Leave Requests Detail
    lines.push(
      ['បញ្ជីសំណើសុំច្បាប់', 'ផ្នែក', 'ប្រភេទច្បាប់', 'ចាប់ពី', 'ដល់', 'ចំនួនថ្ងៃ', 'ស្ថានភាព']
        .map(escapeCsvCell)
        .join(',')
    );
    filteredLeaves.forEach((lv) => {
      lines.push(
        [
          lv.staffName,
          lv.department,
          lv.leaveType,
          lv.startDate,
          lv.endDate,
          lv.days,
          lv.status,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });

    lines.push('');

    // Section 4: Staff Performance Roster
    lines.push(
      [
        'លេខកូដ',
        'ឈ្មោះបុគ្គលិក',
        'តួនាទី',
        'ផ្នែក',
        'ស្ថានភាពការងារ',
        'វត្តមាន',
        'ពិន្ទុ KPI (%)',
        'វគ្គសិក្សាបញ្ចប់',
        'អ៊ីមែល',
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    filteredRoster.forEach((m) => {
      const att = attendanceByStaffId.get(m.id);
      lines.push(
        [
          m.employeeCode,
          m.name,
          m.role,
          m.department,
          m.status,
          att ? `${att.status} (${att.checkIn})` : 'មិនទាន់កត់ត្រា',
          `${m.kpiScore}%`,
          m.completedCourses.length,
          m.email,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });

    // UTF-8 BOM so Khmer Unicode displays cleanly in Microsoft Excel
    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hr-summary-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onExportSuccess('បានទាញយកឯកសាររបាយការណ៍សរុប (CSV / Excel) ដោយជោគជ័យ។');
  };

  const handlePrintReport = () => {
    window.print();
  };

  return (
    <div className="space-y-6 report-print-root">
      {/* Official Print-Only Header */}
      <div className="hidden print:block pb-4 border-b-2 border-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-slate-500">
              កម្មវិធី គ្រប់គ្រងបុគ្គលិក
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
              របាយការណ៍សរុបធនធានមនុស្ស ({PERIOD_LABELS[period]})
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              ផ្នែក៖ {selectedDept === 'all' ? 'ផ្នែកទាំងអស់' : selectedDept} · រៀបចំដោយ៖{' '}
              {currentUser.name}
            </p>
          </div>
          <div className="text-right text-xs text-slate-600 font-mono">
            <p>កាលបរិច្ឆេទបោះពុម្ព</p>
            <p className="font-semibold text-slate-900 mt-0.5">{todayFormatted}</p>
          </div>
        </div>
      </div>

      {/* Filter & Export Action Bar (Hidden in Print) */}
      <section className="no-print bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Department Filter */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="report-dept-filter"
              className="text-xs font-semibold text-slate-600 whitespace-nowrap"
            >
              ផ្នែក៖
            </label>
            <select
              id="report-dept-filter"
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value as 'all' | Department)}
              className="px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
            >
              <option value="all">ផ្នែកទាំងអស់ ({DEPARTMENTS.length})</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          {/* Period Filter (Actively filters attendance & leave records by date range) */}
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            {(Object.keys(PERIOD_LABELS) as ReportPeriod[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  period === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {PERIOD_LABELS[key]}
              </button>
            ))}
          </div>
        </div>

        {/* Export / Print Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>ទាញយក Excel (CSV)</span>
          </button>
          <button
            type="button"
            onClick={handlePrintReport}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>បោះពុម្ព / រក្សាទុក PDF</span>
          </button>
        </div>
      </section>

      {/* 4 Reconciled Executive Summary Metric Cards */}
      <section
        aria-label="សង្ខេបតួលេខរបាយការណ៍"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">បុគ្គលិកសរុប</span>
            <span className="w-9 h-9 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
              <Users className="w-4.5 h-4.5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {totalStaff}
            <span className="text-sm font-normal text-slate-500 ml-1">នាក់</span>
          </p>
          <p className="mt-2 text-xs text-slate-500">
            កំពុងបម្រើការ{' '}
            <span className="font-mono font-semibold text-slate-700">{permanentCount}</span> ·
            សាកល្បង{' '}
            <span className="font-mono font-semibold text-slate-700">{probationCount}</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">វត្តមានមកធ្វើការ</span>
            <span className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Clock className="w-4.5 h-4.5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {presentTotal}
            <span className="text-base font-medium text-slate-400">/{totalStaff}</span>
            <span className="text-sm font-semibold text-emerald-700 ml-2">
              ({attendancePercent}%)
            </span>
          </p>
          <p className="mt-2 text-xs text-slate-500">
            ទាន់ម៉ោង <span className="font-mono font-semibold text-emerald-700">{onTimeCount}</span> ·
            យឺត <span className="font-mono font-semibold text-amber-700">{lateCount}</span> ·
            សុំច្បាប់ <span className="font-mono font-semibold text-rose-700">{onLeaveAttCount}</span> ·
            មិនទាន់កត់ត្រា <span className="font-mono font-semibold text-slate-700">{unrecordedCount}</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">សមិទ្ធផល KPI មធ្យម</span>
            <span className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Target className="w-4.5 h-4.5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {filteredGoals.length > 0 ? `${avgKpiGoals}%` : `${avgStaffKpi}%`}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            គោលដៅ ≥80%:{' '}
            <span className="font-mono font-semibold text-slate-700">
              {highPerformingGoals}/{filteredGoals.length}
            </span>{' '}
            · KPI បុគ្គលិកមធ្យម{' '}
            <span className="font-mono font-semibold text-slate-700">{avgStaffKpi}%</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">ការបណ្តុះបណ្តាល (LMS)</span>
            <span className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <GraduationCap className="w-4.5 h-4.5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {avgCourseProgress}%
          </p>
          <p className="mt-2 text-xs text-slate-500">
            វិញ្ញាបនបត្រ{' '}
            <span className="font-mono font-semibold text-slate-700">
              {certifiedCoursesCount}/{courses.length}
            </span>{' '}
            វគ្គ · បញ្ចប់សរុប{' '}
            <span className="font-mono font-semibold text-slate-700">{totalStaffCompletions}</span> លើក
          </p>
        </div>
      </section>

      {/* Department Summary Comparison Table (100% Row-to-Total Reconciled) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-4.5 h-4.5 text-[#2563EB] shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                តារាងរបាយការណ៍សរុបតាមផ្នែក ({PERIOD_LABELS[period]})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                តួលេខទាំងអស់ត្រូវបានគណនាផ្ទាល់ពីបញ្ជីបុគ្គលិក វត្តមាន សំណើសុំច្បាប់ KPI និង LMS បច្ចុប្បន្ន
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-slate-400">
            បច្ចុប្បន្នភាព៖ {todayFormatted}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-5 whitespace-nowrap">ផ្នែក</th>
                <th className="py-3 px-3.5 whitespace-nowrap text-right">បុគ្គលិក</th>
                <th className="py-3 px-3.5 whitespace-nowrap text-right">មកធ្វើការ</th>
                <th className="py-3 px-3.5 whitespace-nowrap text-right">សុំច្បាប់</th>
                <th className="py-3 px-3.5 whitespace-nowrap text-right">សំណើច្បាប់</th>
                <th className="py-3 px-3.5 whitespace-nowrap">KPI គោលដៅ</th>
                <th className="py-3 px-3.5 whitespace-nowrap text-right">KPI បុគ្គលិក</th>
                <th className="py-3 px-5 whitespace-nowrap text-right">វគ្គបញ្ចប់</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {deptRows.map((row) => (
                <tr key={row.department} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-5 font-medium text-slate-900 whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${DEPT_ACCENTS[row.department]}`}
                      />
                      <span>{row.department}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-3.5 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                    {row.headcount} នាក់{' '}
                    <span className="text-xs text-slate-400">({row.sharePercent}%)</span>
                  </td>
                  <td className="py-3.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="font-semibold text-slate-900">{row.present}</span>
                    <span className="text-xs text-slate-400 ml-1">
                      (<span className="text-emerald-700">{row.onTime}</span>/
                      <span className="text-amber-700">{row.late}</span>)
                    </span>
                  </td>
                  <td className="py-3.5 px-3.5 text-right font-mono tabular-nums text-rose-700 font-medium">
                    {row.onLeave}
                  </td>
                  <td className="py-3.5 px-3.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {row.leaveCount} សំណើ{' '}
                    <span className="text-xs text-slate-400">({row.leaveDays} ថ្ងៃ)</span>
                  </td>
                  <td className="py-3.5 px-3.5 min-w-[140px]">
                    {row.goalKpi !== null ? (
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${DEPT_ACCENTS[row.department]}`}
                            style={{ width: `${row.goalKpi}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono font-semibold text-slate-800 tabular-nums w-9 text-right">
                          {row.goalKpi}%
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">មិនមានគោលដៅ</span>
                    )}
                  </td>
                  <td className="py-3.5 px-3.5 text-right font-mono tabular-nums text-xs font-semibold text-slate-700">
                    {row.staffKpi}%
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-800 font-medium">
                    {row.completedCourses}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-200 text-sm font-bold text-slate-900">
                <td className="py-3.5 px-5 whitespace-nowrap">សរុបរួម / មធ្យម</td>
                <td className="py-3.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                  {totalStaff} នាក់{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({totalStaff > 0 ? '100%' : '0%'})
                  </span>
                </td>
                <td className="py-3.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                  {presentTotal}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    (<span className="text-emerald-700 font-semibold">{onTimeCount}</span>/
                    <span className="text-amber-700 font-semibold">{lateCount}</span>)
                  </span>
                </td>
                <td className="py-3.5 px-3.5 text-right font-mono tabular-nums text-rose-700">
                  {onLeaveAttCount}
                </td>
                <td className="py-3.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                  {filteredLeaves.length} សំណើ ({totalLeaveDays} ថ្ងៃ)
                </td>
                <td className="py-3.5 px-3.5 font-mono tabular-nums text-[#2563EB] whitespace-nowrap">
                  {filteredGoals.length > 0 ? `មធ្យម ${avgKpiGoals}%` : '—'}
                </td>
                <td className="py-3.5 px-3.5 text-right font-mono tabular-nums text-slate-800">
                  {avgStaffKpi}%
                </td>
                <td className="py-3.5 px-5 text-right font-mono tabular-nums">
                  {totalStaffCompletions}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="px-5 py-2.5 bg-slate-50/50 border-t border-slate-100 text-[11px] text-slate-500">
          កំណត់សម្គាល់៖ ជួរឈរ «មកធ្វើការ» បង្ហាញចំនួនបុគ្គលិកដែលបាន Check-in សរុប (ទាន់ម៉ោង/យឺត)។
        </div>
      </section>

      {/* 2-Column Deep Dive: Attendance & Leave vs KPI & LMS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Attendance & Leave Breakdown */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                សង្ខេបវត្តមាន និងសំណើសុំច្បាប់
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                បែងចែកស្ថានភាពបុគ្គលិកទាំង {totalStaff} នាក់ និងសំណើសុំច្បាប់ ({PERIOD_LABELS[period]})
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="no-print inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-blue-700 whitespace-nowrap"
            >
              <span>លម្អិត</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 4-Way Exact Segmented Attendance Bar */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>
                មកធ្វើការ {presentTotal} / {totalStaff} នាក់
              </span>
              <span className="font-mono font-semibold text-slate-900">
                {attendancePercent}%
              </span>
            </div>
            <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
              <div
                className="bg-emerald-500 h-full transition-all"
                style={{ width: `${(onTimeCount / attendanceDenominator) * 100}%` }}
                title={`មកទាន់ម៉ោង: ${onTimeCount}`}
              />
              <div
                className="bg-amber-400 h-full transition-all"
                style={{ width: `${(lateCount / attendanceDenominator) * 100}%` }}
                title={`មកយឺត: ${lateCount}`}
              />
              <div
                className="bg-rose-400 h-full transition-all"
                style={{ width: `${(onLeaveAttCount / attendanceDenominator) * 100}%` }}
                title={`សុំច្បាប់: ${onLeaveAttCount}`}
              />
              <div
                className="bg-slate-300 h-full transition-all"
                style={{ width: `${(unrecordedCount / attendanceDenominator) * 100}%` }}
                title={`មិនទាន់កត់ត្រា: ${unrecordedCount}`}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
              <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-100">
                <div className="flex items-center gap-1 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">ទាន់ម៉ោង</span>
                </div>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                  {onTimeCount}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-100">
                <div className="flex items-center gap-1 text-amber-700 font-medium">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">មកយឺត</span>
                </div>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                  {lateCount}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-rose-50/70 border border-rose-100">
                <div className="flex items-center gap-1 text-rose-700 font-medium">
                  <CalendarOff className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">សុំច្បាប់</span>
                </div>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                  {onLeaveAttCount}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                <div className="flex items-center gap-1 text-slate-600 font-medium">
                  <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">មិនទាន់កត់</span>
                </div>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                  {unrecordedCount}
                </p>
              </div>
            </div>
          </div>

          {/* Leave Summary by Status & Type */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700">
                សំណើសុំច្បាប់ ({filteredLeaves.length} សំណើ · {totalLeaveDays} ថ្ងៃ)
              </span>
              <div className="flex items-center gap-3 font-mono tabular-nums">
                <span className="text-emerald-700">
                  អនុម័ត: {approvedLeaves.length} ({approvedLeaveDays} ថ្ងៃ)
                </span>
                <span className="text-amber-700">រង់ចាំ: {pendingLeaves.length}</span>
                <span className="text-rose-700">បដិសេធ: {rejectedLeaves.length}</span>
              </div>
            </div>

            <div className="space-y-2">
              {leaveByType.map((item) => (
                <div
                  key={item.leaveType}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-100 text-xs"
                >
                  <span className="font-medium text-slate-700">{item.leaveType}</span>
                  <span className="font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {item.count} សំណើ ·{' '}
                    <strong className="text-slate-900">{item.days} ថ្ងៃ</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* KPI & LMS Breakdown (Shows ALL Courses) */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                សង្ខេប KPI & ការបណ្តុះបណ្តាល (LMS)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ប្រៀបធៀបគោលដៅក្រុមហ៊ុន-បុគ្គល និងវឌ្ឍនភាពវគ្គសិក្សាទាំង {courses.length} វគ្គ
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('lms')}
              className="no-print inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-blue-700 whitespace-nowrap"
            >
              <span>មើល LMS</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Company vs Individual KPI Split */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-100">
              <p className="text-xs font-medium text-slate-600">គោលដៅក្រុមហ៊ុន (Company)</p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold font-mono tabular-nums text-[#2563EB]">
                  {companyGoals.length > 0 ? `${avgCompanyKpi}%` : '—'}
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  {companyGoals.length} គោលដៅ
                </span>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-100">
              <p className="text-xs font-medium text-slate-600">គោលដៅបុគ្គល (Individual)</p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold font-mono tabular-nums text-indigo-600">
                  {individualGoals.length > 0 ? `${avgIndividualKpi}%` : '—'}
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  {individualGoals.length} គោលដៅ
                </span>
              </div>
            </div>
          </div>

          {/* Complete Course Progress List */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">
                វឌ្ឍនភាពវគ្គសិក្សា LMS ទាំងអស់ ({courses.length} វគ្គ)
              </span>
              <span className="text-slate-500">
                មធ្យម <strong className="font-mono text-slate-900">{avgCourseProgress}%</strong>
              </span>
            </div>

            <div className="space-y-2.5">
              {courses.map((course) => (
                <div key={course.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 truncate">
                      {course.title}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {course.certified && (
                        <Award
                          className="w-3.5 h-3.5 text-emerald-600"
                          aria-label="មានវិញ្ញាបនបត្រ"
                        />
                      )}
                      <span className="font-mono font-semibold text-slate-700 tabular-nums">
                        {course.progress}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        course.certified ? 'bg-emerald-500' : 'bg-[#2563EB]'
                      }`}
                      style={{ width: `${course.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Staff Performance & Attendance Summary Roster */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              បញ្ជីសង្ខេបសមិទ្ធផលបុគ្គលិក ({filteredRoster.length}
              {q ? ` / ${totalStaff}` : ''} នាក់)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ផ្ទៀងផ្ទាត់វត្តមាន ពិន្ទុ KPI និងវគ្គសិក្សាបញ្ចប់របស់បុគ្គលិកម្នាក់ៗ — ចុចលើឈ្មោះដើម្បីមើលប្រវត្តិរូប
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('staff')}
            className="no-print text-xs font-medium text-[#2563EB] hover:text-blue-700 whitespace-nowrap"
          >
            មើលបញ្ជីបុគ្គលិកពេញលេញ
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-5 whitespace-nowrap">លេខកូដ</th>
                <th className="py-3 px-4 whitespace-nowrap">ឈ្មោះ និងតួនាទី</th>
                <th className="py-3 px-4 whitespace-nowrap">ផ្នែក</th>
                <th className="py-3 px-4 whitespace-nowrap">វត្តមាន</th>
                <th className="py-3 px-4 whitespace-nowrap">ស្ថានភាព</th>
                <th className="py-3 px-4 whitespace-nowrap">ពិន្ទុ KPI</th>
                <th className="py-3 px-5 whitespace-nowrap text-right">វគ្គសិក្សាបញ្ចប់</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredRoster.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    មិនមានទិន្នន័យបុគ្គលិកត្រូវនឹងការច្រោះទេ។
                  </td>
                </tr>
              ) : (
                filteredRoster.map((member) => {
                  const att = attendanceByStaffId.get(member.id);
                  return (
                    <tr
                      key={member.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-5 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {member.employeeCode}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectStaff(member.id)}
                          className="text-left group focus-visible:outline-none focus-visible:underline"
                        >
                          <p className="font-semibold text-slate-900 group-hover:text-[#2563EB] transition-colors">
                            {member.name}
                          </p>
                          <p className="text-xs text-slate-500">{member.role}</p>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {member.department}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {att ? (
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md ${
                              att.status === 'មកទាន់ម៉ោង'
                                ? 'bg-emerald-50 text-emerald-700'
                                : att.status === 'មកយឺត'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            <span>{att.status}</span>
                            {att.checkIn !== '—' && (
                              <span className="font-mono text-[11px] opacity-80">
                                {att.checkIn}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">មិនទាន់កត់ត្រា</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block text-xs font-medium px-2 py-0.5 rounded-md ${
                            member.status === 'កំពុងបម្រើការ'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {member.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 min-w-[130px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                member.kpiScore >= 85
                                  ? 'bg-emerald-500'
                                  : member.kpiScore >= 70
                                    ? 'bg-[#2563EB]'
                                    : 'bg-amber-500'
                              }`}
                              style={{ width: `${member.kpiScore}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono font-semibold text-slate-800 tabular-nums w-9 text-right">
                            {member.kpiScore}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-5 text-right font-mono tabular-nums text-xs font-semibold text-slate-700">
                        {member.completedCourses.length} វគ្គ
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
