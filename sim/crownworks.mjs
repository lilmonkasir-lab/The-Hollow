/** Crownworks test (1.17): stage four of the court-raising — a third great ring beyond the Ascendant
 *  bailey, a lava moat, mega-towers, forward watchtowers, sky pylons, road traps, and (Imperial only)
 *  the keep grown from the crown. Ordered outright it raises every stage below it first. */
import { addPlayer, boot, mock, report } from "./mock/server.js";

await boot();
mock.noGeneration = true;
const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const { ascendantUpgraded, crownworksPieces, crownworksUpgrade, crownworksUpgraded, giantUpgraded, undercroftUpgraded } = await import(`${BP}/scripts/king.js`);
const { setCourt } = await import(`${BP}/scripts/rarity.js`);
const { B } = await import(`${BP}/scripts/constants.js`);

const dim = mock.dims.get("hollow:the_hollow");
const blockAt = (x, y, z) => dim.getBlock({ x, y, z }).typeId;
function markGenerated(site) {
    const P = site.radius + 56;
    for (let gx = Math.floor((site.cx - P) / 16); gx <= Math.floor((site.cx + P) / 16); gx++)
        for (let gz = Math.floor((site.cz - P) / 16); gz <= Math.floor((site.cz + P) / 16); gz++)
            dim.setBlock({ x: gx * 16, y: 0, z: gz * 16 }, B.shell);
}
const giantsNear = (site, r = 100) => dim.entities.filter((e) => e.typeId === "hollow:giant_protector" && Math.hypot(e.location.x - site.cx, e.location.z - site.cz) < r).length;
const king = addPlayer({ loc: { x: 300, y: 41, z: 300 }, name: "LILMONKA26", dim: "hollow:the_hollow" });

// a plain court, the Crownworks ordered straight away: every stage below rises first
const plain = { id: "court:20,20", kind: "court", cx: 300, cz: 300, floorY: 40, radius: 20, blend: 6 };
setCourt(plain);
markGenerated(plain);
const f = plain.floorY, W3 = plain.radius + 42, LM = plain.radius + 34;
const cwPieces = crownworksPieces(plain);
await crownworksUpgrade(king);
const raisedAll = giantUpgraded(plain) && ascendantUpgraded(plain) && undercroftUpgraded(plain) && crownworksUpgraded(plain);
const plainGiants = giantsNear(plain);
await crownworksUpgrade(king);

// the Imperial Court, keep and all
const imperial = { id: "imperial:40,40", kind: "imperial", cx: 600, cz: 600, floorY: 40, radius: 36, blend: 8 };
setCourt(imperial);
markGenerated(imperial);
king.location = { x: 600, y: 41, z: 600 };
await crownworksUpgrade(king);

const ok = report("crownworks", [
    [raisedAll, "ordered outright, the Crownworks raise every stage below first"],
    [cwPieces.length > 400, "the Crownworks blueprint dwarfs the earlier rings", cwPieces.length],
    [blockAt(310, f + 5, 300 + W3) === B.marbleBricks, "the third great wall stands ten high"],
    [blockAt(300, f + 5, 300 + W3) === "minecraft:air", "its south gate stands open"],
    [blockAt(320, f - 2, 300 + LM) === "minecraft:lava", "the moat is fire now"],
    [blockAt(302, f, 300 + LM + 1) === B.marbleBricks && blockAt(300, f, 300 + LM + 1) === B.mawTrap, "marble bridges cross the lava, trapped"],
    [blockAt(238, f + 44, 238) === B.kingSpear, "the first mega-tower carries the King's Spear at +44"],
    [blockAt(366, f + 16, 366) === B.hailSpitter, "a forward watchtower keeps the wilds beyond the wall"],
    [blockAt(286, f + 30, 314) === B.skyFang && blockAt(314, f + 30, 314) === B.hailSpitter, "sky pylons lift guns over the old square"],
    [blockAt(300, f, 300 + W3 + 2) === B.mawTrap && blockAt(297, f, 300 + W3 + 4) === B.sunSpike, "traps stud the road beyond the last wall"],
    [plainGiants === 8 && giantsNear(plain) === 8, "two gatekeepers a ring, four rings deep — and no second raising", plainGiants],
    [blockAt(600, f + 50, 596) === B.marbleBricks, "the Imperial keep rises from the crown"],
    [blockAt(600, f + 70, 596) === B.kingSpear, "…with the King's Spear on its battlements"],
    [blockAt(600, f + 72, 596) === B.imperialLamp, "…and a lamp burning at its very peak"],
    [blockAt(586, f + 30, 586) !== B.skyFang, "no sky pylons where the palace stands"],
    [blockAt(678, f + 44, 678) === B.staticLance, "the far mega-tower carries the Static Lance"],
    [crownworksUpgraded(imperial), "the Imperial Crownworks stand raised"],
    [mock.errors.length === 0, "no errors raised along the way", mock.errors.slice(0, 3)],
]);
process.exit(ok ? 0 : 1);
