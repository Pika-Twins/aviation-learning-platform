import {assessAccessibilityAsset} from './figure-accessibility-review-engine.js';
import {assetFingerprint,fingerprintValue,registryFingerprint} from './figure-accessibility-package-engine.js';

const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const clone=value=>JSON.parse(JSON.stringify(value??{}));
const list=value=>Array.isArray(value)?value:[];

export const FIGURE_RELEASE_BUNDLE_SCHEMA_VERSION='1.0';
export const FIGURE_RELEASE_BUNDLE_TYPE='alp-figure-release-bundle';
export const FIGURE_RELEASE_REPORT_TYPE='alp-figure-release-readiness-report';
export const FIGURE_RELEASE_ASSET_LIMIT=100;
export const FIGURE_RELEASE_FILE_LIMIT=20*1024*1024;
export const FIGURE_RELEASE_TOTAL_LIMIT=250*1024*1024;

const APPROVED_RIGHTS=new Set(['approved','cleared','permitted','licensed','public-domain','original','owned']);
const REJECTED_RIGHTS=new Set(['denied','restricted','expired','unlicensed','prohibited']);
const RIGHTS_PATTERN=/(copyright|permitted[- ]?use|licen[cs]e|rights?|저작권|사용 허가|이용 허가)/i;

function unique(values=[]){return [...new Set(values.map(clean).filter(Boolean))];}
function finite(value){return Number.isFinite(Number(value))?Number(value):0;}
function normalizePath(value=''){
  return clean(value).replace(/\\/g,'/').replace(/^\.\//,'').replace(/^\/+/,'').replace(/\/{2,}/g,'/');
}
export function safeReleasePath(value=''){
  const path=normalizePath(value);
  if(!path||path.includes('../')||path.startsWith('..')||path.includes('/./'))return '';
  return path;
}
export function normalizeSha256(value=''){
  const text=clean(value).toLowerCase();
  if(/^sha256:[a-f0-9]{64}$/.test(text))return text;
  if(/^[a-f0-9]{64}$/.test(text))return `sha256:${text}`;
  return '';
}
export function expectedBinaryChecksum(asset={}){
  const candidates=[asset.delivery?.checksum,asset.delivery?.sha256,asset.source?.binary?.checksum,asset.source?.outputChecksum,asset.source?.crop?.outputChecksum,asset.source?.extraction?.checksum,asset.source?.cropEvidence?.checksum];
  return candidates.map(normalizeSha256).find(Boolean)||'';
}
function rightsStatus(asset={}){
  return clean(asset.source?.rights?.status||asset.rights?.status||asset.review?.rights?.status).toLowerCase();
}
export function assessFigureRights(asset={}){
  const status=rightsStatus(asset),reasons=unique(asset.review?.reasons),rightsReasons=reasons.filter(reason=>RIGHTS_PATTERN.test(reason));
  if(REJECTED_RIGHTS.has(status))return {ready:false,status,method:'explicit',blockers:['rights-rejected'],warnings:[],reasons:rightsReasons};
  if(APPROVED_RIGHTS.has(status))return {ready:true,status,method:'explicit',blockers:[],warnings:[],reasons:rightsReasons};
  if(rightsReasons.length)return {ready:false,status:status||'pending',method:'review-reason',blockers:['rights-review-required'],warnings:[],reasons:rightsReasons};
  if(asset.review?.required===false&&reasons.length===0)return {ready:true,status:'cleared-through-asset-review',method:'completed-review',blockers:[],warnings:['rights-status-not-explicit'],reasons:[]};
  return {ready:false,status:status||'unknown',method:'missing',blockers:['rights-status-missing'],warnings:[],reasons:[]};
}
export function assessFigureSourceEvidence(asset={}){
  const source=asset.source||{},publisherReady=Boolean(clean(source.publisher)&&clean(source.edition)),intakeReady=Boolean(clean(source.intakeId)&&normalizeSha256(source.pdfChecksum)&&(finite(source.pdfPage||source.sourcePage)>0));
  const ready=publisherReady||intakeReady;
  return {ready,method:publisherReady?'publisher-edition':intakeReady?'intake-pdf':'missing',blockers:ready?[]:['source-evidence-missing'],warnings:[]};
}
function reviewAssessment(asset={}){
  const reasons=unique(asset.review?.reasons),required=asset.review?.required===true;
  const blockers=[];
  if(required)blockers.push('asset-review-required');
  if(reasons.length)blockers.push('asset-review-reasons-remain');
  return {ready:blockers.length===0,required,reasons,blockers};
}
export function validateFigureReleaseMetadata(asset={}){
  const blockers=[],warnings=[],id=clean(asset.id),path=safeReleasePath(asset.delivery?.path),accessibility=assessAccessibilityAsset(asset),rights=assessFigureRights(asset),source=assessFigureSourceEvidence(asset),review=reviewAssessment(asset);
  if(!id)blockers.push('asset-id-missing');
  else if(!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id))blockers.push('asset-id-invalid');
  if(!path)blockers.push('delivery-path-invalid');
  else {
    if(!path.startsWith('assets/figures/'))blockers.push('delivery-path-outside-figure-root');
    if(!/\.png$/i.test(path))blockers.push('delivery-not-png');
  }
  if(!clean(asset.title?.en)||!clean(asset.title?.ko))blockers.push('title-incomplete');
  if(!clean(asset.delivery?.alt?.en)||!clean(asset.delivery?.alt?.ko))blockers.push('alt-text-incomplete');
  if(!accessibility.reviewed)blockers.push('accessibility-review-invalid');
  if(!accessibility.complete)blockers.push('accessibility-text-incomplete');
  blockers.push(...rights.blockers,...source.blockers,...review.blockers);
  warnings.push(...rights.warnings,...source.warnings);
  if(!expectedBinaryChecksum(asset))warnings.push('declared-image-checksum-missing');
  if(clean(asset.status)==='pending-extraction')blockers.push('image-extraction-pending');
  else if(!['ready','active','approved','published'].includes(clean(asset.status).toLowerCase()))warnings.push('asset-status-not-final');
  return {id,path,ready:blockers.length===0,blockers:unique(blockers),warnings:unique(warnings),accessibility:{status:accessibility.status,reviewedAt:accessibility.reviewedAt,reviewer:accessibility.reviewer,contentFingerprint:accessibility.contentFingerprint},rights,source,review,expectedChecksum:expectedBinaryChecksum(asset)};
}
export function validateFigureBinary(asset={},binary={}){
  const blockers=[],warnings=[],expected=expectedBinaryChecksum(asset),checksum=normalizeSha256(binary.checksum),path=safeReleasePath(binary.path||asset.delivery?.path),mime=clean(binary.mimeType).toLowerCase(),bytes=Math.max(0,finite(binary.bytes)),width=Math.max(0,Math.floor(finite(binary.width))),height=Math.max(0,Math.floor(finite(binary.height))),crop=asset.source?.crop||{};
  if(binary.exists!==true)blockers.push('image-file-missing');
  if(!path||path!==safeReleasePath(asset.delivery?.path))blockers.push('image-path-mismatch');
  if(mime!=='image/png')blockers.push('image-mime-not-png');
  if(bytes<=0)blockers.push('image-empty');
  if(bytes>FIGURE_RELEASE_FILE_LIMIT)blockers.push('image-file-too-large');
  if(!checksum)blockers.push('image-checksum-invalid');
  if(expected&&checksum&&expected!==checksum)blockers.push('image-checksum-mismatch');
  if(!expected&&checksum)warnings.push('checksum-created-at-release');
  if(width<=0||height<=0)blockers.push('image-dimensions-missing');
  const expectedWidth=Math.max(0,Math.floor(finite(asset.delivery?.width||crop.width))),expectedHeight=Math.max(0,Math.floor(finite(asset.delivery?.height||crop.height)));
  if(expectedWidth&&width&&expectedWidth!==width)blockers.push('image-width-mismatch');
  if(expectedHeight&&height&&expectedHeight!==height)blockers.push('image-height-mismatch');
  return {ready:blockers.length===0,blockers:unique(blockers),warnings:unique(warnings),path,mimeType:mime,bytes,width,height,checksum,expectedChecksum:expected,source:clean(binary.source)||'unknown',fileName:clean(binary.fileName)};
}
export function assessFigureReleaseAsset(asset={},binary={},options={}){
  const metadata=validateFigureReleaseMetadata(asset),file=validateFigureBinary(asset,binary),blockers=[...metadata.blockers,...file.blockers],warnings=[...metadata.warnings,...file.warnings];
  if(Number(options.pathCount||1)>1)blockers.push('delivery-path-duplicate');
  return {id:clean(asset.id),asset:clone(asset),path:metadata.path,ready:blockers.length===0,blockers:unique(blockers),warnings:unique(warnings),metadata,binary:file};
}
export function assessFigureReleaseAssets(assets=[],binaryById={}){
  const paths=list(assets).map(asset=>safeReleasePath(asset.delivery?.path)).filter(Boolean),counts=new Map(paths.map(path=>[path,paths.filter(value=>value===path).length]));
  return list(assets).map(asset=>assessFigureReleaseAsset(asset,binaryById[clean(asset.id)]||{}, {pathCount:counts.get(safeReleasePath(asset.delivery?.path))||0}));
}
export function summarizeFigureReleaseAssessments(assessments=[]){
  const rows=list(assessments),totalBytes=rows.reduce((sum,row)=>sum+finite(row.binary?.bytes),0);
  return {total:rows.length,ready:rows.filter(row=>row.ready).length,blocked:rows.filter(row=>!row.ready).length,missing:rows.filter(row=>row.blockers.includes('image-file-missing')).length,checksumMismatch:rows.filter(row=>row.blockers.includes('image-checksum-mismatch')).length,totalBytes,warnings:rows.reduce((sum,row)=>sum+list(row.warnings).length,0)};
}
function bundleId(generatedAt,ids=[]){return `figure-release-${generatedAt.replace(/[-:.TZ]/g,'').slice(0,14)}-${fingerprintValue(ids).slice(-8)}`;}
function assetEvidence(row={}){
  const asset=row.asset||{};
  return {id:row.id,type:asset.type||'figure',status:asset.status||'',path:row.path,assetFingerprint:assetFingerprint(asset),binary:{checksum:row.binary.checksum,mimeType:row.binary.mimeType,bytes:row.binary.bytes,width:row.binary.width,height:row.binary.height},accessibility:clone(row.metadata.accessibility),rights:{status:row.metadata.rights.status,method:row.metadata.rights.method},source:{method:row.metadata.source.method,publisher:clean(asset.source?.publisher),edition:clean(asset.source?.edition),intakeId:clean(asset.source?.intakeId),pdfChecksum:normalizeSha256(asset.source?.pdfChecksum),pdfPage:finite(asset.source?.pdfPage||asset.source?.sourcePage)||null},usage:{questionIds:list(asset.usage?.questionIds),conceptIds:list(asset.usage?.conceptIds)},warnings:list(row.warnings)};
}
export function buildFigureReleaseBundleManifest(registry={},assessments=[],options={}){
  const rows=list(assessments),generatedAt=options.generatedAt||new Date().toISOString();
  if(!rows.length)throw new Error('Release Bundle에 포함할 Figure를 선택하세요.');
  if(rows.length>FIGURE_RELEASE_ASSET_LIMIT)throw new Error(`한 Bundle에는 최대 ${FIGURE_RELEASE_ASSET_LIMIT}개 Figure만 포함할 수 있습니다.`);
  const blocked=rows.filter(row=>!row.ready);if(blocked.length)throw new Error(`Release 차단 Figure가 있습니다: ${blocked[0].id}`);
  const ids=rows.map(row=>clean(row.id)),paths=rows.map(row=>row.path),totalBytes=rows.reduce((sum,row)=>sum+finite(row.binary.bytes),0);
  if(new Set(ids).size!==ids.length)throw new Error('Asset ID가 중복되었습니다.');
  if(new Set(paths).size!==paths.length)throw new Error('Delivery 경로가 중복되었습니다.');
  if(totalBytes>FIGURE_RELEASE_TOTAL_LIMIT)throw new Error('Release Bundle 이미지 용량이 250MB를 초과합니다.');
  const manifest={schemaVersion:FIGURE_RELEASE_BUNDLE_SCHEMA_VERSION,type:FIGURE_RELEASE_BUNDLE_TYPE,bundleId:bundleId(generatedAt,ids.slice().sort()),releaseVersion:clean(options.releaseVersion),generatedAt,releaser:clean(options.releaser),note:clean(options.note),registry:{datasetId:clean(registry.dataset?.id)||'alp-media-assets',updatedAt:registry.dataset?.updatedAt||null,fingerprint:registryFingerprint(registry),assetCount:list(registry.assets).length},summary:{assetCount:rows.length,totalBytes,warningCount:rows.reduce((sum,row)=>sum+list(row.warnings).length,0)},assets:rows.map(assetEvidence)};
  manifest.bundleFingerprint=fingerprintValue(manifest);
  return manifest;
}
export function buildFigureReleaseRegistry(registry={},manifest={}){
  const next=clone(registry),manifestMap=new Map(list(manifest.assets).map(item=>[clean(item.id),item]));
  next.dataset={...(next.dataset||{}),releaseBundleId:manifest.bundleId,releaseVersion:manifest.releaseVersion||next.dataset?.releaseVersion||'',releaseVerifiedAt:manifest.generatedAt};
  next.assets=list(next.assets).map(asset=>{
    const item=manifestMap.get(clean(asset.id));if(!item)return asset;
    return {...asset,delivery:{...(asset.delivery||{}),checksum:item.binary.checksum,mimeType:item.binary.mimeType,bytes:item.binary.bytes,width:item.binary.width,height:item.binary.height},source:{...(asset.source||{}),releaseBundle:{schemaVersion:FIGURE_RELEASE_BUNDLE_SCHEMA_VERSION,bundleId:manifest.bundleId,bundleFingerprint:manifest.bundleFingerprint,verifiedAt:manifest.generatedAt,releaseVersion:manifest.releaseVersion||'',binaryChecksum:item.binary.checksum}}};
  });
  return next;
}
export function buildFigureReleaseReadinessReport(manifest={},assessments=[]){
  const rows=list(assessments);
  return {schemaVersion:FIGURE_RELEASE_BUNDLE_SCHEMA_VERSION,type:FIGURE_RELEASE_REPORT_TYPE,bundleId:manifest.bundleId||'',bundleFingerprint:manifest.bundleFingerprint||'',generatedAt:manifest.generatedAt||new Date().toISOString(),summary:summarizeFigureReleaseAssessments(rows),assets:rows.map(row=>({id:row.id,path:row.path,ready:row.ready,blockers:list(row.blockers),warnings:list(row.warnings),metadata:clone(row.metadata),binary:clone(row.binary)}))};
}
export function buildFigureReleaseFileEntries(registry={},manifest={},report={},blobByPath={}){
  const releaseRegistry=buildFigureReleaseRegistry(registry,manifest),files=[{name:'manifest.json',data:JSON.stringify(manifest,null,2)},{name:'media-assets.json',data:JSON.stringify(releaseRegistry,null,2)},{name:'evidence/release-readiness.json',data:JSON.stringify(report,null,2)}];
  for(const item of list(manifest.assets)){
    const path=safeReleasePath(item.path),blob=blobByPath[path];if(!(blob instanceof Blob))throw new Error(`Bundle 이미지 Blob이 없습니다: ${item.id}`);
    files.push({name:`evidence/assets/${clean(item.id)}.json`,data:JSON.stringify(item,null,2)});files.push({name:path,data:blob});
  }
  return files;
}
