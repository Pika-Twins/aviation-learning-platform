import {ACCESSIBILITY_REVIEW_REASON,assessAccessibilityAsset} from './figure-accessibility-review-engine.js';

const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const clone=value=>JSON.parse(JSON.stringify(value??{}));
const list=value=>Array.isArray(value)?value:[];

export const ACCESSIBILITY_PACKAGE_SCHEMA_VERSION='1.0';
export const ACCESSIBILITY_PACKAGE_TYPE='alp-figure-accessibility-approval-package';
export const ACCESSIBILITY_ROLLBACK_TYPE='alp-figure-accessibility-rollback-package';
export const ACCESSIBILITY_PACKAGE_LIMIT=100;

function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));
  return value;
}
export function stableStringify(value){return JSON.stringify(canonical(value));}
export function fingerprintValue(value){
  const input=stableStringify(value);let hash=0x811c9dc5;
  for(let index=0;index<input.length;index++){hash^=input.charCodeAt(index);hash=Math.imul(hash,0x01000193)>>>0;}
  return `fnv1a32:${hash.toString(16).padStart(8,'0')}`;
}
export function assetFingerprint(asset={}){return fingerprintValue(asset);}
export function registryFingerprint(registry={}){
  const normalized={schemaVersion:registry.schemaVersion||'1.0.0',dataset:registry.dataset||{},assets:list(registry.assets).slice().sort((a,b)=>clean(a.id).localeCompare(clean(b.id)))};
  return fingerprintValue(normalized);
}
export function mergeAccessibilityRegistries(base={},editor={}){
  const next=clone(base),assets=new Map(list(next.assets).map(asset=>[clean(asset.id),asset]).filter(([id])=>id));
  for(const asset of list(editor.assets)){const id=clean(asset.id);if(id)assets.set(id,clone(asset));}
  next.schemaVersion=editor.schemaVersion||next.schemaVersion||'1.0.0';
  next.dataset={...(next.dataset||{}),id:next.dataset?.id||editor.dataset?.id||'alp-media-assets'};
  next.assets=[...assets.values()];
  return next;
}
function packageAsset(asset={},baseAsset){
  const assessed=assessAccessibilityAsset(asset);
  return {
    id:clean(asset.id),
    operation:'upsert',
    baseAssetFingerprint:baseAsset?assetFingerprint(baseAsset):null,
    reviewedAssetFingerprint:assetFingerprint(asset),
    accessibilityContentFingerprint:assessed.contentFingerprint,
    reviewedAt:assessed.reviewedAt,
    reviewer:assessed.reviewer,
    asset:clone(asset)
  };
}
function packageId(generatedAt,ids){return `accessibility-${generatedAt.replace(/[-:.TZ]/g,'').slice(0,14)}-${fingerprintValue(ids).slice(-8)}`;}

export function buildAccessibilityApprovalPackage(baseRegistry={},workingAssets=[],selectedIds=[],options={}){
  const generatedAt=options.generatedAt||new Date().toISOString(),ids=[...new Set(list(selectedIds).map(clean).filter(Boolean))].sort();
  if(!ids.length)throw new Error('승인 패키지에 포함할 검수 완료 자산을 선택하세요.');
  if(ids.length>ACCESSIBILITY_PACKAGE_LIMIT)throw new Error(`한 패키지에는 최대 ${ACCESSIBILITY_PACKAGE_LIMIT}개 자산만 포함할 수 있습니다.`);
  const workingMap=new Map(list(workingAssets).map(asset=>[clean(asset.id),asset])),baseMap=new Map(list(baseRegistry.assets).map(asset=>[clean(asset.id),asset]));
  const assets=ids.map(id=>{const asset=workingMap.get(id);if(!asset)throw new Error(`자산을 찾을 수 없습니다: ${id}`);const assessed=assessAccessibilityAsset(asset);if(!assessed.reviewed)throw new Error(`접근성 검수가 완료되지 않았습니다: ${id}`);return packageAsset(asset,baseMap.get(id));});
  return {
    schemaVersion:ACCESSIBILITY_PACKAGE_SCHEMA_VERSION,
    type:ACCESSIBILITY_PACKAGE_TYPE,
    packageId:packageId(generatedAt,ids),
    generatedAt,
    approver:clean(options.approver),
    note:clean(options.note),
    baseRegistry:{datasetId:clean(baseRegistry.dataset?.id)||'alp-media-assets',updatedAt:baseRegistry.dataset?.updatedAt||null,fingerprint:registryFingerprint(baseRegistry),assetCount:list(baseRegistry.assets).length},
    assetCount:assets.length,
    assets
  };
}

export function validateAccessibilityPackage(pkg={}){
  const errors=[],warnings=[],entries=list(pkg.assets);
  if(pkg.type!==ACCESSIBILITY_PACKAGE_TYPE&&pkg.type!==ACCESSIBILITY_ROLLBACK_TYPE)errors.push('지원하지 않는 패키지 유형입니다.');
  if(clean(pkg.schemaVersion)!==ACCESSIBILITY_PACKAGE_SCHEMA_VERSION)errors.push('지원하지 않는 패키지 스키마 버전입니다.');
  if(!clean(pkg.packageId))errors.push('Package ID가 없습니다.');
  if(!entries.length)errors.push('패키지에 자산 작업이 없습니다.');
  if(entries.length>ACCESSIBILITY_PACKAGE_LIMIT)errors.push(`패키지 자산 수가 ${ACCESSIBILITY_PACKAGE_LIMIT}개를 초과합니다.`);
  const ids=new Set();
  for(const entry of entries){
    const id=clean(entry.id);if(!id)errors.push('Asset ID가 없는 작업이 있습니다.');else if(ids.has(id))errors.push(`중복 Asset ID: ${id}`);else ids.add(id);
    if(!['upsert','delete'].includes(entry.operation))errors.push(`지원하지 않는 작업: ${id||'unknown'}`);
    if(entry.operation==='upsert'){
      if(!entry.asset||clean(entry.asset.id)!==id)errors.push(`자산 본문 ID가 일치하지 않습니다: ${id}`);
      else if(pkg.type===ACCESSIBILITY_PACKAGE_TYPE){
        const assessed=assessAccessibilityAsset(entry.asset);
        if(!assessed.reviewed)errors.push(`접근성 검수 상태가 유효하지 않습니다: ${id}`);
        if(!assessed.complete)errors.push(`영문·한글 제목 또는 대체텍스트가 누락되었습니다: ${id}`);
        if(entry.reviewedAssetFingerprint!==assetFingerprint(entry.asset))errors.push(`검수 자산 fingerprint가 일치하지 않습니다: ${id}`);
        if(entry.accessibilityContentFingerprint!==assessed.contentFingerprint)errors.push(`접근성 문구 fingerprint가 일치하지 않습니다: ${id}`);
        const reasons=list(entry.asset.review?.reasons);
        if(reasons.includes(ACCESSIBILITY_REVIEW_REASON)||reasons.includes('Automatic Figure title and alt-text draft verification required'))errors.push(`접근성 검수 사유가 아직 남아 있습니다: ${id}`);
      }
    }
  }
  if(!clean(pkg.approver)&&pkg.type===ACCESSIBILITY_PACKAGE_TYPE)warnings.push('승인자 식별자가 비어 있습니다.');
  return {valid:errors.length===0,errors,warnings};
}

export function previewAccessibilityPackage(baseRegistry={},pkg={}){
  const validation=validateAccessibilityPackage(pkg),baseMap=new Map(list(baseRegistry.assets).map(asset=>[clean(asset.id),asset]));
  const rows=list(pkg.assets).map(entry=>{
    const id=clean(entry.id),current=baseMap.get(id),currentFingerprint=current?assetFingerprint(current):null,expected=entry.baseAssetFingerprint??null;
    let status='conflict',message='기준 자산이 변경되었습니다.';
    if(entry.operation==='delete'){
      if(!current&&expected===null){status='unchanged';message='삭제할 자산이 이미 없습니다.';}
      else if(current&&currentFingerprint===expected){status='delete';message='현재 자산을 삭제할 수 있습니다.';}
    }else if(expected===null){
      if(!current){status='create';message='새 자산으로 추가할 수 있습니다.';}
      else {message='패키지 생성 후 같은 Asset ID가 추가되었습니다.';}
    }else if(!current){message='기준 자산이 현재 데이터셋에서 삭제되었습니다.';}
    else if(currentFingerprint===expected){
      if(assetFingerprint(entry.asset)===currentFingerprint){status='unchanged';message='현재 데이터셋과 동일합니다.';}
      else {status='update';message='검수 완료 문구로 갱신할 수 있습니다.';}
    }
    return {id,operation:entry.operation,status,message,expectedFingerprint:expected,currentFingerprint,packageFingerprint:entry.asset?assetFingerprint(entry.asset):null};
  });
  const conflicts=rows.filter(row=>row.status==='conflict');
  return {validation,baseFingerprint:registryFingerprint(baseRegistry),packageBaseFingerprint:pkg.baseRegistry?.fingerprint||null,baseFingerprintMatch:registryFingerprint(baseRegistry)===(pkg.baseRegistry?.fingerprint||null),rows,conflicts,applicable:validation.valid&&conflicts.length===0};
}
function changedAccessibilityFields(before={},after={}){
  const pairs={titleEn:[before.title?.en,after.title?.en],titleKo:[before.title?.ko,after.title?.ko],altEn:[before.delivery?.alt?.en,after.delivery?.alt?.en],altKo:[before.delivery?.alt?.ko,after.delivery?.alt?.ko]};
  return Object.entries(pairs).filter(([,values])=>clean(values[0])!==clean(values[1])).map(([field,values])=>({field,before:clean(values[0]),after:clean(values[1])}));
}

export function applyAccessibilityPackage(baseRegistry={},pkg={},options={}){
  const preview=previewAccessibilityPackage(baseRegistry,pkg);if(!preview.applicable)throw new Error(preview.validation.errors[0]||preview.conflicts[0]?.message||'패키지를 적용할 수 없습니다.');
  const appliedAt=options.appliedAt||new Date().toISOString(),assets=new Map(list(baseRegistry.assets).map(asset=>[clean(asset.id),clone(asset)])),rollbackEntries=[],changes=[];
  for(const entry of list(pkg.assets)){
    const id=clean(entry.id),before=assets.get(id)||null;
    if(entry.operation==='delete'){
      if(before){assets.delete(id);rollbackEntries.push({id,operation:'upsert',baseAssetFingerprint:null,asset:clone(before)});changes.push({id,operation:'delete',fields:[]});}
      continue;
    }
    const after=clone(entry.asset);assets.set(id,after);
    rollbackEntries.push(before?{id,operation:'upsert',baseAssetFingerprint:assetFingerprint(after),asset:clone(before)}:{id,operation:'delete',baseAssetFingerprint:assetFingerprint(after)});
    changes.push({id,operation:before?'update':'create',fields:before?changedAccessibilityFields(before,after):['titleEn','titleKo','altEn','altKo'].map(field=>({field,before:'',after:assessAccessibilityAsset(after).values[field]}))});
  }
  const registry=clone(baseRegistry);registry.schemaVersion=registry.schemaVersion||'1.0.0';registry.dataset={...(registry.dataset||{}),updatedAt:appliedAt};registry.assets=[...assets.values()];
  const rollback={schemaVersion:ACCESSIBILITY_PACKAGE_SCHEMA_VERSION,type:ACCESSIBILITY_ROLLBACK_TYPE,packageId:`rollback-${pkg.packageId}`,generatedAt:appliedAt,approver:clean(options.approver||pkg.approver),note:`Rollback for ${pkg.packageId}`,baseRegistry:{datasetId:clean(registry.dataset?.id)||'alp-media-assets',updatedAt:registry.dataset?.updatedAt||null,fingerprint:registryFingerprint(registry),assetCount:registry.assets.length},assetCount:rollbackEntries.length,assets:rollbackEntries};
  const report={schemaVersion:ACCESSIBILITY_PACKAGE_SCHEMA_VERSION,type:'alp-figure-accessibility-integration-report',packageId:pkg.packageId,appliedAt,approver:clean(options.approver||pkg.approver),beforeFingerprint:registryFingerprint(baseRegistry),afterFingerprint:registryFingerprint(registry),baseFingerprintMatch:preview.baseFingerprintMatch,summary:{create:changes.filter(change=>change.operation==='create').length,update:changes.filter(change=>change.operation==='update').length,delete:changes.filter(change=>change.operation==='delete').length,unchanged:preview.rows.filter(row=>row.status==='unchanged').length},changes};
  return {registry,report,rollback,preview};
}
