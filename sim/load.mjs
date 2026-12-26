/** Load test: the whole pack boots in the mock, registers every component, and meets its own counts. */
import path from "node:path";
import { BlockTypes, EntityTypes, ItemTypes, boot, mock, report, tick } from "./mock/server.js";

const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const { EXPECTED } = await import(path.join(BP, "scripts", "diag.js"));
const { state } = await import(path.join(BP, "scripts", "state.js"));

await boot();
tick(10);

const blocks = BlockTypes.getAll().filter((t) => t.id.startsWith("hollow:")).length;
const items = ItemTypes.getAll().filter((t) => t.id.startsWith("hollow:")).length;
const entities = EntityTypes.getAll().filter((t) => t.id.startsWith("hollow:")).length;

// every defence block (the original twenty, the five featured, the court twenty, the hollow three)
const DEFENCES = [
    "sentry_post", "ballista_nest", "arc_tower", "arrow_slit",
    "ember_brazier", "frost_ward", "static_totem", "thorn_hedge", "repulse_gourd", "gravity_well",
    "ward_rune", "mending_font", "ward_stone", "sun_banner", "alarm_pylon",
    "spike_plate", "snare_net", "flash_rune", "venom_trap",
    "storm_spire", "marksman_lantern", "cleansing_font", "caltrop_den", "dawn_shrine",
    "royal_crossbow", "gilded_arc_post", "sentinel_statue", "sunlit_ballista", "ember_mortar",
    "rime_bastion", "storm_pillar", "briar_ward", "binding_rune", "repulse_fountain", "gravity_cannon",
    "mending_obelisk", "bulwark_stone", "war_banner", "swift_banner", "horn_pylon",
    "thorn_runway", "frostbite_rune", "acid_trap", "lantern_mine",
    "void_spire", "hush_ward", "soul_trap",
];
const missing = DEFENCES.filter((id) => !mock.blockComps.has(`hollow:${id}`));

const ok = report("load", [
    [state.componentsRegistered === true, "components registered at startup", state.startupError],
    [entities >= EXPECTED.entities, `entity types >= ${EXPECTED.entities}`, entities],
    [blocks >= EXPECTED.blocks, `block types >= ${EXPECTED.blocks}`, blocks],
    [blocks === 230, "block types exactly 230 (185 + 28 + 17 new)", blocks],
    [items >= EXPECTED.items, `item types >= ${EXPECTED.items}`, items],
    [mock.blockComps.has("hollow:sun_lance"), "hollow:sun_lance registered"],
    [mock.blockComps.has("hollow:aegis"), "hollow:aegis registered"],
    [missing.length === 0, "all 47 defence components registered (registerDefences is called)", missing],
    [(mock.buses.get("afterEvents.playerDimensionChange")?.size ?? 0) >= 3, "dimension-change listeners (incl. the Veil) subscribed", mock.buses.get("afterEvents.playerDimensionChange")?.size],
]);
process.exit(ok ? 0 : 1);
