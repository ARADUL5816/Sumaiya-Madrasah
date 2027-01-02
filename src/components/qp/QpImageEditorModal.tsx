import React, { useEffect, useRef, useState } from 'react';
import { Crop, RotateCcw, RotateCw, ZoomIn, ZoomOut, X, Check } from 'lucide-react';
import type { Language } from '../../types';

interface QpImageEditorModalProps {
  lang: Language;
  imageUrl: string;
  fileName: string;
  initialRotation?: number;
  onCancel: () => void;
  onApply: (editedDataUrl: string, rotation: number) => void;
}

export const QpImageEditorModal: React.FC<QpImageEditorModalProps> = ({
  lang,
  imageUrl,
  fileName,
  initialRotation = 0,
  onCancel,
  onApply,
}) => {
  const [rotation, setRotation] = useState(initialRotation);
  const [zoom, setZoom] = useState(1);
  const [cropTop, setCropTop] = useState(0);
  const [cropBottom, setCropBottom] = useState(0);
  const [cropLeft, setCropLeft] = useState(0);
  const [cropRight, setCropRight] = useState(0);
  const [applying, setApplying] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setRotation(initialRotation);
    setZoom(1);
    setCropTop(0);
    setCropBottom(0);
    setCropLeft(0);
    setCropRight(0);
  }, [imageUrl, initialRotation]);

  const labels =
    lang === 'ar'
      ? { title: 'تعديل الصورة (قص / تدوير / تكبير)', apply: 'حفظ التعديل', cancel: 'إلغاء', top: 'أعلى', bottom: 'أسفل', left: 'يسار', right: 'يمين' }
      : lang === 'en'
        ? { title: 'Edit Page Image (Crop / Rotate / Zoom)', apply: 'Apply Changes', cancel: 'Cancel', top: 'Top', bottom: 'Bottom', left: 'Left', right: 'Right' }
        : { title: 'ছবি সম্পাদনা (Crop / Rotate / Zoom)', apply: 'পরিবর্তন সংরক্ষণ', cancel: 'বাতিল', top: 'উপর', bottom: 'নিচ', left: 'বাম', right: 'ডান' };

  const handleApply = async () => {
    setApplying(true);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Load failed'));
        img.src = imageUrl;
      });

      const normRot = ((rotation % 360) + 360) % 360;
      const swap = normRot === 90 || normRot === 270;
      const rotW = swap ? img.naturalHeight : img.naturalWidth;
      const rotH = swap ? img.naturalWidth : img.naturalHeight;

      // First draw rotated image
      const rotCanvas = document.createElement('canvas');
      rotCanvas.width = rotW;
      rotCanvas.height = rotH;
      const rCtx = rotCanvas.getContext('2d');
      if (!rCtx) return;
      rCtx.fillStyle = '#FFFFFF';
      rCtx.fillRect(0, 0, rotW, rotH);
      rCtx.translate(rotW / 2, rotH / 2);
      rCtx.rotate((normRot * Math.PI) / 180);
      rCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

      // Apply percentage crop safely
      const sx = Math.round((cropLeft / 100) * rotW);
      const sy = Math.round((cropTop / 100) * rotH);
      const sw = Math.max(40, Math.round(rotW - ((cropLeft + cropRight) / 100) * rotW));
      const sh = Math.max(40, Math.round(rotH - ((cropTop + cropBottom) / 100) * rotH));

      // Keep high OCR readability while staying under upload cap
      const maxDim = 2000;
      const scale = Math.min(1, maxDim / Math.max(sw, sh));
      const outCanvas = document.createElement('canvas');
      outCanvas.width = Math.round(sw * scale);
      outCanvas.height = Math.round(sh * scale);
      const oCtx = outCanvas.getContext('2d');
      if (!oCtx) return;
      oCtx.fillStyle = '#FFFFFF';
      oCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
      oCtx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, outCanvas.width, outCanvas.height);

      const dataUrl = outCanvas.toDataURL('image/jpeg', 0.88);
      onApply(dataUrl, 0);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={onCancel}>
      <div
        className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#DCEAE7] px-4 py-3">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#102A2A]">
              <Crop className="h-4 w-4 text-[#0F5C5C]" />
              <span className="truncate">{labels.title}</span>
            </h3>
            <p className="truncate text-[11px] text-[#4D6A6A]">{fileName}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F4F8F7] text-[#315050]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Live Zoom / Rotate / Crop Preview */}
        <div className="relative flex flex-1 items-center justify-center overflow-auto bg-[#1B2B2A] p-4 min-h-[260px]">
          <div className="relative inline-block overflow-hidden rounded-lg bg-white">
            <img
              ref={imgRef}
              src={imageUrl}
              alt={fileName}
              style={{
                maxHeight: '42vh',
                transform: `rotate(${rotation}deg) scale(${zoom})`,
                transition: 'transform 0.15s ease',
                display: 'block',
                clipPath: `inset(${cropTop}% ${cropRight}% ${cropBottom}% ${cropLeft}%)`,
              }}
            />
          </div>
        </div>

        {/* Controls */}
        <div className="space-y-3 border-t border-[#DCEAE7] bg-[#F7FBFA] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRotation((r) => r - 90)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-bold text-[#0F5C5C]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>-90°</span>
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => r + 90)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-bold text-[#0F5C5C]"
              >
                <RotateCw className="h-4 w-4" />
                <span>+90°</span>
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)))}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#CEE0DC] bg-white text-[#0F5C5C]"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="min-w-[44px] text-center text-xs font-bold text-[#102A2A]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.6, +(z + 0.2).toFixed(1)))}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#CEE0DC] bg-white text-[#0F5C5C]"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
            {[
              { label: labels.top, val: cropTop, set: setCropTop },
              { label: labels.bottom, val: cropBottom, set: setCropBottom },
              { label: labels.left, val: cropLeft, set: setCropLeft },
              { label: labels.right, val: cropRight, set: setCropRight },
            ].map((item) => (
              <label key={item.label} className="space-y-0.5 rounded-xl bg-white p-2 border border-[#DCEAE7]">
                <div className="flex items-center justify-between font-semibold text-[#315050]">
                  <span>{item.label}</span>
                  <span>{item.val}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={35}
                  value={item.val}
                  onChange={(e) => item.set(Number(e.target.value))}
                  className="w-full accent-[#0F5C5C]"
                />
              </label>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[42px] flex-1 rounded-xl border border-[#CEE0DC] bg-white text-xs font-bold text-[#315050]"
            >
              {labels.cancel}
            </button>
            <button
              type="button"
              disabled={applying}
              onClick={() => void handleApply()}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F5C5C] text-xs font-bold text-white disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              <span>{labels.apply}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
