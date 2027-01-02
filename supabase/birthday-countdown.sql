-- Hourly countdown to Ahmad's birthday, midnight of 3 January 2027 in Egypt.
-- Run once in the Supabase SQL editor. Each hour it adds a row to `changes`, and
-- the existing webhook turns that into a notification. It removes its own schedule
-- after the midnight message.
--
-- To stop it early:  select cron.unschedule('birthday-countdown');

create extension if not exists pg_cron;

create or replace function public.birthday_countdown() returns void
language plpgsql set search_path = '' as $$
declare
  hours int := round(extract(epoch from (timestamptz '2027-01-03 00:00+02' - now())) / 3600);
  -- Position n is sent when n hours are left.
  messages text[] := array[
    'ساعة واحدة! اللي لسه مفكرش في هدية، يفكر في عذر مقنع 😅',
    'ساعتين بس. التورتة مش هتشتري نفسها يا جماعة 🎂',
    'فاضل ٣ ساعات. أحمد عامل نفسه مش مهتم.. بس هو بيعدّ الدقايق 👀',
    'فاضل ٤ ساعات. ابدأوا سخّنوا صوتكم للـ "سنة حلوة يا جميل" 🎤',
    'فاضل ٥ ساعات. الهدية الغالية مقبولة، والرخيصة هنتكلم فيها 🎁',
    'فاضل ٦ ساعات على أهم حدث في السنة (حسب كلام أحمد) 😎',
    'فاضل ٧ ساعات. ده مش تهديد، ده مجرد تذكير.. المرة دي 😇',
    'فاضل ٨ ساعات. "نسيت" مش إجابة مقبولة من دلوقتي 🙅',
    'فاضل ٩ ساعات. لسه فيه وقت تعملوا نفسكم فاكرين من بدري 😉',
    'فاضل ١٠ ساعات. العد التنازلي بدأ ومفيش هروب ⏳'
  ];
  message text;
begin
  if hours between 1 and array_length(messages, 1) then
    message := messages[hours];
  elsif hours = 0 then
    message := 'كل سنة وأنا طيب 🥳 دلوقتي مسموح تبعتوا التهاني.. والفلوس كمان 💸';
  end if;

  if message is not null then
    insert into public.changes (action, list_id, list, item)
    values (
      'added',
      '00000000-0000-4000-8000-0000000b1d47',
      jsonb_build_object('id', '00000000-0000-4000-8000-0000000b1d47', 'name', '🎂 عيد ميلاد أحمد',
        'created_at', now(), 'announcement', true),
      jsonb_build_object('id', gen_random_uuid(), 'list_id', '00000000-0000-4000-8000-0000000b1d47',
        'name', message, 'quantity', 1, 'is_checked', false, 'created_at', now(), 'updated_at', now())
    );
  end if;

  if hours <= 0 and exists (select 1 from cron.job where jobname = 'birthday-countdown') then
    perform cron.unschedule('birthday-countdown');
  end if;
end $$;

-- Only the schedule may call it, not the app's users.
revoke execute on function public.birthday_countdown() from public, anon, authenticated;

select cron.schedule('birthday-countdown', '0 * * * *', 'select public.birthday_countdown()');

-- Should list one job.
select jobname, schedule, active from cron.job where jobname = 'birthday-countdown';
