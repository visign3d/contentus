-- Migration: Add model_3d content type to public.contents

alter table public.contents
  drop constraint if exists contents_type_check;

alter table public.contents
  add constraint contents_type_check check (type in (
    'text',
    'image_url',
    'youtube_video_url',
    'twitter_link',
    'news',
    'travel_destination',
    'audio_url',
    'infographic',
    'virtual_id',
    'model_3d'
  ));
