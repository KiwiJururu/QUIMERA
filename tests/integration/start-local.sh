#!/usr/bin/env bash
# This script runs only on the disposable CI runner. Never links a cloud project.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
test "${GITHUB_ACTIONS:-}" = true
tmp="$(mktemp -d)"
cd "$tmp"
supabase --version
supabase init --help >/dev/null
supabase start --help >/dev/null
supabase status --help >/dev/null
supabase init
mkdir -p supabase/migrations
cp "$root"/supabase/migrations/*.sql supabase/migrations/
# A historical hosted-only helper is not available in all CLI local images.
# Revoke it when present, without changing the checked-in migration.
cat > supabase/migrations/20260823013000_revoke_internal_rls_helper.sql <<'SQL'
do $$ begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke execute on function public.rls_auto_enable() from anon, authenticated';
  end if;
end $$;
SQL
python3 - <<'PY'
from pathlib import Path
import re
p=Path("supabase/config.toml")
s=p.read_text()
s=re.sub(r'(?m)^enable_confirmations\s*=\s*true\s*$', 'enable_confirmations = false',s)
p.write_text(s)
PY
trap 'supabase stop --no-backup >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
supabase start -x studio,imgproxy,edge-runtime,logflare,vector,supavisor,storage-api
supabase status -o env > "$tmp/fixture.env"
# CLI emits quoted local fixture environment variables; never log the keys.
set -a
source "$tmp/fixture.env"
set +a
node "$root/tests/integration/local-supabase.mjs"
