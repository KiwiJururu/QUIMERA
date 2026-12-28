-- Disposable PostgreSQL test fixture. Minimal Supabase roles and auth adapter.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users(id uuid primary key, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, public to authenticated, anon;
create publication supabase_realtime;
-- Supabase's internal function is referenced by a historical migration.
create function public.rls_auto_enable() returns void language plpgsql as $$ begin return; end; $$;
