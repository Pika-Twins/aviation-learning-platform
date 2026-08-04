import test from 'node:test';
import assert from 'node:assert/strict';
import {applyFigureTextDraft,assessFigureTextDraft,buildFigureTextDraft,buildFigureTextDraftEvidence} from '../js/figure-text-draft-engine.js';

test('uses an English Figure caption without inventing a Korean translation',()=>{
  const draft=buildFigureTextDraft({type:'figure',sourcePage:12,figureNumber:127,layoutAssist:{captionLink:{selectedLink:{figureNumber:127,captionText:'Figure 127. Class B airspace dimensions'}}}});
  assert.equal(draft.suggestions.titleEn,'Class B airspace dimensions');
  assert.equal(draft.suggestions.titleKo,'그림 127');
  assert.match(draft.suggestions.altEn,/Class B airspace dimensions/);
  assert.match(draft.suggestions.altKo,/그림 127/);
  assert.ok(draft.confidence>=70);
});

test('describes chart type, axes, and units from chart Evidence',()=>{
  const draft=buildFigureTextDraft({type:'chart',sourcePage:8,figureNumber:42,layoutAssist:{chartAssist:{selectedTarget:{kind:'chart',finalType:'bar',xAxis:{x:10,y:80,width:100,height:1},yAxis:{x:10,y:10,width:1,height:70},units:['kt','ft']}}}});
  assert.match(draft.suggestions.titleEn,/bar chart/i);
  assert.match(draft.suggestions.titleKo,/막대 차트/);
  assert.match(draft.suggestions.altEn,/Horizontal and vertical axes/);
  assert.match(draft.suggestions.altEn,/kt, ft/);
  assert.match(draft.suggestions.altKo,/가로축과 세로축/);
});

test('describes estimated table dimensions and panel labels conservatively',()=>{
  const table=buildFigureTextDraft({type:'table',sourcePage:5,layoutAssist:{structureAssist:{selectedTarget:{kind:'table',rows:4,columns:3}}}});
  assert.match(table.suggestions.altEn,/estimated 4 rows and 3 columns/);
  assert.match(table.suggestions.altKo,/추정 4행 3열/);
  const panel=buildFigureTextDraft({type:'figure',sourcePage:6,figureNumber:9,layoutAssist:{structureAssist:{selectedTarget:{kind:'panel',panelLabel:'B'}}}});
  assert.equal(panel.suggestions.titleEn,'Figure 9 panel B');
  assert.match(panel.suggestions.altKo,/패널 B/);
});

test('tracks suggested, edited, incomplete, and reviewed field states',()=>{
  const draft=buildFigureTextDraft({type:'figure',sourcePage:1,figureNumber:3});
  const applied=applyFigureTextDraft({},draft,{mode:'replace'});
  const suggested=assessFigureTextDraft(draft,applied);
  assert.equal(suggested.status,'suggested');
  const edited=assessFigureTextDraft(draft,{...applied,altEn:'Operator-written description.'});
  assert.equal(edited.status,'edited');
  assert.deepEqual(edited.operatorEditedFields,['altEn']);
  const incomplete=assessFigureTextDraft(draft,{...applied,altKo:''},{reviewed:true});
  assert.equal(incomplete.status,'incomplete');
  const reviewed=assessFigureTextDraft(draft,applied,{reviewed:true,reviewedAt:'2026-08-04T00:00:00.000Z'});
  assert.equal(reviewed.status,'reviewed');
  assert.equal(reviewed.reviewRequired,false);
  assert.equal(reviewed.reviewedAt,'2026-08-04T00:00:00.000Z');
});

test('builds auditable current-value Evidence',()=>{
  const evidence=buildFigureTextDraftEvidence({type:'table',sourcePage:2,layoutAssist:{structureAssist:{selectedTarget:{kind:'table',rows:2,columns:2}}}},{titleEn:'Custom table',titleKo:'사용자 표',altEn:'Custom English alt.',altKo:'사용자 한국어 대체텍스트.'});
  assert.equal(evidence.type,'alp-figure-text-draft');
  assert.equal(evidence.status,'edited');
  assert.equal(evidence.evidence.kind,'table');
  assert.equal(evidence.current.titleEn,'Custom table');
  assert.ok(evidence.operatorEditedFields.includes('titleEn'));
});
