import fs from 'node:fs';
import path from 'node:path';

const root=process.cwd();
const criticalPages=[
  'index.html','exam.html','dashboard.html','adaptive.html','admin.html','import.html',
  'review.html','publish.html','snapshot.html','publication-history.html','qa-dashboard.html','developer.html'
];
const failures=[];
const warnings=[];

function read(file){return fs.readFileSync(path.join(root,file),'utf8');}
function exists(file){return fs.existsSync(path.join(root,file));}
function fail(message){failures.push(message);}
function warn(message){warnings.push(message);}

for(const page of criticalPages){
  if(!exists(page)){fail(`Missing critical page: ${page}`);continue;}
  const html=read(page);
  if(!/<title>[^<]+<\/title>/i.test(html))fail(`${page}: missing non-empty title`);
  if(!/<main\b/i.test(html))fail(`${page}: missing main landmark`);
  const moduleScripts=[...html.matchAll(/<script[^>]+type=["']module["'][^>]+src=["']([^"']+)["']/gi)].map(match=>match[1]);
  if(!moduleScripts.length)warn(`${page}: no module script found`);
  for(const asset of moduleScripts){
    const normalized=asset.replace(/^\.\//,'').split(/[?#]/)[0];
    if(!exists(normalized))fail(`${page}: missing module asset ${normalized}`);
  }
}

const pkg=JSON.parse(read('package.json'));
const lock=JSON.parse(read('package-lock.json'));
const sw=read('sw.js');
const cacheVersion=sw.match(/const CACHE_NAME\s*=\s*['"]alp-v([^'"]+)['"]/i)?.[1]||'';
if(pkg.version!==lock.version)fail(`Version mismatch: package ${pkg.version}, lock ${lock.version}`);
if(pkg.version!==lock.packages?.['']?.version)fail(`Root lock package version mismatch: ${lock.packages?.['']?.version||'missing'}`);
if(pkg.version!==cacheVersion)fail(`PWA cache version mismatch: package ${pkg.version}, cache ${cacheVersion||'missing'}`);

const swPaths=[...new Set([...sw.matchAll(/["']\.\/([^"']+)["']/g)].map(match=>match[1]))];
for(const asset of swPaths){if(asset&&!exists(asset))fail(`Service Worker references missing asset: ${asset}`);}
for(const page of criticalPages){if(!swPaths.includes(page))warn(`Critical page is not explicitly cached: ${page}`);}

console.log(`ALP smoke check: ${criticalPages.length} critical pages`);
warnings.forEach(message=>console.warn(`WARNING: ${message}`));
if(failures.length){
  failures.forEach(message=>console.error(`ERROR: ${message}`));
  console.error(`Smoke check failed with ${failures.length} error(s).`);
  process.exit(1);
}
console.log(`Smoke check passed with ${warnings.length} warning(s).`);
