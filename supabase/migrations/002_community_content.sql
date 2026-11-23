create table public.seasons (
  id bigint generated always as identity primary key,
  number integer not null unique,
  name text not null,
  description text,
  starts_at date,
  ends_at date,
  created_at timestamptz not null default now()
);

create table public.photos (
  id bigint generated always as identity primary key,
  season_id bigint not null references public.seasons(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  image_url text not null unique check (image_url ~ '^(https://[^ ]+|(Images|icon|eventos)/[A-Za-z0-9_ .&%()/-]+\.(png|jpg|jpeg|webp|gif))$'),
  author_name text not null check (char_length(trim(author_name)) between 1 and 60),
  description text,
  created_at timestamptz not null default now()
);
create index photos_season_idx on public.photos (season_id, created_at desc);

create table public.veterans (
  id bigint generated always as identity primary key,
  minecraft_username text not null unique check (minecraft_username ~ '^[A-Za-z0-9_.]{3,16}$'),
  title text not null,
  description text,
  created_at timestamptz not null default now()
);

create table public.likes (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  photo_id bigint not null references public.photos(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, photo_id)
);
create index likes_photo_idx on public.likes (photo_id);

create table public.comments (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  photo_id bigint not null references public.photos(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 300),
  is_hidden boolean not null default false,
  moderation_reason text,
  created_at timestamptz not null default now()
);
create index comments_photo_idx on public.comments (photo_id, created_at desc);
create index comments_user_idx on public.comments (user_id);

create table public.announcements (
  id bigint generated always as identity primary key,
  type text not null check (type in ('news','event')),
  title text not null check (char_length(trim(title)) between 3 and 90),
  tag text not null check (char_length(trim(tag)) between 2 and 32),
  event_at timestamptz,
  content text not null check (char_length(trim(content)) between 3 and 280),
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id bigint generated always as identity primary key,
  type text not null default 'vip' check (type in ('vip','kit','product')),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  price numeric(10,2) not null default 0 check (price >= 0),
  duration_text text not null default '30 dias',
  tier text not null default 'VIP',
  theme text not null default 'ametista',
  image_url text,
  kit_image_url text,
  subtitle text,
  ribbon text,
  features jsonb not null default '[]'::jsonb check (jsonb_typeof(features) = 'array'),
  description jsonb not null default '[]'::jsonb check (jsonb_typeof(description) = 'array'),
  initial_kit jsonb not null default '[]'::jsonb check (jsonb_typeof(initial_kit) = 'array'),
  weekly_kit jsonb not null default '[]'::jsonb check (jsonb_typeof(weekly_kit) = 'array'),
  showcase jsonb not null default '[]'::jsonb check (jsonb_typeof(showcase) = 'array'),
  kit_images jsonb not null default '[]'::jsonb check (jsonb_typeof(kit_images) = 'array'),
  is_featured boolean not null default false,
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger announcements_touch before update on public.announcements
  for each row execute function public.touch_updated_at();
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

create trigger seasons_audit after insert or update or delete on public.seasons
  for each row execute function public.log_admin_action();
create trigger photos_audit after insert or update or delete on public.photos
  for each row execute function public.log_admin_action();
create trigger veterans_audit after insert or update or delete on public.veterans
  for each row execute function public.log_admin_action();
create trigger announcements_audit after insert or update or delete on public.announcements
  for each row execute function public.log_admin_action();
create trigger products_audit after insert or update or delete on public.products
  for each row execute function public.log_admin_action();
create trigger comments_audit after update or delete on public.comments
  for each row execute function public.log_admin_action();

alter table public.seasons enable row level security;
alter table public.photos enable row level security;
alter table public.veterans enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.announcements enable row level security;
alter table public.products enable row level security;

create policy "seasons_read" on public.seasons for select to anon, authenticated using (true);
create policy "seasons_admin_write" on public.seasons for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "photos_read" on public.photos for select to anon, authenticated using (true);
create policy "photos_admin_write" on public.photos for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "veterans_read" on public.veterans for select to anon, authenticated using (true);
create policy "veterans_admin_write" on public.veterans for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "likes_read" on public.likes for select to anon, authenticated using (true);
create policy "likes_insert_own" on public.likes for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "likes_delete_own" on public.likes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "comments_read_visible" on public.comments for select to anon, authenticated
  using (is_hidden = false or user_id = (select auth.uid()) or public.is_admin());
create policy "comments_insert_own" on public.comments for insert to authenticated
  with check (user_id = (select auth.uid()) and is_hidden = false and moderation_reason is null);
create policy "comments_delete_own_or_admin" on public.comments for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "comments_admin_moderate" on public.comments for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "announcements_read" on public.announcements for select to anon, authenticated
  using (is_published or public.is_admin());
create policy "announcements_admin_write" on public.announcements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "products_read" on public.products for select to anon, authenticated
  using (is_published or public.is_admin());
create policy "products_admin_write" on public.products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gallery', 'gallery', true, 8388608, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do nothing;

create policy "gallery_admin_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'gallery' and public.is_admin());
create policy "gallery_admin_update" on storage.objects for update to authenticated
  using (bucket_id = 'gallery' and public.is_admin());
create policy "gallery_admin_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'gallery' and public.is_admin());
