/** Giant Upgrade test (1.13): ordered from the Decree at the King's own court, the upgrade raises a greater
 *  ring wall, plaza, four giant corner towers and a defence ring around the existing court, posts Giant
 *  Protector gatekeepers, and — at the Imperial Court — the golden crown and gate Sun Lances. Once only. */
import { addPlayer, boot, mock, report } from "./mock/server.js";

await boot();
mock.noGeneration = true;
const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const { giantPieces, giantUpgrade, giantUpgraded } = await import(`${BP}/scripts/king.js`);
const { setCourt } = await import(`${BP}/scripts/rarity.js`);
const { B } = await import(`${BP}/scripts/constants.js`);

const hollow = mock.dims.get("hollow:the_hollow");
const blockAt = (x, y, z) => hollow.getBlock({ x, y, z }).typeId;
/** chunks already generated in game: worldgen skips a chunk whose corner holds the shell block */
function markGenerated(site) {
    const P = site.radius + 12;
    for (let gx = Math.floor((site.cx - P) / 16); gx <= Math.floor((site.cx + P) / 16); gx++)
        for (let gz = Math.floor((site.cz - P) / 16); gz <= Math.floor((site.cz + P) / 16); gz++)
            hollow.setBlock({ x: gx * 16, y: 0, z: gz * 16 }, B.shell);
}
const giants = () => hollow.entities.filter((e) => e.typeId === "hollow:giant_protector");

// the Imperial Court, as it stands before the upgrade
const imperial = { id: "imperial:0,0", kind: "imperial", cx: 0, cz: 0, floorY: 40, radius: 36, blend: 8 };
setCourt(imperial);
markGenerated(imperial);
const king = addPlayer({ loc: { x: 0, y: 41, z: 0 }, name: "LILMONKA26", dim: "hollow:the_hollow" });
const f = imperial.floorY, W = imperial.radius + 8;
const pieces = giantPieces(imperial);
const tallest = Math.max(...pieces.map((p) => p.y1)) - f;

await giantUpgrade(king);
const afterFirst = giants().length;

// a second order must not raise it twice
await giantUpgrade(king);
const afterSecond = giants().length;

// a plain court gets the ring and towers, but no crown
const plain = { id: "court:12,12", kind: "court", cx: 200, cz: 200, floorY: 40, radius: 20, blend: 6 };
setCourt(plain);
markGenerated(plain);
king.location = { x: 200, y: 41, z: 200 };
await giantUpgrade(king);

// away from any court, the order is refused with a word, not a crash
king.dimension = mock.dims.get("minecraft:overworld");
king.location = { x: 0, y: 41, z: 0 };
const refused = await giantUpgrade(king);

const ok = report("court", [
    [pieces.length > 250, "the blueprint is a whole ring of works", pieces.length],
    [tallest === 42, "the crown lamps top the Imperial blueprint at +42", tallest],
    [giantUpgraded(plain), "the upgrade is remembered by the court it raised"],
    [afterFirst === 4 && afterSecond === 4, "four Giant Protectors take their posts, and a second order raises none more", [afterFirst, afterSecond]],
    [blockAt(10, f + 2, W) === B.marbleBricks, "the south ring wall stands in marble bricks", blockAt(10, f + 2, W)],
    [blockAt(0, f + 2, W) === "minecraft:air", "the wide south gate is left open"],
    [blockAt(0, f, 40) === B.velvet, "the velvet road runs from the old square to the gate"],
    [blockAt(0, f, -40) === B.marbleTiles && blockAt(0, f - 3, -40) === B.stone, "the outer plaza: marble tiles on a stone foundation"],
    [blockAt(-W, f + 21, -W) === B.royalCrossbow, "the first corner tower carries its turret at +21", blockAt(-W, f + 21, -W)],
    [blockAt(-W - 4, f + 24, -W - 4) === B.imperialLamp, "golden spirelets with lamps crown the tower"],
    [blockAt(-20, f + 1, W - 4) === B.emberMortar, "the new defence ring stands on the plaza"],
    [blockAt(0, f + 41, -8) === "minecraft:gold_block" && blockAt(4, f + 35, 0) === B.marblePillar, "the golden crown is raised over the Aegis", [blockAt(0, f + 41, -8), blockAt(4, f + 35, 0)]],
    [blockAt(7, f + 19, 47) === B.sunLance, "Sun Lances answer from the gatehouse too"],
    [giants().length === 6, "a plain court is raised without the crown: two gatekeepers only, six in all", giants().length],
    [blockAt(210, f + 2, 228) === B.marbleBricks, "the plain court's ring wall stands at its own measure"],
    [blockAt(200, f + 41, 192) !== "minecraft:gold_block", "no crown over a plain court"],
    [mock.titles.some((t) => t.includes("Giant Upgrade is given at your court")) && giants().length === 6, "the order away from court is refused politely and raises nothing", refused],
    [mock.errors.length === 0, "no errors raised along the way", mock.errors.slice(0, 3)],
]);
process.exit(ok ? 0 : 1);
