/**
 * 把语音 / 粘贴的长文本拆成多条作业
 */
import { SUBJECTS } from './storage.js';

/** @param {string} s */
function stripOralPrefix(s) {
  return s
    .replace(/^(?:是|为|做|要完成|记得)\s*/u, '')
    .replace(/^[：:、．.\-—]\s*/u, '')
    .replace(/[，,；;。\s]+$/u, '')
    .trim();
}

/** 去掉条目前的序号口头语 */
function stripItemLead(s) {
  return stripOralPrefix(
    s
      .replace(
        /^(?:(?:然后|还有|接下来|再就是)\s*)?(?:(?:第)?[一二三四五六七八九十两\d]+个?(?:项)?(?:作业|任务)?(?:是)?|[一二三四五六七八九十]{1,2}[、．.]|\d+[.、．])\s*/u,
        '',
      )
      .trim(),
  );
}

/** @param {string} text */
export function splitIntoItems(text) {
  const cleaned = text
    .replace(/\u3000/g, ' ')
    .replace(/[“”]/g, '"')
    .trim();
  if (!cleaned) return [];

  const lines = cleaned
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length > 1) {
    return lines.flatMap((line) => splitSingleChunk(line)).filter(Boolean);
  }

  return splitSingleChunk(cleaned);
}

/** @param {string} chunk */
function splitSingleChunk(chunk) {
  const segments = chunk
    .split(
      /(?=第[一二三四五六七八九十两\d]+个?(?:项)?(?:作业|任务)?(?:是)?)|(?=第[一二三四五六七八九十](?![\d个]))|(?=(?:然后|还有|接下来|再就是)\s*第[一二三四五六七八九十两\d]+个?)|(?<=[，,；;])\s*(?=第[一二三四五六七八九十两\d]+个?)|(?=[一二三四五六七八九十]{1,2}[、．.])|(?=\d+[.、．])/u,
    )
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length <= 1) {
    const only = stripItemLead(chunk);
    return only ? [only] : [];
  }

  const items = segments
    .map(stripItemLead)
    .filter((t) => t && !/^(?:然后|还有|接下来|再就是)$/u.test(t));
  return items.length ? items : [stripItemLead(chunk)].filter(Boolean);
}

/** @param {string} text @param {string | null} defaultSubject */
export function parseHomeworkText(text, defaultSubject = null) {
  /** @type {Record<string, string[]>} */
  const result = Object.fromEntries(SUBJECTS.map((s) => [s, []]));

  const trimmed = text.trim();
  if (!trimmed) return result;

  const hasNamedSubject = /(语文|数学|英语)/u.test(trimmed);
  if (hasNamedSubject && defaultSubject == null) {
    for (const seg of splitBySubjects(trimmed)) {
      for (const item of splitIntoItems(seg.body)) {
        result[seg.subject].push(item);
      }
    }
    return result;
  }

  const subject = defaultSubject ?? '语文';
  let body = trimmed;
  if (defaultSubject) {
    body = body.replace(new RegExp(`^${defaultSubject}\\s*`), '');
  }
  result[subject] = splitIntoItems(body);
  return result;
}

/**
 * @param {string} text
 * @returns {{ subject: string, body: string }[]}
 */
function splitBySubjects(text) {
  const re = /(语文|数学|英语)/gu;
  const hits = [...text.matchAll(re)];
  if (!hits.length) return [];

  /** @type {{ subject: string, body: string }[]} */
  const out = [];
  for (let i = 0; i < hits.length; i += 1) {
    const subject = hits[i][1];
    const bodyStart = hits[i].index + hits[i][0].length;
    const bodyEnd = i + 1 < hits.length ? hits[i + 1].index : text.length;
    let body = text.slice(bodyStart, bodyEnd).trim();
    body = body.replace(/^[，,、：:\s]+/u, '');
    if (body) out.push({ subject, body });
  }
  return out;
}

/** @param {string} text @param {string | null} subject */
export function countParsedItems(text, subject = null) {
  const parsed = parseHomeworkText(text, subject);
  return SUBJECTS.reduce((n, s) => n + (parsed[s]?.length ?? 0), 0);
}