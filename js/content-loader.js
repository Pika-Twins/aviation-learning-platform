const CONTENT_MODE_KEY = 'alp-content-mode-v1';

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

export function readContentMode(storage = localStorage) {
  const value = storage.getItem(CONTENT_MODE_KEY);
  return Object.values(CONTENT_MODES).includes(value) ? value : CONTENT_MODES.BASE;
}

export function writeContentMode(mode, storage = localStorage) {
  const normalized = Object.values(CONTENT_MODES).includes(mode) ? mode : CONTENT_MODES.BASE;
  storage.setItem(CONTENT_MODE_KEY, normalized);
  return normalized;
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

export async function loadQuestionBank({ mode = readContentMode(), fetchImpl = fetch } = {}) {
  const baseBank = await fetchJson('data/questions.json', fetchImpl);
  if (mode !== CONTENT_MODES.GOLDEN_AIRSPACE) return baseBank;
  const golden = await Promise.all(GOLDEN_AIRSPACE_DATASETS.map(path => fetchJson(path, fetchImpl)));
  return mergeGoldenAirspace(baseBank, golden);
}

export function loadQuestionContent({source,mode=source,fetchImpl=fetch}={}){
  return loadQuestionBank({mode:mode||readContentMode(),fetchImpl});
}

export const contentStorageKeys = Object.freeze({ mode: CONTENT_MODE_KEY });