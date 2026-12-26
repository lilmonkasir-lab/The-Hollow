/** Undercroft test (1.16): stage three of the court-raising — a prison level dug beneath the court
 *  (stair from beside the south road, guard post, hall, two barred cells, armoury, vault) and fresh
 *  guns about the doors above. Ordered straight away, it raises Giant then Ascendant first. */
import { addPlayer, boot, mock, report } from "./mock/server.js";

await boot();
mock.noGeneration = true;
const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const { ascendantUpgraded, giantUpgraded, undercroftUpgrade, undercroftUpgraded } = await import(`${BP}/scripts/king.js`);
const { setCourt } = await import(`${BP}/scripts/rarity.js`);
const { B } = await import(`${BP}/scripts/constants.js`);

const dim = mock.dims.get("hollow:the_hollow");
const blockAt = (x, y, z) => dim.getBlock({ x, y, z }).typeId;
function markGenerated(site) {
    const P = site.radius + 34;
    for (let gx = Math.floor((site.cx - P) / 16); gx <= Math.floor((site.cx + P) / 16); gx++)
        for (let gz = Math.floor((site.cz - P) / 16); gz <= Math.floor((site.cz + P) / 16); gz++)
            dim.setBlock({ x: gx * 16, y: 0, z: gz * 16 }, B.shell);
}
const giantsNear = (site, r = 90) => dim.entities.filter((e) => e.typeId === "hollow:giant_protector" && Math.hypot(e.location.x - site.cx, e.location.z - site.cz) < r).length;
const king = addPlayer({ loc: { x: 300, y: 41, z: 300 }, name: "LILMONKA26", dim: "hollow:the_hollow" });

// a plain court, the Undercroft ordered straight away: all three stages rise in turn
const plain = { id: "court:20,20", kind: "court", cx: 300, cz: 300, floorY: 40, radius: 20, blend: 6 };
setCourt(plain);
markGenerated(plain);
const f = plain.floorY, W = plain.radius + 8, W2 = plain.radius + 22, U = 16, zTop = 38;
await undercroftUpgrade(king);
const raisedAll = giantUpgraded(plain) && ascendantUpgraded(plain) && undercroftUpgraded(plain);
const plainGiants = giantsNear(plain);
await undercroftUpgrade(king);

// the Imperial Court, raised in due order, palace door guns and all
const imperial = { id: "imperial:40,40", kind: "imperial", cx: 600, cz: 600, floorY: 40, radius: 36, blend: 8 };
setCourt(imperial);
markGenerated(imperial);
king.location = { x: 600, y: 41, z: 600 };
await undercroftUpgrade(king);

const ok = report("undercroft", [
    [raisedAll, "ordered outright, the Undercroft raises Giant and Ascendant first"],
    [blockAt(300, f, 300 + W + 2) === B.sunSpike, "a sun spike waits on the road into the Giant gate"],
    [blockAt(289, f + 3, 300 + W2 - 1) === B.clusterMortar, "cluster mortars flank the outer gate on plinths"],
    [blockAt(308, f - 5, 300 + zTop - 8) === B.marbleBricks, "the stair descends, solid step by step"],
    [blockAt(308, f, 300 + zTop - 1) === B.mawTrap, "a maw trap guards the stair head"],
    [blockAt(300, f - 11, 300) === B.marbleBricks, "the buried floor is laid eleven down"],
    [blockAt(311, f - 7, 305) === "minecraft:iron_bars", "the east cell stands barred"],
    [blockAt(311, f - 10, 303) === "minecraft:iron_door", "…with an iron door in its bars"],
    [blockAt(300, f - 10, 285) === "minecraft:chest", "the vault keeps the King's chests"],
    [blockAt(293, f - 10, 287) === "minecraft:gold_block", "…and his gold in piles"],
    [blockAt(596, f + 1, 616) === B.emberSprayer, "ember sprayers watch the palace door"],
    [blockAt(610, f + 3, 614) === B.staticLance, "static lances flank it on plinths"],
    [blockAt(600, f - 10, 589) === "minecraft:iron_door", "the vault gate is iron-bound"],
    [blockAt(589, f - 7, 605) === "minecraft:iron_bars", "the west cell stands barred too"],
    [plainGiants === 6 && giantsNear(plain) === 6, "gatekeepers at every ring — and a second order digs no more", plainGiants],
    [undercroftUpgraded(imperial), "the Imperial Undercroft stands dug"],
    [mock.errors.length === 0, "no errors raised along the way", mock.errors.slice(0, 3)],
]);
process.exit(ok ? 0 : 1);
