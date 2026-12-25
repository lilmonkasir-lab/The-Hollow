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
