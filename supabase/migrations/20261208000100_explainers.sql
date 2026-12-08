-- =============================================================================
-- Explainers: short answers to the questions people ask about the news
-- =============================================================================
--
-- The audience strategy (2026-12) asks for a new kind of page: one question,
-- answered in a few minutes around one Atlas map or infographic, with a way
-- on to the country profile and the region portrait for the whole story.
--
-- 1. explainers — what /explainers lists and /explainers/<slug> shows. The
--    team writes them in the admin (Admin → Explainers, section `news`):
--    the question (the page's title), the short answer (answer-first, GEO),
--    a one-line summary for the cards, key facts (one per line,
--    "figure | text"; a line without "|" is a note under them), the rest as
--    formatted text (sanitized by the app on save and again on render), the
--    sources (one per line) and a line on how it was written. It may show an
--    existing HTML visual (Maps & charts) as its map, and belongs to a region
--    and, optionally, a country (the "Want the full picture?" links).
--    Status: `draft` is being written, `planned` shows on /explainers as a
--    question still looking for an author, `published` is the full page.
--    `published_at` is set the first time it is published.
-- 2. "Explainers" in the main menu, right after Entries; the page group of
--    the cookie-less counters learns /explainers.
-- 3. The first explainer (US strikes on Iran, around the infographic on the
--    Iran profile) and the questions still looking for authors.
--
-- Phase: expand only (a new table, a new menu row, a longer allowlist): the
-- app from before this migration ignores all of it.
-- Rights: section `news` (vced). Default privileges are revoked
-- (20261013000210): every grant is explicit.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. The table
-- ---------------------------------------------------------------------------
create table public.explainers (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (
    char_length(slug) <= 100 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  ),
  question        text not null check (char_length(btrim(question)) between 1 and 160),
  short_answer    text not null default '' check (char_length(short_answer) <= 800),
  summary         text not null default '' check (char_length(summary) <= 300),
  key_facts       text not null default '' check (char_length(key_facts) <= 3000),
  body_html       text not null default '' check (char_length(body_html) <= 40000),
  sources         text not null default '' check (char_length(sources) <= 4000),
  method_note     text not null default '' check (char_length(method_note) <= 400),
  kind            text not null default 'news' check (kind in ('news', 'lasting')),
  region_slug     text references public.regions (slug) on update cascade on delete set null,
  country_iso3    text references public.countries (iso3) on update cascade on delete set null,
  visual_id       uuid references public.visuals (id) on delete set null,
  reading_minutes smallint check (reading_minutes between 1 and 60),
  status          text not null default 'draft' check (status in ('draft', 'planned', 'published')),
  published_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index explainers_public on public.explainers (status, published_at desc)
  where status in ('planned', 'published');
create index explainers_visual on public.explainers (visual_id);
create index explainers_region on public.explainers (region_slug);
create index explainers_country on public.explainers (country_iso3);

create or replace function public.explainer_published()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;
revoke execute on function public.explainer_published() from public, anon, authenticated;

create trigger explainers_published
  before insert or update on public.explainers
  for each row execute function public.explainer_published();

create trigger explainers_stamp
  before update on public.explainers
  for each row execute function public.stamp_row();

create trigger explainers_audit
  after insert or update or delete on public.explainers
  for each row execute function public.audit_row('id');

alter table public.explainers enable row level security;

create policy explainers_public on public.explainers for select to anon
  using (status in ('planned', 'published'));
create policy explainers_read on public.explainers for select to authenticated
  using (status in ('planned', 'published') or (select public.has_perm('news', 'v')));
create policy explainers_add on public.explainers for insert to authenticated
  with check ((select public.has_perm('news', 'c')));
create policy explainers_change on public.explainers for update to authenticated
  using ((select public.has_perm('news', 'e')))
  with check ((select public.has_perm('news', 'e')));
create policy explainers_remove on public.explainers for delete to authenticated
  using ((select public.has_perm('news', 'd')));

revoke all on public.explainers from anon, authenticated;
grant select (id, slug, question, short_answer, summary, key_facts, body_html, sources,
              method_note, kind, region_slug, country_iso3, visual_id, reading_minutes,
              status, published_at, updated_at)
  on public.explainers to anon;
grant select on public.explainers to authenticated;
grant insert (slug, question, short_answer, summary, key_facts, body_html, sources, method_note,
              kind, region_slug, country_iso3, visual_id, reading_minutes, status)
  on public.explainers to authenticated;
grant update (slug, question, short_answer, summary, key_facts, body_html, sources, method_note,
              kind, region_slug, country_iso3, visual_id, reading_minutes, status)
  on public.explainers to authenticated;
grant delete on public.explainers to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Main menu and page groups
-- ---------------------------------------------------------------------------
-- Right after Entries (href /entries, or /topics from before the move), once,
-- and only if nobody has added such an item yet (Admin → Site menus). Without
-- Entries it goes first. A menu that has used up its positions is left alone.
do $$
declare
  after_entries integer;
begin
  if exists (select 1 from public.nav_items where menu = 'main' and href = '/explainers') then
    return;
  end if;
  if exists (select 1 from public.nav_items where menu = 'main' and position >= 1000) then
    return;
  end if;

  select min(position) + 1 into after_entries
  from public.nav_items
  where menu = 'main' and href in ('/entries', '/topics');
  after_entries := coalesce(after_entries, 0);

  update public.nav_items
  set position = position + 1
  where menu = 'main' and position >= after_entries;

  insert into public.nav_items (menu, label, href, position)
  values ('main', 'Explainers', '/explainers', after_entries);
end
$$;

create or replace function public.conversion_path_group(p_path text)
returns text
language sql immutable
set search_path = public, pg_temp
as $$
  select case
    when p_path ~ '^/([?#]|$)' then '/'
    when segment in ('entries', 'topics', 'explainers', 'country', 'region', 'global-issue',
                     'global-issues', 'countries', 'news', 'authors', 'view',
                     'membership', 'about', 'search', 'newsletter', 'careers',
                     'skills', 'privacy', 'terms', 'accessibility') then '/' || segment
    else '/other'
  end
  from (select lower(coalesce(substring(p_path from '^/([^/?#]*)'), '')) as segment) s;
$$;

-- ---------------------------------------------------------------------------
-- 3. The first explainer and the questions looking for authors
-- ---------------------------------------------------------------------------
-- Region, country and visual are looked up, so the rows go in on a database
-- without them too (a fresh one gets its geography from seed.sql afterwards).
insert into public.explainers (
  slug, question, short_answer, summary, key_facts, body_html, sources, method_note,
  kind, region_slug, country_iso3, visual_id, reading_minutes, status
)
values (
  'where-have-us-strikes-on-iran-hit',
  'Where have the US strikes on Iran hit?',
  'Since the US launched Operation Epic Fury on 28 February 2026, its strikes have hit military targets across Iran, more than 13,000 during that operation alone. Since May, most US action has centred on the Strait of Hormuz area, including Qeshm and Larak islands, and on tankers and other vessels near Kharg Island and in the Gulf of Oman.',
  'Military targets across Iran from 28 February, then mostly the Strait of Hormuz area and tankers trying to run the US blockade.',
  $facts$37 events | of US strikes recorded from 28 February to the end of November 2026.
26 on targets in Iran | air defenses, missile and drone sites, command centres, coastal radars and naval forces.
11 on vessels | tankers, cargo ships and IRGC boats, about half of them trying to run the US naval blockade.
13,000+ targets | struck in Operation Epic Fury, the campaign that began the war.
The busiest month was July, with 15 recorded events. Since May, 22 of 36 events have been in the Strait of Hormuz area.$facts$,
  $html$<h2>How the strikes unfolded</h2>
<ul>
<li><strong>28 February:</strong> The US launches Operation Epic Fury, striking Iran together with Israel. Supreme Leader Khamenei is killed.</li>
<li><strong>April:</strong> A two-week ceasefire, mediated by Pakistan.</li>
<li><strong>May–June:</strong> US strikes respond to Iranian attacks on US warships, aircraft and commercial ships. The US begins disabling tankers that try to break its blockade. In June, a 60-day ceasefire is agreed under a memorandum of understanding.</li>
<li><strong>July:</strong> The ceasefire breaks down. More than 300 targets are struck in three nights, followed by nightly waves of strikes.</li>
<li><strong>Late August:</strong> After a month of calm, the US strikes two launchers on Larak Island.</li>
<li><strong>September:</strong> The US strikes about 100 targets and starts destroying IRGC oil tankers under a “tanker-for-tanker” policy.</li>
<li><strong>November:</strong> Fighting around the Strait of Hormuz flares again, with strikes near Qeshm Island and on an IRGC sea drone laying mines.</li>
</ul>
<h2>Why the war? What each side says</h2>
<h3>The US says</h3>
<p>Iran must never have a nuclear weapon. On 28 February, President Trump said Iran had refused every chance to give up its nuclear ambitions. Its later strikes protect shipping in the Strait of Hormuz.</p>
<h3>Iran says</h3>
<p>It does not want nuclear weapons, but has a right to civilian nuclear power. The US-Israeli attacks are a war of aggression. It wants the blockade ended, sanctions lifted and compensation for war damage.</p>
<h2>Why the Strait of Hormuz matters</h2>
<p>About 20% of the world’s oil normally flows through this narrow waterway off Iran’s south coast. The US says its strikes since May protect shipping here, and most of them have been in this area.</p>
<p>Ships keep being attacked in and near the strait, and the US blames Iran. The US now escorts vessels through it and blockades Iranian ports, disabling tankers that try to get through.</p>$html$,
  $src$US Central Command (CENTCOM)
Statements by US officials
AP
Reuters
AFP
NBC News
The Guardian
ABC News
The New York Times
Al Jazeera
Dawn
UK Maritime Trade Operations (UKMTO)$src$,
  'Adapted from the Atlas infographic and Iran carousel with AI assistance; written and fact-checked by Atlas volunteers.',
  'news',
  (select slug from public.regions where slug = 'middle-east-north-africa'),
  (select iso3 from public.countries where iso3 = 'IRN'),
  (select id from public.visuals where id = '82b112ac-6d7e-4cc9-90a1-b58815720eb7' and kind = 'html'),
  5,
  'published'
)
on conflict (slug) do nothing;

insert into public.explainers (slug, question, kind, region_slug, status)
select slug, question, kind, (select r.slug from public.regions r where r.slug = region), 'planned'
from (values
  ('where-do-most-palestinian-refugees-live', 'Where do most Palestinian refugees live?',
   'lasting', 'middle-east-north-africa'),
  ('why-does-the-strait-of-hormuz-matter', 'Why does the Strait of Hormuz matter?',
   'news', 'middle-east-north-africa'),
  ('what-is-unrwa', 'What is UNRWA and why is it controversial?',
   'lasting', 'middle-east-north-africa'),
  ('why-is-moldova-split', 'Why is Moldova split?',
   'lasting', 'eastern-europe-central-asia'),
  ('why-is-gaza-so-densely-populated', 'Why is Gaza so densely populated?',
   'lasting', 'middle-east-north-africa'),
  ('where-have-ukraines-refugees-gone', 'Where have Ukraine’s refugees gone?',
   'news', 'eastern-europe-central-asia'),
  ('why-did-armenia-and-azerbaijan-fight-over-nagorno-karabakh',
   'Why did Armenia and Azerbaijan fight over Nagorno-Karabakh?',
   'lasting', 'eastern-europe-central-asia')
) as planned (slug, question, kind, region)
on conflict (slug) do nothing;
