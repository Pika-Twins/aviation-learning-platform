export const SETTINGS_KEY = 'alp-platform-settings-v1';

export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'system',
  fontScale: 'medium',
  language: 'ko',
  contentSource: 'golden-airspace',
  autoResume: true,
  reduceMotion: false,
  examDefaults: { count: 20, minutes: 30, passPercent: 70 }
});

const VALID = {
  theme: new Set(['system', 'light', 'dark']),
  fontScale: new Set(['small', 'medium', 'large', 'x-large']),
  language: new Set(['ko', 'en']),
  contentSource: new Set(['base', 'golden-airspace'])
};

function clone(value) { return JSON.parse(JSON.stringify(value)); }

export function normalizeSettings(input = {}) {
  const exam = input.examDefaults || {};
  return {
    theme: VALID.theme.has(input.theme) ? input.theme : DEFAULT_SETTINGS.theme,
    fontScale: VALID.fontScale.has(input.fontScale) ? input.fontScale : DEFAULT_SETTINGS.fontScale,
    language: VALID.language.has(input.language) ? input.language : DEFAULT_SETTINGS.language,
    contentSource: VALID.contentSource.has(input.contentSource) ? input.contentSource : DEFAULT_SETTINGS.contentSource,
    autoResume: typeof input.autoResume === 'boolean' ? input.autoResume : DEFAULT_SETTINGS.autoResume,
    reduceMotion: typeof input.reduceMotion === 'boolean' ? input.reduceMotion : DEFAULT_SETTINGS.reduceMotion,
    examDefaults: {
      count: Math.min(100, Math.max(1, Number(exam.count) || DEFAULT_SETTINGS.examDefaults.count)),
      minutes: Math.min(300, Math.max(1, Number(exam.minutes) || DEFAULT_SETTINGS.examDefaults.minutes)),
      passPercent: Math.min(100, Math.max(1, Number(exam.passPercent) || DEFAULT_SETTINGS.examDefaults.passPercent))
    }
  };
}

export class SettingsStore {
  constructor(storage = localStorage) { this.storage = storage; }
  load() {
    try { return normalizeSettings(JSON.parse(this.storage.getItem(SETTINGS_KEY) || '{}')); }
    catch { return clone(DEFAULT_SETTINGS); }
  }
  save(settings) {
    const normalized = normalizeSettings(settings);
    this.storage.setItem(SETTINGS_KEY, JSON.stringify(normalized));
    return normalized;
  }
  update(patch) { return this.save({ ...this.load(), ...patch, examDefaults: { ...this.load().examDefaults, ...(patch.examDefaults || {}) } }); }
  reset() { this.storage.removeItem(SETTINGS_KEY); return clone(DEFAULT_SETTINGS); }
}

export function resolveTheme(theme, matchMedia = globalThis.matchMedia) {
  if (theme !== 'system') return theme;
  return matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applySettings(settings, root = document.documentElement) {
  const normalized = normalizeSettings(settings);
  root.dataset.themePreference = normalized.theme;
  root.dataset.theme = resolveTheme(normalized.theme);
  root.dataset.fontScale = normalized.fontScale;
  root.dataset.reduceMotion = normalized.reduceMotion ? 'true' : 'false';
  root.lang = normalized.language;
  return normalized;
}
