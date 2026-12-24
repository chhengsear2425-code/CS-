import React, { useState } from 'react';
import {
  Users,
  UserCheck,
  Target,
  GraduationCap,
  Clock,
  CalendarPlus,
  Plus,
  UserPlus,
  KeyRound,
  ArrowUpRight,
  Check,
  X,
  FileBarChart2,
  Send,
  UploadCloud,
} from 'lucide-react';
import {
  ActivityItem,
  Department,
  KpiGoal,
  LeaveRequest,
  LmsCourse,
  NavTab,
  StaffMember,
} from '../types/hr';
import { DEPARTMENTS } from '../data/mockData';

interface DashboardViewProps {
  staff: StaffMember[];
  presentCount: number;
  goals: KpiGoal[];
  courses: LmsCourse[];
  leaveRequests: LeaveRequest[];
  activities: ActivityItem[];
  isAdmin: boolean;
  canViewStaff: boolean;
  canViewReports: boolean;
  onNavigate: (tab: NavTab) => void;
  onQuickAction: (
    action:
      | 'checkin'
      | 'leave'
      | 'kpi'
      | 'work-report'
      | 'upload-document'
      | 'staff'
      | 'reports'
      | 'create-account'
  ) => void;
  onReviewLeave: (id: string, decision: 'បានអនុម័ត' | 'បដិសេធ') => void;
}

const DEPT_COLORS: Record<Department, string> = {
  'ផ្នែក Owner / Founder': 'bg-violet-600',
  'ផ្នែកធនធានមនុស្ស': 'bg-[#2563EB]',
  'ផ្នែកបច្ចេកវិទ្យា': 'bg-indigo-600',
  'ផ្នែកលក់': 'bg-emerald-600',
  'ផ្នែកគណនេយ្យ': 'bg-amber-500',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  staff,
  presentCount,
  goals,
  courses,
  leaveRequests,
  activities,
  isAdmin,
  canViewStaff,
  canViewReports,
  onNavigate,
  onQuickAction,
  onReviewLeave,
}) => {
  const [chartMode, setChartMode] = useState<'kpi' | 'headcount'>('kpi');

  const totalStaff = staff.length;

  const avgKpi =
    goals.length > 0
      ? Math.round(goals.reduce((sum, g) => sum + g.progress, 0) / goals.length)
      : 0;

  const activeCoursesCount = courses.length;
  const certifiedCount = courses.filter((c) => c.certified).length;
  const attendanceRate =
    totalStaff > 0 ? ((presentCount / totalStaff) * 100).toFixed(1) : '0.0';
  const pendingLeaves = leaveRequests.filter((l) => l.status === 'កំពុងរង់ចាំអនុម័ត');

  const deptStats = DEPARTMENTS.map((dept) => {
    const listedInDept = staff.filter((s) => s.department === dept);
    const headcount = listedInDept.length;
    const deptGoals = goals.filter((g) => g.department === dept);
    const deptKpi =
      deptGoals.length > 0
        ? Math.round(deptGoals.reduce((sum, g) => sum + g.progress, 0) / deptGoals.length)
        : listedInDept.length > 0
          ? Math.round(
              listedInDept.reduce((sum, s) => sum + s.kpiScore, 0) / listedInDept.length
            )
          : 0;
    return {
      department: dept,
      headcount,
      sharePercent: totalStaff > 0 ? Math.round((headcount / totalStaff) * 100) : 0,
      kpiPercent: deptKpi,
      goalCount: deptGoals.length,
    };
  });
  const maxDeptHeadcount = Math.max(1, ...deptStats.map((d) => d.headcount));

  const kpiCards = [
    {
      label: 'បុគ្គលិកសរុប',
      value: String(totalStaff),
      detail: `${DEPARTMENTS.length} ផ្នែក · កំពុងបម្រើការ`,
      icon: Users,
      iconClass: 'text-[#2563EB] bg-blue-50',
      target: 'staff' as NavTab,
    },
    {
      label: 'វត្តមានថ្ងៃនេះ',
      value: String(presentCount),
      detail: `${attendanceRate}% នៃបុគ្គលិកសរុប`,
      icon: UserCheck,
      iconClass: 'text-emerald-600 bg-emerald-50',
      target: 'attendance' as NavTab,
    },
    {
      label: 'អត្រាសម្រេច KPI មធ្យម',
      value: `${avgKpi}%`,
      detail: `${goals.length} គោលដៅកំពុងតាមដាន`,
      icon: Target,
      iconClass: 'text-indigo-600 bg-indigo-50',
      target: 'kpi' as NavTab,
    },
    {
      label: 'វគ្គសិក្សាកំពុងបង្រៀន',
      value: String(activeCoursesCount),
      detail: `${certifiedCount} វគ្គទទួលបានវិញ្ញាបនបត្រ`,
      icon: GraduationCap,
      iconClass: 'text-amber-600 bg-amber-50',
      target: 'lms' as NavTab,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 4 KPI Summary Cards */}
      <section aria-label="សង្ខេបសូចនាករសំខាន់ៗ" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const canNavigateCard = card.target !== 'staff' || canViewStaff;
          return (
            <button
              key={card.label}
              type="button"
              disabled={!canNavigateCard}
              onClick={() => {
                if (canNavigateCard) onNavigate(card.target);
              }}
              className={`group text-left bg-white border border-slate-200 rounded-xl p-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                canNavigateCard ? 'hover:border-blue-300 cursor-pointer' : 'cursor-default'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="text-sm font-medium text-slate-600 leading-snug">
                  {card.label}
                </span>
                <span
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${card.iconClass}`}
                >
                  <Icon className="w-4.5 h-4.5" strokeWidth={2} />
                </span>
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-bold tracking-tight text-slate-900 font-mono tabular-nums">
                  {card.value}
                </span>
                {canNavigateCard && (
                  <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#2563EB] transition-colors shrink-0" />
                )}
              </div>
              <p className="mt-2 text-xs text-slate-500 truncate">{card.detail}</p>
            </button>
          );
        })}
      </section>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Department Overview + Pending Leave Requests */}
        <div className="lg:col-span-7 space-y-6">
          {/* Department Overview Card */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  ទិដ្ឋភាពទូទៅតាមផ្នែក
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ប្រៀបធៀបសមិទ្ធផល KPI និងចំនួនបុគ្គលិកតាមផ្នែកសំខាន់ៗទាំង {DEPARTMENTS.length}
                </p>
              </div>
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setChartMode('kpi')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    chartMode === 'kpi'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  អត្រាសម្រេច KPI
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('headcount')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    chartMode === 'headcount'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ចំនួនបុគ្គលិក
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-5">
              {deptStats.map((item) => {
                const barWidth =
                  chartMode === 'kpi'
                    ? item.kpiPercent
                    : Math.round((item.headcount / maxDeptHeadcount) * 100);

                return (
                  <div key={item.department} className="space-y-2">
                    <div className="flex items-center justify-between gap-4 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-slate-800 truncate">
                          {item.department}
                        </span>
                        <span className="text-xs text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs text-slate-500 whitespace-nowrap font-mono tabular-nums">
                          {item.headcount} នាក់
                        </span>
                      </div>
                      <span className="text-sm font-semibold text-slate-900 font-mono tabular-nums whitespace-nowrap shrink-0">
                        {chartMode === 'kpi'
                          ? `${item.kpiPercent}%`
                          : `${item.headcount} នាក់ (${item.sharePercent}%)`}
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${DEPT_COLORS[item.department]}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>ទិន្នន័យធ្វើបច្ចុប្បន្នភាពដោយស្វ័យប្រវត្តិតាម KPI & បញ្ជីបុគ្គលិក</span>
              <button
                type="button"
                onClick={() => onNavigate('kpi')}
                className="text-[#2563EB] hover:text-blue-700 font-medium whitespace-nowrap shrink-0"
              >
                មើល KPI ទាំងអស់
              </button>
            </div>
          </section>

          {/* Pending Leave Approvals Card */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  សំណើសុំច្បាប់កំពុងរង់ចាំអនុម័ត
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ពិនិត្យ និងសម្រេចភ្លាមៗដោយមិនបាច់ប្តូរទំព័រ
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums font-medium text-amber-700 whitespace-nowrap shrink-0">
                {pendingLeaves.length} សំណើ
              </span>
            </div>

            {pendingLeaves.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-slate-500">
                  មិនមានសំណើសុំច្បាប់កំពុងរង់ចាំអនុម័តទេ។
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingLeaves.slice(0, 4).map((req) => (
                  <div
                    key={req.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-semibold text-slate-900">
                          {req.staffName}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs text-slate-500">{req.department}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {req.leaveType} ({req.days} ថ្ងៃ) — {req.reason}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                        {req.startDate} ដល់ {req.endDate} · {req.submittedAt}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onReviewLeave(req.id, 'បានអនុម័ត')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                        អនុម័ត
                      </button>
                      <button
                        type="button"
                        onClick={() => onReviewLeave(req.id, 'បដិសេធ')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                        បដិសេធ
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Quick Actions + Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          {/* Quick Actions */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900">
              សកម្មភាពរហ័ស (Quick Actions)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ចូលទៅកាន់មុខងារប្រចាំថ្ងៃសំខាន់ៗដោយចុចតែម្តង
            </p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onQuickAction('checkin')}
                className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <Clock className="w-4 h-4 shrink-0" />
                <span className="truncate">កត់ត្រាវត្តមានថ្ងៃនេះ</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickAction('leave')}
                className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <CalendarPlus className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span className="truncate">ស្នើសុំច្បាប់ថ្មី</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickAction('kpi')}
                className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="truncate">បន្ថែមគោលដៅ KPI</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickAction('work-report')}
                className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Send className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate">ផ្ញើរបាយការណ៍ជូនថ្នាក់លើ</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickAction('upload-document')}
                className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <UploadCloud className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span className="truncate">អាប់ឡូតឯកសារថ្មី</span>
              </button>
              {canViewStaff && (
                <button
                  type="button"
                  onClick={() => onQuickAction('staff')}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate">បន្ថែមបុគ្គលិកថ្មី</span>
                </button>
              )}
              {canViewReports && (
                <button
                  type="button"
                  onClick={() => onQuickAction('reports')}
                  className="sm:col-span-2 flex items-center justify-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <FileBarChart2 className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <span className="truncate">មើលរបាយការណ៍សរុប (Excel / PDF)</span>
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onQuickAction('create-account')}
                  className="sm:col-span-2 flex items-center justify-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold text-[#2563EB] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span className="truncate">បង្កើតគណនីចូលប្រើសម្រាប់បុគ្គលិក</span>
                </button>
              )}
            </div>
          </section>

          {/* Recent Activity Feed */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                សកម្មភាពថ្មីៗក្នុងប្រព័ន្ធ
              </h2>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {activities.length} ព្រឹត្តិការណ៍
              </span>
            </div>

            <ul className="divide-y divide-slate-100 mt-1">
              {activities.slice(0, 6).map((act) => (
                <li key={act.id} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => onNavigate(act.targetTab)}
                    className="w-full text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-md"
                  >
                    <p className="text-sm font-medium text-slate-800 group-hover:text-[#2563EB] transition-colors leading-snug">
                      {act.title}
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">{act.subtitle}</span>
                      <span className="text-slate-400 whitespace-nowrap shrink-0">
                        {act.time}
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};
