-- Q-Smart 3P PICU · สิทธิ์ผู้ใช้ (รันต่อจาก schema.sql · รันซ้ำได้)
-- วิธีใช้: Supabase › SQL Editor › New query › วางทั้งไฟล์ › Run
--
-- พยาบาล (nurse)      : ประเมิน จัดการผู้ป่วยและอุปกรณ์ได้ แก้แบบประเมินย้อนหลังได้ 7 วัน ลบข้อมูลไม่ได้
-- หัวหน้า (head/admin) : แก้แบบประเมินย้อนหลังได้ทั้งหมด และลบข้อมูลได้
-- บัญชีที่ active = false : เข้าดูข้อมูลไม่ได้

-- บัญชีที่มีอยู่แล้วใช้งานต่อได้ทุกบัญชี (ตรวจบัญชีแปลกในตาราง profiles แล้วตั้ง active = false)
alter table public.profiles add column if not exists active boolean not null default true;
alter table public.profiles alter column active set default false;

-- บัญชีเก่าที่ยังไม่มีโปรไฟล์ (กันไม่ให้เข้าไม่ได้)
insert into public.profiles (id, username, display_name, active)
select u.id, u.email, split_part(u.email, '@', 1), true from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict do nothing;

-- บัญชีใหม่: เฉพาะ @picu.local ใช้ได้ทันที อีเมลอื่นต้องให้ผู้ดูแลตั้ง active = true
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, display_name, active)
  values (new.id,
          case when lower(new.email) like '%@picu.local' then split_part(new.email, '@', 1) else new.email end,
          coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
          lower(new.email) like '%@picu.local')
  on conflict (id) do nothing;
  return new;
end $$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active);
$$;
create or replace function public.is_head() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active and role in ('head', 'admin'));
$$;
create or replace function public.can_edit_day(d date) returns boolean
language sql stable set search_path = public as $$
  select public.is_head() or (public.is_staff() and d >= (now() at time zone 'Asia/Bangkok')::date - 7);
$$;
revoke execute on function public.is_staff(), public.is_head(), public.can_edit_day(date) from public, anon;
grant execute on function public.is_staff(), public.is_head(), public.can_edit_day(date) to authenticated;

-- โปรไฟล์: แก้ได้เฉพาะชื่อที่แสดงของตัวเอง (role และ active แก้ใน Table Editor เท่านั้น)
drop policy if exists "staff read profiles" on public.profiles;
create policy "staff read profiles" on public.profiles for select to authenticated using (id = auth.uid() or public.is_staff());
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;

-- ผู้ป่วยและอุปกรณ์
drop policy if exists "staff all patients" on public.patients;
drop policy if exists "patients read" on public.patients;
drop policy if exists "patients add" on public.patients;
drop policy if exists "patients edit" on public.patients;
drop policy if exists "patients delete" on public.patients;
create policy "patients read" on public.patients for select to authenticated using (public.is_staff());
create policy "patients add" on public.patients for insert to authenticated with check (public.is_staff());
create policy "patients edit" on public.patients for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "patients delete" on public.patients for delete to authenticated using (public.is_head());

drop policy if exists "staff all devices" on public.devices;
drop policy if exists "devices read" on public.devices;
drop policy if exists "devices add" on public.devices;
drop policy if exists "devices edit" on public.devices;
drop policy if exists "devices delete" on public.devices;
create policy "devices read" on public.devices for select to authenticated using (public.is_staff());
create policy "devices add" on public.devices for insert to authenticated with check (public.is_staff());
create policy "devices edit" on public.devices for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "devices delete" on public.devices for delete to authenticated using (public.is_head());

-- ประวัติอุปกรณ์: เพิ่มและอ่านได้อย่างเดียว
drop policy if exists "staff all device_events" on public.device_events;
drop policy if exists "device_events read" on public.device_events;
drop policy if exists "device_events add" on public.device_events;
create policy "device_events read" on public.device_events for select to authenticated using (public.is_staff());
create policy "device_events add" on public.device_events for insert to authenticated with check (public.is_staff() and by_user = auth.uid());

-- แบบประเมิน
drop policy if exists "staff all assessments" on public.assessments;
drop policy if exists "assessments read" on public.assessments;
drop policy if exists "assessments add" on public.assessments;
drop policy if exists "assessments edit" on public.assessments;
drop policy if exists "assessments delete" on public.assessments;
create policy "assessments read" on public.assessments for select to authenticated using (public.is_staff());
create policy "assessments add" on public.assessments for insert to authenticated with check (public.can_edit_day(date));
create policy "assessments edit" on public.assessments for update to authenticated using (public.can_edit_day(date)) with check (public.can_edit_day(date));
create policy "assessments delete" on public.assessments for delete to authenticated using (public.is_head());
