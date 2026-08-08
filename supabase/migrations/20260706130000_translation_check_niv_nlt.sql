-- The app now offers NIV and NLT (served via the bible-chapter edge function).
-- Without them in this check, a signed-in reader on NIV/NLT fails the WHOLE
-- user_preferences upsert — notification and reader settings stop syncing too.
alter table public.user_preferences
  drop constraint if exists user_preferences_bible_translation_check;

alter table public.user_preferences
  add constraint user_preferences_bible_translation_check
  check (
    bible_translation in (
      'web',
      'niv',
      'nlt',
      'kjv',
      'asv',
      'webbe',
      'bbe',
      'darby',
      'dra',
      'oeb-us',
      'oeb-cw',
      'ylt'
    )
  );
