import test from 'node:test';
import assert from 'node:assert/strict';
import {createParsedDraftBatch,parsePdfQuestionText,summarizeParsedQuestions} from '../js/pdf-question-parser.js';

const sample=`--- Page 12 ---
Q1. What is the base of Class A airspace?
A. 12,000 feet AGL.
B. 14,500 feet MSL.
C. FL 180.
Answer: C
Explanation: Class A begins at FL 180.

Question 2) Which equipment is required in Class C airspace?
A) Two-way radio only.
B) Two-way radio and transponder.
C) DME only.
Correct Answer: B
Rationale: A radio and Mode C transponder are required.`;

test('parses numbered questions, choices, answers, explanations, and pages',()=>{
  const questions=parsePdfQuestionText(sample,{bankId:'FAA-ATP',idPrefix:'SU6'});
  assert.equal(questions.length,2);
  assert.equal(questions[0].id,'FAA-ATP-SU6-001');
  assert.equal(questions[0].answer,2);
  assert.equal(questions[0].source.page,12);
  assert.equal(questions[1].answer,1);
  assert.match(questions[1].explanation.en,/Mode C transponder/);
});

test('preserves multiline question and choice continuations',()=>{
  const questions=parsePdfQuestionText(`Q7. Which statement about\nClass D airspace is correct?\nA. Communication must be established\nbefore entry.\nB. No radio is required.\nAnswer: A`,{bankId:'FAA'});
  assert.equal(questions[0].question.en,'Which statement about Class D airspace is correct?');
  assert.equal(questions[0].choices[0].en,'Communication must be established before entry.');
});

test('flags unresolved answer and page evidence',()=>{
  const [question]=parsePdfQuestionText(`Q3. Select the correct statement.\nA. First.\nB. Second.`);
  assert.deepEqual(question.review.issues.sort(),['answer-unresolved','choices-incomplete','explanation-missing','page-unresolved']);
  assert.equal(question.status,'review');
});

test('distinguishes bare numbered questions from numbered choices',()=>{
  const questions=parsePdfQuestionText(`1. Select the correct altitude.
1) FL 100.
2) FL 180.
Answer: 2

2. Select the correct speed.
1) 200 knots.
2) 250 knots.
Answer: 1`,{bankId:'FAA'});
  assert.equal(questions.length,2);
  assert.equal(questions[0].question.en,'Select the correct altitude.');
  assert.equal(questions[0].choices.length,2);
  assert.equal(questions[0].answer,1);
});

test('parses Korean question, circled choices, answer, and explanation markers',()=>{
  const [question]=parsePdfQuestionText(`--- 페이지 4 ---\n문제 1. 다음 중 옳은 것은?\n① 첫 번째 보기\n② 두 번째 보기\n③ 세 번째 보기\n④ 네 번째 보기\n정답: 3\n해설: 세 번째가 정답이다.`,{bankId:'KOR',sourceLanguage:'ko'});
  assert.equal(question.question.ko,'다음 중 옳은 것은?');
  assert.equal(question.choices.length,4);
  assert.equal(question.answer,2);
  assert.equal(question.source.page,4);
  assert.match(question.explanation.ko,/세 번째/);
});

test('summarizes and packages parsed drafts against intake evidence',()=>{
  const questions=parsePdfQuestionText(sample,{bankId:'FAA-ATP'});
  const summary=summarizeParsedQuestions(questions);
  assert.deepEqual(summary,{total:2,ready:2,review:0,unresolvedAnswers:0,unresolvedPages:0});
  const intake={intakeId:'PDF-SU6-20260803',target:{bankId:'FAA-ATP'},source:{fileName:'SU6.pdf'}};
  const batch=createParsedDraftBatch(intake,questions,{createdAt:'2026-08-03T09:00:00.000Z'});
  assert.equal(batch.batch.id,'PDF-SU6-20260803-PARSED-DRAFT');
  assert.equal(batch.batch.extraction.ocrApplied,false);
  assert.equal(batch.questions[0].source.intakeId,intake.intakeId);
});
