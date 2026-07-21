import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const failures = [];
const assert = (condition, message) => { if (!condition) failures.push(message); };
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const exists = file => fs.existsSync(path.join(root, file));

for (const file of ['data/questions.json', 'data/question-schema.json', 'manifest.json']) {
  try { JSON.parse(read(file)); } catch (error) { failures.push(`${file}: invalid JSON (${error.message})`); }
}

const questionBank = JSON.parse(read('data/questions.json'));
assert(Array.isArray(questionBank.questions), 'data/questions.json: questions must be an array');
const ids = new Set();
for (const question of questionBank.questions || []) {
  assert(question?.id && !ids.has(question.id), `question ID missing or duplicated: ${question?.id || '(empty)'}`);
  ids.add(question?.id);
  assert(Array.isArray(question?.content?.ko?.choices) && question.content.ko.choices.length === 4, `${question?.id}: KO choices must contain four items`);
  assert(Array.isArray(question?.content?.en?.choices) && question.content.en.choices.length === 4, `${question?.id}: EN choices must contain four items`);
  assert(Number.isInteger(question?.answer?.correctChoice) && question.answer.correctChoice >= 0 && question.answer.correctChoice <= 3, `${question?.id}: invalid correctChoice`);
}

const htmlFiles = ['index.html', 'admin.html', 'exam.html', 'dashboard.html'];
for (const htmlFile of htmlFiles) {
  const html = read(htmlFile);
  const refs = [...html.matchAll(/(?:src|href)="([^"#?]+)"/g)].map(match => match[1]);
  for (const ref of refs) {
    if (/^(?:https?:|mailto:|data:)/.test(ref)) continue;
    assert(exists(ref), `${htmlFile}: missing referenced asset ${ref}`);
  }
}

const sw = read('sw.js');
const shellMatch = sw.match(/const APP_SHELL = \[([\s\S]*?)\];/);
assert(shellMatch, 'sw.js: APP_SHELL not found');
if (shellMatch) {
  const paths = [...shellMatch[1].matchAll(/'\.\/([^']*)'/g)].map(match => match[1]).filter(Boolean);
  for (const asset of paths) assert(exists(asset), `sw.js: missing APP_SHELL asset ${asset}`);
}

if (failures.length) {
  console.error(`Validation failed with ${failures.length} error(s):`);
  failures.forEach(message => console.error(`- ${message}`));
  process.exit(1);
}

console.log(`Project validation passed: ${(questionBank.questions || []).length} questions, ${htmlFiles.length} HTML entry points.`);
