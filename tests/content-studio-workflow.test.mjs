import test from 'node:test';
import assert from 'node:assert/strict';
import {compareStudioQuestions,normalizeStudioMedia,buildStudioMediaOptions,resolveStudioFieldTarget} from '../js/content-studio-workflow.js';

test('compares nested studio question fields deterministically',()=>{
  const original={content:{en:{question:'A',choices:['1','2','3']}},media:['m1'],terminology:['VFR']};
  const draft={content:{en:{question:'B',choices:['1','2','3']}},media:['m1','m2'],terminology:['VFR']};
  const result=compareStudioQuestions(original,draft);
  assert.equal(result.count,2);
  assert.deepEqual(result.changes.map(item=>item.path),['content.en.question','media']);
});

test('normalizes media references and removes duplicates',()=>{
  assert.deepEqual(normalizeStudioMedia(['m1',{id:'m2'},'m1',null]),['m1','m2']);
});

test('prioritizes recommended and selected media',()=>{
  const assets=[
    {id:'m2',title:{ko:'둘'},usage:{questionIds:['Q1']}},
    {id:'m1',title:{ko:'하나'},usage:{questionIds:[]}}
  ];
  const rows=buildStudioMediaOptions(assets,{id:'Q1',media:['m1']});
  assert.equal(rows[0].id,'m2');
  assert.equal(rows[0].recommended,true);
  assert.equal(rows[1].selected,true);
});

test('resolves deep-link fields to focusable controls',()=>{
  assert.equal(resolveStudioFieldTarget('source.reference'),'[data-path="source.reference"]');
  assert.equal(resolveStudioFieldTarget('media'),'#mediaSearch');
});
