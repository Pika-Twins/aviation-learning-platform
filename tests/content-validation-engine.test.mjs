import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectQuestion, inspectMedia, buildContentValidationReport, filterValidationRows } from '../js/content-validation-engine.js';

const completeQuestion={id:'Q1',subjectId:'LAW',chapterId:'AIR',learningObjective:'Identify airspace',content:{ko:{question:'질문',choices:['1','2','3','4'],explanation:'해설'},en:{question:'Question',choices:['1','2','3','4'],explanation:'Explanation'}},answer:{correctChoice:0},tags:['airspace']};
const completeMedia={id:'fig-1',status:'ready',title:{en:'Figure',ko:'그림'},source:{publisher:'FAA'},delivery:{path:'assets/fig.png',alt:{en:'Alt',ko:'대체'}},usage:{questionIds:['Q1'],conceptIds:['C1']}};

test('complete question and media receive full scores',()=>{assert.equal(inspectQuestion(completeQuestion).score,100);assert.equal(inspectMedia(completeMedia).score,100);});
test('report summarizes readiness and approval',()=>{const report=buildContentValidationReport({questions:[completeQuestion],reviewStore:{Q1:{state:'approved'}},mediaAssets:[completeMedia]});assert.equal(report.summary.questionReadiness,100);assert.equal(report.summary.approvalRate,100);assert.equal(report.summary.mediaReadiness,100);});
test('filters missing field issues',()=>{const rows=[inspectQuestion({...completeQuestion,learningObjective:''}),inspectQuestion(completeQuestion)];assert.equal(filterValidationRows(rows,{issue:'learningObjective'}).length,1);assert.equal(filterValidationRows(rows,{issue:'ready'}).length,1);});