const VALID_TRANSLATION = new Set(['not-started','draft','reviewed']);
const VALID_REVIEW = new Set(['draft','in-review','approved','changes-requested']);
const text = value => String(value ?? '').trim();

export function normalizeImportManifest(value = {}) {
  const source = value.source || {};
  const pageRange = value.pageRange || {};
  return {
    manifestVersion: text(value.manifestVersion) || '1.0.0',
    batchId: text(value.batchId),
    bankId: text(value.bankId),
    source: {
      title: text(source.title),
      publisher: text(source.publisher),
      edition: text(source.edition),
      fileName: text(source.fileName),
      checksum: text(source.checksum)
    },
    pageRange: {
      start: Number(pageRange.start) || null,
      end: Number(pageRange.end) || null
    },
    translationStatus: VALID_TRANSLATION.has(value.translationStatus) ? value.translationStatus : 'not-started',
    reviewStatus: VALID_REVIEW.has(value.reviewStatus) ? value.reviewStatus : 'draft',
    importedAt: text(value.importedAt) || new Date().toISOString(),
    notes: Array.isArray(value.notes) ? value.notes.map(text).filter(Boolean) : []
  };
}

export function validateImportManifest(value = {}) {
  const manifest = normalizeImportManifest(value);
  const errors = [];
  const warnings = [];
  if (!manifest.batchId) errors.push('batchId가 필요합니다.');
  if (!manifest.bankId) errors.push('bankId가 필요합니다.');
  if (!manifest.source.title) errors.push('원본 자료 제목이 필요합니다.');
  if (!manifest.source.fileName) warnings.push('원본 파일명이 없습니다.');
  if (!manifest.source.publisher) warnings.push('출판사 정보가 없습니다.');
  if (manifest.pageRange.start !== null && manifest.pageRange.end !== null && manifest.pageRange.start > manifest.pageRange.end) errors.push('페이지 범위가 올바르지 않습니다.');
  return { manifest, errors, warnings, valid: errors.length === 0 };
}

export function attachManifestToImportReport(report = {}, manifestInput = {}) {
  const validation = validateImportManifest(manifestInput);
  return {
    ...report,
    importManifest: validation.manifest,
    manifestValidation: {
      valid: validation.valid,
      errors: validation.errors,
      warnings: validation.warnings
    }
  };
}
