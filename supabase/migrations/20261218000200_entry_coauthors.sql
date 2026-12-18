-- =============================================================================
-- Several authors of one entry (owner, 2026-12-18)
-- =============================================================================
--
-- An entry had one author profile (entries.author_id), so a text written by
-- more people could show only one biography at its end.
--
-- 1. entries.coauthor_ids: the further author profiles, in the order they are
--    shown after the lead author. An array (like map_layers), not a join table:
--    the order is the content, and a second path between entries and authors
--    would make the app's `authors(...)` embed ambiguous. A deleted profile is
--    simply not found any more and is left out.
-- 2. entry_preview_coauthors(token): the same profiles for a preview link, with
--    the token check of entry_preview_parts().
--
-- Expand-only: a column with a default and a new function; the running app
-- doesn't notice either. Tests: supabase/tests/rls.test.mjs (preview, grants).
-- =============================================================================

alter table public.entries
  add column coauthor_ids uuid[] not null default '{}'
    constraint entries_coauthor_ids_check
    check (cardinality(coauthor_ids) <= 12 and array_position(coauthor_ids, null) is null);
grant select (coauthor_ids) on public.entries to anon;

create function public.entry_preview_coauthors(p_token text)
returns table (name text, photo_url text, bio text, positionality text, works_html text)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select a.name, a.photo_url, a.bio, a.positionality, a.works_html
  from preview_links l
  join entries e on e.id = l.entry_id
  cross join unnest(e.coauthor_ids) with ordinality as c (author_id, n)
  join authors a on a.id = c.author_id
  where p_token ~ '^[0-9a-f]{64}$'
    and l.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and l.expires_at > now()
  order by c.n;
$$;

revoke execute on function public.entry_preview_coauthors(text) from public;
grant execute on function public.entry_preview_coauthors(text) to anon, authenticated;
