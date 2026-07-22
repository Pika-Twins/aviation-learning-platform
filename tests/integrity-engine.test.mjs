import test from 'node:test';
import assert from 'node:assert/strict';
import { findDuplicates, validateResourceLinks, extractInternalPaths, extractServiceWorkerPaths } from '../js/integrity-engine.js';

test('findDuplicates returns stable unique duplicate IDs',()=>{
  assert.deepEqual(findDuplicates([{id:'B'},{id:'A'},{id:'B'},{id:'B'},{id:'A'}]),['A','B']);
});

test('resource link validation finds missing and orphan relationships',()=>{
  const report=validateResourceLinks({
    bank:{questions:[{id:'Q1'},{id:'Q2'}]},
    mediaRegistry:{assets:[{id:'M1',usage:{questionIds:['Q1','Q9'],conceptIds:['C1']}},{id:'M2',usage:{questionIds:[],conceptIds:[]}}]},
    conceptDocuments:[{id:'ROOT',subconcepts:[{id:'C1',questions:['Q1','Q8']}],media:['M1','M9']}]
  });
  const types=new Set(report.issues.map(issue=>issue.type));
  assert.equal(report.valid,false);
  assert.ok(types.has('media-missing-question'));
  assert.ok(types.has('concept-missing-question'));
  assert.ok(types.has('concept-missing-media'));
  assert.ok(types.has('orphan-media'));
  assert.ok(types.has('orphan-question'));
});

test('internal path extractors ignore external and fragment links',()=>{
  assert.deepEqual(extractInternalPaths('<a href="index.html?x=1#top"></a><img src="./a.png"><a href="https://example.com"></a><a href="#main"></a>'),['index.html','a.png']);
  assert.deepEqual(extractServiceWorkerPaths("['./index.html', './js/app.js', './index.html']"),['index.html','js/app.js']);
});
