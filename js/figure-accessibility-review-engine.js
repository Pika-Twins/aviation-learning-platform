const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const clone=value=>JSON.parse(JSON.stringify(value??{}));
const list=value=>Array.isArray(value)?value:[];

export const ACCESSIBILITY_REVIEW_SCHEMA_VERSION='1.0';
export const ACCESSIBILITY_REVIEW_REASON='Figure title and alt-text accessibility review required';
export const ACCESSIBILITY_FIELDS=['titleEn','titleKo','altEn','altKo'];

function valuesFromAsset(asset={}){
  return {
    titleEn:clean(asset.title?.en),
    titleKo:clean(asset.title?.ko),
    altEn:clean(asset.delivery?.alt?.en),
    altKo:clean(asset.delivery?.alt?.ko)
  };
}
function contentFingerprint(values={}){
  return ACCESSIBILITY_FIELDS.map(field=>clean(values[field])).join('\u241f');
}
function draftSuggestions(asset={}){
  const suggestions=asset.source?.textDraft?.suggestions||{};
  return Object.fromEntries(ACCESSIBILITY_FIELDS.map(field=>[field,clean(suggestions[field])]));
}
function fieldStates(values={},suggestions={}){
  return Object.fromEntries(ACCESSIBILITY_FIELDS.map(field=>{
    const value=clean(values[field]),suggestion=clean(suggestions[field]);
    return [field,!value?'missing':suggestion&&value===suggestion?'suggested':'edited'];
  }));
}
function baseStatus(states={}){
  const rows=Object.values(states);
  if(rows.includes('missing'))return 'incomplete';
  return rows.every(state=>state==='suggested')?'suggested':'edited';
}
function reviewReasons(asset={}){
  const reasons=list(asset.review?.reasons).map(clean).filter(Boolean);
  if(asset.review?.required===true&&!reasons.length)reasons.push('General Figure review required');
  return reasons;
}
function titleOf(asset={}){return clean(asset.title?.ko||asset.title?.en||asset.id);}

export function assessAccessibilityAsset(asset={}){
  const values=valuesFromAsset(asset),suggestions=draftSuggestions(asset),states=fieldStates(values,suggestions),fingerprint=contentFingerprint(values),saved=asset.source?.accessibilityReview||{};
  const complete=!Object.values(states).includes('missing');
  const reviewed=complete&&clean(saved.status)==='reviewed'&&clean(saved.contentFingerprint)===fingerprint;
  const status=reviewed?'reviewed':baseStatus(states);
  const normalizedStates=reviewed?Object.fromEntries(ACCESSIBILITY_FIELDS.map(field=>[field,'reviewed'])):states;
  const issues=ACCESSIBILITY_FIELDS.filter(field=>!clean(values[field])).map(field=>`missing-${field}`);
  const reasons=reviewReasons(asset);
  const accessibilityReasonPresent=reasons.includes(ACCESSIBILITY_REVIEW_REASON);
  return {
    ...clone(asset),
    displayTitle:titleOf(asset),
    values,
    suggestions,
    fieldStates:normalizedStates,
    status,
    complete,
    reviewed,
    reviewRequired:status!=='reviewed',
    confidence:Number(asset.source?.textDraft?.confidence||0),
    issues,
    contentFingerprint:fingerprint,
    accessibilityReasonPresent,
    reviewedAt:reviewed?saved.reviewedAt||null:null,
    reviewer:reviewed?clean(saved.reviewer):'',
    note:clean(saved.note)
  };
}

export function filterAccessibilityAssets(assets=[],options={}){
  const query=clean(options.query).toLowerCase(),status=clean(options.status),type=clean(options.type),sort=clean(options.sort||'status');
  const order={incomplete:0,suggested:1,edited:2,reviewed:3};
  const rows=list(assets).map(assessAccessibilityAsset).filter(item=>{
    const haystack=[item.id,item.type,item.displayTitle,item.values.titleEn,item.values.titleKo,item.values.altEn,item.values.altKo,item.source?.publisher,item.source?.edition,...list(item.usage?.questionIds),...list(item.usage?.conceptIds)].map(value=>clean(value).toLowerCase()).join(' ');
    return (!query||haystack.includes(query))&&(!status||item.status===status)&&(!type||item.type===type);
  });
  rows.sort((a,b)=>{
    if(sort==='title')return a.displayTitle.localeCompare(b.displayTitle);
    if(sort==='confidence')return a.confidence-b.confidence||order[a.status]-order[b.status]||a.displayTitle.localeCompare(b.displayTitle);
    if(sort==='updated')return String(b.source?.accessibilityReview?.updatedAt||'').localeCompare(String(a.source?.accessibilityReview?.updatedAt||''))||a.displayTitle.localeCompare(b.displayTitle);
    return order[a.status]-order[b.status]||a.confidence-b.confidence||a.displayTitle.localeCompare(b.displayTitle);
  });
  return rows;
}

export function summarizeAccessibilityAssets(assets=[]){
  const rows=list(assets).map(assessAccessibilityAsset);
  return {
    total:rows.length,
    incomplete:rows.filter(item=>item.status==='incomplete').length,
    suggested:rows.filter(item=>item.status==='suggested').length,
    edited:rows.filter(item=>item.status==='edited').length,
    reviewed:rows.filter(item=>item.status==='reviewed').length,
    reviewRequired:rows.filter(item=>item.reviewRequired).length,
    averageConfidence:rows.length?Math.round(rows.reduce((sum,item)=>sum+item.confidence,0)/rows.length):0
  };
}

export function updateAccessibilityAsset(asset={},values={},options={}){
  const next=clone(asset),now=options.now||new Date().toISOString(),reviewer=clean(options.reviewer),note=clean(options.note),requestedReviewed=Boolean(options.reviewed);
  next.title={...(next.title||{}),en:clean(values.titleEn),ko:clean(values.titleKo)};
  next.delivery={...(next.delivery||{}),alt:{...(next.delivery?.alt||{}),en:clean(values.altEn),ko:clean(values.altKo)}};
  const suggestions=draftSuggestions(next),states=fieldStates(valuesFromAsset(next),suggestions),complete=!Object.values(states).includes('missing');
  if(requestedReviewed&&!complete)throw new Error('영문·한글 제목과 대체텍스트를 모두 입력해야 검수 완료할 수 있습니다.');
  const status=requestedReviewed?'reviewed':baseStatus(states),normalizedStates=requestedReviewed?Object.fromEntries(ACCESSIBILITY_FIELDS.map(field=>[field,'reviewed'])):states,current=valuesFromAsset(next),fingerprint=contentFingerprint(current);
  next.source={...(next.source||{}),accessibilityReview:{schemaVersion:ACCESSIBILITY_REVIEW_SCHEMA_VERSION,type:'alp-figure-accessibility-review',status,fieldStates:normalizedStates,current,suggestions,operatorEditedFields:ACCESSIBILITY_FIELDS.filter(field=>clean(current[field])&&clean(current[field])!==clean(suggestions[field])),contentFingerprint:fingerprint,reviewRequired:status!=='reviewed',reviewed:status==='reviewed',reviewedAt:status==='reviewed'?now:null,reviewer:status==='reviewed'?reviewer:'',note,updatedAt:now}};
  if(next.source.textDraft){
    next.source.textDraft={...next.source.textDraft,current,fieldStates:normalizedStates,status,operatorEditedFields:ACCESSIBILITY_FIELDS.filter(field=>clean(current[field])&&clean(current[field])!==clean(suggestions[field])),reviewRequired:status!=='reviewed',reviewed:status==='reviewed',reviewedAt:status==='reviewed'?now:null};
  }
  const reasons=reviewReasons(next).filter(reason=>reason!==ACCESSIBILITY_REVIEW_REASON&&reason!=='Automatic Figure title and alt-text draft verification required');
  if(status!=='reviewed')reasons.push(ACCESSIBILITY_REVIEW_REASON);
  next.review={...(next.review||{}),required:reasons.length>0,reasons:[...new Set(reasons)]};
  return next;
}

export function reopenAccessibilityReview(asset={},options={}){
  const assessed=assessAccessibilityAsset(asset);
  return updateAccessibilityAsset(asset,assessed.values,{...options,reviewed:false});
}

export function upsertAccessibilityRegistry(registry={},asset={},options={}){
  const next=clone(registry),assets=new Map(list(next.assets).map(item=>[clean(item.id),item]).filter(([id])=>id));
  const id=clean(asset.id);if(!id)throw new Error('Asset ID가 필요합니다.');
  assets.set(id,clone(asset));
  next.schemaVersion=next.schemaVersion||'1.0.0';
  next.dataset={...(next.dataset||{}),id:next.dataset?.id||'alp-media-assets-editor',updatedAt:options.now||new Date().toISOString()};
  next.assets=[...assets.values()];
  return next;
}

export function buildAccessibilityReviewReport(assets=[],options={}){
  const rows=list(assets).map(assessAccessibilityAsset);
  return {
    schemaVersion:ACCESSIBILITY_REVIEW_SCHEMA_VERSION,
    type:'alp-figure-accessibility-review-report',
    generatedAt:options.generatedAt||new Date().toISOString(),
    summary:summarizeAccessibilityAssets(assets),
    assets:rows.map(item=>({id:item.id,type:item.type,status:item.status,confidence:item.confidence,fieldStates:item.fieldStates,values:item.values,suggestions:item.suggestions,reviewedAt:item.reviewedAt,reviewer:item.reviewer,note:item.note,issues:item.issues,questionIds:list(item.usage?.questionIds),conceptIds:list(item.usage?.conceptIds)}))
  };
}
