import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('legacy flashcard files remain readable for old backups',async()=>{
  const html=await read('flashcards.html');
  assert.match(html,/js\/flashcards\.js/);
  assert.match(html,/css\/flashcards\.css/);
});

test('simple Local Edition no longer exposes flashcards in its normal shell',async()=>{
  const shell=await read('js/local-edition-shell.js');
  assert.doesNotMatch(shell,/data-flashcards-link|ensureFlashcardLinks|href="flashcards\.html"/);
  assert.match(shell,/PDF에서 만든 개인 CBT 문제은행/);
});
