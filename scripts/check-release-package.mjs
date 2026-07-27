import fs from 'node:fs';
import path from 'node:path';

const root=process.cwd();
const manifestPath=path.join(root,'release-manifest.json');
const issues=[];

if(!fs.existsSync(manifestPath)){
  console.error('Release package: missing release-manifest.json');
  process.exit(1);
}

const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));

if(manifest.packageVersion!==pkg.version){
  issues.push(`Package version mismatch: manifest=${manifest.packageVersion}, package=${pkg.version}`);
}
if(!String(manifest.release||'').startsWith('v1.0.0-rc.')){
  issues.push('Release identifier must use v1.0.0-rc.x format.');
}
for(const file of [...(manifest.requiredDocuments||[]),...(manifest.entryPoints||[])]){
  if(!fs.existsSync(path.join(root,file)))issues.push(`Missing release file: ${file}`);
}
for(const command of manifest.requiredCommands||[]){
  const script=String(command).replace(/^npm run\s+/, '');
  if(!pkg.scripts?.[script])issues.push(`Missing package script: ${script}`);
}
if(manifest.quality?.blockingErrorsAllowed!==0)issues.push('Release package must allow zero blocking errors.');

if(issues.length){
  console.error(`Release package: ${issues.length} issue(s)`);
  issues.forEach(issue=>console.error(`- ${issue}`));
  process.exit(1);
}
console.log(`Release package ready: ${manifest.release} · ${manifest.packageVersion}`);
