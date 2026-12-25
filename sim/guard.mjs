/** Bodyguard test (1.12): the King's guard musters in formation (brick golems aft), follows him
 *  through portals into any dimension, carries his strength with it, is replaced when it falls,
 *  and can be re-chosen by kind — five Wardens, or five Giant Protectors. */
import { addPlayer, boot, emit, mock, report, tick } from "./mock/server.js";

await boot();
mock.noGeneration = true;
const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const kingJs = await import(`${BP}/scripts/king.js`);
const { bodyguard, callGuard, guardsOf } = kingJs;

const king = addPlayer({ loc: { x: 0, y: 80, z: 0 }, name: "LILMONKA26", dim: "minecraft:overworld" });
const start = bodyguard(king);
const startTypes = [...start.corps];
callGuard(king);
tick(40);
let mine = guardsOf(king);
const bricks = mine.filter((g) => g.typeId === "hollow:brick_golem");
const golemsAft = bricks.length === 2 && bricks.every((g) => g.location.z < king.location.z - 1.5 && Math.hypot(g.location.x - king.location.x, g.location.z - king.location.z) < 9);
const frontPair = mine.some((g) => g.location.z > king.location.z + 1.5);
const auraOnKing = !!king.getEffect("resistance") && king.getEffect("resistance").amplifier === 1 && !!king.getEffect("regeneration");
const auraOnGuards = mine.length > 0 && mine.every((g) => !!g.getEffect("strength"));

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

const ok = report("guard", [
    [start.size === 10 && start.preset === "formation", "default: formation of 10", start],
    [startTypes[0] === "hollow:royal_shieldbearer" && startTypes.filter((t) => t === "hollow:brick_golem").length === 2, "formation corps: shieldbearer first, two brick golems", startTypes.slice(0, 8)],
    [mine.length >= 0 && golemsAft, "two brick golems walk behind the King", bricks.map((g) => g.location)],
    [frontPair, "the front pair walks ahead of the King"],
    [auraOnKing, "royal aura: Resistance II + Regeneration on the King at all times (overworld too)", king.getEffects().map((e) => e.typeId)],
    [auraOnGuards, "guard aura: strength on every guardsman"],
    [followed, "through the portal: every guard followed into the Hollow"],
    [replaced, "a fallen guard is replaced"],
    [wardenGuard.length === 5, "five Frost Wardens stand as his guard when he chooses them", wardenGuard.length],
    [giantGuard.length === 5, "five Giant Protectors stand as his guard when he chooses them", giantGuard.length],
]);
process.exit(ok ? 0 : 1);
