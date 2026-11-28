/**
 * 周一为一周起点（Mon–Sun）
 */

const WEEKDAY_ZH = ['日', '一', '二', '三', '四', '五', '六'];

/** @param {Date} date */
export function startOfLocalDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** @param {Date} date */
export function getMondayOfWeek(date) {
  const d = startOfLocalDay(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

/** @param {Date} monday 必须为当周周一 */
export function getSundayOfWeek(monday) {
  const d = startOfLocalDay(monday);
  d.setDate(d.getDate() + 6);
  return d;
}

/** @param {Date} date */
export function toWeekKey(date) {
  const monday = getMondayOfWeek(date);
  const y = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, '0');
  const day = String(monday.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** @param {string} weekKey YYYY-MM-DD（周一） */
export function weekKeyToMonday(weekKey) {
  const [y, m, d] = weekKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** @param {Date} date */
function formatChineseShort(date) {
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

/** @param {Date} monday */
export function formatWeekRangeLabel(monday) {
  const sunday = getSundayOfWeek(monday);
  return `${formatChineseShort(monday)} – ${formatChineseShort(sunday)}`;
}

/** @param {Date} date */
export function isSameCalendarDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** @param {Date} date */
export function weekdayLabel(date) {
  return `周${WEEKDAY_ZH[date.getDay()]}`;
}