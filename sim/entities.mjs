/** Twenty new entities (1.22): the Night Court — heavies, knights, a hound, archers and fliers.
 *  Each must exist in E + ROYAL, ship BP+RP JSONs whose identifiers match their filenames, carry a REAL
 *  sigil tameable (never the empty {} of the old brick-golem bug), walk in formation (follow_owner
 *  can_teleport=false), stroll when off duty, join the court on spawn, and muster in two new corps presets. */
import fs from "node:fs";
import path from "node:path";
import { boot, mock, report } from "./mock/server.js";

await boot();
const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const RP = `${path.dirname(BP)}/TheHollowRP`;
const { E, ROYAL } = await import(`${BP}/scripts/constants.js`);
const { CORPS_PRESETS, GUARD_MAX } = await import(`${BP}/scripts/king.js`);

const NEW = [
    "obsidian_colossus", "iron_bastion", "thorn_warden", "grave_warden", "ember_titan", "tempest_titan",
    "void_reaver", "night_knight", "thorn_knight", "gilded_lancer", "dusk_duelist", "husk_hound",
    "void_archer", "gale_archer", "ember_archer", "thorn_archer",
    "night_griffin", "frost_griffin", "ember_phoenix", "storm_condor",
];
const idOf = (key) => `hollow:${key}`;
const keyFor = (id) => Object.keys(E).find((k) => E[k] === id);

const problems = [];
const emptyTame = (o, at) => {
    if (Array.isArray(o)) o.forEach((v, i) => emptyTame(v, `${at}[${i}]`));
    else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) {
        if (k === "minecraft:tameable" && (!v || Object.keys(v).length === 0)) problems.push(`${at}: empty tameable`);
        emptyTame(v, `${at}.${k}`);
    }
};
for (const eid of NEW) {
    const key = keyFor(idOf(eid));
    if (!key) { problems.push(`${eid}: missing from E`); continue; }
    if (!ROYAL[idOf(eid)]) problems.push(`${eid}: missing from ROYAL names`);
    const bpPath = path.join(BP, "entities", `${eid}.json`);
    const rpPath = path.join(RP, "entity", `${eid}.entity.json`);
    if (!fs.existsSync(bpPath)) { problems.push(`${eid}: no BP file`); continue; }
    if (!fs.existsSync(rpPath)) { problems.push(`${eid}: no RP file`); continue; }
    const bpDoc = JSON.parse(fs.readFileSync(bpPath, "utf8"));
    const rpDoc = JSON.parse(fs.readFileSync(rpPath, "utf8"));
    const ent = bpDoc["minecraft:entity"];
    if (ent.description.identifier !== idOf(eid)) problems.push(`${eid}: BP identifier mismatch`);
    if (rpDoc["minecraft:client_entity"].description.identifier !== idOf(eid)) problems.push(`${eid}: RP identifier mismatch`);
    if (!ent.description.is_spawnable || !ent.description.is_summonable) problems.push(`${eid}: not spawnable/summonable`);
    const fam = ent.components["minecraft:type_family"].family;
    if (fam[0] !== eid || !fam.includes("royal_guard") || !fam.includes("hollow_friend")) problems.push(`${eid}: family wrong: ${fam}`);
    const groups = ent.component_groups;
    const tame = groups["hollow:court"]?.["minecraft:tameable"];
    if (!tame?.tame_items?.includes("hollow:royal_sigil")) problems.push(`${eid}: court tameable missing sigil`);
    for (const g of ["hollow:hired", "hollow:royal"])
        if (groups[g]?.["minecraft:behavior.follow_owner"]?.can_teleport !== false) problems.push(`${eid}: ${g} follow_owner may teleport`);
    if (!groups["hollow:strolling"]) problems.push(`${eid}: no strolling group`);
    if (ent.events?.["minecraft:entity_spawned"]?.add?.component_groups?.[0] !== "hollow:court") problems.push(`${eid}: does not join court on spawn`);
    emptyTame(bpDoc, eid);
}
const lang = fs.readFileSync(path.join(RP, "texts", "en_US.lang"), "utf8");
const langMissing = NEW.filter((eid) => !lang.includes(`entity.hollow:${eid}.name=`) || !lang.includes(`item.spawn_egg.entity.hollow:${eid}.name=`));
const night = CORPS_PRESETS.nightcourt;
const storm = CORPS_PRESETS.stormwing;

const ok = report("entities", [
    [NEW.length === 20, "twenty new entities on the muster roll"],
    [problems.length === 0, "every new entity ships a real sigil tameable, walks (never teleports) in formation, and joins its court on spawn", problems.slice(0, 4)],
    [langMissing.length === 0, "every new entity (and its spawn egg) is named in the language file", langMissing],
    [!!night && night.list.length === GUARD_MAX && night.list[0] === E.obsidianColossus, "the Night Court preset musters the new heavies first"],
    [!!storm && storm.list.length === GUARD_MAX && storm.list[0] === E.stormCondor && storm.list.includes(E.huskHound), "the Stormwing host musters the new archers, fliers and hounds"],
    [CORPS_PRESETS.formation.list[0] === E.shieldbearer && CORPS_PRESETS.giants.list[0] === E.giantProtector, "the old presets stand untouched"],
    [mock.errors.length === 0, "no errors raised along the way", mock.errors.slice(0, 3)],
]);
process.exit(ok ? 0 : 1);
