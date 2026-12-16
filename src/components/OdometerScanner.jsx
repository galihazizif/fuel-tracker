import { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Loader2, ScanLine, TriangleAlert } from 'lucide-react';
import { sanitizeDecimalInput } from '../lib/format.js';
import { createOdometerReader } from '../lib/odometerOcr.js';
import { buttonPrimary, buttonSecondary, inputClasses } from './ui.js';

const STATUS_MESSAGES = {
  'loading tesseract core': 'Loading OCR engine…',
  'loading language traineddata': 'Loading language data…',
  'initializing api': 'Preparing scanner…',
  'recognizing text': 'Reading odometer…',
};

export default function OdometerScanner({ lastOdoDisplay, unit, onCancel, onDetected }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState(0);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [alternatives, setAlternatives] = useState([]);
  const [error, setError] = useState(null);

  const readerRef = useRef(null);
  const previewUrlRef = useRef(null);
  const cameraInputRef = useRef(null);
  const uploadInputRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      const reader = readerRef.current;
      readerRef.current = null;
      if (reader) void reader.terminate();
    };
  }, []);

  const ensureReader = async () => {
    if (!readerRef.current) {
      readerRef.current = await createOdometerReader({
        onProgress: (message) => {
          if (!mountedRef.current) return;
          setProgress(Math.round((message.progress ?? 0) * 100));
          setStatus(STATUS_MESSAGES[message.status] ?? message.status ?? 'Working…');
        },
      });
    }
    return readerRef.current;
  };

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPreview(url);
    setBusy(true);
    setError(null);
    setResult(null);
    setAlternatives([]);
    setProgress(0);
    setStatus('Preparing scanner…');

    try {
      const reader = await ensureReader();
      if (!mountedRef.current) return;
      setStatus('Reading odometer…');
      const candidates = await reader.recognize(file, { minValue: lastOdoDisplay });
      if (!mountedRef.current) return;
      if (candidates.length === 0) {
        setError('No odometer reading found. Try a closer, sharper photo without glare.');
        setStatus('');
      } else {
        setResult(candidates[0].value);
        setAlternatives(candidates.slice(1, 4));
        setStatus('');
      }
    } catch (scanError) {
      if (!mountedRef.current) return;
      setError(scanError?.message || 'The scanner could not read this image.');
      setStatus('');
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const canUse = !busy && Boolean(result);

  return (
    <div className="space-y-4">
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFile}
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFile}
      />

      {preview ? (
        <div className="overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200">
          <img
            src={preview}
            alt="Captured odometer"
            className="max-h-56 w-full object-contain"
          />
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-8 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-white text-slate-400 ring-1 ring-slate-200">
            <ScanLine className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-medium text-slate-700">Scan the odometer display</p>
          <p className="mt-1 max-w-xs text-xs text-slate-400">
            Fill the frame with the digits, avoid glare, and keep the camera steady.
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={buttonPrimary}
          disabled={busy}
          onClick={() => cameraInputRef.current?.click()}
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
          {preview ? 'Retake photo' : 'Open camera'}
        </button>
        <button
          type="button"
          className={buttonSecondary}
          disabled={busy}
          onClick={() => uploadInputRef.current?.click()}
        >
          <ImageIcon className="h-4 w-4" aria-hidden="true" />
          Choose image
        </button>
      </div>

      {busy ? (
        <div
          role="status"
          className="rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200/70"
        >
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            {status || 'Preparing scanner…'}
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-emerald-500 transition-[width]"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 ring-1 ring-rose-100"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}

      {result !== null && !busy ? (
        <div className="space-y-2">
          <label
            htmlFor="scanned-odometer"
            className="block text-sm font-medium text-slate-700"
          >
            Detected reading ({unit})
          </label>
          <input
            id="scanned-odometer"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            className={inputClasses(false)}
            value={result}
            onChange={(event) => setResult(sanitizeDecimalInput(event.target.value, 1))}
          />
          {alternatives.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-xs text-slate-400">Other readings found</p>
              <div className="flex flex-wrap gap-1.5">
                {alternatives.map((candidate) => (
                  <button
                    key={candidate.value}
                    type="button"
                    onClick={() => setResult(candidate.value)}
                    className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200"
                  >
                    {candidate.value}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <p className="text-xs text-slate-400">Check the digits before using the reading.</p>
        </div>
      ) : null}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className={buttonSecondary} onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className={buttonPrimary}
          disabled={!canUse}
          onClick={() => onDetected(sanitizeDecimalInput(result, 1))}
        >
          Use reading
        </button>
      </div>
    </div>
  );
}
