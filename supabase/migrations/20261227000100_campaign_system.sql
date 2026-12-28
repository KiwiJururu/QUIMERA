-- No backfill. Existing campaigns and the original create_campaign RPC
-- retain the classic rules. No character records are modified here.
begin;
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
create trigger check_character_system before insert or update of campaign_id, sheet
  on public.characters for each row execute function public.check_character_system();
commit;
