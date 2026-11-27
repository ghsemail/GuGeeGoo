/**
 * 每周学习安排 — 表格视图 + 语音拆分
 */
import './planner.css';
import {
  formatWeekRangeLabel,
  getMondayOfWeek,
  toWeekKey,
  weekKeyToMonday,
} from './week.js';
import {
  SUBJECTS,
  appendTaskTexts,
  getSubjectTasks,
  readStore,
  writeStore,
} from './storage.js';
import { countParsedItems, parseHomeworkText } from './split-tasks.js';
import { createSpeechSession, speechSupported } from './speech.js';

const VISIBLE_WEEKS = 3;
const SUBJECT_EMOJI = { 语文: '📖', 数学: '🔢', 英语: '🔤' };

/** @type {string} */
let viewStartWeekKey = toWeekKey(addWeeks(new Date(), -1));
const thisWeekKey = () => toWeekKey(new Date());

/** @type {ReturnType<typeof createSpeechSession> | null} */
let weekSpeech = null;
/** @type {ReturnType<typeof createSpeechSession> | null} */
let activeCellSpeech = null;
/** @type {string | null} */
let activeCellSpeechKey = null;

/** @param {Date} base @param {number} weeks */
function addWeeks(base, weeks) {
  const d = getMondayOfWeek(base);
  d.setDate(d.getDate() + weeks * 7);
  return d;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(message) {
  const el = document.getElementById('planner-toast');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  window.clearTimeout(showToast._t);
  showToast._t = window.setTimeout(() => {
    el.hidden = true;
  }, 2600);
}

function persistAfter(mutator) {
  const store = readStore();
  mutator(store);
  if (!writeStore(store)) showToast('保存失败了，可以再试一次');
  render();
}

/**
 * @param {string} weekKey
 * @param {Record<string, string[]>} buckets
 * @param {{ sourceText?: string }} [meta]
 */
function addParsedBuckets(weekKey, buckets, meta) {
  const n = SUBJECTS.reduce(
    (acc, s) => acc + (buckets[s]?.length ?? 0),
    0,
  );
  if (n === 0) return;

  persistAfter((store) => {
    for (const subject of SUBJECTS) {
      appendTaskTexts(store, weekKey, subject, buckets[subject] ?? []);
    }
  });

  const hadSubject = /(语文|数学|英语)/u.test(meta?.sourceText ?? '');
  const onlyChinese =
    (buckets.语文?.length ?? 0) > 0 &&
    !(buckets.数学?.length || buckets.英语?.length);
  if (onlyChinese && !hadSubject) {
    showToast(`已添加 ${n} 条（没听到科目名，记在语文里）`);
  } else {
    showToast(`已添加 ${n} 条作业`);
  }
}

function shiftViewWeeks(delta) {
  const monday = weekKeyToMonday(viewStartWeekKey);
  monday.setDate(monday.getDate() + delta * 7);
  viewStartWeekKey = toWeekKey(monday);
  render();
}

function centerViewOnThisWeek() {
  viewStartWeekKey = toWeekKey(addWeeks(new Date(), -1));
  render();
}

/** @param {string} startKey @param {number} count */
function weekKeysFrom(startKey, count) {
  const keys = [];
  let monday = weekKeyToMonday(startKey);
  for (let i = 0; i < count; i += 1) {
    keys.push(toWeekKey(monday));
    monday.setDate(monday.getDate() + 7);
  }
  return keys;
}

function renderTaskLi(weekKey, subject, task, index) {
  const doneClass = task.done ? ' is-done' : '';
  return `
    <li
      class="grid-task${doneClass}"
      data-week-key="${escapeHtml(weekKey)}"
      data-subject="${escapeHtml(subject)}"
      data-task-id="${escapeHtml(task.id)}"
    >
      <span class="grid-task-num" aria-hidden="true">${index + 1}.</span>
      <label class="grid-task-check-wrap">
        <input type="checkbox" class="task-check" ${task.done ? 'checked' : ''} />
        <span class="visually-hidden">标记完成</span>
      </label>
      <span class="grid-task-text">${escapeHtml(task.text)}</span>
      ${task.done ? '<span class="task-done-label">已完成</span>' : ''}
      <button type="button" class="task-delete" aria-label="删除">删</button>
    </li>
  `;
}

function renderCell(weekKey, subject) {
  const store = readStore();
  const tasks = getSubjectTasks(store, weekKey, subject);
  const list =
    tasks.length === 0
      ? '<p class="cell-empty">还没有</p>'
      : `<ol class="grid-task-list">${tasks
          .map((t, i) => renderTaskLi(weekKey, subject, t, i))
          .join('')}</ol>`;

  const areaId = `cell-input-${weekKey}-${subject}`;
  const micHidden = speechSupported() ? '' : ' hidden';

  return `
    <td class="grid-cell" data-week-key="${escapeHtml(weekKey)}" data-subject="${escapeHtml(subject)}">
      ${list}
      <div class="cell-add">
        <textarea
          id="${escapeHtml(areaId)}"
          class="cell-textarea"
          rows="2"
          placeholder="打字或粘贴，可说「第一个…第二个…」"
          data-cell-input="${escapeHtml(weekKey)}|${escapeHtml(subject)}"
        ></textarea>
        <div class="cell-actions">
          <button type="button" class="mic-btn${micHidden}" data-mic-cell="${escapeHtml(weekKey)}|${escapeHtml(subject)}" aria-label="麦克风输入">🎤</button>
          <button type="button" class="add-btn cell-add-btn" data-add-cell="${escapeHtml(weekKey)}|${escapeHtml(subject)}">添加</button>
        </div>
      </div>
    </td>
  `;
}

function renderWeekRow(weekKey) {
  const monday = weekKeyToMonday(weekKey);
  const range = formatWeekRangeLabel(monday);
  const isThis = weekKey === thisWeekKey();
  const badge = isThis ? '<span class="week-badge">本周</span>' : '';

  return `
    <tr class="grid-week-row${isThis ? ' is-this-week' : ''}" data-week-key="${escapeHtml(weekKey)}">
      <th scope="row" class="grid-week-label">
        ${badge}
        <span class="week-range-text">${escapeHtml(range)}</span>
      </th>
      ${SUBJECTS.map((s) => renderCell(weekKey, s)).join('')}
    </tr>
  `;
}

function renderWeekVoicePanel() {
  const monday = weekKeyToMonday(thisWeekKey());
  const range = formatWeekRangeLabel(monday);
  const micHidden = speechSupported() ? '' : ' hidden';

  return `
    <section class="voice-panel" aria-labelledby="voice-heading">
      <h2 id="voice-heading" class="voice-title">本周语音 / 文字录入</h2>
      <p class="voice-hint">
        <span class="voice-week-range">${escapeHtml(range)}</span>
        · 可以说：<strong>语文第一个作业是…第二个是…数学第一个是…</strong>，说完点「分成多条添加」
      </p>
      <textarea
        id="week-voice-input"
        class="voice-textarea"
        rows="3"
        placeholder="用键盘麦克风说的内容也贴在这里，会自动拆成 1. 2. 3."
      ></textarea>
      <div class="voice-actions">
        <button type="button" id="week-mic-btn" class="mic-btn${micHidden}" aria-label="麦克风说话">🎤 说话</button>
        <button type="button" id="week-split-btn" class="add-btn voice-add-btn">分成多条添加</button>
      </div>
    </section>
  `;
}

function render() {
  const root = document.getElementById('planner-root');
  if (!root) return;

  const weekKeys = weekKeysFrom(viewStartWeekKey, VISIBLE_WEEKS);

  root.innerHTML = `
    ${renderWeekVoicePanel()}
    <nav class="view-nav" aria-label="查看更多周">
      <button type="button" class="week-btn" data-view-nav="-1">← 更早</button>
      <button type="button" class="week-btn week-btn-today" data-view-nav="today">回到本周</button>
      <button type="button" class="week-btn" data-view-nav="1">更晚 →</button>
    </nav>
    <div class="table-wrap" tabindex="0" aria-label="每周作业表格">
      <table class="planner-grid">
        <thead>
          <tr>
            <th class="grid-corner">周</th>
            ${SUBJECTS.map(
              (s) =>
                `<th class="grid-subject-head">${SUBJECT_EMOJI[s]} ${escapeHtml(s)}</th>`,
            ).join('')}
          </tr>
        </thead>
        <tbody>
          ${weekKeys.map(renderWeekRow).join('')}
        </tbody>
      </table>
    </div>
  `;

  bindEvents();
}

function bindEvents() {
  document.querySelectorAll('[data-view-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.getAttribute('data-view-nav');
      if (v === 'today') centerViewOnThisWeek();
      else shiftViewWeeks(Number(v));
    });
  });

  const weekSplit = document.getElementById('week-split-btn');
  const weekInput = document.getElementById('week-voice-input');
  weekSplit?.addEventListener('click', () => {
    if (!(weekInput instanceof HTMLTextAreaElement)) return;
    const text = weekInput.value.trim();
    if (!text) {
      showToast('先说话或打字再添加');
      return;
    }
    const buckets = parseHomeworkText(text, null);
    const n = countParsedItems(text, null);
    if (n === 0) {
      showToast('没拆出作业，换种说法试试');
      return;
    }
    addParsedBuckets(thisWeekKey(), buckets, { sourceText: text });
    weekInput.value = '';
  });

  const weekMic = document.getElementById('week-mic-btn');
  weekMic?.addEventListener('click', () => {
    if (!(weekInput instanceof HTMLTextAreaElement)) return;
    toggleWeekMic(weekInput, weekMic);
  });

  document.querySelectorAll('[data-add-cell]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-add-cell');
      if (!key) return;
      const [weekKey, subject] = key.split('|');
      const input = document.querySelector(
        `[data-cell-input="${weekKey}|${subject}"]`,
      );
      if (!(input instanceof HTMLTextAreaElement)) return;
      submitCellInput(weekKey, subject, input);
    });
  });

  document.querySelectorAll('[data-mic-cell]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-mic-cell');
      if (!key) return;
      const [weekKey, subject] = key.split('|');
      const input = document.querySelector(
        `[data-cell-input="${weekKey}|${subject}"]`,
      );
      if (!(input instanceof HTMLTextAreaElement)) return;
      toggleCellMic(weekKey, subject, input, btn);
    });
  });

  document.querySelectorAll('.grid-task').forEach((row) => {
    const weekKey = row.getAttribute('data-week-key');
    const subject = row.getAttribute('data-subject');
    const taskId = row.getAttribute('data-task-id');
    const cb = row.querySelector('.task-check');
    const del = row.querySelector('.task-delete');

    if (cb instanceof HTMLInputElement) {
      cb.addEventListener('change', () => {
        if (!weekKey || !subject || !taskId) return;
        persistAfter((store) => {
          const tasks = getSubjectTasks(store, weekKey, subject);
          const task = tasks.find((t) => t.id === taskId);
          if (task) task.done = cb.checked;
        });
      });
    }

    del?.addEventListener('click', () => {
      if (!weekKey || !subject || !taskId) return;
      persistAfter((store) => {
        const bucket = store.weeks[weekKey];
        if (!bucket?.[subject]) return;
        bucket[subject] = bucket[subject].filter((t) => t.id !== taskId);
      });
    });
  });
}

/**
 * @param {string} weekKey
 * @param {string} subject
 * @param {HTMLTextAreaElement} input
 */
function submitCellInput(weekKey, subject, input) {
  const text = input.value.trim();
  if (!text) {
    showToast('先写几个字');
    return;
  }
  const buckets = parseHomeworkText(text, subject);
  const n = buckets[subject]?.length ?? 0;
  if (n === 0) {
    showToast('没拆出作业，换种说法试试');
    return;
  }
  persistAfter((store) => {
    appendTaskTexts(store, weekKey, subject, buckets[subject]);
  });
  input.value = '';
  showToast(`已添加 ${n} 条`);
}

function toggleWeekMic(textarea, btn) {
  if (weekSpeech?.isListening()) {
    weekSpeech.stop();
    btn.classList.remove('is-listening');
    btn.textContent = '🎤 说话';
    return;
  }
  stopCellMic();
  weekSpeech = createSpeechSession({
    onFinal: (t) => {
      textarea.value = `${textarea.value}${t}`;
    },
    onError: (msg) => showToast(msg),
  });
  weekSpeech.start();
  btn.classList.add('is-listening');
  btn.textContent = '⏹ 停止';
}

function toggleCellMic(weekKey, subject, textarea, btn) {
  const key = `${weekKey}|${subject}`;
  if (activeCellSpeech?.isListening() && activeCellSpeechKey === key) {
    activeCellSpeech.stop();
    btn.classList.remove('is-listening');
    activeCellSpeechKey = null;
    return;
  }
  stopWeekMic();
  activeCellSpeechKey = key;
  activeCellSpeech = createSpeechSession({
    onFinal: (t) => {
      textarea.value = `${textarea.value}${t}`;
    },
    onError: (msg) => showToast(msg),
  });
  activeCellSpeech.start();
  btn.classList.add('is-listening');
  document.querySelectorAll('[data-mic-cell].is-listening').forEach((b) => {
    b.classList.remove('is-listening');
  });
  btn.classList.add('is-listening');
}

function stopWeekMic() {
  const btn = document.getElementById('week-mic-btn');
  weekSpeech?.stop();
  if (btn) {
    btn.classList.remove('is-listening');
    btn.textContent = '🎤 说话';
  }
}

function stopCellMic() {
  activeCellSpeech?.stop();
  activeCellSpeechKey = null;
  document.querySelectorAll('[data-mic-cell].is-listening').forEach((b) => {
    b.classList.remove('is-listening');
  });
}

render();