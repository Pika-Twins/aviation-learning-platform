import test from 'node:test';
import assert from 'node:assert/strict';
import { selectExamQuestions } from '../js/exam-selection.js';

const questions = ['Q1','Q2','Q3','Q4'].map(id => ({ id }));

test('weak mode prioritizes low mastery and frequent wrong answers', () => {
  const selected = selectExamQuestions({
    questions,
    count: 2,
    mode: 'weak',
    learningRecords: [
      { questionId:'Q1', attempts:3, mastery:80, wrong:0 },
      { questionId:'Q2', attempts:4, mastery:20, wrong:3 },
      { questionId:'Q3', attempts:2, mastery:20, wrong:1 }
    ],
    random: () => 0.5
  });
  assert.deepEqual(selected.map(item => item.id), ['Q2','Q3']);
});

test('random mode respects requested count', () => {
  const selected = selectExamQuestions({ questions, count:3, mode:'random', random:() => 0 });
  assert.equal(selected.length, 3);
  assert.equal(new Set(selected.map(item => item.id)).size, 3);
});
