/** Veil test: entering the Hollow stores and strips a traveller's effects (time inside counts
 *  against them), leaving returns what is left — and the King (LILMONKA26) is fine, untouched. */
import { addPlayer, boot, emit, mock, report, tick } from "./mock/server.js";

await boot();
const hollow = mock.dims.get("hollow:the_hollow");
const over = mock.dims.get("minecraft:overworld");
const enter = (p) => { p.dimension = hollow; emit("afterEvents.playerDimensionChange", { player: p, fromDimension: over, toDimension: hollow }); };
const leave = (p) => { p.dimension = over; emit("afterEvents.playerDimensionChange", { player: p, fromDimension: hollow, toDimension: over }); };

const traveller = addPlayer({ loc: { x: 0, y: 80, z: 0 }, name: "Traveller", dim: "minecraft:overworld" });
traveller.addEffect("speed", 2000, { amplifier: 1 });
traveller.addEffect("strength", 100, { amplifier: 0 });
traveller.addEffect("night_vision", 999999999999, { amplifier: 0 });
enter(traveller);
const stripped = traveller.getEffects().length === 0;
tick(200); // 10 seconds below: strength (100t) expires in the dark, speed keeps 1800t
leave(traveller);
const speedBack = traveller.getEffect("speed");
const strengthBack = traveller.getEffect("strength");
const endlessBack = traveller.getEffect("night_vision");
const restored = !!speedBack && speedBack.amplifier === 1 && speedBack.duration > 0 && speedBack.duration <= 2000 && !strengthBack && !!endlessBack && endlessBack.duration >= 999999999999;

// effects gained inside the Hollow are left alone on the way out (not wiped, not stored)
traveller.addEffect("haste", 600, { amplifier: 0 });
enter(traveller);
traveller.addEffect("resistance", 600, { amplifier: 1 });
leave(traveller);
const insideKept = !!traveller.getEffect("haste") || !!traveller.getEffect("resistance");

// the King is fine: nothing stored, nothing taken, in or out
const king = addPlayer({ loc: { x: 0, y: 80, z: 0 }, name: "LILMONKA26", dim: "minecraft:overworld" });
king.addEffect("speed", 5000, { amplifier: 2 });
enter(king);
const kingKept = !!king.getEffect("speed") && !king.getDynamicProperty("hollow:veiled_effects");
tick(20);
leave(king);
const kingKeptAfter = !!king.getEffect("speed") && king.getEffect("speed").amplifier === 2;

const ok = report("veil", [
    [stripped, "entering the Hollow strips every carried effect"],
    [restored, "leaving returns what is left (speed back, spent strength gone, endless night vision endless)", { speed: speedBack?.duration, strength: !!strengthBack, nv: endlessBack?.duration }],
    [insideKept, "effects gained inside the Hollow survive the trip back out"],
    [kingKept, "the King (LILMONKA26) keeps his effects on entering — he is fine"],
    [kingKeptAfter, "the King keeps his effects on leaving too"],
]);
process.exit(ok ? 0 : 1);
