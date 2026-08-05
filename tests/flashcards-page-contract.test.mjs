import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('flashcard page exposes setup reveal rating and resume controls',async()=>{
  const html=await read('flashcards.html');
  for(const id of ['contentSource','flashcardSubject','flashcardChapter','flashcardMode','flashcardCount','flashcardLanguage','startFlashcards','resumeFlashcards','revealFlashcard','ratingActions','flashcardSummary'])assert.match(html,new RegExp(`id="${id}"`));
  assert.match(html,/js\/flashcards\.js/);
  assert.match(html,/css\/flashcards\.css/);
});

test('Local Edition exposes and warms flashcard assets without a separate storage schema',async()=>{
  const shell=await read('js/local-edition-shell.js');
  const ui=await read('js/flashcards.js');
  for(const path of ['flashcards.html','css/flashcards.css','js/flashcards.js','js/flashcard-engine.js'])assert.match(shell,new RegExp(path.replaceAll('.','\\.')));
  assert.match(shell,/data-flashcards-link/);
  assert.match(ui,/readPlatformLearningState/);
  assert.match(ui,/writePlatformLearningState/);
  assert.doesNotMatch(ui,/localStorage\.setItem\(['"]alp\.flashcards/);
});
