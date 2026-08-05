import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TerminologyEngine, linkTerms } from '../js/terminology-engine.js';

const data = JSON.parse(fs.readFileSync(new URL('../data/terminology.json', import.meta.url), 'utf8'));

test('terminology dataset validates', () => {
  const engine = new TerminologyEngine(data);
  assert.deepEqual(engine.validate(), []);
  assert.ok(engine.get('AGL'));
});

test('search finds English, Korean, abbreviation and aliases', () => {
  const engine = new TerminologyEngine(data);
  assert.equal(engine.search('Above Ground Level')[0].id, 'AGL');
  assert.equal(engine.search('지상고')[0].id, 'AGL');
  assert.equal(engine.search('군훈련공역')[0].id, 'MOA');
  assert.equal(engine.search('instrument flight')[0].id, 'IFR');
});

test('category and status filters work', () => {
  const engine = new TerminologyEngine(data);
  assert.ok(engine.search('', { category: 'altitude' }).every(term => term.category === 'altitude'));
  assert.ok(engine.search('', { status: 'reviewed' }).every(term => term.review.status === 'reviewed'));
});

test('links and returns terms found in question text', () => {
  const engine = new TerminologyEngine(data);
  const source='Class A begins at FL 180 MSL and is controlled by ATC.';
  const linked = linkTerms(source, engine);
  assert.ok(linked.includes('FL'));
  assert.ok(linked.includes('MSL'));
  assert.ok(linked.includes('ATC'));
  const detected=engine.detectTerms(source);
  assert.ok(detected.some(term=>term.id==='FL'));
  assert.ok(detected.some(term=>term.id==='MSL'));
  assert.ok(detected.some(term=>term.id==='ATC'));
});
