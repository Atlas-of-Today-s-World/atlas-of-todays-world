-- =============================================================================
-- The Iran strikes infographic declares its map for the explainer's share image
-- =============================================================================
--
-- An explainer's preview image (Open Graph, X, LinkedIn) draws the map of its
-- infographic (features/explainers/share-map.ts): the infographic says what
-- its map shows in a data block the page never runs,
--   <script type="application/json" data-atlas-share-map>{ … }</script>.
-- This adds that block to "Where U.S. strikes on Iran hit" (the visual on the
-- Iran profile and in the first explainer): its own area, Iran highlighted,
-- its three bubbles with the same counts (strikes on land / on vessels) and
-- colours, and its legend. The infographic itself looks and works as before.
--
-- Data only, once: nothing happens where the visual doesn't exist (a fresh
-- database) or already has a block.
-- =============================================================================

update public.visuals
set html = html || $block$
<script type="application/json" data-atlas-share-map>
{"bbox":[43.2,23.6,64.2,40.2],
 "highlight":["IRN"],
 "colors":{"sea":"#e6eef4","land":"#f3f1ec","highlight":"#e9dfd0","border":"#c9c2b4"},
 "points":[
  {"lon":54.6,"lat":32.4,"value":20,"label":"Across Iran","parts":[{"value":19,"color":"#c2410c"},{"value":1,"color":"#1d4ed8"}]},
  {"lon":50.32,"lat":29.24,"value":3,"label":"Kharg Island","parts":[{"value":3,"color":"#1d4ed8"}]},
  {"lon":56.4,"lat":26.55,"value":22,"label":"Strait of Hormuz area","parts":[{"value":13,"color":"#c2410c"},{"value":9,"color":"#1d4ed8"}]}
 ],
 "legend":[{"label":"Strikes on targets in Iran","color":"#c2410c"},{"label":"Strikes on vessels","color":"#1d4ed8"}]}
</script>
$block$
where id = '82b112ac-6d7e-4cc9-90a1-b58815720eb7'
  and kind = 'html'
  and position('data-atlas-share-map' in html) = 0;
