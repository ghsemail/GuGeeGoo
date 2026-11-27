/**
 * 每周学习安排 — 入口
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
  getSubjectTasks,
  newTaskId,
  readStore,
  writeStore,
} from './storage.js';

const SUBJECT_EMOJI = {
  语文: '📖',
  数学: '🔢',
  英语: '🔤',
};

/** @type {string} */
let currentWeekKey = toWeekKey(new Date());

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
  }, 2200);
}

function persistAfter(mutator) {
  const store = readStore();
  mutator(store);
  if (!writeStore(store)) {
    showToast('保存失败了，可以再试一次');
  }
  render();
}

function shiftWeek(deltaDays) {
  const monday = weekKeyToMonday(currentWeekKey);
  monday.setDate(monday.getDate() + deltaDays);
  currentWeekKey = toWeekKey(monday);
  render();
}

function goThisWeek() {
  currentWeekKey = toWeekKey(new Date());
  render();
}

function renderTaskRow(subject, task) {
  const doneClass = task.done ? ' is-done' : '';
  const doneLabel = task.done
    ? '<span class="task-done-label">已完成</span>'
    : '';
  return `
    <li class="task-row${doneClass}" data-subject="${escapeHtml(subject)}" data-task-id="${escapeHtml(task.id)}">
      <input
        type="checkbox"
        class="task-check"
        aria-label="标记完成：${escapeHtml(task.text)}"
        ${task.done ? 'checked' : ''}
      />
      <span class="task-text">${escapeHtml(task.text)}</span>
      ${doneLabel}
      <button type="button" class="task-delete" aria-label="删除这条作业">删除</button>
    </li>
  `;
}

function renderSubjectCard(subject) {
  const store = readStore();
  const tasks = getSubjectTasks(store, currentWeekKey, subject);
  const listHtml =
    tasks.length === 0
      ? '<p class="task-empty">还没有作业，在下面加一条吧</p>'
      : `<ul class="task-list">${tasks.map((t) => renderTaskRow(subject, t)).join('')}</ul>`;

  return `
    <section class="subject-card" aria-labelledby="subject-${subject}">
      <h2 class="subject-title" id="subject-${subject}">
        <span aria-hidden="true">${SUBJECT_EMOJI[subject]}</span>
        ${escapeHtml(subject)}
      </h2>
      ${listHtml}
      <form class="add-row" data-subject-form="${escapeHtml(subject)}">
        <input
          type="text"
          class="add-input"
          name="task"
          maxlength="120"
          placeholder="写一条作业或学习任务…"
          autocomplete="off"
          enterkeyhint="done"
        />
        <button type="submit" class="add-btn">添加</button>
      </form>
    </section>
  `;
}

function renderWeekNav() {
  const monday = weekKeyToMonday(currentWeekKey);
  const label = formatWeekRangeLabel(monday);
  const thisWeekKey = toWeekKey(new Date());
  const showToday = currentWeekKey !== thisWeekKey;

  return `
    <nav class="week-nav" aria-label="切换星期">
      <button type="button" class="week-btn" data-week-nav="prev" aria-label="上一周">← 上一周</button>
      <p class="week-range" aria-live="polite">${escapeHtml(label)}</p>
      <button type="button" class="week-btn" data-week-nav="next" aria-label="下一周">下一周 →</button>
      ${
        showToday
          ? '<button type="button" class="week-btn week-btn-today" data-week-nav="today">回到本周</button>'
          : ''
      }
    </nav>
  `;
}

function render() {
  const weekMount = document.getElementById('week-nav-mount');
  const main = document.getElementById('planner-subjects');
  if (!weekMount || !main) return;

  weekMount.innerHTML = renderWeekNav();
  main.innerHTML = SUBJECTS.map(renderSubjectCard).join('');
  bindEvents();
}

function bindEvents() {
  document.querySelectorAll('[data-week-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.getAttribute('data-week-nav');
      if (action === 'prev') shiftWeek(-7);
      else if (action === 'next') shiftWeek(7);
      else if (action === 'today') goThisWeek();
    });
  });

  document.querySelectorAll('[data-subject-form]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const subject = form.getAttribute('data-subject-form');
      if (!subject) return;
      const input = form.querySelector('.add-input');
      if (!(input instanceof HTMLInputElement)) return;
      const text = input.value.trim();
      if (!text) {
        showToast('先写几个字再加哦');
        return;
      }
      persistAfter((store) => {
        const tasks = getSubjectTasks(store, currentWeekKey, subject);
        tasks.push({ id: newTaskId(), text, done: false });
      });
      input.value = '';
    });
  });

  document.querySelectorAll('.task-row').forEach((row) => {
    const subject = row.getAttribute('data-subject');
    const taskId = row.getAttribute('data-task-id');
    const checkbox = row.querySelector('.task-check');
    const del = row.querySelector('.task-delete');

    if (checkbox instanceof HTMLInputElement) {
      checkbox.addEventListener('change', () => {
        if (!subject || !taskId) return;
        persistAfter((store) => {
          const tasks = getSubjectTasks(store, currentWeekKey, subject);
          const task = tasks.find((t) => t.id === taskId);
          if (task) task.done = checkbox.checked;
        });
      });
    }

    if (del instanceof HTMLButtonElement) {
      del.addEventListener('click', () => {
        if (!subject || !taskId) return;
        persistAfter((store) => {
          const bucket = store.weeks[currentWeekKey];
          if (!bucket || !Array.isArray(bucket[subject])) return;
          bucket[subject] = bucket[subject].filter((t) => t.id !== taskId);
        });
      });
    }
  });
}

function init() {
  const monday = getMondayOfWeek(new Date());
  void monday;
  render();
}

init();