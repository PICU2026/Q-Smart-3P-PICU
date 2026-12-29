// ประวัติย้อนหลัง: pick a patient, then see every assessment of the stay
import { html, useState, useData, Icon, IC, Nurse, AppBar, Nav, Spinner, ErrorBox, toast } from '../ui.js';
import { store } from '../store.js';
import { TOTAL, DEV_TYPES, FALL } from '../goals.js';
import { SHIFTS, shiftOf, thDate, thShort, hhmm, todayISO, currentShift } from '../dates.js';
import { answered, assessStatus, failCount, devStatus, DST, dueText, byShift, bedLink, openFails, ST } from '../logic.js';
import { exportCSV } from './report.js';

export function History({ alerts, params }) { return params.id ? html`<${PatientHistory} alerts=${alerts} id=${params.id} />` : html`<${PickPatient} alerts=${alerts} />`; }

function PickPatient({ alerts }) {
  const [tab, setTab] = useState('active'); const [q, setQ] = useState('');
  const d = useData(() => store.listPatients(), []);
  if (d.loading && !d.data) return html`<div class="phone"><${AppBar} back="/" alerts=${alerts} /><${Spinner} /></div>`;
  if (d.error) return html`<div class="phone"><${AppBar} back="/" alerts=${alerts} /><div class="content"><${ErrorBox} error=${d.error} /></div></div>`;
  const inTab = (p, t) => (p.status === 'active') === (t === 'active'); const ql = q.trim().toLowerCase();
  const list = d.data.filter((p) => inTab(p, tab) && (!ql || p.code.toLowerCase().includes(ql)));
  return html`<div class="phone"><${AppBar} back="/" alerts=${alerts} sub="ประวัติการประเมินย้อนหลัง" />
    <div class="content">
      <section class="hero"><${Nurse} pose="tablet" w=${76} /><div style="flex: 1; padding-bottom: 14px"><b style="font-size: 20px; color: var(--teal-d)">ประวัติย้อนหลัง</b><div class="xs muted">เลือกผู้ป่วยเพื่อดูการประเมินทั้งหมด</div></div></section>
      <div class="grid2" role="tablist">${[['active', 'กำลังรักษา'], ['gone', 'ย้ายออกแล้ว']].map(([k, l]) => html`<button role="tab" aria-selected=${tab === k} class=${'choice' + (tab === k ? ' on' : '')} style="min-height: 44px; justify-content: center; font-weight: 600" onClick=${() => setTab(k)}>${l} (${d.data.filter((p) => inTab(p, k)).length})</button>`)}</div>
      <input class="input" aria-label="ค้นหารหัสผู้ป่วย" placeholder="ค้นหารหัสผู้ป่วย (Code)" value=${q} onInput=${(e) => setQ(e.target.value)} style="background: #fff" />
      ${list.length === 0 && html`<div class="small muted" style="text-align: center; padding: 14px">ไม่มีรายการ</div>`}
      <div class="dlist">${list.map((p) => html`<a class="card" style="flex-direction: row; align-items: center; text-decoration: none; color: var(--ink)" href=${'#/history/' + p.id}>
        <span class="tile info bedtile"><small>เตียง</small><b>${p.bed}</b></span>
        <span style="flex: 1; min-width: 0"><b>${p.code}</b><br /><span class="xs muted">${p.status === 'active' ? 'รับเข้า ' + thShort(p.admitted_at) : 'ย้ายออก ' + thShort(p.discharged_at) + (p.discharge_reason ? ' · ' + p.discharge_reason : '')}</span></span><${Icon} d=${IC.next} size=${18} /></a>`)}</div>
    </div><${Nav} active="/history" alerts=${alerts} /></div>`;
}

function PatientHistory({ alerts, id }) {
  const [day, setDay] = useState(''); const [shift, setShift] = useState('');
  const d = useData(async () => { const p = await store.getPatient(id); if (!p) throw new Error('ไม่พบผู้ป่วยนี้'); const [asses, devs] = await Promise.all([store.listPatientAssessments(id), store.listDevices(id)]); return { p, asses, devs }; }, [id]);
  if (d.loading && !d.data) return html`<div class="phone"><${AppBar} back="/history" alerts=${alerts} /><${Spinner} /></div>`;
  if (d.error) return html`<div class="phone"><${AppBar} back="/history" alerts=${alerts} /><div class="content"><${ErrorBox} error=${d.error} /></div></div>`;
  const { p, devs } = d.data; const active = p.status === 'active';
  const asses = d.data.asses.filter((a) => answered(a)).sort((x, y) => byShift(y, x));
  const done = asses.filter((a) => assessStatus(a) === 'done').length;
  const days = [...new Set(asses.map((a) => a.date))];
  const shown = asses.filter((a) => (!day || a.date === day) && (!shift || a.shift === shift));
  const now = d.data.asses.find((a) => a.date === todayISO() && a.shift === currentShift()); const st = ST[assessStatus(now)];
  const fall = FALL[(p.baseline || {}).fall]; const fails = active ? openFails(d.data.asses, [p]).length : 0;
  const inUse = devs.filter((x) => !x.removed_at); const here = '/history/' + p.id;
  const run = () => { const n = exportCSV('goal', asses, [p], asses[asses.length - 1].date, asses[0].date, p.code); toast('ดาวน์โหลดไฟล์แล้ว (' + n + ' แถว)'); };
  return html`<div class="phone"><${AppBar} back="/history" alerts=${alerts} title="ประวัติการประเมิน" sub=${p.code + ' · เตียง ' + p.bed} />
    <div class="content split even"><div class="side">
      <section class="card"><div class="row" style="flex-wrap: wrap"><b style="font-size: 20px; color: var(--teal-d)">${p.code}</b><span class=${'pill ' + (active ? 'ok' : 'idle')}>${active ? 'กำลังรักษา' : 'ย้ายออกแล้ว'}</span>${fall && html`<span class=${'pill ' + fall[1]}>พลัดตก: ${fall[0]}</span>`}</div>
        <div class="small">${active ? 'เตียง ' : 'เตียงเดิม '}${p.bed}<br />รับเข้า ${thDate(p.admitted_at)}${!active && html`<br />ย้ายออก ${thDate(p.discharged_at)}${p.discharge_reason ? ' (' + p.discharge_reason + ')' : ''}`}</div>
        ${((p.baseline || {})._stays || []).map((s) => html`<div class="xs muted">รอบก่อน: ${thShort(s.in)} – ${thShort(s.out)}${s.reason ? ' · ' + s.reason : ''}</div>`)}
        ${active && html`<div class="row" style="flex-wrap: wrap; border-top: 1px solid #E3EEF1; padding-top: 10px"><span class="small" style="flex: 1">${shiftOf(currentShift()).name}นี้ <span class=${'pill ' + st.cls}>${st.label}</span></span><a class="btn sm primary" href=${'#' + bedLink(p, now)}>${st.act} ›</a></div>`}
        ${fails > 0 && html`<a href="#/alerts" class="alertbox bad" style="text-decoration: none"><${Icon} d=${IC.warn} />มีข้อไม่ผ่านที่ยังไม่แก้ ${fails} ข้อ</a>`}</section>
      <section class="card"><h2>สรุปการประเมินทั้งหมด</h2><div class="grid3" style="text-align: center">
        ${[['ทั้งหมด', asses.length, 'info'], ['ครบถ้วน', done, 'ok'], ['ไม่ครบถ้วน', asses.length - done, 'warn']].map(([l, v, c]) => html`<div class=${c} style="border-radius: 14px; padding: 8px 4px"><b style="font-size: 24px">${v}</b><div class="xs">${l}</div></div>`)}</div></section>
      ${inUse.length > 0 && active && html`<section class="card"><h2>อุปกรณ์ที่ใช้อยู่</h2>${inUse.map((x) => { const s = devStatus(x); return html`<div class="row small"><span style="flex: 1"><b>${(DEV_TYPES[x.type] || { name: x.type }).name}</b><br /><span class="xs muted">${dueText(x)}</span></span><span class=${'pill ' + DST[s][1]}>${DST[s][0]}</span></div>`; })}</section>`}
    </div><div class="main">
      <div class="grid2"><select class="input" aria-label="กรองวันที่" style="background: #fff" value=${day} onChange=${(e) => setDay(e.target.value)}><option value="">ทุกวันที่</option>${days.map((x) => html`<option value=${x}>${thDate(x)}</option>`)}</select>
        <select class="input" aria-label="กรองเวร" style="background: #fff" value=${shift} onChange=${(e) => setShift(e.target.value)}><option value="">ทุกเวร</option>${SHIFTS.map((s) => html`<option value=${s.k}>${s.name}</option>`)}</select></div>
      ${shown.length === 0 && html`<div class="card small muted" style="text-align: center">ยังไม่มีการประเมิน${asses.length ? 'ในช่วงที่เลือก' : ''}</div>`}
      ${shown.map((a) => { const n = answered(a); const ok = assessStatus(a) === 'done'; const f = failCount(a); return html`<a class="card" style="flex-direction: row; align-items: center; text-decoration: none; color: var(--ink)" href=${'#/result/' + a.id + '?from=' + here}>
        <span style="flex: 1; min-width: 0"><b>${thShort(a.date)}</b> · ${shiftOf(a.shift).name}<br /><span class="xs muted">บันทึก ${hhmm(a.updated_at)} น.</span></span>
        <span style="display: flex; flex-direction: column; align-items: flex-end; gap: 3px"><span class=${'pill ' + (ok ? 'ok' : 'warn')}>${ok ? '✓ ครบถ้วน' : 'ไม่ครบถ้วน'}</span>${f > 0 && html`<span class="pill bad">ไม่ผ่าน ${f}</span>`}</span>
        <span style="text-align: right; min-width: 52px"><span class="xs muted">${n}/${TOTAL}</span><br /><b>${Math.round(n / TOTAL * 100)}%</b></span><${Icon} d=${IC.next} size=${18} /></a>`; })}
      ${asses.length > 0 && html`<button class="btn green" onClick=${run}><${Icon} d=${IC.excel} />Export Excel (ประวัติทั้งหมด)</button>`}
    </div></div><${Nav} active="/history" alerts=${alerts} /></div>`;
}
