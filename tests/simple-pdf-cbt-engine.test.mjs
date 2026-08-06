import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSimpleQuestionBank,detectPdfTextLanguage,normalizeSimpleReviewQuestion,simpleQuestionIssues,summarizeSimpleReview} from '../js/simple-pdf-cbt-engine.js';
import {validateFrozenQuestionBank} from '../js/question-bank-contract.js';

const parsedKo={
  id:'PDF-Q-001',sourceNumber:1,question:{ko:'다음 중 옳은 것은?',en:''},choices:[{ko:'첫 번째',en:''},{ko:'두 번째',en:''},{ko:'세 번째',en:''},{ko:'네 번째',en:''}],answer:1,explanation:{ko:'두 번째가 정답이다.',en:''},source:{page:3},review:{issues:[]}
};
const parsedEn={
  id:'PDF-Q-001',sourceNumber:1,question:{en:'Which statement is correct?',ko:''},choices:[{en:'First',ko:''},{en:'Second',ko:''},{en:'Third',ko:''},{en:'Fourth',ko:''}],answer:2,explanation:{en:'The third statement is correct.',ko:''},source:{page:7},review:{issues:[]}
};

test('detects Korean and English PDF text',()=>{
  assert.equal(detectPdfTextLanguage('문제 1. 다음 중 옳은 것은?').language,'ko');
  assert.equal(detectPdfTextLanguage('Question 1. Which statement is correct?').language,'en');
});

test('builds a Korean-only learner bank while preserving frozen compatibility',()=>{
  const question=normalizeSimpleReviewQuestion(parsedKo,0,{sourceLanguage:'ko'});
  assert.deepEqual(simpleQuestionIssues(question),[]);
  const bank=buildSimpleQuestionBank({title:'한국어 문제은행',sourceFile:'korean.pdf',sourceLanguage:'ko',questions:[question],createdAt:'2026-08-06T00:00:00.000Z'});
  assert.equal(bank.dataset.languageMode,'ko');
  assert.equal(bank.questions[0].content.ko.question,'다음 중 옳은 것은?');
  assert.equal(bank.questions[0].content.en.question,'다음 중 옳은 것은?');
  assert.equal(validateFrozenQuestionBank(bank).valid,true);
});

test('requires Korean translation before an English bank becomes active',()=>{
  const question=normalizeSimpleReviewQuestion(parsedEn,0,{sourceLanguage:'en'});
  assert.ok(simpleQuestionIssues(question).some(issue=>issue.includes('한글 문제 번역')));
  question.translated={question:'다음 중 옳은 것은?',choices:['첫 번째','두 번째','세 번째','네 번째'],explanation:'세 번째 문장이 정답이다.'};
  assert.deepEqual(simpleQuestionIssues(question),[]);
  const summary=summarizeSimpleReview([question]);
  assert.equal(summary.ready,1);
  const bank=buildSimpleQuestionBank({title:'English Bank',sourceFile:'english.pdf',sourceLanguage:'en',questions:[question],createdAt:'2026-08-06T00:00:00.000Z'});
  assert.equal(bank.dataset.languageMode,'bilingual');
  assert.equal(bank.questions[0].content.en.question,'Which statement is correct?');
  assert.equal(bank.questions[0].content.ko.question,'다음 중 옳은 것은?');
  assert.equal(validateFrozenQuestionBank(bank).valid,true);
});

test('allows missing source explanations and inserts learner-safe defaults',()=>{
  const question=normalizeSimpleReviewQuestion({...parsedKo,explanation:{ko:'',en:''}},0,{sourceLanguage:'ko'});
  assert.deepEqual(simpleQuestionIssues(question),[]);
  const bank=buildSimpleQuestionBank({title:'No Explanation',sourceLanguage:'ko',questions:[question]});
  assert.equal(bank.questions[0].content.ko.explanation,'해설이 제공되지 않았습니다.');
});
