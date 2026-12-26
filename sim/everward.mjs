/** Everward Court test (1.18): stage five — a fourth great ring, water moat, sky bridges,
 *  ward pylons, the floating sky-crown, and (by the King's law) protection that can never rest:
 *  defences refuse a resting order; the Aegis and Sun Lances are always on. */
import { addPlayer, boot, mock, report } from "./mock/server.js";

await boot();
mock.noGeneration = true;
const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const { ascendantUpgraded, crownworksUpgraded, everwardPieces, everwardUpgrade, everwardUpgraded, giantUpgraded, undercroftUpgraded } = await import(`${BP}/scripts/king.js`);
const { setCourt } = await import(`${BP}/scripts/rarity.js`);
const { B } = await import(`${BP}/scripts/constants.js`);
const { defencesOn, giveDefences } = await import(`${BP}/scripts/defences.js`);

const dim = mock.dims.get("hollow:the_hollow");
const blockAt = (x, y, z) => dim.getBlock({ x, y, z }).typeId;
function markGenerated(site) {
    const P = site.radius + 76;
    for (let gx = Math.floor((site.cx - P) / 16); gx <= Math.floor((site.cx + P) / 16); gx++)
        for (let gz = Math.floor((site.cz - P) / 16); gz <= Math.floor((site.cz + P) / 16); gz++)
            dim.setBlock({ x: gx * 16, y: 0, z: gz * 16 }, B.shell);
}
const giantsNear = (site, r = 110) => dim.entities.filter((e) => e.typeId === "hollow:giant_protector" && Math.hypot(e.location.x - site.cx, e.location.z - site.cz) < r).length;
const king = addPlayer({ loc: { x: 300, y: 41, z: 300 }, name: "LILMONKA26", dim: "hollow:the_hollow" });

// a plain court, the Everward Court ordered straight away: every stage below rises first
const plain = { id: "court:20,20", kind: "court", cx: 300, cz: 300, floorY: 40, radius: 20, blend: 6 };
setCourt(plain);
markGenerated(plain);
const f = plain.floorY, W4 = plain.radius + 58, WM = plain.radius + 54, BA4 = plain.radius + 66, W3 = plain.radius + 42;
const evPieces = everwardPieces(plain);
await everwardUpgrade(king);
const raisedAll = giantUpgraded(plain) && ascendantUpgraded(plain) && undercroftUpgraded(plain) && crownworksUpgraded(plain) && everwardUpgraded(plain);
const plainGiants = giantsNear(plain);
await everwardUpgrade(king);

// the Imperial Court, sky-crown and all
const imperial = { id: "imperial:40,40", kind: "imperial", cx: 600, cz: 600, floorY: 40, radius: 36, blend: 8 };
setCourt(imperial);
markGenerated(imperial);
king.location = { x: 600, y: 41, z: 600 };
await everwardUpgrade(king);

// by the King's law, protection can never rest
giveDefences({ on: 0 });
const stillArmed = defencesOn() === true;

const ok = report("everward", [
    [raisedAll, "ordered outright, the Everward Court raises every stage below first"],
    [evPieces.length > 600, "the Everward blueprint dwarfs the Crownworks", evPieces.length],
    [blockAt(320, f + 5, 300 + W4) === B.marbleBricks, "the fourth great wall stands eleven high"],
    [blockAt(300, f + 5, 300 + W4) === "minecraft:air", "its south gate stands open"],
    [blockAt(320, f - 3, 300 + WM) === "minecraft:water", "the moat is a river now"],
    [blockAt(302, f, 300 + WM + 1) === B.marbleBricks && blockAt(300, f, 300 + WM + 1) === B.mawTrap, "marble bridges cross the water, trapped"],
    [blockAt(300 - W4, f + 56, 300 - W4) === B.staticLance, "the first corner tower carries the Static Lance at +56"],
    [blockAt(300, f + 44, 300 + W3) === B.marbleBricks && blockAt(300, f + 45, 300 + W3) === B.hailSpitter, "sky bridges bind the Crownworks towers, guns mid-span"],
    [blockAt(300 - 46, f + 45, 300 + W3 - 1) === B.imperialLamp, "lamps line the sky bridge railings"],
    [blockAt(300 + (BA4 - 4), f + 12, 300 + (BA4 - 4)) === B.sunLance, "ward pylons watch the corners with never-sleeping Sun Lances"],
    [blockAt(310, f + 10, 300 + W4) === "minecraft:gold_block" && blockAt(310, f + 11, 300 + W4) === B.imperialLamp, "gold statues flank the last south gate"],
    [plainGiants === 10 && giantsNear(plain) === 10, "two gatekeepers a ring, five rings deep — and no second raising", plainGiants],
    [blockAt(600, f + 76, 596) === B.marbleTiles, "the Imperial sky-crown floats above the palace"],
    [blockAt(594, f + 77, 590) === B.skyFang, "sky-crown corners carry the Sky Fang"],
    [blockAt(600, f + 78, 596) === B.sunLance, "a Sun Lance burns at the sky-crown's heart"],
    [everwardUpgraded(imperial), "the Imperial Everward Court stands raised"],
    [stillArmed, "the King's law refuses a resting order: the guns are always armed"],
    [mock.errors.length === 0, "no errors raised along the way", mock.errors.slice(0, 3)],
]);
process.exit(ok ? 0 : 1);
