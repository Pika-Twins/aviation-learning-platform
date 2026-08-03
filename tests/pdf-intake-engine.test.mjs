import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPdfIntakeSession,parseQuestionBlocks,buildGoldenDraft,summarizeDrafts} from '../js/pdf-intake-engine.js';

test('buildPdfIntakeSession normalizes page range',()=>{
  const session=buildPdfIntakeSession({fileName:'atpl.pdf',pageStart:5,pageEnd:3});
  assert.equal(session.source.pageStart,5);
  assert.equal(session.source.pageEnd,5);
});

test('parseQuestionBlocks extracts choices and answer',()=>{
  const drafts=parseQuestionBlocks('Question: Select the correct answer.\nA. Alpha\nB. Bravo\nC. Charlie\nAnswer: B\nExplanation: Because Bravo.');
  assert.equal(drafts.length,1);
  assert.equal(drafts[0].choices.length,3);
  assert.equal(drafts[0].answerIndex,1);
  assert.deepEqual(drafts[0].issues,[]);
});

test('parser flags unresolved drafts',()=>{
  const drafts=parseQuestionBlocks('Question: Incomplete item');
  assert.ok(drafts[0].issues.includes('choices-incomplete'));
  assert.ok(drafts[0].issues.includes('answer-unresolved'));
  assert.deepEqual(summarizeDrafts(drafts),{total:1,ready:0,review:1});
});

test('buildGoldenDraft preserves source evidence',()=>{
  const session=buildPdfIntakeSession({fileName:'source.pdf',pageStart:2,pageEnd:4,title:'Source'});
  const drafts=parseQuestionBlocks('Q: Test?\nA. Yes\nB. No\nAnswer: A');
  const payload=buildGoldenDraft(session,drafts);
  assert.equal(payload.questions[0].source.fileName,'source.pdf');
  assert.deepEqual(payload.questions[0].source.pageRange,[2,4]);
});
