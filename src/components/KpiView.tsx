import React, { useEffect, useState } from 'react';
import { Plus, Calendar, User, Target, X } from 'lucide-react';
import { Department, GoalScope, KpiGoal, StaffMember } from '../types/hr';
import { DEPARTMENTS } from '../data/mockData';

interface KpiViewProps {
  currentUser: StaffMember;
  goals: KpiGoal[];
  onUpdateProgress: (id: string, progress: number) => void;
  onAddGoal: (goal: Omit<KpiGoal, 'id'>) => void;
  openAddModalSignal: number;
  searchQuery: string;
}

export const KpiView: React.FC<KpiViewProps> = ({
  currentUser,
  goals,
  onUpdateProgress,
  onAddGoal,
  openAddModalSignal,
  searchQuery,
}) => {
  const [scopeTab, setScopeTab] = useState<'all' | GoalScope>('all');
  const [isAddOpen, setIsAddOpen] = useState(false);

  // Add form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scope, setScope] = useState<GoalScope>('company');
  const [owner, setOwner] = useState(currentUser.name);
  const [department, setDepartment] = useState<Department>(currentUser.department);
  const [targetMetric, setTargetMetric] = useState('');
  const [deadline, setDeadline] = useState('៣១ មីនា ២០២៧');
  const [initialProgress, setInitialProgress] = useState(25);

  useEffect(() => {
    if (openAddModalSignal > 0) {
      setIsAddOpen(true);
    }
  }, [openAddModalSignal]);

  const filteredGoals = goals.filter((goal) => {
    const matchesScope = scopeTab === 'all' || goal.scope === scopeTab;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      goal.title.toLowerCase().includes(q) ||
      goal.owner.toLowerCase().includes(q) ||
      goal.department.toLowerCase().includes(q) ||
      goal.targetMetric.toLowerCase().includes(q);
    return matchesScope && matchesSearch;
  });

  const companyGoals = goals.filter((g) => g.scope === 'company');
  const individualGoals = goals.filter((g) => g.scope === 'individual');

  const avgAll =
    goals.length > 0
      ? Math.round(goals.reduce((s, g) => s + g.progress, 0) / goals.length)
      : 0;
  const avgCompany =
    companyGoals.length > 0
      ? Math.round(
          companyGoals.reduce((s, g) => s + g.progress, 0) / companyGoals.length
        )
      : 0;
  const avgIndividual =
    individualGoals.length > 0
      ? Math.round(
          individualGoals.reduce((s, g) => s + g.progress, 0) / individualGoals.length
        )
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !targetMetric.trim()) return;
    onAddGoal({
      title: title.trim(),
      description:
        description.trim() ||
        'តាមដានវឌ្ឍនភាពប្រចាំសប្តាហ៍ដើម្បីសម្រេចគោលដៅដែលបានកំណត់។',
      scope,
      owner: owner.trim() || currentUser.name,
      department,
      targetMetric: targetMetric.trim(),
      deadline: deadline.trim() || '៣១ មីនា ២០២៧',
      progress: initialProgress,
    });
    setTitle('');
    setDescription('');
    setTargetMetric('');
    setInitialProgress(25);
    setIsAddOpen(false);
  };

  const getProgressColor = (val: number) => {
    if (val >= 85) return '#10B981';
    if (val >= 60) return '#2563EB';
    return '#D97706';
  };

  const getProgressTextClass = (val: number) => {
    if (val >= 85) return 'text-emerald-700';
    if (val >= 60) return 'text-[#2563EB]';
    return 'text-amber-700';
  };

  return (
    <div className="space-y-6">
      {/* Top Overview & Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <div>
              <p className="text-xs text-slate-500">អត្រាសម្រេចមធ្យមសរុប</p>
              <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {avgAll}%
              </p>
            </div>
            <div className="h-9 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-500">គោលដៅក្រុមហ៊ុន (OKRs)</p>
              <p className="text-2xl font-bold text-[#2563EB] font-mono tabular-nums mt-0.5">
                {avgCompany}%
              </p>
            </div>
            <div className="h-9 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-500">ផ្នែក/បុគ្គល (KPIs)</p>
              <p className="text-2xl font-bold text-emerald-600 font-mono tabular-nums mt-0.5">
                {avgIndividual}%
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>បន្ថែមគោលដៅថ្មី</span>
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setScopeTab('all')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scopeTab === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              គោលដៅទាំងអស់ ({goals.length})
            </button>
            <button
              type="button"
              onClick={() => setScopeTab('company')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scopeTab === 'company'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              គោលដៅក្រុមហ៊ុន ({companyGoals.length})
            </button>
            <button
              type="button"
              onClick={() => setScopeTab('individual')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scopeTab === 'individual'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ផ្នែក/បុគ្គល ({individualGoals.length})
            </button>
          </div>
          <p className="text-xs text-slate-500">
            ទាញរបារភាគរយ (0%–100%) ដើម្បីធ្វើបច្ចុប្បន្នភាពវឌ្ឍនភាពភ្លាមៗ
          </p>
        </div>
      </section>

      {/* Goal Cards Grid */}
      {filteredGoals.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm text-slate-500">មិនមានគោលដៅ KPI / OKRs ដែលត្រូវនឹងការស្វែងរកទេ។</p>
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            បន្ថែមគោលដៅថ្មី
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredGoals.map((goal) => {
            const fillColor = getProgressColor(goal.progress);
            return (
              <article
                key={goal.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2.5">
                  {/* Quiet 1-line text metadata kicker — zero pill sandwich */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-medium text-[#2563EB]">
                      {goal.scope === 'company' ? 'គោលដៅក្រុមហ៊ុន (OKR)' : 'ផ្នែក/បុគ្គល (KPI)'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{goal.department}</span>
                  </div>

                  <h3 className="text-base font-semibold text-slate-900 leading-snug">
                    {goal.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {goal.description}
                  </p>

                  <div className="pt-2 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Target className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="text-slate-500">គោលដៅវាស់វែង៖</span>
                      <span className="font-medium text-slate-800">{goal.targetMetric}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="inline-flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>អ្នកទទួលបន្ទុក៖</span>
                        <strong className="font-medium text-slate-800">{goal.owner}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>កាលបរិច្ឆេទ៖</span>
                        <strong className="font-medium text-slate-800">{goal.deadline}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Interactive Real-time Progress Slider */}
                <div className="pt-4 border-t border-slate-100 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label
                      htmlFor={`slider-${goal.id}`}
                      className="font-medium text-slate-600"
                    >
                      វឌ្ឍនភាពសម្រេចបាន
                    </label>
                    <span
                      className={`text-sm font-bold font-mono tabular-nums ${getProgressTextClass(goal.progress)}`}
                    >
                      {goal.progress}%
                    </span>
                  </div>
                  <input
                    id={`slider-${goal.id}`}
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={goal.progress}
                    onChange={(e) => onUpdateProgress(goal.id, Number(e.target.value))}
                    aria-label={`កែប្រែវឌ្ឍនភាពសម្រាប់ ${goal.title}`}
                    className="kpi-slider w-full"
                    style={{
                      background: `linear-gradient(to right, ${fillColor} 0%, ${fillColor} ${goal.progress}%, #E2E8F0 ${goal.progress}%, #E2E8F0 100%)`,
                      borderRadius: '9999px',
                      height: '8px',
                    }}
                  />
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                    <span>0%</span>
                    <span>50%</span>
                    <span>100%</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add New Goal Modal */}
      {isAddOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-kpi-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 id="add-kpi-title" className="text-base font-semibold text-slate-900">
                បន្ថែមគោលដៅ KPI / OKR ថ្មី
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

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ចំណងជើងគោលដៅ
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ឧ. បង្កើនអត្រាពេញចិត្តរបស់អតិថិជនដល់ 95%"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ការពិពណ៌នាសង្ខេប
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="បញ្ជាក់សកម្មភាពសំខាន់ៗដើម្បីសម្រេចគោលដៅនេះ..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ប្រភេទគោលដៅ
                  </label>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value as GoalScope)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  >
                    <option value="company">គោលដៅក្រុមហ៊ុន (Company OKRs)</option>
                    <option value="individual">ផ្នែក/បុគ្គល (Individual KPIs)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ផ្នែកទទួលខុសត្រូវ
                  </label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value as Department)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    អ្នកទទួលបន្ទុក
                  </label>
                  <input
                    type="text"
                    value={owner}
                    onChange={(e) => setOwner(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    កាលបរិច្ឆេទកំណត់
                  </label>
                  <input
                    type="text"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    placeholder="ឧ. ៣១ មីនា ២០២៧"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  សូចនាករគោលដៅ (Target Metric)
                </label>
                <input
                  type="text"
                  value={targetMetric}
                  onChange={(e) => setTargetMetric(e.target.value)}
                  placeholder="ឧ. សម្រេចឱ្យបាន 95% ក្នុងត្រីមាសទី ១"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label className="font-medium text-slate-700">វឌ្ឍនភាពចាប់ផ្តើម</label>
                  <span className="font-mono tabular-nums font-semibold text-[#2563EB]">
                    {initialProgress}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={initialProgress}
                  onChange={(e) => setInitialProgress(Number(e.target.value))}
                  className="kpi-slider w-full"
                  style={{
                    background: `linear-gradient(to right, #2563EB 0%, #2563EB ${initialProgress}%, #E2E8F0 ${initialProgress}%, #E2E8F0 100%)`,
                    borderRadius: '9999px',
                    height: '8px',
                  }}
                />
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
                  រក្សាទុកគោលដៅ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
