import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const runbookUrl=new URL('../docs/RC1_RELEASE_RUNBOOK.md',import.meta.url);

async function loadRunbook(){return readFile(runbookUrl,'utf8');}

test('RC1 release runbook includes mandatory validation commands',async()=>{
  const text=await loadRunbook();
  for(const command of ['npm run check','npm run check:release']){
    assert.match(text,new RegExp(command.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  }
});

test('RC1 release runbook covers required acceptance areas',async()=>{
  const text=await loadRunbook();
  for(const heading of ['Browser Acceptance','Learner Flow','Operator Flow','PWA and Offline Check','Release Evidence','Freeze Decision']){
    assert.ok(text.includes(`## ${heading}`),`missing section: ${heading}`);
  }
});

test('RC1 release runbook defines explicit release decisions',async()=>{
  const text=await loadRunbook();
  for(const decision of ['GO','GO WITH WARNINGS','NO-GO'])assert.ok(text.includes(decision));
  assert.match(text,/Do not tag or publish the release when the decision is \*\*NO-GO\*\*/);
});
