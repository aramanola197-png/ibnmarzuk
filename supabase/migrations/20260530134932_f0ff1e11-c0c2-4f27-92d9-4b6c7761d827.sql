
-- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile insert" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid());

-- auto create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- project type enum
create type public.project_type as enum ('bounty','hackathon','client','startup','content','code','auto');
create type public.project_status as enum ('pending','running','complete','failed');
create type public.run_stage as enum ('ingest','research','strategy','code','content','audit');
create type public.input_kind as enum ('text','url','pdf','docx','image','github','brief');

-- projects
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  type public.project_type not null default 'auto',
  input_kind public.input_kind not null default 'text',
  input_payload text not null,
  status public.project_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_user_id_idx on public.projects(user_id, created_at desc);
grant select, insert, update, delete on public.projects to authenticated;
grant all on public.projects to service_role;
alter table public.projects enable row level security;
create policy "own projects select" on public.projects for select to authenticated using (user_id = auth.uid());
create policy "own projects insert" on public.projects for insert to authenticated with check (user_id = auth.uid());
create policy "own projects update" on public.projects for update to authenticated using (user_id = auth.uid());
create policy "own projects delete" on public.projects for delete to authenticated using (user_id = auth.uid());

-- runs
create table public.runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  stage public.run_stage not null,
  status public.project_status not null default 'pending',
  started_at timestamptz,
  finished_at timestamptz,
  error text,
  created_at timestamptz not null default now()
);
create index runs_project_idx on public.runs(project_id);
grant select, insert, update, delete on public.runs to authenticated;
grant all on public.runs to service_role;
alter table public.runs enable row level security;
create policy "own runs select" on public.runs for select to authenticated using (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));
create policy "own runs insert" on public.runs for insert to authenticated with check (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));
create policy "own runs update" on public.runs for update to authenticated using (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));

-- artifacts
create table public.artifacts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  tab text not null,
  kind text not null,
  title text not null,
  content_md text,
  content_json jsonb,
  created_at timestamptz not null default now()
);
create index artifacts_project_idx on public.artifacts(project_id, created_at);
grant select, insert, update, delete on public.artifacts to authenticated;
grant all on public.artifacts to service_role;
alter table public.artifacts enable row level security;
create policy "own artifacts select" on public.artifacts for select to authenticated using (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));
create policy "own artifacts insert" on public.artifacts for insert to authenticated with check (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));
create policy "own artifacts delete" on public.artifacts for delete to authenticated using (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));
