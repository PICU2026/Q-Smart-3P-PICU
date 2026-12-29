// "แก้ไขแล้ว": record how a failed item was corrected (used by the alerts and result screens)
import { html, useState, Overlay, toast } from '../ui.js';
import { store } from '../store.js';

export function FixDialog({ a, it, title, user, onClose, onDone }) {
  const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  const r = a.results[it.id] || {};
  const save = async () => {
    if (!note.trim()) { toast('กรุณาระบุว่าแก้ไขอย่างไร'); return; }
    setBusy(true);
    try { await store.patchAssessment(a.id, { [it.id]: { fixed: { by: user.name, at: new Date().toISOString(), note: note.trim() } } }, {}); toast('บันทึกการแก้ไขแล้ว'); onDone(); }
    catch (x) { toast('บันทึกไม่สำเร็จ: ' + x.message); setBusy(false); }
  };
  return html`<${Overlay} bottom label="บันทึกการแก้ไข" onClose=${onClose}>
    <b style="font-size: 19px; color: var(--ok)">บันทึกว่าแก้ไขแล้ว</b>
    <div class="small"><b>${title}</b><br />G${it.gi + 1} ข้อ ${it.ii + 1} · ${it.t}</div>
    ${r.note && html`<div class="small bad" style="border-radius: 12px; padding: 8px 12px">ปัญหา: ${r.note}</div>`}
    <label class="field">แก้ไขอย่างไร *<textarea class="input" rows="3" value=${note} onInput=${(e) => setNote(e.target.value)} placeholder="เช่น เปลี่ยน filter ใหม่แล้ว"></textarea></label>
    <div class="grid2" style="grid-template-columns: 1fr 1.6fr"><button class="btn" onClick=${onClose}>ยกเลิก</button><button class="btn green" disabled=${busy} onClick=${save}>บันทึกการแก้ไข</button></div>
  </${Overlay}>`;
}
