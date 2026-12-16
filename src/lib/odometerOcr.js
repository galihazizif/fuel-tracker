import { sanitizeDecimalInput } from './format.js';

const ASSET_BASE = '/tesseract';
const MAX_DIMENSION = 1600;
const PADDING = 24;

function scaleToCanvas(source, width, height) {
  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function loadCanvas(file) {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    try {
      return scaleToCanvas(bitmap, bitmap.width, bitmap.height);
    } finally {
      bitmap.close?.();
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Could not open the image.'));
      element.src = url;
    });
    return scaleToCanvas(image, image.naturalWidth, image.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function enhanceCanvas(source, invert) {
  const { width, height } = source;
  const context = source.getContext('2d', { willReadFrequently: true });
  const { data } = context.getImageData(0, 0, width, height);
  const gray = new Uint8Array(width * height);
  const histogram = new Uint32Array(256);

  for (let index = 0, pixel = 0; index < data.length; index += 4, pixel += 1) {
    const value = Math.round(
      0.299 * data[index] + 0.587 * data[index + 1] + 0.114 * data[index + 2],
    );
    gray[pixel] = value;
    histogram[value] += 1;
  }

  const total = gray.length;
  let cumulative = 0;
  let low = 0;
  for (let value = 0; value < 256; value += 1) {
    cumulative += histogram[value];
    if (cumulative >= total * 0.02) {
      low = value;
      break;
    }
  }
  cumulative = 0;
  let high = 255;
  for (let value = 0; value < 256; value += 1) {
    cumulative += histogram[value];
    if (cumulative >= total * 0.98) {
      high = value;
      break;
    }
  }
  if (high <= low) {
    low = 0;
    high = 255;
  }
  const range = high - low;

  const canvas = document.createElement('canvas');
  canvas.width = width + PADDING * 2;
  canvas.height = height + PADDING * 2;
  const outputContext = canvas.getContext('2d');
  outputContext.fillStyle = '#ffffff';
  outputContext.fillRect(0, 0, canvas.width, canvas.height);

  const output = outputContext.createImageData(width, height);
  for (let pixel = 0; pixel < gray.length; pixel += 1) {
    let value = Math.round(((gray[pixel] - low) / range) * 255);
    value = Math.max(0, Math.min(255, value));
    if (invert) value = 255 - value;
    const index = pixel * 4;
    output.data[index] = value;
    output.data[index + 1] = value;
    output.data[index + 2] = value;
    output.data[index + 3] = 255;
  }
  outputContext.putImageData(output, PADDING, PADDING);
  return canvas;
}

function normalizeToken(token) {
  const compact = token.replace(/[ \t]/g, '');
  const parts = compact.split(/[.,]/);
  if (parts.length === 1) return compact;
  if (parts.length === 2 && parts[1].length <= 2) return `${parts[0]}.${parts[1]}`;
  return parts.join('');
}

export function parseOdometerCandidates(text, minValue, confidence = 0) {
  const matches = String(text ?? '').match(/[0-9]+(?:[ \t.,][0-9]+)*/g) ?? [];
  const byValue = new Map();

  for (const match of matches) {
    const normalized = normalizeToken(match);
    if (!/^[0-9]+(?:\.[0-9]+)?$/.test(normalized)) continue;

    const value = sanitizeDecimalInput(normalized, 1);
    if (!value || value === '.') continue;

    const numeric = Number(value);
    const digits = value.replace(/\D/g, '').length;
    if (!Number.isFinite(numeric) || numeric <= 0 || digits < 3 || digits > 8) continue;

    let score = 0;
    if (digits >= 4 && digits <= 7) score += 4;
    else if (digits === 3) score += 2;
    if (Number.isFinite(minValue) && numeric > minValue) score += 3;
    if (value.includes('.')) score += 1;

    const candidate = { value, numeric, digits, score, confidence };
    const existing = byValue.get(value);
    if (!existing || confidence > existing.confidence) byValue.set(value, candidate);
  }

  return [...byValue.values()].sort(
    (a, b) =>
      b.score - a.score ||
      b.confidence - a.confidence ||
      b.digits - a.digits ||
      b.numeric - a.numeric,
  );
}

export async function createOdometerReader({ onProgress } = {}) {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    workerPath: `${ASSET_BASE}/worker.min.js`,
    corePath: `${ASSET_BASE}/core/tesseract-core-lstm.wasm.js`,
    langPath: `${ASSET_BASE}/lang`,
    logger: (message) => onProgress?.(message),
  });

  await worker.setParameters({
    tessedit_char_whitelist: '0123456789.,',
    tessedit_pageseg_mode: '6',
  });

  return {
    async recognize(file, { minValue } = {}) {
      const base = await loadCanvas(file);
      const found = new Map();

      for (const invert of [false, true]) {
        const canvas = enhanceCanvas(base, invert);
        const { data } = await worker.recognize(canvas);
        for (const candidate of parseOdometerCandidates(data.text, minValue, data.confidence ?? 0)) {
          const existing = found.get(candidate.value);
          if (!existing || candidate.confidence > existing.confidence) {
            found.set(candidate.value, candidate);
          }
        }

        const best = [...found.values()].sort(
          (a, b) =>
            b.score - a.score ||
            b.confidence - a.confidence ||
            b.digits - a.digits ||
            b.numeric - a.numeric,
        )[0];
        if (best && best.digits >= 4 && (!Number.isFinite(minValue) || best.numeric > minValue)) {
          break;
        }
      }

      return [...found.values()].sort(
        (a, b) =>
          b.score - a.score ||
          b.confidence - a.confidence ||
          b.digits - a.digits ||
          b.numeric - a.numeric,
      );
    },
    terminate() {
      return worker.terminate();
    },
  };
}
