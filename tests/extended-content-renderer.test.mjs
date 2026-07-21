import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExtendedDetailsHtml, findQuestionByRenderedText } from '../js/extended-content-renderer.js';

const question = {
  id: 'FAA-ATP-SU6-001',
  content: {
    en: { question: 'What is the base of Class A airspace?', choices: ['A', 'B', 'FL 180'] },
    ko: { question: 'Class A 공역의 하한은 무엇인가?', choices: ['A', 'B', 'FL 180'] }
  },
  pedagogy: {
    easyExplanation: { en: 'Class A begins at FL 180.', ko: 'Class A는 FL 180부터 시작한다.' },
    wrongChoiceExplanations: { en: ['Wrong A', 'Wrong B', 'Correct'], ko: ['A 오답', 'B 오답', '정답'] }
  },
  terminology: ['FL', 'MSL'],
  source: { reference: 'AIM 3-2-2', publisher: 'Gleim' }
};

test('matches rendered Korean and numbered review headings', () => {
  assert.equal(findQuestionByRenderedText([question], 'Class A 공역의 하한은 무엇인가?')?.id, question.id);
  assert.equal(findQuestionByRenderedText([question], '1. Class A 공역의 하한은 무엇인가?')?.id, question.id);
});

test('renders easy explanation, choice explanations, terminology, and source', () => {
  const html = buildExtendedDetailsHtml(question, 'ko');
  assert.match(html, /쉬운 설명/);
  assert.match(html, /A 오답/);
  assert.match(html, /glossary\.html\?term=FL/);
  assert.match(html, /AIM 3-2-2/);
});

test('escapes authored content', () => {
  const html = buildExtendedDetailsHtml({
    ...question,
    pedagogy: { ...question.pedagogy, easyExplanation: { ko: '<img src=x onerror=alert(1)>' } }
  }, 'ko');
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
});
