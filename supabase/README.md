# Supabase

## First-time setup
1. Create a Supabase project at https://supabase.com (free tier is fine for 10 users).
2. Copy the project URL and anon key into `website/.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```
3. Auth → Providers: enable **Email (magic link)** and **Google**.
4. Auth → URL Configuration: add `http://localhost:3000/auth/callback` to redirect URLs.

## Running migrations
```bash
# install CLI once
brew install supabase/tap/supabase

# from the project root
supabase link --project-ref YOUR_REF
supabase db push   # applies everything in supabase/migrations
```

Or paste the SQL from each `migrations/*.sql` into the Supabase SQL editor in order.

## Bootstrap your org and admin user
After first login, run this in the SQL editor (replace YOUR_USER_ID — find it in `auth.users`):

```sql
with new_org as (
  insert into public.organizations (name) values ('Dru''s Team')
  returning id
)
insert into public.memberships (org_id, user_id, role)
select id, 'YOUR_USER_ID'::uuid, 'admin' from new_org;
```
