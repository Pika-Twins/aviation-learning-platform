import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { validateImportContract } from '../js/import-contract.js';
import { stageImport, mergeStagedQuestions } from '../js/import-preview-engine.js';
import { bulkTransitionReview } from '../js/review-workflow-engine.js';
import { approveImportBatch, appendDatasetSnapshot } from '../js/batch-approval-engine.js';
import { markBatchPublished, createPublicationSnapshot } from '../js/publish-manager-engine.js';
import { validateNextDatasetVersion, rollbackDataset } from '../js/dataset-lifecycle-engine.js';
import { compareDatasets, generateReleaseNotes } from '../js/publish-diff-engine.js';

const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/faa-golden-rehearsal.json',import.meta.url),'utf8'));
const batchId=fixture.metadata.batchId;

function initialBank(){
  return {
    dataset:{version:'0.9.0',updatedAt:'2026-07-01'},
    subjects:[{id:'FAA-AIRSPACE',name:'FAA Airspace'}],
    chapters:[{id:'FAA-AIRSPACE-CLASSES',subjectId:'FAA-AIRSPACE',name:'Airspace Classes'}],
    questions:[]
  };
}

test('FAA golden dataset rehearsal completes import, review, approval, publication, and rollback',()=>{
  const contract=validateImportContract(fixture);
  assert.equal(contract.valid,true);
  assert.equal(contract.normalized.questions.length,2);

  const original=initialBank();
  const staged=stageImport(original,contract.normalized.questions);
  assert.deepEqual(staged.map(row=>row.classification),['new','new']);

  const merged=mergeStagedQuestions(original,staged,{status:'draft',now:'2026-07-23',batchId});
  assert.equal(merged.added,2);
  assert.ok(merged.bank.questions.every(question=>question.source.importBatchId===batchId));

  const ids=merged.addedIds;
  const reviewStore=bulkTransitionReview({},ids,'approved',{reviewer:'Golden QA',note:'Rehearsal approved',at:'2026-07-23T01:00:00.000Z'});
  const history=[{id:batchId,status:'in-review',manifest:{batchId,bankId:'FAA-ATP',source:{title:fixture.source.title}}}];
  const approval=approveImportBatch({bank:merged.bank,history,reviewStore,batchId,approver:'Golden QA',note:'Ready for publication',approvedAt:'2026-07-23T02:00:00.000Z'});
  assert.equal(approval.qa.eligible,true);
  assert.equal(approval.approval.activated,2);
  assert.ok(approval.bank.questions.every(question=>question.status==='active'));

  const approvalSnapshots=appendDatasetSnapshot([],approval.snapshot,{limit:20});
  assert.equal(approvalSnapshots.length,1);
  assert.equal(approvalSnapshots[0].bank.questions.length,2);

  const versionCheck=validateNextDatasetVersion('1.0.0',{currentVersion:approval.bank.dataset.version,history:[]});
  assert.equal(versionCheck.valid,true);

  const publicationSnapshot=createPublicationSnapshot(approval.bank,{batchId,datasetVersion:'1.0.0',createdAt:'2026-07-23T03:00:00.000Z'});
  const published=markBatchPublished(approval.history,batchId,{version:'1.0.0',publisher:'Release Manager',note:'Golden rehearsal',publishedAt:'2026-07-23T03:00:00.000Z'});
  const publishedBank={...approval.bank,dataset:{...approval.bank.dataset,version:'1.0.0',lastPublishedBatchId:batchId}};
  assert.equal(published.batch.status,'published');
  assert.equal(published.batch.publishedVersion,'1.0.0');

  const diff=compareDatasets(initialBank(),publishedBank);
  assert.equal(diff.summary.added,2);
  assert.equal(diff.summary.modified,0);
  const notes=generateReleaseNotes({title:fixture.source.title,version:'1.0.0',batchId,publisher:'Release Manager',diff});
  assert.equal(notes.summary.added,2);
  assert.deepEqual(notes.changes.added,ids.slice().sort());

  const rollback=rollbackDataset({currentBank:publishedBank,snapshot:publicationSnapshot,actor:'Release Manager',note:'Verification rollback',rolledBackAt:'2026-07-23T04:00:00.000Z'});
  assert.equal(rollback.bank.questions.length,2);
  assert.equal(rollback.bank.dataset.version,'0.9.0');
  assert.equal(rollback.event.fromVersion,'1.0.0');
  assert.equal(rollback.event.toVersion,'0.9.0');
});
