import {validateFrozenQuestionBank} from './question-bank-contract.js';
import {queueBankIntoBookshelf,readActiveBookshelfBank} from './bookshelf-store.js';

const CONTENT_MODE_KEY = 'alp-content-mode-v1';
export const LOCAL_QUESTION_BANK_KEY = 'alp-v0.3-editor-bank';

export const CONTENT_MODES = Object.freeze({
  BASE: 'base',
  GOLDEN_AIRSPACE: 'golden-airspace'
});

export const GOLDEN_AIRSPACE_DATASETS = Object.freeze([
  'data/golden/gleim-atp-su6-airspace-review-01.json',
  'data/golden/gleim-atp-su6-airspace-review-02.json',
  'data/golden/gleim-atp-su6-airspace-review-03.json',
  'data/golden/gleim-atp-su6-airspace-review-04a.json',
  'data/golden/gleim-atp-su6-airspace-review-04b.json'
]);

export function readContentMode(storage = globalThis.localStorage) {
  const value = storage?.getItem?.(CONTENT_MODE_KEY);
  return Object.values(CONTENT_MODES).includes(value) ? value : CONTENT_MODES.BASE;
}

export function writeContentMode(mode, storage = globalThis.localStorage) {
  const normalized = Object.values(CONTENT_MODES).includes(mode) ? mode : CONTENT_MODES.BASE;
  storage?.setItem?.(CONTENT_MODE_KEY, normalized);
  return normalized;
}

export function readLocalQuestionBank(storage = globalThis.localStorage) {
  if (!storage?.getItem) return null;
  try {
    const bank = JSON.parse(storage.getItem(LOCAL_QUESTION_BANK_KEY) || 'null');
    if (!bank) return null;
    return validateFrozenQuestionBank(bank).valid ? bank : null;
  } catch {
    return null;
  }
}

export function describeQuestionBankSource(storage = globalThis.localStorage) {
  const bank = readLocalQuestionBank(storage);
  if (!bank) return { type: 'bundled', bank: null, questionCount: 0, label: '기본 샘플 문제은행' };
  const questionCount = (bank.questions || []).filter(question => question.status === 'active').length;
  return {
    type: 'local',
    bank,
    questionCount,
    label: bank.dataset?.title?.ko || bank.dataset?.title?.en || bank.dataset?.id || '내 문제은행'
  };
}

export const getContentSource = readContentMode;
export const setContentSource = writeContentMode;

async function fetchJson(path, fetchImpl = fetch) {
  const response = await fetchImpl(path);
  if (!response.ok) throw new Error(`Unable to load ${path}`);
  return response.json();
}

function mergeUnique(items, key = 'id') {
  const map = new Map();
  for (const item of items) map.set(item[key], item);
  return [...map.values()];
}

export function mergeGoldenAirspace(baseBank, goldenDatasets = []) {
  const goldenQuestions = goldenDatasets.flatMap(dataset => dataset.questions || []).map(question => ({
    ...question,
    status: 'active',
    source: { ...question.source, previewContent: true },
    tags: [...new Set([...(question.tags || []), 'golden-airspace'])]
  }));

  return {
    ...baseBank,
    dataset: {
      ...baseBank.dataset,
      id: `${baseBank.dataset?.id || 'alp-bank'}+golden-airspace`,
      title: { en: 'ALP Combined Bank with Golden Airspace', ko: 'ALP 통합 문제은행 + Golden Airspace' },
      updatedAt: new Date().toISOString().slice(0, 10)
    },
    subjects: mergeUnique([
      ...(baseBank.subjects || []),
      { id: 'LAW', name: { en: 'Air Law and Procedures', ko: '항공법규 및 절차' }, order: 5 }
    ]),
    chapters: mergeUnique([
      ...(baseBank.chapters || []),
      { id: 'LAW-AIRSPACE', subjectId: 'LAW', name: { en: 'Airspace', ko: '공역' }, order: 10 }
    ]),
    questions: mergeUnique([...(baseBank.questions || []), ...goldenQuestions])
  };
}

export async function loadQuestionBank({ mode = readContentMode(), fetchImpl = fetch, storage = globalThis.localStorage } = {}) {
  const bundledBank = await fetchJson('data/questions.json', fetchImpl);
  const localBank = readLocalQuestionBank(storage);
  if(localBank) queueBankIntoBookshelf(localBank,{storage});
  let bookshelfBank=null;
  if(!localBank&&globalThis.indexedDB){
    try{bookshelfBank=await readActiveBookshelfBank({storage});}catch(error){console.warn('ALP bookshelf active bank restore failed',error);}
  }
  const baseBank = localBank || bookshelfBank || bundledBank;
  if (mode !== CONTENT_MODES.GOLDEN_AIRSPACE) return baseBank;
  const golden = await Promise.all(GOLDEN_AIRSPACE_DATASETS.map(path => fetchJson(path, fetchImpl)));
  return mergeGoldenAirspace(baseBank, golden);
}

export function loadQuestionContent({source,mode=source,fetchImpl=fetch,storage=globalThis.localStorage}={}){
  return loadQuestionBank({mode:mode||readContentMode(storage),fetchImpl,storage});
}

export const contentStorageKeys = Object.freeze({ mode: CONTENT_MODE_KEY, localQuestionBank: LOCAL_QUESTION_BANK_KEY });
