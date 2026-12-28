-- Run on the disposable test database after the migration. Never use production.
begin;
do $$
begin
  if exists(select to_jsonb(c) from public.characters c except select to_jsonb(b) from fixture.before_character b)
    or exists(select to_jsonb(b) from fixture.before_character b except select to_jsonb(c) from public.characters c)
  then raise exception 'Migration changed legacy character rows'; end if;
  if exists(select to_jsonb(c)-'system_version' from public.campaigns c except select to_jsonb(b) from fixture.before_campaign b)
    or exists(select to_jsonb(b) from fixture.before_campaign b except select to_jsonb(c)-'system_version' from public.campaigns c)
  then raise exception 'Migration changed legacy campaign fields'; end if;
  if exists(select 1 from public.campaigns where system_version is not null)
  then raise exception 'Migration backfilled legacy campaign'; end if;
  if has_function_privilege('anon','public.create_novo_campaign(text,text)','EXECUTE')
  then raise exception 'Anonymous user can create Novo campaign'; end if;
  if not exists(select 1 from quimera_release_backup_20261227.verification
    where campaigns=1 and characters=1 and campaign_members=2 and folders=0)
  then raise exception 'Recovery snapshot counts are wrong'; end if;
  if exists(select to_jsonb(c) from fixture.before_character c
    except select to_jsonb(b) from quimera_release_backup_20261227.characters b)
  then raise exception 'Recovery snapshot did not preserve character'; end if;
  if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='quimera_release_backup_20261227' and c.relkind='r' and not c.relrowsecurity)
  then raise exception 'Recovery snapshot RLS not active'; end if;
  if has_schema_privilege('anon','quimera_release_backup_20261227','USAGE')
     or has_schema_privilege('authenticated','quimera_release_backup_20261227','USAGE')
     or has_table_privilege('anon','quimera_release_backup_20261227.characters','SELECT')
     or has_table_privilege('authenticated','quimera_release_backup_20261227.characters','SELECT')
  then raise exception 'Recovery snapshot exposed to app user'; end if;
  if exists(select 1 from pg_roles where rolname='service_role') then
    if has_schema_privilege('service_role','quimera_release_backup_20261227','USAGE')
       or has_table_privilege('service_role','quimera_release_backup_20261227.characters','SELECT')
    then raise exception 'Recovery snapshot exposed to API service role'; end if;
  end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare classic uuid; novo uuid; code text;
begin
  classic:=public.create_campaign('Outra clássica',null);
  if (select coalesce(system_version,'classic') from public.campaigns where id=classic)<>'classic'
  then raise exception 'Classic RPC changed'; end if;
  novo:=public.create_novo_campaign('Novo fictício',null);
  if (select system_version from public.campaigns where id=novo)<>'novo'
  then raise exception 'Novo RPC failed'; end if;
  if not exists(select 1 from public.campaign_members where campaign_id=novo and role='master')
  then raise exception 'Creator membership missing'; end if;
  perform set_config('fixture.novo',novo::text,true);
  select invite_code into code from public.campaigns where id=novo;
  perform set_config('fixture.code',code,true);
  insert into public.characters (id,campaign_id,kind,name,sheet,created_by)
    values ('00000000-0000-4000-8000-000000000022',novo,'npc','NPC fictício','{"quimeraSystem":"novo"}',auth.uid());
  begin
    insert into public.characters (campaign_id,kind,name,sheet,created_by)
      values (novo,'npc','Inválido','{}',auth.uid());
    raise exception 'Mixed version accepted';
  exception when check_violation then null; end;
  begin
    insert into public.characters (campaign_id,kind,name,sheet,created_by)
      values (classic,'npc','Inválido','{"quimeraSystem":"future"}',auth.uid());
    raise exception 'Unknown version accepted';
  exception when check_violation then null; end;
  begin
    update public.campaigns set system_version='novo' where id=classic;
    raise exception 'Version mutation accepted';
  exception when check_violation then null; end;
  begin
    update public.characters set campaign_id=novo where id='00000000-0000-4000-8000-000000000021';
    raise exception 'Campaign transfer accepted';
  exception when check_violation then null; end;
  begin
    update public.characters set sheet='{}' where id='00000000-0000-4000-8000-000000000022';
    raise exception 'Stale classic tab saved into Novo';
  exception when check_violation then null; end;
  begin
    update public.characters set sheet='{"quimeraSystem":"novo","char":{"armor":0},"creation":{"enabled":false}}'
      where id='00000000-0000-4000-8000-000000000022';
    raise exception 'Classic defaults with retained marker accepted';
  exception when check_violation then null; end;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare novo uuid:=current_setting('fixture.novo')::uuid; affected integer;
begin
  if exists(select 1 from public.campaigns where id=novo) then raise exception 'Non-member sees campaign'; end if;
  perform public.join_campaign_by_code(current_setting('fixture.code'));
  if not exists(select 1 from public.campaigns where id=novo) then raise exception 'Invite failed'; end if;
  if exists(select 1 from public.characters where id='00000000-0000-4000-8000-000000000022')
  then raise exception 'Player sees private NPC'; end if;
  insert into public.characters(id,campaign_id,owner_user_id,kind,name,sheet,created_by)
    values ('00000000-0000-4000-8000-000000000023',novo,auth.uid(),'player','Ficha nova','{"quimeraSystem":"novo","resources":{"pv":8}}',auth.uid());
  update public.characters set sheet='{"quimeraSystem":"novo","resources":{"pv":7}}'
    where id='00000000-0000-4000-8000-000000000023';
  get diagnostics affected=row_count;
  if affected<>1 then raise exception 'Player cannot save own sheet'; end if;
  update public.characters set name='Inválido' where id='00000000-0000-4000-8000-000000000022';
  get diagnostics affected=row_count;
  if affected<>0 then raise exception 'Player changed NPC'; end if;
  begin
    insert into public.characters(campaign_id,owner_user_id,kind,name,sheet,created_by)
      values(novo,auth.uid(),'npc','Inválido','{"quimeraSystem":"novo"}',auth.uid());
    raise exception 'Player created NPC';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  if exists(select 1 from public.characters) then raise exception 'Other user sees character rows'; end if;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare affected integer;
begin
  update public.characters set sheet='{"quimeraSystem":"novo","resources":{"pv":6}}'
    where id='00000000-0000-4000-8000-000000000023';
  get diagnostics affected=row_count;
  if affected<>1 then raise exception 'Master cannot edit player sheet'; end if;
  -- Old characters are still editable using exactly their legacy format.
  update public.characters set sheet='{"resources":{"pv":1},"char":{"level":7}}'
    where id='00000000-0000-4000-8000-000000000021';
  get diagnostics affected=row_count;
  if affected<>1 then raise exception 'Classic update blocked'; end if;
end $$;
reset role;
rollback;
select 'PASS: legacy unchanged, isolated versions, invitation and row permissions' as result;
