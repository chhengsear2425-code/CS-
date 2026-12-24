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
  Sun,
  Moon,
  Search,
} from 'lucide-react';

export type AppFontId =
  | 'kantumruy'
  | 'noto'
  | 'nokora'
  | 'kdam-thmor'
  | 'koh-santepheap'
  | 'chenla'
  | 'battambang'
  | 'hanuman'
  | 'noto-serif'
  | 'siemreap'
  | 'suwannaphum'
  | 'content'
  | 'odor-mean-chey'
  | 'preahvihear'
  | 'metal'
  | 'moul'
  | 'moulpali'
  | 'koulen'
  | 'bayon'
  | 'angkor'
  | 'dangrek'
  | 'bokor'
  | 'taprom'
  | 'freehand';

export type FontCategoryId = 'all' | 'modern' | 'formal' | 'display';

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
  category: Exclude<FontCategoryId, 'all'>;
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

export const FONT_CATEGORY_TABS: { id: FontCategoryId; label: string }[] = [
  { id: 'all', label: 'ទាំងអស់' },
  { id: 'modern', label: 'ទំនើប' },
  { id: 'formal', label: 'ផ្លូវការ' },
  { id: 'display', label: 'ក្បាច់/មូល' },
];

export const FONT_OPTIONS: FontOption[] = [
  // ទំនើប (Modern UI)
  {
    id: 'kantumruy',
    label: 'Kantumruy Pro',
    sample: 'អក្សរខ្មែរទំនើប (លំនាំដើម)',
    category: 'modern',
    cssFamily: '"Kantumruy Pro", ui-sans-serif, system-ui, -apple-system, sans-serif',
  },
  {
    id: 'noto',
    label: 'Noto Sans Khmer',
    sample: 'អក្សរស្តង់ដារ ងាយអានច្បាស់',
    category: 'modern',
    cssFamily: '"Noto Sans Khmer", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'nokora',
    label: 'Nokora',
    sample: 'អក្សរនគរា ស្អាតទាន់សម័យ',
    category: 'modern',
    cssFamily: '"Nokora", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'kdam-thmor',
    label: 'Kdam Thmor Pro',
    sample: 'អក្សរក្តាមថ្ម ទ្រង់ទ្រាយទំនើប',
    category: 'modern',
    cssFamily: '"Kdam Thmor Pro", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'koh-santepheap',
    label: 'Koh Santepheap',
    sample: 'អក្សរកោះសន្តិភាព ដិតច្បាស់',
    category: 'modern',
    cssFamily: '"Koh Santepheap", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'chenla',
    label: 'Chenla',
    sample: 'អក្សរចេនឡា ស្រឡះងាយអាន',
    category: 'modern',
    cssFamily: '"Chenla", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },

  // ផ្លូវការ (Formal & Classic Reading)
  {
    id: 'battambang',
    label: 'Battambang',
    sample: 'អក្សរបាត់ដំបង ផ្លូវការ',
    category: 'formal',
    cssFamily: '"Battambang", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'hanuman',
    label: 'Hanuman',
    sample: 'អក្សរហនុមាន ឯកសារការិយាល័យ',
    category: 'formal',
    cssFamily: '"Hanuman", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'noto-serif',
    label: 'Noto Serif Khmer',
    sample: 'អក្សរណូតូសេរីហ្វ ប្រណីតផ្លូវការ',
    category: 'formal',
    cssFamily: '"Noto Serif Khmer", "Kantumruy Pro", ui-serif, Georgia, serif',
  },
  {
    id: 'siemreap',
    label: 'Siemreap',
    sample: 'អក្សរសៀមរាប ទន់ភ្លន់ស្រទន់',
    category: 'formal',
    cssFamily: '"Siemreap", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'suwannaphum',
    label: 'Suwannaphum',
    sample: 'អក្សរសុវណ្ណភូមិ ប្រពៃណី',
    category: 'formal',
    cssFamily: '"Suwannaphum", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'content',
    label: 'Content',
    sample: 'អក្សរខុនថិន អត្ថបទផ្លូវការ',
    category: 'formal',
    cssFamily: '"Content", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'odor-mean-chey',
    label: 'Odor Mean Chey',
    sample: 'អក្សរឧត្តរមានជ័យ បុរាណថ្លៃថ្នូរ',
    category: 'formal',
    cssFamily: '"Odor Mean Chey", "Kantumruy Pro", ui-serif, Georgia, serif',
  },
  {
    id: 'preahvihear',
    label: 'Preahvihear',
    sample: 'អក្សរព្រះវិហារ ស្រស់ស្អាត',
    category: 'formal',
    cssFamily: '"Preahvihear", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'metal',
    label: 'Metal',
    sample: 'អក្សរមេតាល់ រាងស្ដើងទន់ភ្លន់',
    category: 'formal',
    cssFamily: '"Metal", "Kantumruy Pro", ui-sans-serif, system-ui, sans-serif',
  },

  // ក្បាច់ / អក្សរមូល (Display & Muol)
  {
    id: 'moul',
    label: 'Moul',
    sample: 'អក្សរមូល ប្រពៃណីជាតិ',
    category: 'display',
    cssFamily: '"Moul", "Kantumruy Pro", ui-serif, serif',
  },
  {
    id: 'moulpali',
    label: 'Moulpali',
    sample: 'អក្សរមូលបាលី ក្បាច់ប្រណីត',
    category: 'display',
    cssFamily: '"Moulpali", "Kantumruy Pro", ui-serif, serif',
  },
  {
    id: 'koulen',
    label: 'Koulen',
    sample: 'អក្សរគូលែន ចំណងជើងរឹងមាំ',
    category: 'display',
    cssFamily: '"Koulen", "Kantumruy Pro", ui-sans-serif, sans-serif',
  },
  {
    id: 'bayon',
    label: 'Bayon',
    sample: 'អក្សរបាយ័ន ដិតលេចធ្លោ',
    category: 'display',
    cssFamily: '"Bayon", "Kantumruy Pro", ui-sans-serif, sans-serif',
  },
  {
    id: 'angkor',
    label: 'Angkor',
    sample: 'អក្សរអង្គរ ក្បាច់រឹងមាំ',
    category: 'display',
    cssFamily: '"Angkor", "Kantumruy Pro", ui-serif, serif',
  },
  {
    id: 'dangrek',
    label: 'Dangrek',
    sample: 'អក្សរដងរែក មូលរួសរាយ',
    category: 'display',
    cssFamily: '"Dangrek", "Kantumruy Pro", ui-sans-serif, sans-serif',
  },
  {
    id: 'bokor',
    label: 'Bokor',
    sample: 'អក្សរបូកគោ សិល្បៈបុរាណ',
    category: 'display',
    cssFamily: '"Bokor", "Kantumruy Pro", ui-serif, serif',
  },
  {
    id: 'taprom',
    label: 'Taprom',
    sample: 'អក្សរតាព្រហ្ម ក្បាច់បុរាណ',
    category: 'display',
    cssFamily: '"Taprom", "Kantumruy Pro", ui-serif, serif',
  },
  {
    id: 'freehand',
    label: 'Freehand',
    sample: 'អក្សរសរសេរដៃ ស្រទន់',
    category: 'display',
    cssFamily: '"Freehand", "Kantumruy Pro", cursive',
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
  const [fontCategory, setFontCategory] = useState<FontCategoryId>('all');
  const [fontSearch, setFontSearch] = useState('');
  const [lastLightSurface, setLastLightSurface] = useState<Exclude<AppSurfaceId, 'dark'>>(
    surfaceId !== 'dark' ? surfaceId : 'slate'
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (surfaceId !== 'dark') {
      setLastLightSurface(surfaceId);
    }
  }, [surfaceId]);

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

  const isDarkMode = surfaceId === 'dark';
  const currentFontOption =
    FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0];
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
  const filteredFonts = FONT_OPTIONS.filter((option) => {
    const matchesCategory = fontCategory === 'all' || option.category === fontCategory;
    if (!matchesCategory) return false;
    const query = fontSearch.trim().toLowerCase();
    if (!query) return true;
    return (
      option.label.toLowerCase().includes(query) ||
      option.sample.toLowerCase().includes(query)
    );
  });

  const handleToggleDarkLight = () => {
    if (isDarkMode) {
      onChangeSurface(lastLightSurface || 'slate');
    } else {
      onChangeSurface('dark');
    }
  };

  const handleStepFontSize = (delta: -1 | 1) => {
    const nextIdx = Math.min(
      FONT_SIZE_OPTIONS.length - 1,
      Math.max(0, currentSizeIndex + delta)
    );
    onChangeFontSize(FONT_SIZE_OPTIONS[nextIdx].id);
  };

  return (
    <div className="relative flex items-center gap-1.5" ref={containerRef}>
      {/* Direct 1-Click Light / Dark Mode Toggle */}
      <button
        type="button"
        onClick={handleToggleDarkLight}
        aria-label={isDarkMode ? 'ប្តូរទៅរបៀបភ្លឺ' : 'ប្តូរទៅរបៀបងងឹត'}
        title={isDarkMode ? 'ប្តូរទៅរបៀបភ្លឺ (Light Mode)' : 'ប្តូរទៅរបៀបងងឹត (Dark Mode)'}
        className={`inline-flex items-center gap-1.5 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
          compact
            ? 'px-2.5 py-2 text-xs font-medium bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs'
            : 'px-2.5 py-1.5 text-xs font-medium bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        {isDarkMode ? (
          <>
            <Sun className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">ភ្លឺ</span>
          </>
        ) : (
          <>
            <Moon className="w-4 h-4 text-indigo-600 shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">ងងឹត</span>
          </>
        )}
      </button>

      {/* Font & Appearance Customizer Trigger */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="ដូរពុម្ពអក្សរ (Font) ទំហំ ពណ៌អក្សរ និងរបៀបងងឹត/ភ្លឺ"
        aria-expanded={open}
        title={`ដូរពុម្ពអក្សរ (${currentFontOption.label}) និងរូបរាង`}
        className={`inline-flex items-center gap-1.5 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
          compact
            ? 'px-3 py-2 text-xs font-medium bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs'
            : 'px-2.5 py-1.5 text-xs font-medium bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        <Type className="w-4 h-4 text-[#2563EB] shrink-0" />
        <span className={compact ? 'whitespace-nowrap' : 'hidden sm:inline whitespace-nowrap'}>
          ពុម្ពអក្សរ
        </span>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-slate-900">
              ពុម្ពអក្សរ និងរបៀបបង្ហាញ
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
            {/* Light / Dark Mode Switch */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                {isDarkMode ? (
                  <Moon className="w-3.5 h-3.5 text-[#2563EB]" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                )}
                <span>របៀបបង្ហាញ (ភ្លឺ / ងងឹត)</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeSurface(lastLightSurface || 'slate')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                    !isDarkMode
                      ? 'border-[#2563EB] bg-blue-50/60 text-[#2563EB]'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>របៀបភ្លឺ (Light)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeSurface('dark')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                    isDarkMode
                      ? 'border-[#2563EB] bg-blue-50/60 text-[#2563EB]'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Moon className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>របៀបងងឹត (Dark)</span>
                </button>
              </div>
            </div>

            {/* Khmer Font Family Section */}
            <div className="space-y-2.5 pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <Type className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>ជ្រើសរើសពុម្ពអក្សរ (Font)</span>
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  {FONT_OPTIONS.length} ពុម្ព
                </span>
              </div>

              {/* Font Search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={fontSearch}
                  onChange={(e) => setFontSearch(e.target.value)}
                  placeholder="ស្វែងរកពុម្ពអក្សរ (ឧ. Moul, Hanuman...)"
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50/70 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                />
              </div>

              {/* Category Filter Tabs */}
              <div className="grid grid-cols-4 gap-1">
                {FONT_CATEGORY_TABS.map((tab) => {
                  const active = fontCategory === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFontCategory(tab.id)}
                      className={`py-1 px-1 rounded-lg border text-[11px] font-medium transition-colors truncate ${
                        active
                          ? 'border-[#2563EB] bg-blue-50/60 text-[#2563EB]'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Font List */}
              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                {filteredFonts.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4">
                    មិនមានពុម្ពអក្សរដែលត្រូវនឹងការស្វែងរកទេ
                  </p>
                ) : (
                  filteredFonts.map((option) => {
                    const active = fontId === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => onChangeFont(option.id)}
                        className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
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
                  })
                )}
              </div>
            </div>

            {/* Text Color Section */}
            <div className="space-y-2.5 pt-4 border-t border-slate-100">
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
          </div>
        </div>
      )}
    </div>
  );
};
