import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  PlayCircle,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { LmsCourse, StaffMember } from '../types/hr';

interface LmsViewProps {
  currentUser: StaffMember;
  courses: LmsCourse[];
  onCompleteCourseQuiz: (courseId: string, scorePercent: number, passed: boolean) => void;
  onUpdateCourseProgress: (courseId: string, progress: number) => void;
  onOpenCertificate?: (courseId: string) => void;
  searchQuery: string;
}

const ACCENT_SURFACE: Record<LmsCourse['accentTone'], string> = {
  blue: 'from-blue-600 to-indigo-700',
  emerald: 'from-emerald-600 to-teal-700',
  slate: 'from-slate-700 to-slate-900',
  amber: 'from-amber-600 to-orange-700',
};

export const LmsView: React.FC<LmsViewProps> = ({
  currentUser,
  courses,
  onCompleteCourseQuiz,
  onUpdateCourseProgress,
  onOpenCertificate,
  searchQuery,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [modalTab, setModalTab] = useState<'lessons' | 'quiz'>('lessons');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [filterMode, setFilterMode] = useState<'all' | 'certified' | 'in_progress'>('all');

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) || null;

  const filteredCourses = courses.filter((course) => {
    const matchesMode =
      filterMode === 'all' ||
      (filterMode === 'certified' && course.certified) ||
      (filterMode === 'in_progress' && !course.certified);
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      course.title.toLowerCase().includes(q) ||
      course.category.toLowerCase().includes(q) ||
      course.instructor.toLowerCase().includes(q);
    return matchesMode && matchesSearch;
  });

  const openCourse = (course: LmsCourse) => {
    setSelectedCourseId(course.id);
    setModalTab('lessons');
    setAnswers({});
    setQuizSubmitted(false);
  };

  const closeCourse = () => {
    setSelectedCourseId(null);
    setAnswers({});
    setQuizSubmitted(false);
  };

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    if (quizSubmitted) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleSubmitQuiz = () => {
    if (!selectedCourse) return;
    const total = selectedCourse.quiz.length;
    const correct = selectedCourse.quiz.reduce((count, q) => {
      return count + (answers[q.id] === q.correctIndex ? 1 : 0);
    }, 0);
    const scorePercent = Math.round((correct / total) * 100);
    const passed = scorePercent >= 50;
    setQuizSubmitted(true);
    onCompleteCourseQuiz(selectedCourse.id, scorePercent, passed);
  };

  const handleResetQuiz = () => {
    setAnswers({});
    setQuizSubmitted(false);
  };

  const certifiedCount = courses.filter((c) => c.certified).length;
  const avgProgress =
    courses.length > 0
      ? Math.round(courses.reduce((s, c) => s + c.progress, 0) / courses.length)
      : 0;

  return (
    <div className="space-y-6">
      {/* LMS Summary & Filter Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <div>
              <p className="text-xs text-slate-500">វគ្គសិក្សាសកម្មសរុប</p>
              <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {courses.length}
              </p>
            </div>
            <div className="h-9 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-500">វិញ្ញាបនបត្រឌីជីថល (E-Certificate)</p>
              <p className="text-2xl font-bold text-emerald-600 font-mono tabular-nums mt-0.5">
                {certifiedCount}
              </p>
            </div>
            <div className="h-9 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-500">វឌ្ឍនភាពសិក្សាមធ្យម</p>
              <p className="text-2xl font-bold text-[#2563EB] font-mono tabular-nums mt-0.5">
                {avgProgress}%
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start md:self-auto">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterMode === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ទាំងអស់
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('in_progress')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterMode === 'in_progress'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              កំពុងសិក្សា
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('certified')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterMode === 'certified'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              បានវិញ្ញាបនបត្រ
            </button>
          </div>
        </div>
      </section>

      {/* Course Grid */}
      {filteredCourses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
          មិនមានវគ្គសិក្សាដែលត្រូវនឹងការស្វែងរកទេ។
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredCourses.map((course) => {
            const hasImage = Boolean(course.image) && !failedImages[course.id];
            return (
              <article
                key={course.id}
                onClick={() => openCourse(course)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openCourse(course);
                  }
                }}
                className="group bg-white border border-slate-200 hover:border-blue-300 rounded-xl overflow-hidden flex flex-col cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                {/* 4:3 Visual Cover or Styled Editorial Surface */}
                <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                  {hasImage ? (
                    <img
                      src={course.image}
                      alt={course.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [course.id]: true }))
                      }
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  ) : (
                    <div
                      className={`w-full h-full bg-gradient-to-br ${ACCENT_SURFACE[course.accentTone]} p-6 flex flex-col justify-between text-white`}
                    >
                      <BookOpen className="w-8 h-8 text-white/80" strokeWidth={1.75} />
                      <div>
                        <p className="text-xs text-white/75">{course.category}</p>
                        <p className="text-lg font-semibold mt-1 leading-snug">
                          {course.title}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Course Content */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    {/* Unboxed clean metadata */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-medium text-[#2563EB]">{course.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{course.duration}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{course.lessonCount} មេរៀន</span>
                    </div>

                    <h3 className="text-base font-semibold text-slate-900 group-hover:text-[#2563EB] transition-colors leading-snug">
                      {course.title}
                    </h3>

                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {course.description}
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        គ្រូបង្រៀន៖ <strong className="font-medium text-slate-700">{course.instructor}</strong>
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {course.progress}%
                      </span>
                    </div>

                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          course.certified ? 'bg-emerald-500' : 'bg-[#2563EB]'
                        }`}
                        style={{ width: `${course.progress}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between pt-1 gap-2">
                      {course.certified ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenCertificate?.(course.id);
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
                        >
                          <Award className="w-4 h-4 shrink-0" />
                          <span>មើលវិញ្ញាបនបត្រ</span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500 font-mono tabular-nums">
                          អ្នកចូលរៀន {course.enrolledCount} នាក់
                        </span>
                      )}
                      <span className="text-xs font-semibold text-[#2563EB] whitespace-nowrap">
                        ចូលរៀន & តេស្ត
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Interactive Course & Quiz Modal */}
      {selectedCourse && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4 shrink-0">
              <div>
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                  <span className="font-medium text-[#2563EB]">{selectedCourse.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>គ្រូបង្រៀន {selectedCourse.instructor}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedCourse.duration}</span>
                </div>
                <h3
                  id="course-modal-title"
                  className="text-lg font-semibold text-slate-900 mt-1"
                >
                  {selectedCourse.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeCourse}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors shrink-0"
                aria-label="បិទ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="px-6 pt-3 pb-3 border-b border-slate-100 flex items-center justify-between gap-4 bg-slate-50/60 shrink-0">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => setModalTab('lessons')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    modalTab === 'lessons'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  មេរៀន ({selectedCourse.lessons.length})
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab('quiz')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    modalTab === 'quiz'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  តេស្តវាយតម្លៃ MCQ ({selectedCourse.quiz.length} សំណួរ)
                </button>
              </div>
              <span className="text-xs font-mono tabular-nums font-semibold text-slate-700">
                វឌ្ឍនភាព៖ {selectedCourse.progress}%
              </span>
            </div>

            {/* Scrollable Body */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {modalTab === 'lessons' ? (
                <>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {selectedCourse.description}
                  </p>

                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {selectedCourse.lessons.map((lesson, idx) => {
                      const threshold = Math.round(
                        ((idx + 1) / selectedCourse.lessons.length) * 100
                      );
                      const isDone = selectedCourse.progress >= threshold;
                      return (
                        <div
                          key={lesson.id}
                          className="p-4 flex items-start justify-between gap-4 bg-white hover:bg-slate-50/70 transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            {isDone ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <PlayCircle className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <h4 className="text-sm font-semibold text-slate-900">
                                {lesson.title}
                              </h4>
                              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                                {lesson.summary}
                              </p>
                              <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-slate-400">
                                <Clock className="w-3 h-3" />
                                <span>{lesson.duration}</span>
                              </div>
                            </div>
                          </div>

                          {!isDone && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCourseProgress(
                                  selectedCourse.id,
                                  Math.max(selectedCourse.progress, threshold)
                                )
                              }
                              className="px-3 py-1.5 text-xs font-medium text-[#2563EB] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                            >
                              រៀនចប់
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => setModalTab('quiz')}
                      className="px-5 py-2.5 text-sm font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-xl transition-colors"
                    >
                      ចាប់ផ្តើមធ្វើតេស្តដើម្បីទទួលវិញ្ញាបនបត្រ
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-5">
                  {/* Certificate Banner if Certified */}
                  {(selectedCourse.certified ||
                    (quizSubmitted &&
                      selectedCourse.quiz.filter(
                        (q) => answers[q.id] === q.correctIndex
                      ).length >= 1)) && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <Award className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-emerald-700">
                            វិញ្ញាបនបត្រឌីជីថល (E-Certificate)
                          </p>
                          <h4 className="text-base font-bold text-slate-900 mt-0.5">
                            អបអរសាទរ {currentUser.name}!
                          </h4>
                          <p className="text-xs text-slate-600 mt-0.5">
                            អ្នកបានប្រឡងជាប់វគ្គ «{selectedCourse.title}» ដោយជោគជ័យ
                            {selectedCourse.quizScore !== undefined
                              ? ` (ពិន្ទុ ${selectedCourse.quizScore}%)`
                              : ''}
                            ។
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col sm:items-end gap-2 shrink-0">
                        <div className="text-left sm:text-right">
                          <p className="text-[11px] text-emerald-700 font-medium">
                            លេខកូដវិញ្ញាបនបត្រ
                          </p>
                          <p className="text-xs font-mono tabular-nums font-semibold text-slate-900">
                            CS-CERT-{selectedCourse.id.toUpperCase()}
                          </p>
                        </div>
                        {onOpenCertificate && (
                          <button
                            type="button"
                            onClick={() => {
                              const targetId = selectedCourse.id;
                              closeCourse();
                              onOpenCertificate(targetId);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <Award className="w-3.5 h-3.5 shrink-0" />
                            <span>មើល & ទាញយកវិញ្ញាបនបត្រ</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Failed Quiz Notice */}
                  {quizSubmitted &&
                    selectedCourse.quiz.filter(
                      (q) => answers[q.id] === q.correctIndex
                    ).length === 0 && (
                      <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 text-rose-800 text-sm">
                          <XCircle className="w-5 h-5 shrink-0" />
                          <span>
                            ពិន្ទុរបស់អ្នកមិនទាន់គ្រប់លក្ខខណ្ឌជាប់ទេ (0%)។ សូមសាកល្បងម្តងទៀត!
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleResetQuiz}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50 whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          ធ្វើម្តងទៀត
                        </button>
                      </div>
                    )}

                  {/* 2-Question MCQ Quiz */}
                  <div className="space-y-5">
                    {selectedCourse.quiz.map((q, qIndex) => {
                      const picked = answers[q.id];
                      return (
                        <div
                          key={q.id}
                          className="border border-slate-200 rounded-xl p-5 space-y-3"
                        >
                          <h4 className="text-sm font-semibold text-slate-900">
                            សំណួរទី {qIndex + 1}៖ {q.question}
                          </h4>
                          <div className="space-y-2">
                            {q.options.map((opt, optIdx) => {
                              const isSelected = picked === optIdx;
                              const isCorrect = optIdx === q.correctIndex;
                              let optionClass =
                                'border-slate-200 hover:border-blue-300 bg-white text-slate-700';

                              if (quizSubmitted) {
                                if (isCorrect) {
                                  optionClass =
                                    'border-emerald-300 bg-emerald-50 text-emerald-900 font-medium';
                                } else if (isSelected && !isCorrect) {
                                  optionClass =
                                    'border-rose-300 bg-rose-50 text-rose-900';
                                } else {
                                  optionClass =
                                    'border-slate-200 bg-slate-50/50 text-slate-500';
                                }
                              } else if (isSelected) {
                                optionClass =
                                  'border-[#2563EB] bg-blue-50/70 text-blue-950 font-medium';
                              }

                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={quizSubmitted}
                                  onClick={() => handleSelectOption(q.id, optIdx)}
                                  className={`w-full text-left px-4 py-3 text-sm rounded-lg border transition-colors flex items-center justify-between gap-3 ${optionClass}`}
                                >
                                  <span>{opt}</span>
                                  {quizSubmitted && isCorrect && (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  )}
                                  {quizSubmitted && isSelected && !isCorrect && (
                                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {quizSubmitted && (
                            <p className="text-xs text-slate-600 pt-1 leading-relaxed">
                              <strong className="text-slate-800">ការពន្យល់៖</strong>{' '}
                              {q.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Quiz Actions */}
                  <div className="flex items-center justify-between gap-3 pt-2">
                    {quizSubmitted ? (
                      <button
                        type="button"
                        onClick={handleResetQuiz}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        សាកល្បងតេស្តម្តងទៀត
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500 font-mono tabular-nums">
                        បានជ្រើសរើស {Object.keys(answers).length} / {selectedCourse.quiz.length} សំណួរ
                      </span>
                    )}

                    {!quizSubmitted ? (
                      <button
                        type="button"
                        disabled={
                          Object.keys(answers).length < selectedCourse.quiz.length
                        }
                        onClick={handleSubmitQuiz}
                        className="px-5 py-2.5 text-sm font-medium text-white bg-[#2563EB] hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl transition-colors"
                      >
                        បញ្ជូនចម្លើយ និងពិនិត្យពិន្ទុ
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={closeCourse}
                        className="px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors"
                      >
                        បិទផ្ទាំងវគ្គសិក្សា
                      </button>
                    )}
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
