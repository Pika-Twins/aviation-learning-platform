const TERMINOLOGY_DATASETS = [
  'data/terminology.json',
  'data/terminology-airspace-extension.json'
];

export async function loadTerminologyData(fetchImpl = fetch) {
  const datasets = await Promise.all(TERMINOLOGY_DATASETS.map(async path => {
    const response = await fetchImpl(path);
    if (!response.ok) throw new Error(`Terminology data unavailable: ${path}`);
    return response.json();
  }));

  const termMap = new Map();
  datasets.flatMap(dataset => dataset.terms || []).forEach(term => {
    if (!term?.id) return;
    termMap.set(String(term.id).toUpperCase(), term);
  });

  return {
    schemaVersion: '1.0.0',
    dataset: {
      id: 'alp-aviation-terminology-merged',
      title: { en: 'ALP Aviation Terminology', ko: 'ALP 항공 용어 사전' },
      sources: TERMINOLOGY_DATASETS
    },
    terms: [...termMap.values()]
  };
}

export const terminologyDatasetPaths = Object.freeze([...TERMINOLOGY_DATASETS]);
