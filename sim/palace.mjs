/** Palace Wings test (1.21): the palace made bigger — not the walls. A bathhouse wing east and a royal
 *  bedroom wing west are built onto the palace hall, structure-block style: the whole volume is cleared
 *  first, so stray blocks planted inside the footprint do not survive. Corridors cut through the hall wall.
 *  The hall gains a dining table and treasure displays. Once only. */
import { addPlayer, boot, mock, report } from "./mock/server.js";

await boot();
mock.noGeneration = true;
const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const dim = mock.dims.get("hollow:the_hollow");
const blockAt = (x, y, z) => dim.getBlock({ x, y, z }).typeId;
const { B } = await import(`${BP}/scripts/constants.js`);
const { palaceWingPieces, palaceWingUpgrade, palaceWingsUpgraded } = await import(`${BP}/scripts/king.js`);
const { setCourt } = await import(`${BP}/scripts/rarity.js`);
function markGenerated(site) {
    const P = site.radius + 56;
    for (let gx = Math.floor((site.cx - P) / 16); gx <= Math.floor((site.cx + P) / 16); gx++)
        for (let gz = Math.floor((site.cz - P) / 16); gz <= Math.floor((site.cz + P) / 16); gz++)
            dim.setBlock({ x: gx * 16, y: 0, z: gz * 16 }, B.shell);
}
const king = addPlayer({ loc: { x: 600, y: 41, z: 600 }, name: "LILMONKA26", dim: "hollow:the_hollow" });

// the Imperial palace: stray blocks planted in the wing volume must not survive the build
const imperial = { id: "imperial:40,40", kind: "imperial", cx: 600, cz: 600, floorY: 40, radius: 56, blend: 12 };
setCourt(imperial);
markGenerated(imperial);
const f = imperial.floorY;
dim.setBlock({ x: 622, y: f + 3, z: 590 }, "minecraft:stone");
dim.setBlock({ x: 618, y: f + 2, z: 605 }, "minecraft:stone");
const pieces = palaceWingPieces(imperial);
await palaceWingUpgrade(king);
const clearedWing = blockAt(622, f + 3, 590) === "minecraft:air";
const clearedCorr = blockAt(618, f + 2, 605) === "minecraft:air";
// a second order is refused: a fresh stray survives it
dim.setBlock({ x: 622, y: f + 3, z: 590 }, "minecraft:stone");
await palaceWingUpgrade(king);
const refused = blockAt(622, f + 3, 590) === "minecraft:stone";

// the Grand Court palace gets the same treatment at its own measure
const plain = { id: "court:12,12", kind: "grandcourt", cx: 300, cz: 300, floorY: 40, radius: 34, blend: 10 };
setCourt(plain);
markGenerated(plain);
king.location = { x: 300, y: 41, z: 300 };
await palaceWingUpgrade(king);

const ok = report("palace", [
    [palaceWingsUpgraded(plain), "the Palace Wings are remembered by the court they grew on"],
    [pieces.length > 100, "the wings blueprint is a whole building each side", pieces.length],
    [clearedWing && clearedCorr, "structure-block clear: nothing that stood in the wing volume survives inside"],
    [refused, "and the order is given once only"],
    [blockAt(617, f + 2, 605) === "minecraft:air" && blockAt(619, f + 4, 607) === B.imperialLamp, "a lit corridor is cut through the palace wall into the east wing"],
    [blockAt(622, f, 585) === "minecraft:water" && blockAt(624, f + 1, 598) === "minecraft:cauldron", "the bathhouse: sunken marble baths and a cauldron row"],
    [blockAt(621, f + 1, 583) === "hollow:ember_brazier", "…warmed by a brazier hearth"],
    [blockAt(625, f + 9, 582) === B.imperialLamp, "gold-and-lamp finials crown the wing roof"],
    [blockAt(577, f + 3, 588) === "minecraft:red_wool" && blockAt(577, f + 6, 586) === B.imperialLamp, "the royal bedroom: a canopied great bed with its crimson blanket"],
    [blockAt(576, f + 1, 583) === B.chest && blockAt(579, f + 3, 598) === B.star, "…wardrobe chests along the wall and a fallen star on the dressing table"],
    [blockAt(600, f + 2, 607) === B.mirePlanks && blockAt(612, f + 3, 593) === B.star, "the hall gains a dining table and treasure under the gallery"],
    [blockAt(322, f, 281) === "minecraft:water", "the Grand Court bathhouse fills its sunken bath"],
    [blockAt(277, f + 3, 284) === "minecraft:red_wool", "…and its royal bedroom stands made"],
    [blockAt(314, f + 2, 300) === "minecraft:air" && blockAt(300, f + 2, 306) === B.mirePlanks, "…corridor cut through its hall wall, dining table within"],
    [mock.errors.length === 0, "no errors raised along the way", mock.errors.slice(0, 3)],
]);
process.exit(ok ? 0 : 1);
