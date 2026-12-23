import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, Trash2, Upload } from 'lucide-react';

interface SignaturePadProps {
  value?: string;
  onChange: (dataUrl: string | undefined) => void;
  compact?: boolean;
}

const INK_COLORS = [
  { id: 'navy', label: 'ទឹកខ្មៅខៀវចាស់', hex: '#0F172A' },
  { id: 'blue', label: 'ទឹកប៊ិចខៀវ', hex: '#1D4ED8' },
  { id: 'black', label: 'ទឹកខ្មៅ', hex: '#111111' },
];

function resizeUploadedSignature(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('មិនអាចអានឯកសាររូបភាពបានទេ។'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ទម្រង់រូបភាពមិនត្រឹមត្រូវទេ។'));
      img.onload = () => {
        const maxW = 560;
        const maxH = 200;
        const scale = Math.min(maxW / img.width, maxH / img.height, 1);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('មិនអាចដំណើរការរូបភាពបានទេ។'));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const SignaturePad: React.FC<SignaturePadProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const [mode, setMode] = useState<'draw' | 'upload'>('draw');
  const [inkColor, setInkColor] = useState<string>(INK_COLORS[0].hex);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasStrokes, setHasStrokes] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  // Sync existing signature value onto canvas if switched to draw mode and canvas is empty
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!value) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setHasStrokes(false);
      return;
    }

    if (mode === 'draw' && !isDrawing) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const scale = Math.min(
          (canvas.width - 24) / img.width,
          (canvas.height - 20) / img.height,
          1
        );
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const dx = (canvas.width - drawW) / 2;
        const dy = (canvas.height - drawH) / 2;
        ctx.drawImage(img, dx, dy, drawW, drawH);
        setHasStrokes(true);
      };
      img.src = value;
    }
  }, [mode, value, isDrawing]);

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const point = getCanvasCoords(e);
    lastPointRef.current = point;
    setIsDrawing(true);

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = inkColor;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    setHasStrokes(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx || !lastPointRef.current) return;

    const point = getCanvasCoords(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();

    lastPointRef.current = point;
  };

  const finishStroke = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (canvas) {
      onChange(canvas.toDataURL('image/png'));
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasStrokes(false);
    setUploadError(null);
    onChange(undefined);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);

    if (!file.type.startsWith('image/')) {
      setUploadError('សូមជ្រើសរើសឯកសាររូបភាព (PNG, JPG ឬ WebP)។');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setUploadError('ទំហំរូបភាពធំពេក (អតិបរមា 4MB)។');
      return;
    }

    try {
      const resized = await resizeUploadedSignature(file);
      onChange(resized);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'មិនអាចផ្ទុករូបភាពហត្ថលេខាបានទេ។'
      );
    }
  };

  return (
    <div className="space-y-3">
      {/* Mode Switch & Ink Palette */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setMode('draw')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'draw'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>គូរហត្ថលេខា</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'upload'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>ផ្ទុករូបហត្ថលេខា</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {mode === 'draw' && (
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="ពណ៌ទឹកប៊ិច">
              {INK_COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  onClick={() => setInkColor(color.hex)}
                  title={color.label}
                  aria-label={color.label}
                  className={`w-5 h-5 rounded-full border-2 transition-transform ${
                    inkColor === color.hex
                      ? 'border-[#2563EB] scale-110'
                      : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: color.hex }}
                />
              ))}
            </div>
          )}

          {(value || hasStrokes) && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-md transition-colors whitespace-nowrap"
            >
              {mode === 'draw' ? (
                <Eraser className="w-3.5 h-3.5" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>លុប</span>
            </button>
          )}
        </div>
      </div>

      {/* Draw Pad OR Upload Dropzone */}
      {mode === 'draw' ? (
        <div className="relative rounded-xl border border-dashed border-slate-300 bg-[#FFFDF8] overflow-hidden">
          <canvas
            ref={canvasRef}
            width={560}
            height={compact ? 140 : 180}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            onPointerLeave={finishStroke}
            className="w-full h-auto block touch-none cursor-crosshair"
            style={{ minHeight: compact ? '120px' : '150px' }}
          />
          {!hasStrokes && !value && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400 text-xs">
              <span>គូរហត្ថលេខារបស់អ្នកនៅទីនេះ</span>
            </div>
          )}
          <div
            className="pointer-events-none absolute bottom-4 left-8 right-8 border-b border-slate-300/70"
            aria-hidden="true"
          />
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-[#FFFDF8] p-4 text-center space-y-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          {value ? (
            <div className="space-y-2.5">
              <div className="h-24 flex items-center justify-center bg-white/80 rounded-lg border border-slate-200/70 p-2">
                <img
                  src={value}
                  alt="ហត្ថលេខាដែលបានផ្ទុក"
                  className="max-h-20 max-w-full object-contain mix-blend-multiply"
                />
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2563EB] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>ប្តូររូបភាពហត្ថលេខា</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-5 flex flex-col items-center justify-center gap-1.5 text-slate-600 hover:text-[#2563EB] transition-colors"
            >
              <Upload className="w-6 h-6 text-slate-400" />
              <span className="text-xs font-medium">
                ចុចដើម្បីជ្រើសរើសរូបភាពហត្ថលេខា (PNG / JPG)
              </span>
              <span className="text-[11px] text-slate-400">
                ណែនាំរូបភាព PNG ផ្ទៃថ្លា ឬផ្ទៃពណ៌ស
              </span>
            </button>
          )}

          {uploadError && (
            <p className="text-xs text-rose-600 font-medium">{uploadError}</p>
          )}
        </div>
      )}
    </div>
  );
};
