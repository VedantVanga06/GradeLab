import { ParsedResultDocument, parseResultText, parseSpreadsheetRows } from './resultParser';
import { GradingPolicy } from './types';

export interface ExtractionProgress {
  stage: string;
  pct: number;
}

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB safety limit

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException('Import cancelled by user.', 'AbortError');
  }
}

/**
 * Browser-local Universal Result Extractor.
 * ALL heavy parsing libraries (pdfjs-dist, tesseract.js, xlsx, mammoth) are
 * strictly lazy-loaded via dynamic import() only when the user drops a file.
 * Initial app bundle impact: 0 kB.
 */
export async function extractFromFile(
  file: File,
  policy: GradingPolicy,
  onProgress?: (p: ExtractionProgress) => void,
  signal?: AbortSignal
): Promise<ParsedResultDocument> {
  if (!file) {
    throw new Error('No file selected.');
  }
  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty.`);
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 25 MB browser processing limit.`);
  }

  const nameLower = file.name.toLowerCase();
  const ext = nameLower.split('.').pop() ?? '';
  const mime = (file.type || '').toLowerCase();

  throwIfAborted(signal);
  onProgress?.({ stage: 'Preparing document locally…', pct: 10 });

  // 1. Plain text / TSV
  if (ext === 'txt' || ext === 'tsv' || mime === 'text/plain') {
    const text = await file.text();
    throwIfAborted(signal);
    onProgress?.({ stage: 'Parsing result text…', pct: 85 });
    return parseResultText(text, file.name, 'text', policy);
  }

  // 2. Spreadsheets (XLSX / XLS / CSV) — lazy-load SheetJS
  if (ext === 'csv' || ext === 'xlsx' || ext === 'xls' || mime.includes('spreadsheet') || mime === 'text/csv') {
    onProgress?.({ stage: 'Loading spreadsheet reader…', pct: 25 });
    const XLSX = await import('xlsx');
    throwIfAborted(signal);
    onProgress?.({ stage: 'Reading rows…', pct: 55 });
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error(`"${file.name}" does not contain any readable sheets.`);
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    throwIfAborted(signal);
    onProgress?.({ stage: 'Extracting subjects & grades…', pct: 90 });
    return parseSpreadsheetRows(rows, file.name, policy);
  }

  // 3. DOCX documents — lazy-load Mammoth browser bundle
  if (ext === 'docx' || mime.includes('wordprocessingml')) {
    onProgress?.({ stage: 'Loading Word document reader…', pct: 25 });
    const mammothMod = await import('mammoth/mammoth.browser');
    const mammoth = mammothMod.default ?? mammothMod;
    throwIfAborted(signal);
    onProgress?.({ stage: 'Extracting text from DOCX…', pct: 60 });
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    throwIfAborted(signal);
    onProgress?.({ stage: 'Analyzing extracted text…', pct: 90 });
    return parseResultText(result.value ?? '', file.name, 'docx', policy);
  }

  // 4. PDF documents — lazy-load PDF.js, with automatic OCR fallback for scanned PDFs
  if (ext === 'pdf' || mime === 'application/pdf') {
    onProgress?.({ stage: 'Loading PDF reader…', pct: 18 });
    const pdfjs = await import('pdfjs-dist');
    const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

    throwIfAborted(signal);
    const data = new Uint8Array(await file.arrayBuffer());
    const pdf = await pdfjs.getDocument({ data }).promise;
    const pageCount = Math.min(pdf.numPages, 10);
    const collectedPages: string[] = [];

    for (let i = 1; i <= pageCount; i++) {
      throwIfAborted(signal);
      onProgress?.({
        stage: `Reading PDF page ${i} of ${pageCount}…`,
        pct: 22 + Math.round((i / pageCount) * 35),
      });
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      // Group items by rounded Y coordinate to preserve marksheet table lines
      const byY = new Map<number, { x: number; text: string }[]>();
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const y = Math.round(item.transform[5] / 4) * 4;
        const x = item.transform[4];
        const row = byY.get(y) ?? [];
        row.push({ x, text: item.str.trim() });
        byY.set(y, row);
      }
      const orderedLines = [...byY.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(([, items]) =>
          items
            .sort((a, b) => a.x - b.x)
            .map((it) => it.text)
            .join(' ')
        );
      collectedPages.push(orderedLines.join('\n'));
    }

    let fullText = collectedPages.join('\n\n').trim();

    // Scanned PDF detection: if very little text extracted, fall back to browser-local OCR
    if (fullText.replace(/\s+/g, '').length < 40) {
      onProgress?.({ stage: 'Scanned PDF detected — starting local OCR…', pct: 60 });
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng');
      try {
        const ocrTexts: string[] = [];
        for (let i = 1; i <= Math.min(pageCount, 4); i++) {
          throwIfAborted(signal);
          onProgress?.({
            stage: `OCR scanning page ${i} of ${Math.min(pageCount, 4)}…`,
            pct: 62 + Math.round((i / Math.min(pageCount, 4)) * 32),
          });
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 1.8 });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          const { data: ocr } = await worker.recognize(canvas);
          ocrTexts.push(ocr.text);
        }
        fullText = ocrTexts.join('\n\n').trim();
      } finally {
        await worker.terminate();
      }
    }

    onProgress?.({ stage: 'Verifying extracted results…', pct: 95 });
    const parsed = parseResultText(fullText, file.name, 'pdf', policy);
    if (pdf.numPages > 10) {
      parsed.warnings.push(`Processed first 10 of ${pdf.numPages} pages.`);
    }
    return parsed;
  }

  // 5. Images & screenshots (JPG, JPEG, PNG, WebP) — lazy-load Tesseract.js OCR
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext) || mime.startsWith('image/')) {
    onProgress?.({ stage: 'Loading local OCR engine…', pct: 20 });
    const { createWorker } = await import('tesseract.js');
    throwIfAborted(signal);
    const worker = await createWorker('eng', 1, {
      logger: (m) => {
        if (m.status === 'recognizing text' && typeof m.progress === 'number') {
          onProgress?.({
            stage: `Reading image text (${Math.round(m.progress * 100)}%)…`,
            pct: 30 + Math.round(m.progress * 60),
          });
        }
      },
    });
    try {
      const { data } = await worker.recognize(file);
      throwIfAborted(signal);
      onProgress?.({ stage: 'Verifying extracted results…', pct: 95 });
      const parsed = parseResultText(data.text ?? '', file.name, 'image', policy);
      if (data.confidence < 65) {
        parsed.warnings.push(
          `Image OCR confidence was low (${Math.round(data.confidence)}%). Please review every extracted credit and grade carefully.`
        );
      }
      return parsed;
    } finally {
      await worker.terminate();
    }
  }

  throw new Error(
    `Unsupported file format (".${ext || 'unknown'}"). Upload a PDF, JPG/PNG/WebP image, XLSX/CSV spreadsheet, DOCX, or TXT file — or paste your result text directly.`
  );
}
