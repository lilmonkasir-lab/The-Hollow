/** Court Furnishings test (1.20): not bigger — fuller. Ordered at the King's court, the builders fill the
 *  empty wards inside the walls that stand: a market square with fountain and stalls, stables with horses,
 *  a library, a shrine of the dawn, and gun pits in the inner yard — at the Imperial Court and the Grand
 *  Court alike. Once only; the horses and keepers take their posts. */
import { addPlayer, boot, mock, report } from "./mock/server.js";

await boot();
mock.noGeneration = true;
const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const { furnishPieces, furnishUpgrade, furnishedUpgraded } = await import(`${BP}/scripts/king.js`);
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
const horsesNear = (site) => dim.entities.filter((e) => e.typeId === "minecraft:horse" && Math.hypot(e.location.x - site.cx, e.location.z - site.cz) < 90).length;
const king = addPlayer({ loc: { x: 600, y: 41, z: 600 }, name: "LILMONKA26", dim: "hollow:the_hollow" });

// the Imperial Court: market square, stables, library, shrine, gun pits
const imperial = { id: "imperial:40,40", kind: "imperial", cx: 600, cz: 600, floorY: 40, radius: 56, blend: 12 };
setCourt(imperial);
markGenerated(imperial);
const f = imperial.floorY;
const pieces = furnishPieces(imperial);
await furnishUpgrade(king);
const horses = horsesNear(imperial);
await furnishUpgrade(king);

// the Grand Court: fountain on the south road, shrine west, library east
const plain = { id: "court:12,12", kind: "grandcourt", cx: 300, cz: 300, floorY: 40, radius: 34, blend: 10 };
setCourt(plain);
markGenerated(plain);
king.location = { x: 300, y: 41, z: 300 };
await furnishUpgrade(king);

const ok = report("furnish", [
    [furnishedUpgraded(plain), "the furnishings are remembered by the court they filled"],
    [pieces.length > 100, "the furnishings blueprint is a whole town quarter", pieces.length],
    [blockAt(564, f, 633) === "minecraft:water" && blockAt(564, f + 1, 630) === B.marbleBricks, "the market fountain stands in the south-west ward"],
    [blockAt(564, f + 4, 633) === B.imperialLamp, "…with a lamp over its waters"],
    [blockAt(559, f + 1, 627) === B.chest && blockAt(559, f + 4, 627) === B.mirePlanks, "market stalls stand with chests under plank canopies"],
    [blockAt(556, f + 1, 633) === B.sentinelStatue && blockAt(572, f + 1, 633) === B.royalCrossbow, "guns watch the market square"],
    [blockAt(632, f + 1, 624) === "minecraft:dark_oak_fence" && blockAt(630, f + 3, 624) === B.imperialLamp && blockAt(637, f + 1, 625) === "minecraft:hay_block", "the stables rise in the south-east ward: fences, troughs and hay"],
    [horses === 2 && horsesNear(imperial) === 2, "two court horses take their pens, and a second order brings no more", horses],
    [blockAt(560, f + 3, 560) === B.marbleBricks && blockAt(561, f + 1, 562) === B.runeShelf, "the library stands in the north-west ward, shelves within"],
    [blockAt(564, f + 9, 568) === B.imperialLamp && blockAt(564, f + 1, 571) === "minecraft:lectern", "…lamp-crowned, with a lectern at its desks"],
    [blockAt(636, f + 2, 567) === B.dawnShrine && blockAt(634, f + 2, 565) === B.warBanner, "the shrine of the dawn rises in the north-east ward"],
    [blockAt(636, f + 1, 577) === B.font, "…and a wishing font at its door"],
    [blockAt(578, f + 1, 618) === B.royalCrossbow && blockAt(622, f + 1, 623) === B.gildedArcPost, "gun pits flank the palace door in the inner yard"],
    [blockAt(300, f, 319) === "minecraft:water", "the Grand Court gets its fountain on the south road"],
    [blockAt(276, f + 2, 287) === B.dawnShrine, "…its dawn shrine in the west garden"],
    [blockAt(327, f + 1, 318) === B.chest && blockAt(323, f + 1, 290) === "minecraft:lectern", "…its market stalls by the pools and its little library"],
    [mock.errors.length === 0, "no errors raised along the way", mock.errors.slice(0, 3)],
]);
process.exit(ok ? 0 : 1);
