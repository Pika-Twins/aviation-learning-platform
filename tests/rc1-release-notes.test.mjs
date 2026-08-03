import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const notesUrl=new URL('../docs/RC1_RELEASE_NOTES.md',import.meta.url);
async function loadNotes(){return readFile(notesUrl,'utf8');}

test('RC1 release notes identify package and release versions',async()=>{
  const text=await loadNotes();
  assert.match(text,/0\.42\.0-rc\.2/);
  assert.match(text,/v1\.0\.0-rc\.7/);
});

test('RC1 release notes cover learner, operator, quality, scope, and limitations',async()=>{
  const text=await loadNotes();
  for(const heading of ['Learner Experience','Content Operations','Quality and Release Controls','Current Content Scope','Known Limitations','Acceptance','Handoff']){
    assert.ok(text.includes(`## ${heading}`),`missing section: ${heading}`);
  }
});

test('RC1 release notes state incomplete SU6 content and explicit release decisions',async()=>{
  const text=await loadNotes();
  assert.match(text,/20 of 104/);
  assert.match(text,/Remaining SU6 questions: 84/);
  for(const decision of ['GO','GO WITH WARNINGS','NO-GO'])assert.ok(text.includes(decision));
});
