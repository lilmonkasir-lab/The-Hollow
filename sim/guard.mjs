/** Bodyguard test (1.12, reworked 1.14): the King's guard musters in formation (brick golems aft), follows him
 *  through portals into any dimension, carries his strength with it, is replaced when it falls, and can be
 *  re-chosen by kind — five Wardens, or five Giant Protectors. Since 1.14 the guard WALKS its places:
 *  formation gives shoves, never teleports (a far-stranded or wedged guard is the only fetched one), and
 *  the entity files carry no base stroll and a follow_owner that may not teleport. */
import { readFileSync } from "node:fs";
import { addPlayer, boot, emit, mock, report, tick } from "./mock/server.js";

await boot();
mock.noGeneration = true;
const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const { bodyguard, callGuard, guardFormation, guardsOf } = await import(`${BP}/scripts/king.js`);

const king = addPlayer({ loc: { x: 0, y: 80, z: 0 }, name: "LILMONKA26", dim: "minecraft:overworld" });
const start = bodyguard(king);
const startTypes = [...start.corps];
callGuard(king);
const tpsAtCall = mock.tps.length;
tick(500);
let mine = guardsOf(king);
const bricks = mine.filter((g) => g.typeId === "hollow:brick_golem");
const golemsAft = bricks.length === 2 && bricks.every((g) => g.location.z < king.location.z - 1.5 && Math.hypot(g.location.x - king.location.x, g.location.z - king.location.z) < 9);
const frontPair = mine.some((g) => g.location.z > king.location.z + 1.5);
const sameDimTps = () => mock.tps.slice(tpsAtCall).filter((t) => !t.dimension).length;
const walkedNotTeleported = sameDimTps() === 0;

// the King strolls on: the guard walks after him, still without a single teleport
for (let i = 0; i < 4; i++) {
    king.location.z += 3;
    tick(80);
}
mine = guardsOf(king);
const keptUp = mine.length === start.size && mine.every((g) => Math.hypot(g.location.x - king.location.x, g.location.z - king.location.z) < 16);
const stillWalking = sameDimTps() === 0;
const auraOnKing = !!king.getEffect("resistance") && king.getEffect("resistance").amplifier === 1 && !!king.getEffect("regeneration");
const auraOnGuards = mine.length > 0 && mine.every((g) => !!g.getEffect("strength"));

// left far behind (riding, winged flight): fetched once, with room to spare
const stray = mine[0];
stray.location = { x: king.location.x + 90, y: 80, z: king.location.z };
tick(60);
const fetched = Math.hypot(stray.location.x - king.location.x, stray.location.z - king.location.z) < 14;

// wedged fast away from him: three stuck checks and he is fetched too
const wedged = guardsOf(king).find((g) => g.typeId === "hollow:brick_golem") ?? guardsOf(king)[1];
for (let i = 0; i < 4; i++) {
    wedged.location = { x: king.location.x, y: 80, z: king.location.z - 16 };
    guardFormation(king);
}
const unwedged = Math.hypot(wedged.location.x - king.location.x, wedged.location.z - king.location.z) < 13;

// through the portal: the whole guard comes with him into the Hollow
const hollow = mock.dims.get("hollow:the_hollow");
king.dimension = hollow;
emit("afterEvents.playerDimensionChange", { player: king, fromDimension: mock.dims.get("minecraft:overworld"), toDimension: hollow });
tick(100);
mine = guardsOf(king);
const followed = mine.length === start.size && mine.every((g) => g.dimension.id === "hollow:the_hollow");

// the fallen are replaced
const fallen = mine[0];
fallen.remove();
tick(80);
const replaced = guardsOf(king).length === start.size;

// choose another kind: five wardens, then five giant protectors
king.setDynamicProperty("hollow:king_corps", "wardens");
king.setDynamicProperty("hollow:king_size", 5);
callGuard(king);
tick(10);
const wardenGuard = guardsOf(king).filter((g) => g.typeId === "hollow:frost_warden");
king.setDynamicProperty("hollow:king_corps", "giants");
callGuard(king);
tick(10);
const giantGuard = guardsOf(king).filter((g) => g.typeId === "hollow:giant_protector");

// the entity files: no wandering stroll in base components, follow orders that never teleport
const GUARD_FILES = ["royal_guard", "royal_shieldbearer", "royal_archer", "court_magus", "royal_hound", "royal_griffin", "royal_colossus", "brick_golem", "frost_warden", "giant_protector"];
const guardEntity = (f) => JSON.parse(readFileSync(`${BP}/entities/${f}.json`, "utf8"))["minecraft:entity"];
const noStroll = GUARD_FILES.every((f) => {
    const e = guardEntity(f);
    return !("minecraft:behavior.random_stroll" in e.components) && "hollow:strolling" in e.component_groups;
});
const followNeverTeleports = GUARD_FILES.every((f) => {
    const e = guardEntity(f);
    return Object.values(e.component_groups).every((g) => !g["minecraft:behavior.follow_owner"] || g["minecraft:behavior.follow_owner"].can_teleport === false);
});

const ok = report("guard", [
    [start.size === 10 && start.preset === "formation", "default: formation of 10", start],
    [startTypes[0] === "hollow:royal_shieldbearer" && startTypes.filter((t) => t === "hollow:brick_golem").length === 2, "formation corps: shieldbearer first, two brick golems", startTypes.slice(0, 8)],
    [golemsAft, "two brick golems walk in behind the King", bricks.map((g) => g.location)],
    [frontPair, "the front pair walks ahead of the King"],
    [walkedNotTeleported, "not one same-world teleport while they fell in", sameDimTps()],
    [keptUp && stillWalking, "the guard walks after him when he strolls on — still no teleports", [keptUp, sameDimTps()]],
    [fetched, "a guard left far behind is fetched to his side"],
    [unwedged, "a wedged guard is fetched after trying three times"],
    [auraOnKing, "royal aura: Resistance II + Regeneration on the King at all times (overworld too)", king.getEffects().map((e) => e.typeId)],
    [auraOnGuards, "guard aura: strength on every guardsman"],
    [followed, "through the portal: every guard followed into the Hollow"],
    [replaced, "a fallen guard is replaced"],
    [wardenGuard.length === 5, "five Frost Wardens stand as his guard when he chooses them", wardenGuard.length],
    [giantGuard.length === 5, "five Giant Protectors stand as his guard when he chooses them", giantGuard.length],
    [noStroll, "no guard carries a wandering stroll in its bones"],
    [followNeverTeleports, "no follow order may teleport a guard to the King"],
]);
process.exit(ok ? 0 : 1);
