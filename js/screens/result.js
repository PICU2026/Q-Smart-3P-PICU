import { html, useState, useData, Icon, IC, Nurse, Bed, AppBar, Nav, Spinner, ErrorBox } from '../ui.js';
import { store } from '../store.js';
import { GOALS, T, TOTAL, PART_RANGE, ALL_ITEMS, DEV_TYPES, FALL } from '../goals.js';
import { shiftOf, thDate, thShort, hhmm } from '../dates.js';
import { answered, partDone, failCount, assessStatus, missingNotes, expOf, canEdit, EDIT_DAYS } from '../logic.js';
import { FixDialog } from './fix.js';

function useAssessment(id) {
  return useData(async () => { const a = await store.getAssessment(id); if (!a) throw new Error('ไม่พบแบบประเมินนี้'); const [p, devs] = await Promise.all([store.getPatient(a.patient_id), store.listDevices(a.patient_id)]); return { a, p, devs }; }, [id]);
}

const RL = { p: ['✓ ผ่าน', 'ok'], f: ['✕ ไม่ผ่าน', 'bad'], n: ['N/A', 'idle'] };

// Devices when this assessment was submitted; older records fall back to today's device list
function devicesAt(a, devs) {
  const s = a.results._dev;
  if (s && s.devs && a.submitted) return { list: s.devs, ett: s.ett, fall: s.fall, exact: true };
  return { list: devs.filter((d) => d.start_date <= a.date && (!d.removed_at || d.removed_at >= a.date)).map((d) => ({ type: d.type, start_date: d.start_date, exp_date: expOf(d) })), exact: false };
}

export function Result({ user, alerts, params, query, onChanged }) {
  const [tab, setTab] = useState('sum'); const [fix, setFix] = useState(null);
  const d = useAssessment(params.id); const back = String(query.from || '').startsWith('/') ? query.from : '/';
  if (d.loading && !d.data) return html`<div class="phone"><${AppBar} back=${back} alerts=${alerts} /><${Spinner} /></div>`;
  if (d.error) return html`<div class="phone"><${AppBar} back=${back} alerts=${alerts} /><div class="content"><${ErrorBox} error=${d.error} /></div></div>`;
  const { a, p, devs } = d.data; const dv = devicesAt(a, devs); const fall = FALL[dv.exact ? dv.fall : (p.baseline || {}).fall];
  const n = answered(a); const pct = Math.round(n / TOTAL * 100); const fails = failCount(a); const noNote = missingNotes(a).length;
  const complete = assessStatus(a) === 'done'; const mayEdit = canEdit(user, a);
  const left = n < TOTAL ? 'ค้าง ' + (TOTAL - n) + ' ข้อ' : 'ยังไม่ระบุปัญหา ' + noNote + ' ข้อ';
  const failRow = (it) => { const r = a.results[it.id]; return html`<div class="small" style="margin: 6px 0 0 30px; display: flex; flex-direction: column; gap: 4px; align-items: flex-start"><span style="color: var(--bad)">✕ ${it.t}${r.note ? ' — ' + r.note : ''}</span>
    ${r.fixed ? html`<span style="color: var(--ok)">✓ แก้ไขแล้ว: ${r.fixed.note} <span class="xs muted">(${r.fixed.by} · ${thShort(r.fixed.at)} ${hhmm(r.fixed.at)} น.)</span></span>` : mayEdit && html`<button class="btn sm green noprint" onClick=${() => setFix(it)}>✓ แก้ไขแล้ว</button>`}</div>`; };
  return html`<div class="phone">
    <${AppBar} back=${back} alerts=${alerts} title="ผลการประเมิน" sub=${p.code + ' · เตียง ' + p.bed} right=${html`<button class="iconbtn" aria-label="พิมพ์" onClick=${() => print()}><${Icon} d=${IC.print} /></button>`} />
    <div class="content split even">
      <div class="side">
      <section class="card"><div class="row"><span class=${'tile ' + (complete ? 'ok' : 'warn')} style="width: 46px; height: 46px"><${Icon} d=${complete ? IC.check : IC.clock} size=${26} /></span>
          <div style="flex: 1"><b style="font-size: 20px">${complete ? 'ประเมินครบแล้ว' : 'ยังไม่ครบ'}</b><div class="small muted">${complete ? (fails ? 'มีข้อไม่ผ่าน ' + fails + ' ข้อ' : 'ไม่มีข้อไม่ผ่าน') : left}</div></div><b style="font-size: 28px; color: var(--teal-d)">${pct}%</b></div>
        <div class="small" style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; border-top: 1px solid #E3EEF1; padding-top: 10px">
          <span><b>${p.code}</b> · เตียง ${p.bed}</span><span>${thDate(a.date)}</span><span>${shiftOf(a.shift).name}</span><span>บันทึก ${a.updated_at ? hhmm(a.updated_at) + ' น.' : '-'}</span>
          <span style="grid-column: 1 / -1">ผู้ประเมิน ${a.mode === 2 ? '2' : '1'} ท่าน: ${a.mode === 2 ? (a.part1_by || '-') + ', ' + (a.part2_by || '-') : a.part1_by || '-'}</span></div>
        ${fall && html`<div class="row small"><span style="flex: 1">ระดับเสี่ยงพลัดตก</span><span class=${'pill ' + fall[1]}>${fall[0]}</span></div>`}</section>
      <div class="grid2">${[[1, 15], [2, 21]].map(([k, t]) => { const x = partDone(a, k); return html`<div class=${'card ' + (x === t ? 'ok' : 'warn')} style="text-align: center; gap: 2px"><b>Part ${k}</b><b style="font-size: 22px">${x}/${t}</b><span class="xs">${Math.round(x / t * 100)}%</span></div>`; })}</div>
      ${(dv.list.length > 0 || dv.ett) && html`<section class="card"><h2>รายการอุปกรณ์ (ขณะประเมิน)</h2>
        ${dv.ett && html`<div class="row small"><b style="flex: 1">ETT / TT</b><span>${dv.ett}</span></div>`}
        ${dv.list.map((x) => { const e = x.exp_date; const bad = e && e < a.date; return html`<div class="row small"><span style="flex: 1"><b>${(DEV_TYPES[x.type] || { name: x.type }).name}</b><br /><span class="xs muted">เริ่ม ${thShort(x.start_date)}</span></span><span class=${'pill ' + (bad ? 'bad' : e ? 'ok' : 'idle')}>${e ? 'Exp ' + thShort(e) : 'ไม่มีวัน Exp'}</span></div>`; })}
        ${!dv.exact && html`<div class="xs muted">แบบประเมินนี้ไม่มีข้อมูลอุปกรณ์ ณ ตอนนั้น จึงแสดงจากรายการปัจจุบัน</div>`}</section>`}
      </div>
      <div class="main">
      <div class="seg noprint" style="grid-template-columns: 1fr 1fr" role="tablist">${[['sum', 'สรุปผล'], ['all', 'รายละเอียดรายการ']].map(([k, l]) => html`<button role="tab" aria-selected=${tab === k} class=${tab === k ? 'on' : ''} onClick=${() => setTab(k)}>${l}</button>`)}</div>
      <section class="card" style="gap: 4px"><h2 style="margin-bottom: 4px">${tab === 'sum' ? 'ผลราย Goal' : 'ผลทุกข้อ (36 ข้อ)'}</h2>
        ${GOALS.map((g, i) => { const its = ALL_ITEMS.filter((it) => it.gi === i); const dn = its.filter((it) => a.results[it.id] && a.results[it.id].s).length; const f = its.filter((it) => a.results[it.id] && a.results[it.id].s === 'f');
          const cls = dn < its.length ? 'warn' : f.length ? 'bad' : 'ok'; const label = dn < its.length ? 'ค้าง ' + (its.length - dn) : f.length ? 'ไม่ผ่าน ' + f.length : '✓ ผ่าน';
          return html`<div style="padding: 8px 0; border-top: 1px solid #EEF4F6"><div class="row">
            <span class="tile" style=${{ width: '32px', height: '32px', background: T[g.tone][0], color: T[g.tone][1] }}><${Icon} d=${g.icon} size=${18} /></span>
            <span class="small" style="flex: 1"><b>G${i + 1}</b> ${g.title} <span class="xs muted">(${dn}/${its.length})</span></span><span class=${'pill ' + cls}>${label}</span></div>
            ${tab === 'sum' ? f.map(failRow) : its.map((it) => { const r = a.results[it.id] || {}; const l = RL[r.s] || ['ยังไม่ประเมิน', 'warn'];
              return html`<div style="padding: 6px 0 0 8px"><div class="row small" style="align-items: flex-start"><span style="flex: 1">${it.ii + 1}. ${it.t}${r.by ? html` <span class="xs muted">(${r.by})</span>` : ''}</span><span class=${'pill ' + l[1]}>${l[0]}</span></div>${r.s === 'f' && failRow(it)}</div>`; })}</div>`; })}
      </section>
      ${!mayEdit && html`<div class="xs muted">เกิน ${EDIT_DAYS} วันแล้ว แก้ไขได้เฉพาะหัวหน้าหอ</div>`}
      <div class=${(mayEdit ? 'grid3' : 'grid2') + ' noprint'}>
        ${mayEdit && html`<a class="btn sm" href=${'#/assess/' + a.id}>${complete ? 'แก้ไขผล' : 'ประเมินต่อ'}</a>`}
        <a class="btn sm" href=${'#/history/' + p.id}>ประวัติ</a>
        <a class="btn sm blue" href="#/">หน้าหลัก</a></div>
      </div>
    </div>
    <${Nav} active="/report" alerts=${alerts} />
    ${fix && html`<${FixDialog} a=${a} it=${fix} title=${'เตียง ' + p.bed + ' · ' + p.code} user=${user} onClose=${() => setFix(null)} onDone=${() => { setFix(null); d.reload(); if (onChanged) onChanged(); }} />`}
  </div>`;
}

export function Parts({ alerts, params }) {
  const d = useAssessment(params.id);
  if (d.loading && !d.data) return html`<div class="phone"><${AppBar} back="/" alerts=${alerts} /><${Spinner} /></div>`;
  if (d.error) return html`<div class="phone"><${AppBar} back="/" alerts=${alerts} /><div class="content"><${ErrorBox} error=${d.error} /></div></div>`;
  const { a, p } = d.data;
  const card = (pp, tot, who) => { const dn = partDone(a, pp); const full = dn === tot; const dash = (dn / tot) * 94.2;
    return html`<div class="card" style=${{ flexDirection: 'row', alignItems: 'center', gap: '12px', background: full ? 'linear-gradient(115deg,#EAF8EE,#F6FCF8)' : 'linear-gradient(115deg,#FFF4E0,#FFFBF2)', border: '1.5px solid ' + (full ? '#A9DDBC' : '#F2D08A') }}>
      <svg role="img" aria-label=${'ความคืบหน้า ' + dn + ' จาก ' + tot} width="62" height="62" viewBox="0 0 36 36" style="flex: none"><circle cx="18" cy="18" r="15" fill="#fff" stroke="#EEE6D2" stroke-width="4"></circle>
        <circle cx="18" cy="18" r="15" fill="none" stroke=${full ? '#17663A' : '#E88A1A'} stroke-width="4" stroke-linecap="round" stroke-dasharray=${dash + ' 94.2'} transform="rotate(-90 18 18)"></circle>
        <text x="18" y="21" text-anchor="middle" font-size="8.5" font-weight="700" fill="#12324A" font-family="Prompt, sans-serif">${dn}/${tot}</text></svg>
      <div style="flex: 1; min-width: 0"><b style="font-size: 19.5px">Part ${pp}</b> <span class="xs muted">${PART_RANGE[pp]}</span><br />
        <span class=${'pill ' + (full ? 'ok' : 'warn')}>${full ? '✓ ครบ ' + dn + '/' + tot : 'ค้าง ' + (tot - dn) + ' ข้อ จาก ' + tot}</span><div class="xs muted">โดย ${who || 'ยังไม่ระบุ'}</div></div>
      <a class=${'btn sm ' + (full ? '' : 'primary')} href=${'#/assess/' + a.id}>${full ? 'แก้ไข' : 'ประเมินต่อ ▶'}</a></div>`; };
  return html`<div class="phone">
    <${AppBar} back="/" alerts=${alerts} />
    <div class="content">
      <section class="hero"><${Nurse} pose="tablet" w=${86} />
        <div style="flex: 1; padding-bottom: 16px"><div class="bubble pop"><b style="font-size: 19.5px; color: var(--teal-d)">เลือกส่วนการประเมิน</b><div class="xs muted" style="letter-spacing: .04em; font-weight: 600">SELECT PART / CONTINUE</div></div></div>
        <div style="align-self: center"><${Bed} w=${80} /></div></section>
      <section class="card small" style="flex-direction: row; flex-wrap: wrap; gap: 6px 12px; align-items: center"><span>${thDate(a.date)}</span><span class="pill warn">${shiftOf(a.shift).name}</span><b>เตียง ${p.bed} · Code ${p.code}</b></section>
      <div class="dgrid2">${card(1, 15, a.part1_by)}${card(2, 21, a.part2_by)}</div>
      <a class="btn" href=${'#/result/' + a.id}><${Icon} d=${IC.chart} size=${18} />ดูผลรวมการประเมิน ›</a>
    </div>
    <${Nav} active="/start" alerts=${alerts} />
  </div>`;
}
