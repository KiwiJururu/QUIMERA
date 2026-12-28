-- No backfill. Existing campaigns and the original create_campaign RPC
-- retain the classic rules. No character records are modified here.
begin;
-- Production launch guard: a short lock gives a consistent, internal recovery
-- snapshot and prevents a concurrent sheet edit from confusing the verification.
-- If the lock cannot be acquired quickly, the entire migration fails unchanged.
set local lock_timeout = '4s';
lock table public.campaigns, public.campaign_members, public.folders, public.characters in access exclusive mode;
do $$ begin
  if exists (select 1 from public.characters
             where coalesce(sheet->>'quimeraSystem','classic') <> 'classic') then
    raise exception 'Migração interrompida: ficha anterior com versão inesperada.'
      using errcode='23514';
  end if;
end $$;

-- Recovery copy stays inside the project, outside public/Data API schemas.
-- No user records are included in Git, sent over the network, or changed.
-- It is not an off-site backup or point-in-time recovery.
create schema quimera_release_backup_20261227;
revoke all on schema quimera_release_backup_20261227 from public, anon, authenticated;
create table quimera_release_backup_20261227.campaigns as table public.campaigns;
create table quimera_release_backup_20261227.characters as table public.characters;
create table quimera_release_backup_20261227.campaign_members as table public.campaign_members;
create table quimera_release_backup_20261227.folders as table public.folders;
alter table quimera_release_backup_20261227.campaigns enable row level security;
alter table quimera_release_backup_20261227.characters enable row level security;
alter table quimera_release_backup_20261227.campaign_members enable row level security;
alter table quimera_release_backup_20261227.folders enable row level security;
revoke all on all tables in schema quimera_release_backup_20261227 from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname='service_role') then
    execute 'revoke all on schema quimera_release_backup_20261227 from service_role';
    execute 'revoke all on all tables in schema quimera_release_backup_20261227 from service_role';
  end if;
end $$;

alter table public.campaigns add column system_version text
  check (system_version in ('classic', 'novo'));

create function public.create_novo_campaign(p_name text, p_description text default null)
returns uuid language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Entre para criar uma campanha.';
  end if;
  insert into public.campaigns (name, description, owner_id, system_version)
  values (trim(p_name), nullif(trim(p_description), ''), auth.uid(), 'novo')
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.create_novo_campaign(text,text) from public, anon;
grant execute on function public.create_novo_campaign(text,text) to authenticated;

create function public.keep_campaign_system() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if new.system_version is distinct from old.system_version then
    raise exception 'Não é possível trocar o sistema de uma campanha.' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke execute on function public.keep_campaign_system() from public, anon, authenticated;
create trigger keep_campaign_system before update of system_version on public.campaigns
  for each row execute function public.keep_campaign_system();

-- Reject mixed versions, including writes sent by a stale classic tab.
create function public.check_character_system() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  version text;
begin
  if tg_op = 'UPDATE' and new.campaign_id is distinct from old.campaign_id then
    raise exception 'Não é possível mover a ficha para outra campanha.' using errcode='23514';
  end if;
  select coalesce(system_version, 'classic') into strict version
    from public.campaigns where id = new.campaign_id;
  if version is distinct from coalesce(new.sheet->>'quimeraSystem', 'classic') then
    raise exception 'Ficha incompatível com o sistema da campanha.' using errcode='23514';
  end if;
  -- The old client merges default classic fields into the object and can retain
  -- an unknown top-level marker. Reject those classic-only fields in Novo rows
  -- even when quimeraSystem remains 'novo'. Classic rows are never normalized.
  if version = 'novo' and (
    new.sheet ?| array['luckSources','advPayments','levelPayments'] or
    (new.sheet->'char') ?| array['armor','alert','concept','inventory','luckNumber','otherResources'] or
    (new.sheet->'creation') ?| array['enabled','pa']
  ) then
    raise exception 'Ficha Novo Quimera contém campos da versão clássica. Atualize a página.' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke execute on function public.check_character_system() from public, anon, authenticated;
create trigger check_character_system before insert or update of campaign_id, sheet
  on public.characters for each row execute function public.check_character_system();
-- Verify ALL previous columns and rows before committing; the sole added
-- campaign column must be NULL, retaining the classic classification.
do $$ begin
  if exists(
    (select to_jsonb(c)-'system_version' from public.campaigns c
      except select to_jsonb(b) from quimera_release_backup_20261227.campaigns b)
    union all
    (select to_jsonb(b) from quimera_release_backup_20261227.campaigns b
      except select to_jsonb(c)-'system_version' from public.campaigns c)
  ) or exists(select 1 from public.campaigns where system_version is not null) then
    raise exception 'Migração interrompida: campanha anterior mudou.';
  end if;
  if exists(
    (select to_jsonb(c) from public.characters c
      except select to_jsonb(b) from quimera_release_backup_20261227.characters b)
    union all
    (select to_jsonb(b) from quimera_release_backup_20261227.characters b
      except select to_jsonb(c) from public.characters c)
  ) or exists(
    (select to_jsonb(c) from public.campaign_members c
      except select to_jsonb(b) from quimera_release_backup_20261227.campaign_members b)
    union all
    (select to_jsonb(b) from quimera_release_backup_20261227.campaign_members b
      except select to_jsonb(c) from public.campaign_members c)
  ) or exists(
    (select to_jsonb(c) from public.folders c
      except select to_jsonb(b) from quimera_release_backup_20261227.folders b)
    union all
    (select to_jsonb(b) from quimera_release_backup_20261227.folders b
      except select to_jsonb(c) from public.folders c)
  ) then
    raise exception 'Migração interrompida: registros anteriores mudaram.';
  end if;
end $$;
create table quimera_release_backup_20261227.verification as
  select clock_timestamp() as verified_at,
    (select count(*) from public.campaigns) as campaigns,
    (select count(*) from public.characters) as characters,
    (select count(*) from public.campaign_members) as campaign_members,
    (select count(*) from public.folders) as folders;
alter table quimera_release_backup_20261227.verification enable row level security;
revoke all on quimera_release_backup_20261227.verification from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname='service_role') then
    execute 'revoke all on quimera_release_backup_20261227.verification from service_role';
  end if;
end $$;
commit;
