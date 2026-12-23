import React, { useEffect, useState } from 'react';
import {
  LogIn,
  LogOut,
  Plus,
  CheckCircle2,
  AlertTriangle,
  CalendarOff,
  Check,
  X,
  Clock,
} from 'lucide-react';
import {
  AttendanceRecord,
  AttendanceStatus,
  Department,
  LeaveRequest,
  LeaveType,
  StaffMember,
} from '../types/hr';
import { DEPARTMENTS } from '../data/mockData';

interface AttendanceViewProps {
  currentUser: StaffMember;
  records: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  userCheckInState: 'not_checked_in' | 'checked_in' | 'checked_out';
  userCheckInTime: string | null;
  userCheckOutTime: string | null;
  onToggleCheckIn: () => void;
  onSubmitLeave: (req: Omit<LeaveRequest, 'id' | 'status' | 'submittedAt'>) => void;
  onReviewLeave: (id: string, decision: 'បានអនុម័ត' | 'បដិសេធ') => void;
  openLeaveModalSignal: number;
  searchQuery: string;
}

const STATUS_STYLE: Record<
  AttendanceStatus,
  { text: string; bg: string; icon: React.ComponentType<{ className?: string }> }
> = {
  'មកទាន់ម៉ោង': {
    text: 'text-emerald-700',
    bg: 'bg-emerald-50 border-emerald-200/70',
    icon: CheckCircle2,
  },
  'មកយឺត': {
    text: 'text-amber-700',
    bg: 'bg-amber-50 border-amber-200/70',
    icon: AlertTriangle,
  },
  'សុំច្បាប់': {
    text: 'text-rose-700',
    bg: 'bg-rose-50 border-rose-200/70',
    icon: CalendarOff,
  },
};

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  currentUser,
  records,
  leaveRequests,
  userCheckInState,
  userCheckInTime,
  userCheckOutTime,
  onToggleCheckIn,
  onSubmitLeave,
  onReviewLeave,
  openLeaveModalSignal,
  searchQuery,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);

  // Leave form state
  const [staffName, setStaffName] = useState(currentUser.name);
  const [department, setDepartment] = useState<Department>(currentUser.department);
  const [leaveType, setLeaveType] = useState<LeaveType>('ច្បាប់ឈប់សម្រាកប្រចាំឆ្នាំ');
  const [startDate, setStartDate] = useState('2026-12-24');
  const [endDate, setEndDate] = useState('2026-12-25');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (openLeaveModalSignal > 0) {
      setIsLeaveModalOpen(true);
    }
  }, [openLeaveModalSignal]);

  const formattedTime = now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const khmerDays = [
    'អាទិត្យ',
    'ចន្ទ',
    'អង្គារ',
    'ពុធ',
    'ព្រហស្បតិ៍',
    'សុក្រ',
    'សៅរ៍',
  ];
  const khmerMonths = [
    'មករា',
    'កុម្ភៈ',
    'មីនា',
    'មេសា',
    'ឧសភា',
    'មិថុនា',
    'កក្កដា',
    'សីហា',
    'កញ្ញា',
    'តុលា',
    'វិច្ឆិកា',
    'ធ្នូ',
  ];
  const formattedKhmerDate = `ថ្ងៃ${khmerDays[now.getDay()]} ទី ${now.getDate()} ខែ${khmerMonths[now.getMonth()]} ឆ្នាំ ${now.getFullYear()}`;

  const filteredRecords = records.filter((rec) => {
    const matchesStatus = statusFilter === 'all' || rec.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      rec.name.toLowerCase().includes(q) ||
      rec.department.toLowerCase().includes(q) ||
      rec.status.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const onTimeCount = records.filter((r) => r.status === 'មកទាន់ម៉ោង').length;
  const lateCount = records.filter((r) => r.status === 'មកយឺត').length;
  const leaveCount = records.filter((r) => r.status === 'សុំច្បាប់').length;

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !reason.trim()) {
      setFormError('សូមបំពេញឈ្មោះបុគ្គលិក និងមូលហេតុសុំច្បាប់។');
      return;
    }
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end < start) {
      setFormError('ថ្ងៃបញ្ចប់មិនអាចមុនថ្ងៃចាប់ផ្តើមបានទេ។');
      return;
    }
    const days = Math.max(
      1,
      Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1
    );

    onSubmitLeave({
      staffName: staffName.trim(),
      department,
      leaveType,
      startDate,
      endDate,
      days,
      reason: reason.trim(),
    });

    setReason('');
    setFormError('');
    setIsLeaveModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Interactive Check-in / Check-out Hero Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{formattedKhmerDate}</span>
              <span aria-hidden="true">·</span>
              <span>ម៉ោងការងារស្តង់ដារ 08:00 – 17:00</span>
            </div>

            <div className="flex flex-wrap items-baseline gap-4">
              <div
                className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#c0ff00] border-[#95e30c] font-mono tabular-nums"
                aria-live="off"
              >
                {formattedTime}
              </div>
              <div className="text-sm text-slate-600">
                <span className="font-semibold text-slate-900">{currentUser.name}</span>
                <span className="mx-1.5 text-slate-300" aria-hidden="true">
                  /
                </span>
                <span>{currentUser.department}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
              <span>
                ស្ថានភាពថ្ងៃនេះ៖{' '}
                <strong
                  className={
                    userCheckInState === 'checked_in'
                      ? 'text-emerald-700 font-semibold'
                      : userCheckInState === 'checked_out'
                        ? 'text-slate-800 font-semibold'
                        : 'text-amber-700 font-semibold'
                  }
                >
                  {userCheckInState === 'not_checked_in' && 'មិនទាន់កត់ត្រាវត្តមានចូលធ្វើការ'}
                  {userCheckInState === 'checked_in' &&
                    `កំពុងបម្រើការងារ (ចូលម៉ោង ${userCheckInTime})`}
                  {userCheckInState === 'checked_out' &&
                    `បានបញ្ចប់វេនការងារ (${userCheckInTime} – ${userCheckOutTime})`}
                </strong>
              </span>
            </div>
          </div>

          {/* Primary Interactive Controls */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleCheckIn}
              className={`inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                userCheckInState === 'checked_in'
                  ? 'bg-rose-600 hover:bg-rose-700 text-white focus-visible:ring-rose-600'
                  : 'bg-[#2563EB] hover:bg-blue-700 text-white focus-visible:ring-[#2563EB]'
              }`}
            >
              {userCheckInState === 'checked_in' ? (
                <>
                  <LogOut className="w-4.5 h-4.5" />
                  <span>Check-out (ចេញពីធ្វើការ)</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4.5 h-4.5" />
                  <span>
                    {userCheckInState === 'checked_out'
                      ? 'Check-in វេនថ្មី (ចូលធ្វើការ)'
                      : 'Check-in (ចូលធ្វើការ)'}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsLeaveModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <Plus className="w-4 h-4 text-[#2563EB]" />
              <span>ស្នើសុំច្បាប់</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
          <span className="font-mono tabular-nums">
            មកទាន់ម៉ោង៖ <strong className="text-emerald-700">{onTimeCount}</strong>
          </span>
          <span className="font-mono tabular-nums">
            មកយឺត៖ <strong className="text-amber-700">{lateCount}</strong>
          </span>
          <span className="font-mono tabular-nums">
            សុំច្បាប់៖ <strong className="text-rose-700">{leaveCount}</strong>
          </span>
          <span className="font-mono tabular-nums">
            សរុបក្នុងតារាង៖ <strong className="text-slate-900">{records.length}</strong>
          </span>
        </div>
      </section>

      {/* Attendance Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              បញ្ជីកំណត់ត្រាវត្តមានប្រចាំថ្ងៃ
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ម៉ោងចូល និងម៉ោងចេញរបស់បុគ្គលិកទាំងអស់ប្រចាំថ្ងៃនេះ
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            {(['all', 'មកទាន់ម៉ោង', 'មកយឺត', 'សុំច្បាប់'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'all' ? 'ទាំងអស់' : tab}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6 whitespace-nowrap">ឈ្មោះបុគ្គលិក</th>
                <th className="py-3 px-4 whitespace-nowrap">ផ្នែក</th>
                <th className="py-3 px-4 whitespace-nowrap">ម៉ោងចូល</th>
                <th className="py-3 px-4 whitespace-nowrap">ម៉ោងចេញ</th>
                <th className="py-3 px-6 whitespace-nowrap text-right">ស្ថានភាព</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500 text-sm">
                    មិនមានទិន្នន័យវត្តមានដែលត្រូវនឹងការស្វែងរកទេ។
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const style = STATUS_STYLE[rec.status];
                  const StatusIcon = style.icon;
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-6 font-medium text-slate-900 whitespace-nowrap">
                        {rec.name}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {rec.department}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {rec.checkIn}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {rec.checkOut}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border ${style.bg} ${style.text}`}
                        >
                          <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{rec.status}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Leave Requests List */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              បញ្ជីសំណើសុំច្បាប់ឈប់សម្រាក
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              តាមដាន និងអនុម័តសំណើសុំច្បាប់ប្រចាំឆ្នាំ ច្បាប់ឈឺ និងច្បាប់ធុរៈផ្ទាល់ខ្លួន
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsLeaveModalOpen(true)}
            className="text-xs font-medium text-[#2563EB] hover:text-blue-700 whitespace-nowrap self-start sm:self-auto"
          >
            + បង្កើតសំណើសុំច្បាប់ថ្មី
          </button>
        </div>

        <div className="divide-y divide-slate-100 mt-1">
          {leaveRequests.map((req) => (
            <div
              key={req.id}
              className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-sm font-semibold text-slate-900">
                    {req.staffName}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-slate-500">{req.department}</span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs font-medium text-slate-700">
                    {req.leaveType} ({req.days} ថ្ងៃ)
                  </span>
                </div>
                <p className="text-xs text-slate-600">{req.reason}</p>
                <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {req.startDate} ដល់ {req.endDate}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>ផ្ញើនៅ {req.submittedAt}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {req.status === 'កំពុងរង់ចាំអនុម័ត' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onReviewLeave(req.id, 'បានអនុម័ត')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      អនុម័ត
                    </button>
                    <button
                      type="button"
                      onClick={() => onReviewLeave(req.id, 'បដិសេធ')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <X className="w-3.5 h-3.5" />
                      បដិសេធ
                    </button>
                  </>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border ${
                      req.status === 'បានអនុម័ត'
                        ? 'bg-emerald-50 border-emerald-200/70 text-emerald-700'
                        : 'bg-rose-50 border-rose-200/70 text-rose-700'
                    }`}
                  >
                    {req.status === 'បានអនុម័ត' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <X className="w-3.5 h-3.5" />
                    )}
                    {req.status}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Leave Request Modal */}
      {isLeaveModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 id="leave-modal-title" className="text-base font-semibold text-slate-900">
                ដាក់សំណើសុំច្បាប់ឈប់សម្រាក
              </h3>
              <button
                type="button"
                onClick={() => setIsLeaveModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                aria-label="បិទ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleLeaveSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ឈ្មោះបុគ្គលិក
                  </label>
                  <input
                    type="text"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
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

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ប្រភេទច្បាប់
                </label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                >
                  <option value="ច្បាប់ឈប់សម្រាកប្រចាំឆ្នាំ">
                    ច្បាប់ឈប់សម្រាកប្រចាំឆ្នាំ (Annual Leave)
                  </option>
                  <option value="ច្បាប់ឈឺ">ច្បាប់ឈឺ (Sick Leave)</option>
                  <option value="ច្បាប់ធុរៈផ្ទាល់ខ្លួន">
                    ច្បាប់ធុរៈផ្ទាល់ខ្លួន (Personal Leave)
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ថ្ងៃចាប់ផ្តើម
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ថ្ងៃបញ្ចប់
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  មូលហេតុសុំច្បាប់
                </label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="បញ្ជាក់មូលហេតុសង្ខេប និងអ្នកទទួលបន្ទុកការងារជំនួស..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] resize-none"
                  required
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsLeaveModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 rounded-lg transition-colors"
                >
                  បោះបង់
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors"
                >
                  ដាក់សំណើសុំច្បាប់
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
