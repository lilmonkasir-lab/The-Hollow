/** Defences test: the sentry turret shoots, the ember ward burns, spike/caltrop traps only bite foes,
 *  the cleansing font washes curses off allies, the storm spire's shot leaps, and the War Table
 *  and by the King's law (1.18) a resting order is refused outright — the guns never rest. */
import { addPlayer, boot, mock, report, stepOn, tick } from "./mock/server.js";

await boot();
mock.noGeneration = true;
const dim = mock.dims.get("hollow:the_hollow");
addPlayer({ loc: { x: 0, y: 41, z: 0 }, name: "Tester" });
const foe = (x, z) => dim.spawnEntity("hollow:rebel_crossbowman", { x, y: 40, z });
const ally = (x, z) => dim.spawnEntity("hollow:royal_guard", { x, y: 40, z });

// sentry post: turret(22, 4, 20) — first shot lands on the first 20-tick beat
dim.setBlock({ x: 0, y: 40, z: 0 }, "hollow:sentry_post");
const f1 = foe(10, 0);
tick(25);
const sentryHit = f1.hp < 20;

// ember brazier: zone(9, 20) — 2 damage and fire, every beat
dim.setBlock({ x: 30, y: 40, z: 0 }, "hollow:ember_brazier");
const f2 = foe(33, 0);
const f2hp = f2.hp;
tick(25);
const emberHit = f2.hp < f2hp && !!f2.fire;

// spike plate bites foes only; caltrop den bites the trespasser and sprays neighbours
dim.setBlock({ x: 0, y: 40, z: 20 }, "hollow:spike_plate");
stepOn(f1, { x: 0, y: 40, z: 20 });
const spiked = f1.hp;
const friend = ally(0, 20);
stepOn(friend, { x: 0, y: 40, z: 20 });
const allySafe = friend.hp === 20;
dim.setBlock({ x: 5, y: 40, z: 20 }, "hollow:caltrop_den");
const f3 = foe(5, 20);
const f4 = foe(7, 20);
const f4hp = f4.hp;
stepOn(f3, { x: 5, y: 40, z: 20 });
const burst = f3.hp < 20 && f4.hp < f4hp;

// cleansing font washes poison/slowness off allies (never foes)
dim.setBlock({ x: 40, y: 40, z: 20 }, "hollow:cleansing_font");
const hurt2 = ally(43, 20);
hurt2.addEffect("poison", 400, { amplifier: 1 });
hurt2.addEffect("slowness", 400, { amplifier: 2 });
tick(25);
const cleansed = !hurt2.getEffect("poison") && !hurt2.getEffect("slowness");

// storm spire: full damage to the nearest foe, half leaping to the one huddled beside them
dim.setBlock({ x: 60, y: 40, z: 0 }, "hollow:storm_spire");
const f5 = foe(66, 0);
const f6 = foe(68, 1);
tick(40);
const chained = f5.hp <= 15 && f6.hp < 20;

// by the King's law a resting order is refused outright: the turret never rests
const { giveDefences } = await import("/home/user/hollowkit/pack/TheHollowBP/scripts/defences.js");
giveDefences({ on: 0 });
const f7 = foe(12, 0);
const f7hp = f7.hp;
tick(45);
const rested = f7.hp < f7hp;
giveDefences({ on: 1 });

const ok = report("defences", [
    [sentryHit, "sentry_post shoots the rebel (damage 4)", f1.hp],
    [emberHit, "ember_brazier burns the rebel (2 dmg + fire)", { hp: f2.hp, fire: f2.fire }],
    [spiked < 20, "spike_plate bites the rebel underfoot", spiked],
    [allySafe, "spike_plate leaves a royal guard alone"],
    [burst, "caltrop_den bites the trespasser and its neighbour", { f3: f3.hp, f4: f4.hp }],
    [cleansed, "cleansing_font washes poison and slowness off an ally"],
    [chained, "storm_spire chain shot leaps to the second rebel", { f5: f5.hp, f6: f6.hp }],
    [rested, "a resting order is refused by law: the turret fires on", f7.hp],
]);
process.exit(ok ? 0 : 1);
