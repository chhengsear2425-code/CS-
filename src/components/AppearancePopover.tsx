import React, { useEffect, useRef, useState } from 'react';
import {
  Palette,
  Check,
  RotateCcw,
  Type,
  ALargeSmall,
  Minus,
  Plus,
  Baseline,
} from 'lucide-react';

export type AppFontId =
  | 'kantumruy'
  | 'battambang'
  | 'noto'
  | 'siemreap'
  | 'suwannaphum';

export type AppSurfaceId =
  | 'slate'
  | 'blue'
  | 'emerald'
  | 'warm'
  | 'lavender'
  | 'dark';

export type AppFontSizeId = 'sm' | 'md' | 'lg' | 'xl';

export type AppTextColorId =
  | 'default'
  | 'navy'
  | 'emerald'
  | 'burgundy'
  | 'indigo'
  | 'amber'
  | 'white'
  | 'custom';

export interface FontOption {
  id: AppFontId;
  label: string;
  sample: string;
  cssFamily: string;
}

export interface SurfaceOption {
  id: AppSurfaceId;
  label: string;
  bgPreview: string;
  cardPreview: string;
  borderPreview: string;
}

export interface FontSizeOption {
  id: AppFontSizeId;
  label: string;
  scaleLabel: string;
  cssSize: string;
}

export interface TextColorOption {
  id: Exclude<AppTextColorId, 'custom'>;
  label: string;
  swatch: string;
  primary: string;
  secondary: string;
  muted: string;
}

export const FONT_SIZE_OPTIONS: FontSizeOption[] = [
  { id: 'sm', label: 'តូច', scaleLabel: '88%', cssSize: '14px' },
  { id: 'md', label: 'មធ្យម', scaleLabel: '100%', cssSize: '16px' },
  { id: 'lg', label: 'ធំ', scaleLabel: '112%', cssSize: '18px' },
  { id: 'xl', label: 'ធំខ្លាំង', scaleLabel: '125%', cssSize: '20px' },
];

export const TEXT_COLOR_OPTIONS: TextColorOption[] = [
  {
    id: 'default',
    label: 'លំនាំដើម',
    swatch: '#0F172A',
    primary: '#0F172A',
    secondary: '#334155',
    muted: '#64748B',
  },
  {
    id: 'navy',
    label: 'ខៀវចាស់',
    swatch: '#1E3A8A',
    primary: '#1E3A8A',
    secondary: '#1D4ED8',
    muted: '#3B82F6',
  },
  {
    id: 'emerald',
    label: 'បៃតងចាស់',
    swatch: '#065F46',
    primary: '#064E3B',
    secondary: '#047857',
    muted: '#059669',
  },
  {
    id: 'burgundy',
    label: 'ក្រហមចាស់',
    swatch: '#9F1239',
    primary: '#881337',
    secondary: '#9F1239',
    muted: '#BE123C',
  },
  {
    id: 'indigo',
    label: 'ស្វាយចាស់',
    swatch: '#4338CA',
    primary: '#312E81',
    secondary: '#4338CA',
    muted: '#6366F1',
  },
  {
    id: 'amber',
    label: 'ត្នោតមាស',
    swatch: '#92400E',
    primary: '#78350F',
    secondary: '#92400E',
    muted: '#B45309',
  },
  {
    id: 'white',
    label: 'សភ្លឺ',
    swatch: '#FFFFFF',
    primary: '#FFFFFF',
    secondary: '#E2E8F0',
    muted: '#CBD5E1',
  },
];

export const FONT_OPTIONS: FontOption[] = [
  {
    id: 'kantumruy',
    label: 'Kantumruy Pro',
    sample: 'អក្សរខ្មែរទំនើប (លំនាំដើម)',
    cssFamily: '"Kantumruy Pro", ui-sans-serif, system-ui, -apple-system, sans-serif',
  },
  {
    id: 'battambang',
    label: 'Battambang',
    sample: 'អក្សរបាត់ដំបង ផ្លូវការ',
    cssFamily: '"Battambang", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'noto',
    label: 'Noto Sans Khmer',
    sample: 'អក្សរស្តង់ដារ ងាយអាន',
    cssFamily: '"Noto Sans Khmer", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'siemreap',
    label: 'Siemreap',
    sample: 'អក្សរសៀមរាប ទន់ភ្លន់',
    cssFamily: '"Siemreap", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'suwannaphum',
    label: 'Suwannaphum',
    sample: 'អក្សរសុវណ្ណភូមិ ប្រពៃណី',
    cssFamily: '"Suwannaphum", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
];

export const SURFACE_OPTIONS: SurfaceOption[] = [
  {
    id: 'slate',
    label: 'ប្រផេះស្រាល',
    bgPreview: '#F8FAFC',
    cardPreview: '#FFFFFF',
    borderPreview: '#CBD5E1',
  },
  {
    id: 'blue',
    label: 'ខៀវស្រាល',
    bgPreview: '#EFF6FF',
    cardPreview: '#FFFFFF',
    borderPreview: '#93C5FD',
  },
  {
    id: 'emerald',
    label: 'បៃតងស្រាល',
    bgPreview: '#ECFDF5',
    cardPreview: '#FFFFFF',
    borderPreview: '#6EE7B7',
  },
  {
    id: 'warm',
    label: 'ក្រែមទន់',
    bgPreview: '#FAF6F0',
    cardPreview: '#FFFFFF',
    borderPreview: '#D6D3D1',
  },
  {
    id: 'lavender',
    label: 'ស្វាយស្រាល',
    bgPreview: '#F5F3FF',
    cardPreview: '#FFFFFF',
    borderPreview: '#C4B5FD',
  },
  {
    id: 'dark',
    label: 'ផ្ទៃងងឹត',
    bgPreview: '#0F172A',
    cardPreview: '#1E293B',
    borderPreview: '#475569',
  },
];

const FONT_STORAGE_KEY = 'hr_app_font';
const SURFACE_STORAGE_KEY = 'hr_app_surface';
const FONT_SIZE_STORAGE_KEY = 'hr_app_font_size';
const TEXT_COLOR_STORAGE_KEY = 'hr_app_text_color';
const CUSTOM_TEXT_COLOR_STORAGE_KEY = 'hr_app_custom_text_color';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getSavedFont(): AppFontId {
  try {
    const saved = window.localStorage.getItem(FONT_STORAGE_KEY) as AppFontId | null;
    if (saved && FONT_OPTIONS.some((f) => f.id === saved)) return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'kantumruy';
}

export function getSavedSurface(): AppSurfaceId {
  try {
    const saved = window.localStorage.getItem(SURFACE_STORAGE_KEY) as AppSurfaceId | null;
    if (saved && SURFACE_OPTIONS.some((s) => s.id === saved)) return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'slate';
}

export function getSavedFontSize(): AppFontSizeId {
  try {
    const saved = window.localStorage.getItem(FONT_SIZE_STORAGE_KEY) as AppFontSizeId | null;
    if (saved && FONT_SIZE_OPTIONS.some((s) => s.id === saved)) return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'md';
}

export function getSavedTextColor(): AppTextColorId {
  try {
    const saved = window.localStorage.getItem(TEXT_COLOR_STORAGE_KEY) as AppTextColorId | null;
    if (
      saved &&
      (saved === 'custom' || TEXT_COLOR_OPTIONS.some((t) => t.id === saved))
    ) {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'default';
}

export function getSavedCustomTextColor(): string {
  try {
    const saved = window.localStorage.getItem(CUSTOM_TEXT_COLOR_STORAGE_KEY);
    if (saved && /^#[0-9a-fA-F]{6}$/.test(saved)) return saved;
  } catch {
    // Ignore storage access errors
  }
  return '#1D4ED8';
}

export function applyAppearanceToDocument(
  fontId: AppFontId,
  surfaceId: AppSurfaceId,
  fontSizeId: AppFontSizeId = 'md',
  textColorId: AppTextColorId = 'default',
  customTextColor = '#1D4ED8'
): void {
  const fontOption = FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0];
  const sizeOption = FONT_SIZE_OPTIONS.find((s) => s.id === fontSizeId) || FONT_SIZE_OPTIONS[1];
  const root = document.documentElement;
  root.style.setProperty('--app-font-sans', fontOption.cssFamily);
  root.style.setProperty('--app-font-size', sizeOption.cssSize);
  root.setAttribute('data-font', fontOption.id);
  root.setAttribute('data-surface', surfaceId);
  root.setAttribute('data-font-size', sizeOption.id);
  root.setAttribute('data-text-color', textColorId);

  if (textColorId === 'custom') {
    const safeHex = /^#[0-9a-fA-F]{6}$/.test(customTextColor)
      ? customTextColor
      : '#1D4ED8';
    root.style.setProperty('--app-text-primary', safeHex);
    root.style.setProperty('--app-text-secondary', hexToRgba(safeHex, 0.82));
    root.style.setProperty('--app-text-muted', hexToRgba(safeHex, 0.66));
  } else if (textColorId !== 'default') {
    const colorOpt =
      TEXT_COLOR_OPTIONS.find((c) => c.id === textColorId) || TEXT_COLOR_OPTIONS[0];
    root.style.setProperty('--app-text-primary', colorOpt.primary);
    root.style.setProperty('--app-text-secondary', colorOpt.secondary);
    root.style.setProperty('--app-text-muted', colorOpt.muted);
  } else {
    root.style.removeProperty('--app-text-primary');
    root.style.removeProperty('--app-text-secondary');
    root.style.removeProperty('--app-text-muted');
  }

  try {
    window.localStorage.setItem(FONT_STORAGE_KEY, fontOption.id);
    window.localStorage.setItem(SURFACE_STORAGE_KEY, surfaceId);
    window.localStorage.setItem(FONT_SIZE_STORAGE_KEY, sizeOption.id);
    window.localStorage.setItem(TEXT_COLOR_STORAGE_KEY, textColorId);
    window.localStorage.setItem(CUSTOM_TEXT_COLOR_STORAGE_KEY, customTextColor);
  } catch {
    // Ignore storage write errors
  }
}

interface AppearancePopoverProps {
  fontId: AppFontId;
  surfaceId: AppSurfaceId;
  fontSizeId: AppFontSizeId;
  textColorId: AppTextColorId;
  customTextColor: string;
  onChangeFont: (fontId: AppFontId) => void;
  onChangeSurface: (surfaceId: AppSurfaceId) => void;
  onChangeFontSize: (fontSizeId: AppFontSizeId) => void;
  onChangeTextColor: (textColorId: AppTextColorId) => void;
  onChangeCustomTextColor: (hex: string) => void;
  compact?: boolean;
}

export const AppearancePopover: React.FC<AppearancePopoverProps> = ({
  fontId,
  surfaceId,
  fontSizeId,
  textColorId,
  customTextColor,
  onChangeFont,
  onChangeSurface,
  onChangeFontSize,
  onChangeTextColor,
  onChangeCustomTextColor,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const isDefault =
    fontId === 'kantumruy' &&
    surfaceId === 'slate' &&
    fontSizeId === 'md' &&
    textColorId === 'default';
  const currentSizeIndex = Math.max(
    0,
    FONT_SIZE_OPTIONS.findIndex((s) => s.id === fontSizeId)
  );
  const currentSizeOption = FONT_SIZE_OPTIONS[currentSizeIndex] || FONT_SIZE_OPTIONS[1];

  const handleStepFontSize = (delta: -1 | 1) => {
    const nextIdx = Math.min(
      FONT_SIZE_OPTIONS.length - 1,
      Math.max(0, currentSizeIndex + delta)
    );
    onChangeFontSize(FONT_SIZE_OPTIONS[nextIdx].id);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="ដូរពុម្ពអក្សរ ទំហំ ពណ៌អក្សរ និងពណ៌ផ្ទៃ"
        aria-expanded={open}
        title="ដូរពុម្ពអក្សរ ទំហំ ពណ៌អក្សរ និងពណ៌ផ្ទៃ"
        className={`inline-flex items-center gap-1.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
          compact
            ? 'px-3 py-2 text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs'
            : 'p-2 text-white/90 hover:text-white hover:bg-white/15'
        }`}
      >
        <Palette className="w-4.5 h-4.5 shrink-0" />
        {compact && <span className="whitespace-nowrap">រូបរាង &amp; អក្សរ</span>}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-slate-900">
              កំណត់រូបរាងកម្មវិធី
            </span>
            {!isDefault && (
              <button
                type="button"
                onClick={() => {
                  onChangeFont('kantumruy');
                  onChangeSurface('slate');
                  onChangeFontSize('md');
                  onChangeTextColor('default');
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-blue-700 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>លំនាំដើម</span>
              </button>
            )}
          </div>

          <div className="p-4 space-y-5 max-h-[75vh] overflow-y-auto">
            {/* Text Color Section */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <Baseline className="w-4 h-4 text-[#2563EB]" />
                  <span>ពណ៌អក្សរ (Text Color)</span>
                </div>
                {textColorId === 'custom' && (
                  <span className="text-[11px] font-mono text-slate-500 uppercase">
                    {customTextColor}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {TEXT_COLOR_OPTIONS.map((option) => {
                  const active = textColorId === option.id;
                  const isLightSwatch = option.id === 'white';
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onChangeTextColor(option.id)}
                      className={`p-2 rounded-xl border text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                        active
                          ? 'border-[#2563EB] ring-1 ring-[#2563EB]/30 bg-blue-50/50'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <span
                        className={`mx-auto w-6 h-6 rounded-full border flex items-center justify-center text-xs font-bold ${
                          isLightSwatch
                            ? 'bg-slate-800 border-slate-600 text-white'
                            : 'border-slate-200 text-white'
                        }`}
                        style={
                          isLightSwatch
                            ? undefined
                            : { backgroundColor: option.swatch }
                        }
                      >
                        {active ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          'ក'
                        )}
                      </span>
                      <span className="block text-[10px] font-medium text-slate-700 mt-1 truncate">
                        {option.label}
                      </span>
                    </button>
                  );
                })}

                {/* Custom Hex Color Picker Tile */}
                <label
                  className={`p-2 rounded-xl border text-center cursor-pointer transition-colors block ${
                    textColorId === 'custom'
                      ? 'border-[#2563EB] ring-1 ring-[#2563EB]/30 bg-blue-50/50'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <input
                    type="color"
                    value={customTextColor}
                    onChange={(e) => {
                      onChangeCustomTextColor(e.target.value);
                      onChangeTextColor('custom');
                    }}
                    aria-label="ជ្រើសរើសពណ៌អក្សរផ្ទាល់ខ្លួន"
                    className="sr-only"
                  />
                  <span
                    className="mx-auto w-6 h-6 rounded-full border border-slate-300 flex items-center justify-center text-xs font-bold text-white shadow-2xs"
                    style={{
                      background:
                        textColorId === 'custom'
                          ? customTextColor
                          : 'conic-gradient(#EF4444, #F59E0B, #10B981, #3B82F6, #8B5CF6, #EF4444)',
                    }}
                  >
                    {textColorId === 'custom' ? (
                      <Check className="w-3.5 h-3.5 drop-shadow-xs" />
                    ) : (
                      '+'
                    )}
                  </span>
                  <span className="block text-[10px] font-medium text-slate-700 mt-1 truncate">
                    ផ្ទាល់ខ្លួន
                  </span>
                </label>
              </div>
            </div>

            {/* Font Size Section */}
            <div className="space-y-2.5 pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <ALargeSmall className="w-4 h-4 text-[#2563EB]" />
                  <span>ទំហំអក្សរ (Font Size)</span>
                </div>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleStepFontSize(-1)}
                    disabled={currentSizeIndex === 0}
                    aria-label="បន្ថយទំហំអក្សរ"
                    className="w-6 h-6 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 flex items-center justify-center text-slate-700 transition-colors"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-[11px] font-mono font-semibold text-slate-600 w-10 text-center tabular-nums">
                    {currentSizeOption.scaleLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleStepFontSize(1)}
                    disabled={currentSizeIndex === FONT_SIZE_OPTIONS.length - 1}
                    aria-label="បង្កើនទំហំអក្សរ"
                    className="w-6 h-6 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 flex items-center justify-center text-slate-700 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {FONT_SIZE_OPTIONS.map((option) => {
                  const active = fontSizeId === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onChangeFontSize(option.id)}
                      className={`py-2 px-1.5 rounded-xl border text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                        active
                          ? 'border-[#2563EB] bg-blue-50/50 text-[#2563EB] font-semibold'
                          : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      <span
                        className="block leading-tight"
                        style={{ fontSize: option.cssSize }}
                      >
                        ក
                      </span>
                      <span className="block text-[11px] mt-0.5 truncate">
                        {option.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Surface / Background Color Section */}
            <div className="space-y-2.5 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Palette className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>ជ្រើសរើសពណ៌ផ្ទៃ (Background)</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {SURFACE_OPTIONS.map((option) => {
                  const active = surfaceId === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onChangeSurface(option.id)}
                      className={`p-2 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                        active
                          ? 'border-[#2563EB] ring-1 ring-[#2563EB]/30 bg-blue-50/40'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div
                        className="h-8 rounded-lg border flex items-center justify-center relative overflow-hidden"
                        style={{
                          backgroundColor: option.bgPreview,
                          borderColor: option.borderPreview,
                        }}
                      >
                        <div
                          className="w-7 h-4 rounded-xs border shadow-2xs"
                          style={{
                            backgroundColor: option.cardPreview,
                            borderColor: option.borderPreview,
                          }}
                        />
                        {active && (
                          <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#2563EB] text-white flex items-center justify-center">
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-[11px] font-medium text-slate-700 text-center truncate">
                        {option.label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Khmer Font Family Section */}
            <div className="space-y-2.5 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Type className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>ជ្រើសរើសពុម្ពអក្សរ (Font)</span>
              </div>
              <div className="space-y-1.5">
                {FONT_OPTIONS.map((option) => {
                  const active = fontId === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onChangeFont(option.id)}
                      className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                        active
                          ? 'border-[#2563EB] bg-blue-50/50 text-slate-900'
                          : 'border-slate-200 hover:border-slate-300 bg-white text-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <p
                          className="text-xs font-semibold truncate"
                          style={{ fontFamily: option.cssFamily }}
                        >
                          {option.sample}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                          {option.label}
                        </p>
                      </div>
                      {active && (
                        <Check className="w-4 h-4 text-[#2563EB] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
