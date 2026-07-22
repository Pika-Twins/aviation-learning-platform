import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeImportManifest, validateImportManifest, attachManifestToImportReport } from '../js/import-manifest.js';

test('normalizes an FAA import manifest', () => {
  const manifest = normalizeImportManifest({
    batchId: 'FAA-ATP-SU6-B01',
    bankId: 'FAA-ATP',
    source: { title: 'ATP Review', fileName: 'ATPL Qmark.pdf' },
    pageRange: { start: 10, end: 20 },
    translationStatus: 'draft',
    reviewStatus: 'in-review'
  });
  assert.equal(manifest.batchId, 'FAA-ATP-SU6-B01');
  assert.equal(manifest.pageRange.start, 10);
  assert.equal(manifest.translationStatus, 'draft');
});

test('rejects missing required manifest fields and invalid page range', () => {
  const result = validateImportManifest({ pageRange: { start: 20, end: 10 } });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('batchId')));
  assert.ok(result.errors.some(error => error.includes('페이지 범위')));
});

test('attaches manifest validation to an import report', () => {
  const report = attachManifestToImportReport({ total: 2 }, {
    batchId: 'FAA-B01', bankId: 'FAA', source: { title: 'FAA source' }
  });
  assert.equal(report.importManifest.batchId, 'FAA-B01');
  assert.equal(report.manifestValidation.valid, true);
  assert.ok(report.manifestValidation.warnings.length >= 1);
});
