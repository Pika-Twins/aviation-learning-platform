import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('Local Edition mounts the flashcard analytics workspace',async()=>{
  const shell=await read('js/local-edition-shell.js');
  assert.match(shell,/mountFlashcardAnalytics/);
  for(const path of ['css/flashcard-analytics.css','js/platform-flashcard-analytics.js','js/platform-flashcard-analytics-ui.js'])assert.match(shell,new RegExp(path.replaceAll('.','\\.')));
});

test('analytics UI exposes range trend difficult-card and chapter controls',async()=>{
  const ui=await read('js/platform-flashcard-analytics-ui.js');
  for(const id of ['flashcardAnalyticsPanel','flashcardAnalyticsWindow','flashcardAnalyticsKpis','flashcardTrendChart','flashcardDifficultCards','flashcardChapterAnalytics'])assert.match(ui,new RegExp(id));
  assert.match(ui,/flashcards\.html\?mode=priority/);
  assert.match(ui,/loadQuestionBank/);
});

test('flashcard analytics reuses existing learning sessions without a new storage key',async()=>{
  const engine=await read('js/platform-flashcard-analytics.js'),ui=await read('js/platform-flashcard-analytics-ui.js');
  assert.match(engine,/state\.sessions/);
  assert.match(ui,/readPlatformLearningState/);
  assert.doesNotMatch(`${engine}\n${ui}`,/localStorage\.setItem|alp\.flashcard-analytics|alp\.analytics/);
});

for(const relative of ['../js/platform-flashcard-analytics.js','../js/platform-flashcard-analytics-ui.js','../js/local-edition-shell.js'])test(`syntax checks ${relative}`,()=>{execFileSync(process.execPath,['--check',fileURLToPath(new URL(relative,import.meta.url))],{stdio:'pipe'});});
