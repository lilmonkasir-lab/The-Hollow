# The Hollow — sim harness & 1.11.0 notes

The pack source is recovered every reset from the newest `The-Hollow-*.mcaddon` in the
repo root (unzip into `/home/user/hollowkit/pack`). Everything that must survive a reset
lives here in `sim/`:

- `mock/server.js`, `mock/server-ui.js` — stateful mocks of `@minecraft/server(-ui)`:
  lazy event buses, block/entity/player bags, pack-scanned registries, a tick loop that
  dispatches block `onTick`/`onStepOn`, and recorders for particles/sounds/forms.
- `setup.mjs` — writes `hollowkit/package.json` (`{"type":"module"}`) and node_modules
  stubs re-exporting the mocks. Run once after unpacking.
- `gen111.py` — generates the 28 defence blocks of 1.11.0 (BP defs, recipes, textures,
  lang, atlas entries) into the pack. Idempotent.
- `k_pack.py` — bumps manifests to the `VERSION` in `constants.js` and writes
  `The-Hollow-<version>.mcaddon` + `The hollow.zip` to the repo root
  (fixed timestamps, level-9 deflate, no directory entries).

Run the tests:

```
node sim/setup.mjs
node sim/load.mjs      # boot, component registration, registry counts (213 blocks)
node sim/aegis.mjs     # dome rises for a rebel, rests under hollow:quiet, rises again
node sim/defences.mjs  # turret/ward/trap behaviour, cleansing font, chain shot, resting order
node sim/veil.mjs      # effect strip on Hollow entry, restore on exit, King exempt
```

Behaviour tests set `mock.noGeneration = true` so the generator does not pave over
hand-placed blocks (in game those chunks are already generated).

## 1.11.0 (this build)

- **Bug fixed:** 1.10.0 shipped without ever calling `registerDefences(blocks)`, so all
  19 defence components stayed unregistered in game. `registerBulwark` now calls it.
- **The Veil** (`scripts/veil.js`): entering the Hollow stores and removes a player's
  effects (player dynamic property `hollow:veiled_effects`); time inside counts against
  their length; leaving restores what remains. Effects gained inside keep working.
  The King (`LILMONKA26`, `isKing`) is exempt — he is fine.
- **28 new defence blocks** (handlers in `scripts/defences.js`): five featured
  protections (storm_spire chain turret, marksman_lantern marking turret,
  cleansing_font, caltrop_den burst trap, dawn_shrine), twenty court defences
  (one of each stands in the Imperial Court blueprint in `grand.js`), and three
  Hollow defences (void_spire, hush_ward, soul_trap — placed at portal plazas
  by `furnishHub`, hub version bumped to 5 so old plazas get them).
- Pack totals: 213 blocks, 344 item types, 252 recipes, 119 entities.

## 1.12.0

- **Bodyguard, rebuilt** (`king.js`, `garrison.js`, `sim/gen112.py`): up to **40** guards.
  Presets in the bodyguard menu — Balanced, King's formation (default: 10, shieldbearer +
  guard in front, archers/magi at the sides, **2 brick golems behind**), Heavy, Support,
  Archers, Beasts, **Five Wardens**, **Giant Protectors** (5). Counts and "how many stay"
  run to 40; "Send units at the foe" detaches everyone but those who stay.
- **Formation following through portals:** guards hold slots around the King (front pair,
  sides, brick golems/giants aft) in *every* dimension — formation teleports them across
  dimensions to him, and fallen guards are replaced automatically (dismissing them buys
  3 quiet minutes). Brick golems gained the tame/follow/attack pattern they lacked.
- **Strength:** royal household stats scaled to boss tier (serving guards: 300–1800 HP,
  17–40 damage; new `hollow:giant_protector`, 1800 HP / 40 dmg in royal form), plus a
  constant aura — Strength + Resistance + Regeneration on guards, and Resistance II +
  Regeneration + Absorption + Fire Resistance on the King himself, in all dimensions.
- **Wardens:** wild Frost Wardens already ignore your PEACE tag; now they also stop and
  look to you when you near (Keepers script), vanilla wardens keep 40+ blocks away from
  the King, and Frost Wardens can serve as a bodyguard preset.
- Pack totals: 120 entities (Giant Protector added), 213 blocks.

## 1.13.0

- **The Giant Upgrade** (`king.js`, `giantPieces`/`giantUpgrade`): ordered from the
  King's Decree or the War Table's Defences page while standing at his own court, it
  raises a greater court in place, chunk by chunk under ticking areas
  (`withLoadedArea`), once only (`hollow:giant_upgrade` dynprop = court id). Works:
  outer marble plaza with stone foundations and a velvet south road, a square ring
  wall (marble bricks, gilded trim, crenels, gates on all four sides, lamps at the
  mouths), **four giant corner towers** with turrets (crossbow, ballista, arc post,
  sentinel) and golden spirelets, gold statues flanking the south gate, a fresh
  defence ring on the plaza (mortar, bastion, statue, spire, horn, shrine, font,
  traps), and **Giant Protector gatekeepers** standing post. At the Imperial Court
  it also raises the golden crown over the Aegis and Sun Lances on the gatehouse —
  the same crown new Imperial Courts are now born with (`grand.js`).
- **Giant Protector posture** (`sim/gen112.py` + entity JSON): `hollow:stand_guard`
  now sheds the follow postures; random stroll moved into a `hollow:strolling`
  group only roam-free giants get, so gatekeepers hold their posts.
- Tests: `sim/court.mjs` (18 checks) added; chain is load/aegis/defences/veil/guard/court.

## 1.14.0

- **The guard walks; nobody teleports.** `guardFormation` (`king.js`) no longer ports a guard
  into his slot every second: same-world guards now walk — their vanilla `follow_owner`
  (pathfinding) brings them to the King and a gentle script shove biases each toward his
  place (brick golems aft, shieldbearers ahead). Teleports remain only across dimensions
  and two announced rescues: left >48 blocks behind, or wedged fast (>9 from the King,
  >7 from his place, unmoving through three 1-second checks). Entity files: base
  `random_stroll` moved into a `hollow:strolling` group only `roam_free` gets (the
  wander-off), and every `follow_owner` now has `can_teleport: false` (vanilla
  pet-teleport was the other half of the popping). All ten household types; recorded in
  `sim/gen112.py`. Tests: `guard.mjs` reworked (16 checks; mock gained teleport recording
  and velocity integration).

## 1.15.0

- **The Ascendant Court** (`king.js`, stage two of the court-raising pattern):
  a second one-time order (Decree + War Table Defences page; raises the Giant
  ring first if needed, `hollow:court_ascendant` dynprop) that takes the court
  way bigger again — outer bailey plaza to R+30, a water moat ring with
  bridged roads (trapped decks), a second ring wall 8 high at R+22 lined with
  new guns, four great corner bastions 34 tall (Sky Fang / King's Spear /
  Cluster Mortar / Static Lance on top), taller gold gate statues, banner
  poles, two more Giant Protector gatekeepers, and at the Imperial Court a
  sky-spire over the crown with a Sun Lance at its peak and guns at the crown
  corners. The Aegis dome stretches to cover the ascendant court.
- **Seventeen new offences** (`sim/gen115.py` blocks + 6 new factories in
  `defences.js`): sky_fang (anti-air), hail_spitter (rapid), king_spear
  (55-range siege turret), cluster_mortar (densest-huddle AoE), rime_spike /
  ember_sprayer / venom_spitter (effect turrets), static_lance (4-jump chain),
  doom_beacon (marking pulse), crush_hammer (launch pulse), maw_trap (pulling
  trap), sun_spike (heavy fire trap), storm_caller (random lightning pulse),
  furnace_vent (hot zone), trident_post (3-target fan), headsman (targets the
  mightiest foe), frost_nova (nova pulse). All craftable; 230 block types.
- Also fixed: the War Table's Giant Upgrade button never actually landed in
  1.13.0 (import yes, button no) — restored, beside the Ascendant one.
- Tests: `sim/ascendant.mjs` (24 checks: registration, six factory behaviours,
  end-to-end raises on plain + imperial courts incl. auto-Giant-first).

## 1.16.0

- **The Undercroft** (`king.js`, stage three): ordered from the Decree or the
  War Table (raises Ascendant, then Giant, first if absent;
  `hollow:undercroft` dynprop). A buried prison level dug beneath the court,
  reached by a marble stair east of the south road under a gilded housing:
  guard post at the foot (sentinel + crossbow), armoury (anvil, grindstone,
  iron), pillared hall with velvet runner, **two barred cells** (iron bars +
  iron doors, bunks, cauldrons), and a **vault** at the north end (iron gate,
  chests, trapped chests, gold piles, beacon). Two more Giant Protectors
  guard the stair head.
- **Guns about the doors** (same upgrade): sun spike + maw trap on the Giant
  south-gate road, hail spitters flanking that gate, cluster mortars on
  plinths + tridents at the outer south gate, maw trap at the stair mouth
  with crossbows flanking, and at the Imperial palace door ember sprayers +
  static lances.
- Tests: `sim/undercroft.mjs` (17 checks).

## 1.17.0

- **The Crownworks** (`king.js`, stage four): a third great ring beyond the
  Ascendant bailey (`hollow:crownworks` dynprop; auto-raises Undercroft →
  Ascendant → Giant first). Outer plaza to R+50; a **lava moat** at R+34 with
  marble bridges (trapped decks); a third wall 10 high at R+42 with guns
  along the walk; **mega-towers** at the corners (47 tall; King's Spear /
  Sky Fang / Cluster Mortar / Static Lance); **forward watchtowers** beyond
  the wall; sky pylons with guns over the old square (Imperial: a **keep**
  grown from the crown, King's Spear on its battlements, lamp at +72);
  road traps beyond the wall; the tallest gold gate statues; two more Giant
  Protector gatekeepers. The Aegis dome grows again ((R+52)×1.24) to cover it.
- Tests: `sim/crownworks.mjs` (18 checks).

## 1.18.0

- **The Everward Court** (`king.js`, stage five): a fourth great ring beyond
  the Crownworks (`hollow:everward` dynprop; auto-raises Crownworks →
  Undercroft → Ascendant → Giant first). Outermost plaza + roads to R+66;
  a **water moat** at R+54 with trapped marble bridges and lamp posts; a
  fourth wall 11 high at R+58 with guns along the walk and gold statues at
  the south gate; corner **mega-towers 59 tall** (Static Lance / King's
  Spear / Sky Fang / Cluster Mortar under gold finials); **sky bridges**
  bound between the Crownworks mega-towers at +44/+45 with guns mid-span,
  lamps, railings and support pillars; eight **ward pylons** with
  never-sleeping Sun Lances at the plaza corners; road traps beyond the
  wall; banner poles; two more Giant Protector gatekeepers (ten a court).
  Imperial: a floating **sky-crown** above the palace (Sky Fangs at the
  corners, a Sun Lance at its heart); plain court: a great gun deck at +76
  on four tall pylons. The dome grows to (R+70)×1.24.
- **Protection by law, forever** (`defences.js`, `bulwark.js`): the court's
  protection can **never** be turned off again. `defencesOn()` is always
  true and `giveDefences()` refuses a resting order; the Aegis is forced
  Always-Up and the Sun Lances always burn whatever any older world stored;
  the dome can be spent but never breaks; the War Table's off-toggles are
  replaced by statements of law. (The `hollow:quiet` scriptevent remains the
  one emergency brake, as before.)
- Tests: `sim/everward.mjs` (18 checks); `sim/defences.mjs` updated to the
  new law. Full suite 137/137.

## 1.19.0

- **Bug hunt: stray blocks inside the court.** Found and fixed:
  - **The Ascendant lamp line** (`king.js`): one mistyped lamp-post `box()`
    in `ascendantPieces` (3rd/4th args swapped) normalised into a strip —
    a line of imperial lamps floating across the whole moat at +3 whenever
    the Ascendant Court was raised. Fixed the call; courts already built
    with it are swept clean by `sweepCourt` (king.js tick): while the King
    is near his court, stray lamps on that line (except the intended ±4
    posts) and ceiling decor over the court are quietly removed, a
    chunk-slice at a time.
  - **Ceiling decor over courts** (`worldgen.js`): stalactites, hanging
    icicles/crystals, trailing vines and giant glowcaps were not gated near
    structures the way spires/props/flora were, so they dripped into the
    airspace over every court and arena. All now suppressed near arenas.
  - Polish from the same audit: Everward sky-bridge support pillars now
    meet the Crownworks wall (were floating 2 blocks off it); the Imperial
    sky-crown's gold supports now run down to the keep (were floating).
- Audit method kept in-repo: `sim/audit.mjs` (box() arg counts, blueprint/
  piece strip detection, full-court stray scan). Tests: `sim/bugs.mjs`
  (7 checks). Full suite 144/144.

## 1.20.0

- **Bug hunt round two.** Found and fixed:
  - **Untameable royals** (brick_golem, frost_warden): their
    `minecraft:tameable` was an empty `{}` in every component group
    (written by gen112's template), so no royal sigil could ever tame them,
    unlike every sibling. Court group now carries a proper tameable
    (sigil + `hollow:on_tame`); the empty components are gone from the
    follow groups; gen112's template fixed to match. Regression check in
    `sim/bugs.mjs` (no empty tameable anywhere in the pack).
  - War Table Aegis status no longer speaks of the dome "breaking" —
    since 1.18 it cannot; stale comment cleaned up too.
  - Swept clean: all pack JSON parses; all 230 blocks have BP files,
    blocks.json entries, terrain textures and language names; all B/E/I
    references resolve; defence factory arguments all in order.
- **Court Furnishings** (`king.js`, NOT a bigger court): ordered from the
  Decree or War Table at the King's own Imperial/Grand Court
  (`hollow:furnished` dynprop), the builders fill the empty parade wards
  inside the existing walls: **market square** (fountain, four stalls with
  chests/barrels, two gun turrets), **stables** (two fenced pens with
  troughs and hay, two court horses, a stable hound), a **library**
  (rune-shelf rows, lectern, enchanting table, velvet rug), a **shrine of
  the dawn** (dawn shrine on a dais, pews, war banners, wishing font — all
  working defences), and **gun pits** flanking the palace door. Keepers
  take posts (shrine keeper, market guard…). Tests: `sim/furnish.mjs`
  (17 checks). Full suite 162/162.

## 1.21.0

- **The Palace Wings** (`king.js`): the palace itself made bigger — not
  the court walls. Ordered from the Decree or the War Table at the King's
  own Imperial/Grand Court (`hollow:palace_wings` dynprop), the builders
  raise a full wing on each side of the hall, **structure-block style**:
  the whole wing volume is cleared to air first, so whatever stood there
  before is deleted and nothing ends up inside the building. Corridors
  are cut through the hall wall to join them. **East: the bathhouse** —
  sunken marble baths with real water, a cauldron row, towel bench, an
  ember-brazier hearth (working defence), velvet runner. **West: the
  royal bedroom** — canopied great bed, guest bed, chest wardrobe, rune
  shelves, a fallen star on the dressing table, velvet carpet. The hall
  itself gains a dining table and treasure displays. Keepers take posts:
  Bath Keeper (Magus), Bedroom Guard (Royal Guard), and on the Imperial
  court the Jester. Once only. Tests: `sim/palace.mjs` (15 checks, incl.
  the stray-block clear). Full suite 177/177.

## 1.22.0

- **Twenty new entities — the Night Court** (`sim/gen122.py`, built from
  the proven templates like gen112's Giant Protector): six heavies
  (Obsidian Colossus, Iron Bastion, Thorn Warden, Grave Warden, Ember
  Titan, Tempest Titan), five knights (Void Reaver, Night Knight, Thorn
  Knight, Gilded Lancer, Dusk Duelist), the Husk Hound, four archers
  (Void, Gale, Ember, Thorn) and four fliers (Night Griffin, Frost
  Griffin, Ember Phoenix, Storm Condor). Every one is a proper royal:
  real royal-sigil tameable in the court group (never an empty one),
  walks in formation (`follow_owner` can_teleport=false) in hired/royal
  tiers with stats scaled to its base, strolls when off duty, is
  spawnable + summonable with its own spawn egg, and is named in
  `E`/`ROYAL`/the language file. Two new bodyguard corps presets muster
  them — **The Night Court** (heavies and knights) and the **Stormwing
  host** (archers, fliers, hounds); the old presets are untouched.
  Tests: `sim/entities.mjs` (7 checks). Full suite 184/184.

## 1.23.0

- **Two new biomes** — **the Drowned Deep** and **the Weft** — carved by
  a third axis in `climate.js` (young-land mechanism, so the pre-1.9 map
  that decides where places stand is untouched: outer regions still rule
  where they always did). Drowned: black sculk soil over prismstone,
  azure veins, bog iron, reeds and glass lilies, lantern light. Weft:
  silk-block soil under silent-brick rock, cocoon drips, tendrils, pale
  and quiet. Both ship real Bedrock biome definitions (BP + RP client
  biomes with their own sky/water/weather), their own fog pairs
  (`fog_drowned`, `fog_weft` + `_near`), ambience entries (name banner,
  motes, air), themed spawn waves, and journal places. `LAND` palettes
  flow through places/youngs/structures generically.
- **27 new world features.** Props (`detail.js`): coralspray, kelpstand,
  pearlbed, ruinpillar, silkpillar, cocoonpile, webarch, bonechime,
  runestone, mushroomring, deadwood, frostgarden, emberrose, petalring,
  glassfield, ambergeode, toadstoolring, snowmantle. Big wilds
  (`wilds.js`): coralhead, kelpforest (stands in shallow water), silkspire,
  weavernest, runecircle, slagspires. Ceiling (`worldgen.js`): drowned
  hanging-moss curtains, weft hanging cocoons, storm charged-crystal
  ceiling sparks. All inherit the existing gates (never over courts,
  arenas, shrines or built places). Tests: `sim/world.mjs` (17 checks —
  land distribution, outer-region invariance, palettes, registries,
  occurrence scans in the new lands). Full suite 201/201, audit clean.
