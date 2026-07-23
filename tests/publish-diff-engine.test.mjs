import test from 'node:test';
import assert from 'node:assert/strict';
import {compareDatasets,generateReleaseNotes,releaseNotesMarkdown} from '../js/publish-diff-engine.js';

const q=(id,question,status='active')=>({id,status,content:{en:{question,choices:['A','B','C'],explanation:'E'}},answer:{correctChoice:0}});

test('classifies added modified removed and unchanged questions',()=>{
  const previous={questions:[q('Q1','One'),q('Q2','Two'),q('Q4','Four')]};
  const next={questions:[q('Q1','One'),q('Q2','Two revised'),q('Q3','Three')]};
  const diff=compareDatasets(previous,next);
  assert.deepEqual(diff.added,['Q3']);
  assert.deepEqual(diff.modified,['Q2']);
  assert.deepEqual(diff.removed,['Q4']);
  assert.deepEqual(diff.unchanged,['Q1']);
  assert.equal(diff.summary.changed,3);
});

test('generates structured and markdown release notes',()=>{
  const diff=compareDatasets({questions:[]},{questions:[q('Q1','One')]});
  const notes=generateReleaseNotes({title:'FAA Dataset',version:'1.1.0',batchId:'B-01',publisher:'QA',note:'Airspace update',publishedAt:'2026-07-23T00:00:00Z',diff});
  assert.equal(notes.summary.added,1);
  assert.deepEqual(notes.changes.added,['Q1']);
  const markdown=releaseNotesMarkdown(notes);
  assert.match(markdown,/FAA Dataset/);
  assert.match(markdown,/Version: 1.1.0/);
  assert.match(markdown,/- Q1/);
});
