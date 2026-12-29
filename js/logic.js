// Shared business rules
import { ALL_ITEMS, TOTAL, PART_OF, DEV_TYPES } from './goals.js';
import { daysBetween, daysLeft, thShort, addDaysISO, todayISO, toISO, parseISO, SHIFTS, SHIFT_ORDER, shiftStart, shiftEnd } from './dates.js';

export function answered(a) { return a && a.results ? ALL_ITEMS.filter((it) => a.results[it.id] && a.results[it.id].s).length : 0; }
export function partDone(a, p) { return a && a.results ? ALL_ITEMS.filter((it) => PART_OF[it.gi] === p && a.results[it.id] && a.results[it.id].s).length : 0; }
export function failCount(a) { return a && a.results ? ALL_ITEMS.filter((it) => a.results[it.id] && a.results[it.id].s === 'f').length : 0; }
const hasText = (v) => !!(v && String(v).trim());
// Failed items that still have no problem / action written down
export function missingNotes(a) { return a && a.results ? ALL_ITEMS.filter((it) => { const r = a.results[it.id]; return r && r.s === 'f' && !hasText(r.note) && !r.fixed; }) : []; }
export function assessStatus(a) { const n = answered(a); return n === 0 ? 'none' : n >= TOTAL && !missingNotes(a).length ? 'done' : 'part'; }
// Merge changes item by item, so two nurses never overwrite each other's answers
export function mergeItems(results, items) {
  const r = Object.assign({}, results || {});
  Object.keys(items || {}).forEach((id) => { r[id] = Object.assign({}, r[id] || {}, items[id]); });
  return r;
}
export const ST = {
  done: { label: 'ครบแล้ว', cls: 'ok', stripe: '#17663A', act: 'ดูผล' },
  part: { label: 'ยังไม่ครบ', cls: 'warn', stripe: '#C27A00', act: 'ประเมินต่อ' },
  none: { label: 'ยังไม่เริ่มประเมิน', cls: 'idle', stripe: '#8A9BAA', act: 'เริ่มประเมิน' }
};
// Where the bed-row button goes for a given status
export function bedLink(p, a) {
  const s = assessStatus(a);
  if (s === 'done') return '/result/' + a.id;
  if (s === 'part') return '/parts/' + a.id;
  return '/start?p=' + p.id;
}

// Device Exp date (null = no Exp)
export function expOf(d) {
  if (d.no_exp) return null;
  if (d.exp_date) return d.exp_date;
  const t = DEV_TYPES[d.type];
  return t && t.life > 0 && d.start_date ? addDaysISO(d.start_date, t.life) : null;
}
export function devStatus(d, on) {
  if (d.removed_at) return 'removed';
  const e = expOf(d);
  if (!e) return 'noexp';
  const l = daysBetween(on || todayISO(), e);
  return l < 0 ? 'exp' : l <= 1 ? 'soon' : 'ok';
}
export const DST = { ok: ['ใช้งาน', 'ok'], soon: ['ใกล้หมดอายุ', 'warn'], exp: ['หมดอายุ', 'bad'], removed: ['ถอดแล้ว', 'idle'], noexp: ['ไม่มีวัน Exp', 'blue'] };
export function dueText(d) {
  const s = devStatus(d);
  if (s === 'removed') return 'ถอดแล้ว ' + thShort(d.removed_at);
  if (s === 'noexp') return d.type === 'fc' && !d.no_exp ? 'Start ' + thShort(d.start_date) + ' (ไม่กำหนด Exp)' : 'ไม่มีวัน Exp';
  const e = expOf(d); const l = daysLeft(e);
  return 'หมดอายุ ' + thShort(e) + (l < 0 ? ' (เกิน ' + -l + ' วัน)' : l === 0 ? ' (วันนี้)' : ' (อีก ' + l + ' วัน)');
}

// CSV download (opens in Excel; BOM keeps Thai readable)
export function downloadCSV(name, rows) {
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const text = '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const matchDev = (k, d) => !d.removed_at && (d.type === k || (k === 'filter' && d.type === 'filter950'));
// Devices linked to a checklist item that were already past Exp on the assessment date
export function expiredFor(it, devs, date) {
  if (!it.fix) return [];
  return devs.filter((d) => it.fix.some((f) => f.kind === 'device' && matchDev(f.k, d)) && String(d.start_date) <= date && devStatus(d, date) === 'exp');
}

// ---- roles ----
export const EDIT_DAYS = 7;
export const isHead = (u) => !!u && (u.role === 'head' || u.role === 'admin');
// Nurses may edit the last 7 days; older assessments are locked to the head nurse
export function canEdit(u, a) { return isHead(u) || a.date >= addDaysISO(todayISO(), -EDIT_DAYS); }

// ---- which assessments should exist ----
export function staysOf(p) {
  return ((p.baseline || {})._stays || []).concat([{ in: p.admitted_at, out: p.status === 'active' ? null : p.discharged_at }]);
}
const inUnit = (p, t) => staysOf(p).some((s) => s.in && new Date(s.in) <= t && (!s.out || new Date(s.out) > t));
const keyOf = (pid, date, shift) => pid + '|' + date + '|' + shift;
// Every finished shift in the period for every patient who was in the unit when that shift started
export function expectedShifts(patients, from, to, now) {
  const t = now || new Date(); const out = [];
  for (let d = from; d <= to; d = addDaysISO(d, 1)) SHIFTS.forEach((s) => {
    if (shiftEnd(d, s.k) > t) return;
    const st = shiftStart(d, s.k);
    patients.forEach((p) => { if (inUnit(p, st)) out.push({ p, date: d, shift: s.k }); });
  });
  return out;
}
export function completion(asses, patients, from, to, now) {
  const t = now || new Date(); const map = {}; const keys = new Set(expectedShifts(patients, from, to, t).map((x) => keyOf(x.p.id, x.date, x.shift)));
  asses.forEach((a) => { if (a.date < from || a.date > to || shiftEnd(a.date, a.shift) > t) return; const k = keyOf(a.patient_id, a.date, a.shift); map[k] = a; if (answered(a)) keys.add(k); });
  const r = { total: keys.size, done: 0, part: 0, none: 0 };
  keys.forEach((k) => { r[assessStatus(map[k])]++; });
  return r;
}
// Unfinished work from the last 3 finished shifts
export function missedShifts(asses, patients, now) {
  const t = now || new Date(); const today = toISO(t); const last = [];
  [addDaysISO(today, -1), today].forEach((d) => SHIFTS.forEach((s) => { if (shiftEnd(d, s.k) <= t) last.push(d + s.k); }));
  const keep = last.slice(-3);
  return expectedShifts(patients, addDaysISO(today, -1), today, t).filter((x) => keep.includes(x.date + x.shift)).map((x) => {
    const a = asses.find((y) => y.patient_id === x.p.id && y.date === x.date && y.shift === x.shift);
    return Object.assign({ a, st: assessStatus(a) }, x);
  }).filter((x) => x.st !== 'done').reverse();
}
export const byShift = (x, y) => (x.date + SHIFT_ORDER[x.shift]).localeCompare(y.date + SHIFT_ORDER[y.shift]);
// Failed items still open: not marked fixed, and not passed / N/A in a later shift
export function openFails(asses, patients) {
  const out = [];
  patients.forEach((p) => {
    const since = p.admitted_at ? toISO(parseISO(p.admitted_at)) : '';
    const open = {};
    asses.filter((a) => a.patient_id === p.id && a.date >= since).sort(byShift).forEach((a) => ALL_ITEMS.forEach((it) => {
      const r = (a.results || {})[it.id]; if (!r || !r.s) return;
      if (r.s === 'f' && !r.fixed) open[it.id] = { p, a, it, r }; else delete open[it.id];
    }));
    ALL_ITEMS.forEach((it) => { if (open[it.id]) out.push(open[it.id]); });
  });
  return out;
}
