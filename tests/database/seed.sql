-- Run before the Novo migration. All identities and content are synthetic.
insert into auth.users (id) values
 ('00000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-000000000002'),
 ('00000000-0000-4000-8000-000000000003');
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
insert into public.campaigns (id,name,owner_id)
values ('00000000-0000-4000-8000-000000000011','Clássico fictício','00000000-0000-4000-8000-000000000001');
insert into public.campaign_members values
 ('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000002','player',now());
insert into public.characters (id,campaign_id,owner_user_id,kind,name,sheet,created_by)
values ('00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000011',
 '00000000-0000-4000-8000-000000000002','player','Ficha legada',
 '{"char":{"name":"Ficha legada","level":7},"resources":{"pv":0},"attrs":{"CON":-1},"notes":"Preservar exatamente"}',
 '00000000-0000-4000-8000-000000000002');
create schema fixture;
create table fixture.before_character as select * from public.characters;
create table fixture.before_campaign as select * from public.campaigns;
