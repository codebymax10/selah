-- Keep remote preferences in sync with the translations exposed by the app.
alter table public.user_preferences
  drop constraint if exists user_preferences_bible_translation_check;

alter table public.user_preferences
  add constraint user_preferences_bible_translation_check
  check (
    bible_translation in (
      'web',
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
