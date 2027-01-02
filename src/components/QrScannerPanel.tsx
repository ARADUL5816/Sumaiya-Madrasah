import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  SwitchCamera,
  Flashlight,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldAlert,
  Keyboard,
  Clock,
  Check,
  X,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import type {
  AttendanceStatus,
  ClassId,
  Language,
  QrAttendanceRecord,
  QrAttendanceSource,
  QrShiftConfig,
  ShiftId,
  Student,
  StudentQrToken,
  UserRole,
} from '../types';
import { CLASS_IDS, formatDate, toLocaleDigits, type TranslationDict } from '../i18n';
import type { QrStrings } from '../i18n/qrStrings';
import {
  buildQrRecordId,
  formatScanTime,
  getClassesForShift,
  getShiftForClass,
  playScanFeedback,
  resolveStudentByQrToken,
} from '../utils/qrAttendance';
import { getTodayISO } from '../data/seed';

export interface QrScanCommitOutcome {
  kind: 'created' | 'updated' | 'duplicate' | 'queued_offline';
  record: QrAttendanceRecord;
  existing?: QrAttendanceRecord;
}

interface QrScannerPanelProps {
  lang: Language;
  t: TranslationDict;
  qs: QrStrings;
  userRole: UserRole;
  students: Student[];
  tokens: Record<string, StudentQrToken>;
  records: Record<string, QrAttendanceRecord>;
  shiftConfig: QrShiftConfig;
  isOnline: boolean;
  onScanCommit: (params: {
    student: Student;
    shift: ShiftId;
    date: string;
    status: AttendanceStatus;
    source: QrAttendanceSource;
    tokenUsed?: string;
    allowOverwrite?: boolean;
  }) => Promise<QrScanCommitOutcome>;
}

type FeedbackState =
  | { type: 'success'; student: Student; record: QrAttendanceRecord; queuedOffline?: boolean }
  | { type: 'duplicate'; student: Student; existing: QrAttendanceRecord }
  | { type: 'wrong_class'; student: Student; tokenValue: string; targetShift: ShiftId }
  | { type: 'error'; message: string; reason: 'invalid' | 'revoked' | 'missing' }
  | null;

interface NativeBarcodeDetector {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue?: string }>>;
}

export const QrScannerPanel: React.FC<QrScannerPanelProps> = ({
  lang,
  t,
  qs,
  userRole,
  students,
  tokens,
  records,
  shiftConfig,
  isOnline,
  onScanCommit,
}) => {
  const canScan = userRole === 'admin' || userRole === 'teacher';

  const [mode, setMode] = useState<'gate' | 'classroom'>('gate');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO());
  const [selectedShift, setSelectedShift] = useState<ShiftId>(() => {
    const hr = new Date().getHours();
    return hr >= 10 ? 'shift2' : 'shift1';
  });
  const [selectedClass, setSelectedClass] = useState<ClassId>('play');

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualToken, setManualToken] = useState('');
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanRef = useRef<{ value: string; at: number }>({ value: '', at: 0 });
  const processingRef = useRef(false);

  // When classroom class changes, align shift automatically to that class's shift
  useEffect(() => {
    if (mode === 'classroom') {
      setSelectedShift(getShiftForClass(selectedClass, shiftConfig));
    }
  }, [mode, selectedClass, shiftConfig]);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const processTokenValue = useCallback(
    async (raw: string, forceIgnoreWrongClass = false) => {
      if (!canScan || processingRef.current) return;
      processingRef.current = true;
      try {
        const resolved = resolveStudentByQrToken(raw, tokens, students);
        if (!resolved.ok) {
          playScanFeedback('error');
          if (resolved.reason === 'revoked') {
            setFeedback({ type: 'error', reason: 'revoked', message: qs.scanRevokedTitle });
          } else {
            setFeedback({ type: 'error', reason: 'invalid', message: qs.scanInvalidTitle });
          }
          return;
        }

        const { student, token } = resolved;
        const studentShift = getShiftForClass(student.classId, shiftConfig);

        // Wrong class warning in Classroom mode
        if (mode === 'classroom' && !forceIgnoreWrongClass && student.classId !== selectedClass) {
          playScanFeedback('duplicate');
          setFeedback({
            type: 'wrong_class',
            student,
            tokenValue: token.token,
            targetShift: studentShift,
          });
          return;
        }

        // Gate mode records into the student's actual assigned shift so Shift 1/2 stay accurate
        const targetShift = mode === 'gate' ? studentShift : selectedShift;

        const outcome = await onScanCommit({
          student,
          shift: targetShift,
          date: selectedDate,
          status: 'present',
          source: mode,
          tokenUsed: token.token,
          allowOverwrite: false,
        });

        if (outcome.kind === 'duplicate' && outcome.existing) {
          playScanFeedback('duplicate');
          setFeedback({ type: 'duplicate', student, existing: outcome.existing });
        } else {
          playScanFeedback('success');
          setFeedback({
            type: 'success',
            student,
            record: outcome.record,
            queuedOffline: outcome.kind === 'queued_offline',
          });
        }
      } finally {
        window.setTimeout(() => {
          processingRef.current = false;
        }, 450);
      }
    },
    [canScan, mode, onScanCommit, qs.scanInvalidTitle, qs.scanRevokedTitle, selectedClass, selectedDate, selectedShift, shiftConfig, students, tokens],
  );

  const startCamera = useCallback(
    async (desiredFacing: 'environment' | 'user' = facingMode) => {
      if (!canScan) return;
      stopCamera();
      setCameraError(null);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError(qs.cameraUnavailableError);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: desiredFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) {
          stopCamera();
          return;
        }
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        await video.play();
        setCameraActive(true);

        // Check flashlight/torch support
        const [track] = stream.getVideoTracks();
        const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined;
        setTorchSupported(Boolean(caps?.torch));

        // Optional native BarcodeDetector for ultra-fast detection on Android Chrome / WebView
        let detector: NativeBarcodeDetector | null = null;
        try {
          const BD = (window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => NativeBarcodeDetector;
          }).BarcodeDetector;
          if (BD) {
            detector = new BD({ formats: ['qr_code'] });
          }
        } catch {
          detector = null;
        }

        const handleRawDetected = (val: string) => {
          const clean = val.trim();
          if (!clean) return;
          const now = Date.now();
          if (lastScanRef.current.value === clean && now - lastScanRef.current.at < 2600) {
            return;
          }
          lastScanRef.current = { value: clean, at: now };
          void processTokenValue(clean);
        };

        let lastFrameCheck = 0;
        const tick = (nowTs: number) => {
          if (!streamRef.current || !videoRef.current) return;
          if (nowTs - lastFrameCheck >= 160 && videoRef.current.readyState >= 2) {
            lastFrameCheck = nowTs;
            if (detector) {
              detector
                .detect(videoRef.current)
                .then((codes) => {
                  const first = codes[0]?.rawValue;
                  if (first) handleRawDetected(first);
                })
                .catch(() => {
                  // Silently fall back next frame
                });
            } else if (canvasRef.current) {
              const canvas = canvasRef.current;
              const v = videoRef.current;
              const w = Math.min(640, v.videoWidth || 640);
              const scale = w / (v.videoWidth || w);
              const h = Math.max(1, Math.round((v.videoHeight || 480) * scale));
              if (canvas.width !== w) canvas.width = w;
              if (canvas.height !== h) canvas.height = h;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(v, 0, 0, w, h);
                const img = ctx.getImageData(0, 0, w, h);
                const decoded = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
                if (decoded?.data) {
                  handleRawDetected(decoded.data);
                }
              }
            }
          }
          rafRef.current = window.requestAnimationFrame(tick);
        };

        rafRef.current = window.requestAnimationFrame(tick);
      } catch (err) {
        const name = (err as { name?: string })?.name ?? '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(qs.cameraPermissionError);
        } else {
          setCameraError(qs.cameraUnavailableError);
        }
        stopCamera();
      }
    },
    [canScan, facingMode, processTokenValue, qs.cameraPermissionError, qs.cameraUnavailableError, stopCamera],
  );

  const toggleSwitchCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      void startCamera(next);
    }
  };

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()?.[0];
    if (!track || !torchSupported) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      // Torch unavailable on current lens
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualToken.trim()) return;
    void processTokenValue(manualToken.trim());
    setManualToken('');
  };

  const classroomStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === selectedClass)
        .sort((a, b) => a.roll - b.roll),
    [students, selectedClass],
  );

  const handleQuickStatus = async (student: Student, status: AttendanceStatus) => {
    if (!canScan) return;
    const shift = getShiftForClass(student.classId, shiftConfig);
    const outcome = await onScanCommit({
      student,
      shift,
      date: selectedDate,
      status,
      source: 'manual',
      allowOverwrite: true,
    });
    playScanFeedback('success');
    setFeedback({
      type: 'success',
      student,
      record: outcome.record,
      queuedOffline: outcome.kind === 'queued_offline',
    });
  };

  if (!canScan) {
    return (
      <div className="surface-card flex flex-col items-center gap-3 px-6 py-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h3 className="text-base font-bold text-[#102A2A]">{qs.tabScanner}</h3>
        <p className="max-w-sm text-sm text-[#4D6A6A]">{qs.unauthorizedScanner}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {!isOnline && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
          <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
          <span>{qs.offlineModeNote}</span>
        </div>
      )}

      {/* Mode Switch + Date + Class/Shift Controls */}
      <div className="surface-card space-y-3 p-3.5">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#EEF5F3] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('gate');
              setFeedback(null);
            }}
            className={`min-h-[42px] rounded-lg px-3 text-xs font-bold transition-colors sm:text-sm ${
              mode === 'gate'
                ? 'bg-[#0F5C5C] text-white shadow-xs'
                : 'text-[#315050] hover:bg-white/70'
            }`}
          >
            {qs.modeGate}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('classroom');
              setFeedback(null);
            }}
            className={`min-h-[42px] rounded-lg px-3 text-xs font-bold transition-colors sm:text-sm ${
              mode === 'classroom'
                ? 'bg-[#0F5C5C] text-white shadow-xs'
                : 'text-[#315050] hover:bg-white/70'
            }`}
          >
            {qs.modeClassroom}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="qr-scan-date" className="mb-1 block text-xs font-semibold text-[#315050]">
              {qs.selectDate}
            </label>
            <input
              id="qr-scan-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3 text-sm font-medium text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>

          {mode === 'classroom' ? (
            <div>
              <label htmlFor="qr-scan-class" className="mb-1 block text-xs font-semibold text-[#315050]">
                {qs.selectClass}
              </label>
              <select
                id="qr-scan-class"
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value as ClassId)}
                className="min-h-[44px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3 text-sm font-medium text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              >
                {CLASS_IDS.map((cid) => (
                  <option key={cid} value={cid}>
                    {t.classes[cid]} ({getShiftForClass(cid, shiftConfig) === 'shift1' ? qs.shift1 : qs.shift2})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label htmlFor="qr-scan-shift" className="mb-1 block text-xs font-semibold text-[#315050]">
                {qs.selectShift}
              </label>
              <select
                id="qr-scan-shift"
                value={selectedShift}
                onChange={(e) => setSelectedShift(e.target.value as ShiftId)}
                className="min-h-[44px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3 text-sm font-medium text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              >
                <option value="shift1">{qs.shift1} · {shiftConfig.shift1Time}</option>
                <option value="shift2">{qs.shift2} · {shiftConfig.shift2Time}</option>
              </select>
              <p className="mt-1 text-[11px] text-[#4D6A6A]">
                {getClassesForShift(selectedShift, shiftConfig)
                  .map((c) => t.classes[c])
                  .join(', ')}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Camera Scanner Box */}
      <div className="surface-card overflow-hidden p-3.5 space-y-3">
        <div className="relative mx-auto aspect-4/3 w-full max-w-md overflow-hidden rounded-2xl bg-[#0D2828]">
          <video
            ref={videoRef}
            muted
            playsInline
            className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
          />
          <canvas ref={canvasRef} className="hidden" />

          {cameraActive ? (
            <>
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="relative h-48 w-48 rounded-2xl border-2 border-[#7CE0C8]/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
                  <div className="absolute -top-0.5 -start-0.5 h-6 w-6 rounded-ts-xl border-t-4 border-s-4 border-white" />
                  <div className="absolute -top-0.5 -end-0.5 h-6 w-6 rounded-te-xl border-t-4 border-e-4 border-white" />
                  <div className="absolute -bottom-0.5 -start-0.5 h-6 w-6 rounded-bs-xl border-b-4 border-s-4 border-white" />
                  <div className="absolute -bottom-0.5 -end-0.5 h-6 w-6 rounded-be-xl border-b-4 border-e-4 border-white" />
                </div>
              </div>
              <div className="absolute inset-x-0 bottom-2.5 flex justify-center px-3">
                <span className="rounded-lg bg-black/60 px-3 py-1 text-xs font-medium text-white">
                  {qs.scannerActiveHint}
                </span>
              </div>
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-white/90">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
                <Camera className="h-7 w-7 text-[#9DE4D3]" />
              </div>
              <p className="text-xs leading-relaxed text-white/80">{qs.scannerIdle}</p>
            </div>
          )}
        </div>

        {cameraError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{cameraError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          {!cameraActive ? (
            <button
              type="button"
              onClick={() => void startCamera(facingMode)}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-5 text-sm font-bold text-white hover:bg-[#0A4343] sm:flex-none"
            >
              <Camera className="h-4.5 w-4.5" />
              <span>{qs.startCamera}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 text-xs font-bold text-white hover:bg-[#991B1B]"
              >
                <CameraOff className="h-4 w-4" />
                <span>{qs.stopCamera}</span>
              </button>
              <button
                type="button"
                onClick={toggleSwitchCamera}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#EBF5F2] px-4 text-xs font-bold text-[#0F5C5C] hover:bg-[#D7ECE6]"
              >
                <SwitchCamera className="h-4 w-4" />
                <span>{qs.switchCamera}</span>
              </button>
              {torchSupported && (
                <button
                  type="button"
                  onClick={() => void toggleTorch()}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold ${
                    torchOn
                      ? 'bg-[#C8A45D] text-white'
                      : 'bg-[#EBF5F2] text-[#0F5C5C] hover:bg-[#D7ECE6]'
                  }`}
                >
                  <Flashlight className="h-4 w-4" />
                  <span>{qs.torchToggle}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Live Scan Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`rounded-2xl border p-4 ${
            feedback.type === 'success'
              ? 'border-[#8FCFC1] bg-[#E6F4F1] text-[#0A4343]'
              : feedback.type === 'duplicate' || feedback.type === 'wrong_class'
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          {feedback.type === 'success' && (
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#0F5C5C]" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-bold">{qs.scanSuccessTitle}</p>
                <p className="text-sm font-bold text-[#102A2A]">{feedback.student.name}</p>
                <p className="text-xs opacity-90 tabular-nums">
                  {t.classes[feedback.student.classId]} · {qs.rollLabel}: {toLocaleDigits(feedback.student.roll, lang)} ·{' '}
                  {feedback.record.shift === 'shift1' ? qs.shift1 : qs.shift2}
                </p>
                <p className="text-xs opacity-80 tabular-nums">
                  {formatDate(feedback.record.date, lang)} · {formatScanTime(feedback.record.scannedAt, lang)}
                  {feedback.queuedOffline ? ` · ${qs.offlinePendingTitle}` : ''}
                </p>
              </div>
            </div>
          )}

          {feedback.type === 'duplicate' && (
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-bold">{qs.scanDuplicateTitle}</p>
                <p className="text-sm font-bold text-[#102A2A]">{feedback.student.name}</p>
                <p className="text-xs tabular-nums">
                  {t.classes[feedback.student.classId]} · {qs.rollLabel}: {toLocaleDigits(feedback.student.roll, lang)} ·{' '}
                  {feedback.existing.shift === 'shift1' ? qs.shift1 : qs.shift2}
                </p>
                <p className="text-xs tabular-nums">
                  {qs.previousScanAt}: <strong>{formatScanTime(feedback.existing.scannedAt, lang)}</strong> ·{' '}
                  {qs.deviceLabel}: {feedback.existing.deviceInfo}
                </p>
              </div>
            </div>
          )}

          {feedback.type === 'wrong_class' && (
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <p className="text-sm font-bold">{qs.wrongClassTitle}</p>
                  <p className="text-sm font-bold text-[#102A2A]">{feedback.student.name}</p>
                  <p className="text-xs">
                    {t.classes[feedback.student.classId]} ({feedback.targetShift === 'shift1' ? qs.shift1 : qs.shift2}) ≠{' '}
                    {t.classes[selectedClass]}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void processTokenValue(feedback.tokenValue, true)}
                    className="min-h-[38px] rounded-xl bg-[#0F5C5C] px-3.5 text-xs font-bold text-white"
                  >
                    {qs.wrongClassConfirm}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeedback(null)}
                    className="min-h-[38px] rounded-xl bg-white px-3.5 text-xs font-semibold text-[#315050]"
                  >
                    {t.cancel}
                  </button>
                </div>
              </div>
            </div>
          )}

          {feedback.type === 'error' && (
            <div className="flex items-start gap-3">
              <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
              <p className="text-sm font-bold">{feedback.message}</p>
            </div>
          )}
        </div>
      )}

      {/* Manual Token Entry Fallback */}
      <form onSubmit={handleManualSubmit} className="surface-card space-y-2.5 p-3.5">
        <label htmlFor="manual-qr-token" className="flex items-center gap-1.5 text-xs font-bold text-[#315050]">
          <Keyboard className="h-4 w-4 text-[#0F5C5C]" />
          <span>{qs.manualTokenLabel}</span>
        </label>
        <div className="flex gap-2">
          <input
            id="manual-qr-token"
            type="text"
            dir="ltr"
            value={manualToken}
            onChange={(e) => setManualToken(e.target.value)}
            placeholder={qs.manualTokenPlaceholder}
            className="min-h-[44px] flex-1 rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3 text-sm font-mono text-[#102A2A] uppercase focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            className="min-h-[44px] shrink-0 rounded-xl bg-[#0F5C5C] px-4 text-xs font-bold text-white hover:bg-[#0A4343]"
          >
            {qs.manualScanBtn}
          </button>
        </div>
      </form>

      {/* Classroom Manual Quick Correction List */}
      {mode === 'classroom' && (
        <div className="surface-card space-y-3 p-3.5">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#102A2A]">
              <UserCheck className="h-4 w-4 text-[#0F5C5C]" />
              <span>{qs.quickMarkTitle}</span>
            </h3>
            <p className="text-xs text-[#4D6A6A]">{qs.quickMarkHint}</p>
          </div>
          {classroomStudents.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#4D6A6A]">{t.attendance.noStudentsInClass}</p>
          ) : (
            <div className="divide-y divide-[#EEF5F3]">
              {classroomStudents.map((st) => {
                const shift = getShiftForClass(st.classId, shiftConfig);
                const recId = buildQrRecordId(selectedDate, shift, st.id);
                const existing = records[recId];
                const cur = existing?.status;
                return (
                  <div key={st.id} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E6F4F1] text-xs font-bold text-[#0F5C5C] tabular-nums">
                        {toLocaleDigits(st.roll, lang)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#102A2A] truncate">{st.name}</p>
                        <p className="text-[11px] text-[#4D6A6A] tabular-nums">
                          {existing ? `${formatScanTime(existing.scannedAt, lang)}` : qs.unmarked}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 sm:w-auto sm:shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleQuickStatus(st, 'present')}
                        className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                          cur === 'present'
                            ? 'bg-[#0F5C5C] text-white'
                            : 'bg-[#F1F6F5] text-[#315050] hover:bg-[#DFEEEA]'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{qs.present}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleQuickStatus(st, 'absent')}
                        className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                          cur === 'absent'
                            ? 'bg-[#B91C1C] text-white'
                            : 'bg-[#F1F6F5] text-[#315050] hover:bg-red-50'
                        }`}
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>{qs.absent}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleQuickStatus(st, 'leave')}
                        className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                          cur === 'leave'
                            ? 'bg-[#B45309] text-white'
                            : 'bg-[#F1F6F5] text-[#315050] hover:bg-amber-50'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        <span>{qs.leave}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
