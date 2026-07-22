import test from 'node:test';
import assert from 'node:assert/strict';
import {createImportBatchRecord,upsertImportBatchHistory,removeImportBatchRecord,filterImportBatchHistory,createBatchHistoryExport} from '../js/import-batch-history.js';

test('creates a normalized batch record',()=>{
  const record=createImportBatchRecord({manifest:{batchId:'FAA-001',bankId:'FAA',reviewStatus:'in-review',translationStatus:'draft',source:{title:'FAA ATP'}} ,createdAt:'2026-07-22T00:00:00.000Z'});
  assert.equal(record.id,'FAA-001');
  assert.equal(record.status,'in-review');
  assert.equal(record.translationStatus,'draft');
});

test('upserts and keeps newest record first',()=>{
  const first=createImportBatchRecord({manifest:{batchId:'A'},createdAt:'2026-07-21T00:00:00.000Z'});
  const second=createImportBatchRecord({manifest:{batchId:'B'},createdAt:'2026-07-22T00:00:00.000Z'});
  const history=upsertImportBatchHistory(upsertImportBatchHistory([],first),second);
  assert.deepEqual(history.map(item=>item.id),['B','A']);
});

test('filters by status and text',()=>{
  const history=[
    createImportBatchRecord({manifest:{batchId:'FAA-001',bankId:'FAA',reviewStatus:'approved',source:{title:'Airspace'}}}),
    createImportBatchRecord({manifest:{batchId:'ATPL-001',bankId:'ATPL',reviewStatus:'draft',source:{title:'Meteorology'}}})
  ];
  assert.equal(filterImportBatchHistory(history,{status:'approved'}).length,1);
  assert.equal(filterImportBatchHistory(history,{query:'meteorology'})[0].id,'ATPL-001');
});

test('removes and exports records',()=>{
  const record=createImportBatchRecord({manifest:{batchId:'FAA-001'}});
  assert.equal(removeImportBatchRecord([record],'FAA-001').length,0);
  const exported=createBatchHistoryExport(record);
  assert.equal(exported.type,'alp-import-batch-history-export');
  assert.equal(exported.batch.id,'FAA-001');
});
