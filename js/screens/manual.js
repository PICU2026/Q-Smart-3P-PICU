// คู่มือการใช้งาน (5 หัวข้อ)
import { html, useState, Icon, IC, Nurse, AppBar, Nav } from '../ui.js';
import { CONTACTS, VIDEOS } from '../settings.js';
import { EDIT_DAYS } from '../logic.js';

const Steps = ({ list }) => html`<ol style="margin: 0; padding-left: 24px; display: flex; flex-direction: column; gap: 8px; line-height: 1.55">${list.map((x) => html`<li>${x}</li>`)}</ol>`;
const Item = ({ d, t, s }) => html`<div class="row" style="align-items: flex-start"><span class="tile info"><${Icon} d=${d} /></span><span style="flex: 1; line-height: 1.5"><b>${t}</b><br />${s}</span></div>`;
const wait = (t) => html`<div class="alertbox warn">${t}</div>`;
const isLink = (v) => /^(https?:|mailto:|tel:)/.test(v);

const TOPICS = [
  ['start', 'เริ่มต้นใช้งาน / แนะนำปุ่ม', IC.home, () => html`
    <${Item} d=${IC.home} t="หน้าหลัก" s="ดูสถานะทุกเตียงของเวรนี้ กดที่ช่องผู้ป่วยเพื่อดูประวัติและภาพรวม" />
    <${Item} d=${IC.clip} t="ประเมิน" s="เริ่มหรือทำแบบประเมินต่อ" />
    <${Item} d=${IC.steth} t="อุปกรณ์" s="เพิ่ม เปลี่ยน ถอดอุปกรณ์ และดูวันหมดอายุ" />
    <${Item} d=${IC.bell} t="แจ้งเตือน" s="ข้อไม่ผ่านที่ยังไม่แก้ อุปกรณ์หมดอายุ และงานค้างจากเวรก่อน" />
    <${Item} d=${IC.chart} t="รายงาน / KPI" s="ผลรายเตียง ราย Goal และภาพรวมของหอ" />
    <${Item} d=${IC.users} t="จัดการผู้ป่วย" s="รับใหม่ เปลี่ยนเตียง ย้ายออก และรับกลับ" />
    <${Item} d=${IC.history} t="ประวัติย้อนหลัง" s="ดูการประเมินที่ผ่านมา รวมถึงผู้ป่วยที่ย้ายออกแล้ว" />`],
  ['assess', 'วิธีการประเมิน', IC.clip, () => html`<${Steps} list=${[
    'กด "ประเมิน" แล้วเลือกวันที่ เวร เตียง และจำนวนผู้ประเมิน (1 หรือ 2 คน)',
    'ถ้าประเมิน 2 คน แบ่งเป็น Part 1 (G1–G4) และ Part 2 (G5–G9) เปิดพร้อมกันคนละเครื่องได้',
    'แต่ละข้อเลือก ผ่าน / ไม่ผ่าน / N/A ระบบบันทึกให้ทันที',
    'ข้อที่ "ไม่ผ่าน" ต้องระบุปัญหาหรือการแก้ไข จึงจะส่งผลได้',
    'ถ้าอุปกรณ์หมดอายุ จะกด "ผ่าน" ไม่ได้ ให้กด "เปลี่ยน" เพื่อบันทึกอุปกรณ์ใหม่ หรือเลือก "ไม่ผ่าน"',
    'ครบ 36 ข้อแล้วกด "ส่งผลประเมิน"',
    'เมื่อแก้ปัญหาแล้ว ไปที่หน้าแจ้งเตือน กด "แก้ไขแล้ว" และระบุวิธีแก้'
  ]} /><div class="small muted">แก้ผลย้อนหลังได้ ${EDIT_DAYS} วัน เกินกว่านั้นเฉพาะหัวหน้าหอ</div>`],
  ['export', 'วิธีการ Export (Excel)', IC.excel, () => html`<${Steps} list=${[
    'กด "Export (Excel)" ที่หน้าหลัก แล้วกดปุ่ม Export Excel สีเขียว',
    'เลือกแบบ "ภาพรวมทั้งหมด" หรือ "ตาม Goal"',
    'เลือกช่วงวันที่และเวร แล้วกด Export Excel (.csv)',
    'เปิดไฟล์ที่ดาวน์โหลดด้วย Excel',
    'ถ้าต้องการเฉพาะผู้ป่วยคนเดียว เปิด "ประวัติย้อนหลัง" เลือกผู้ป่วย แล้วกด Export ด้านล่าง'
  ]} />`],
  ['video', 'วิดีโอสาธิต', IC.video, () => (VIDEOS.length ? VIDEOS.map(([t, u]) => html`<a class="btn" href=${u} target="_blank" rel="noopener"><${Icon} d=${IC.play} size=${16} />${t}</a>`) : wait('ยังไม่มีวิดีโอสาธิต'))],
  ['contact', 'ติดต่อทีมพัฒนา / แจ้งปัญหา', IC.chat, () => html`<div class="small">แจ้งปัญหาหรือข้อเสนอแนะ โดยบอกหน้าที่พบปัญหา เวลา และสิ่งที่กด ห้ามส่งชื่อหรือ HN ของผู้ป่วย</div>
    ${CONTACTS.length ? CONTACTS.map(([k, v]) => html`<div class="row" style="justify-content: space-between"><span class="muted">${k}</span>${isLink(v) ? html`<a href=${v} target="_blank" rel="noopener">${v.replace(/^(mailto:|tel:)/, '')}</a>` : html`<b>${v}</b>`}</div>`) : wait('ยังไม่ได้ระบุช่องทางติดต่อ')}`]
];

export function Manual({ alerts }) {
  const [open, setOpen] = useState('start');
  return html`<div class="phone"><${AppBar} back="/" alerts=${alerts} sub="คู่มือการใช้งาน" />
    <div class="content">
      <section class="hero"><${Nurse} pose="wave" w=${84} /><div style="flex: 1; padding-bottom: 16px"><b style="font-size: 22px; color: var(--teal-d)">คู่มือการใช้งาน</b><div class="small muted">เลือกหัวข้อที่ต้องการ</div></div></section>
      ${TOPICS.map(([k, t, icon, Body]) => html`<section class="goal"><button class="head" aria-expanded=${open === k} onClick=${() => setOpen(open === k ? '' : k)}>
        <span class="tile info"><${Icon} d=${icon} /></span><b style="flex: 1">${t}</b><span style=${{ display: 'flex', transform: 'rotate(' + (open === k ? 90 : 0) + 'deg)' }}><${Icon} d=${IC.next} size=${18} /></span></button>
        ${open === k && html`<div style="padding: 4px 14px 16px; display: flex; flex-direction: column; gap: 12px">${Body()}</div>`}</section>`)}
    </div><${Nav} active="/manual" alerts=${alerts} /></div>`;
}
