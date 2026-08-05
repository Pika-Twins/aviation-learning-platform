import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

for(const relative of ['../js/flashcard-engine.js','../js/flashcards.js']){
  test(`syntax checks ${relative}`,()=>{execFileSync(process.execPath,['--check',fileURLToPath(new URL(relative,import.meta.url))],{stdio:'pipe'});});
}
