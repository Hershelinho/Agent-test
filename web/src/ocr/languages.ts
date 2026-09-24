/** Kept separate from ocr.ts so the UI can list languages without pulling tesseract.js into the main bundle. */
export const OCR_LANGUAGES: Array<{ label: string; code: string }> = [
  { label: 'Deutsch', code: 'deu' },
  { label: 'Englisch', code: 'eng' },
  { label: 'Französisch', code: 'fra' },
  { label: 'Spanisch', code: 'spa' },
  { label: 'Italienisch', code: 'ita' },
]
