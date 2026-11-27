/**
 * 每周学习安排 — localStorage
 */

export const STORAGE_KEY = 'gugeegoo_weekly_planner_v1';
export const STORAGE_VERSION = 1;

/** @typedef {{ id: string, text: string, done: boolean }} PlannerTask */

/** @type {readonly ['语文', '数学', '英语']} */
export const SUBJECTS = ['语文', '数学', '英语'];

/**
 * @typedef {{
 *   version: number,
 *   weeks: Record<string, Partial<Record<(typeof SUBJECTS)[number], PlannerTask[]>>>,
 * }} PlannerStore
 */

/** @returns {PlannerStore} */
export function createEmptyStore() {
  return { version: STORAGE_VERSION, weeks: {} };
}

/** @returns {PlannerStore} */
export function readStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyStore();
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return createEmptyStore();
    if (data.version !== STORAGE_VERSION) return createEmptyStore();
    if (!data.weeks || typeof data.weeks !== 'object') {
      return { version: STORAGE_VERSION, weeks: {} };
    }
    return /** @type {PlannerStore} */ ({
      version: STORAGE_VERSION,
      weeks: data.weeks,
    });
  } catch {
    return createEmptyStore();
  }
}

/** @param {PlannerStore} store */
export function writeStore(store) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: STORAGE_VERSION, weeks: store.weeks }),
    );
    return true;
  } catch {
    return false;
  }
}

/** @param {PlannerStore} store @param {string} weekKey */
export function getWeekBucket(store, weekKey) {
  if (!store.weeks[weekKey]) {
    store.weeks[weekKey] = {};
  }
  return store.weeks[weekKey];
}

/** @param {PlannerStore} store @param {string} weekKey @param {string} subject */
export function getSubjectTasks(store, weekKey, subject) {
  const bucket = getWeekBucket(store, weekKey);
  const list = bucket[subject];
  if (!Array.isArray(list)) {
    bucket[subject] = [];
    return bucket[subject];
  }
  return list.filter(
    (t) =>
      t &&
      typeof t === 'object' &&
      typeof t.id === 'string' &&
      typeof t.text === 'string' &&
      typeof t.done === 'boolean',
  );
}

export function newTaskId() {
  return `t_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * @param {PlannerStore} store
 * @param {string} weekKey
 * @param {string} subject
 * @param {string[]} texts
 */
export function appendTaskTexts(store, weekKey, subject, texts) {
  const tasks = getSubjectTasks(store, weekKey, subject);
  for (const text of texts) {
    const t = text.trim();
    if (!t) continue;
    tasks.push({ id: newTaskId(), text: t, done: false });
  }
}