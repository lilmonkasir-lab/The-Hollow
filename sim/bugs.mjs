/** Bug-hunt regression test (1.19): stray blocks inside the King's court.
 *  1. The Ascendant blueprint strung a line of imperial lamps across the moat at +3 (one mistyped
 *     lamp-post box) — no lamp piece may span more than one block, and the posts themselves stand.
 *  2. Worldgen hung ceiling decor (icicles, crystals, vines, stalactites) over the court — a freshly
 *     generated court must contain nothing above its floor that the blueprint did not put there.
 *  3. Courts already built with the strays get swept clean while the King is near: the stray lamp line
 *     and ceiling crystals vanish, the intended lamp posts remain. */
import fs from "node:fs";
import path from "node:path";
import { addPlayer, boot, mock, report, tick } from "./mock/server.js";

await boot();
mock.noGeneration = true;
const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const dim = mock.dims.get("hollow:the_hollow");
const blockAt = (x, y, z) => dim.getBlock({ x, y, z }).typeId;
const { B } = await import(`${BP}/scripts/constants.js`);
const { ascendantPieces, ascendantUpgrade, sweepCourt } = await import(`${BP}/scripts/king.js`);
const { blueprint } = await import(`${BP}/scripts/structures.js`);
const { setCourt, theCourt } = await import(`${BP}/scripts/rarity.js`);
const { generateArea, seed } = await import(`${BP}/scripts/worldgen.js`);
const { ceiling } = await import(`${BP}/scripts/terrain.js`);

// --- 2 (done first, on the boot court before any fake court replaces it): fresh generation is clean
const real = theCourt();
const R = real.radius + (real.blend ?? 0);
await generateArea(dim, Math.floor((real.cx - R) / 16), Math.floor((real.cz - R) / 16), Math.floor((real.cx + R) / 16), Math.floor((real.cz + R) / 16));
const intended = new Map();
for (const o of blueprint(real).ops)
    for (let x = o.x0; x <= o.x1; x++)
        for (let y = o.y0; y <= o.y1; y++)
            for (let z = o.z0; z <= o.z1; z++)
                intended.set(`${x},${y},${z}`, o.block);
let strays = 0;
const S = seed();
for (let x = real.cx - real.radius; x <= real.cx + real.radius; x++)
    for (let z = real.cz - real.radius; z <= real.cz + real.radius; z++) {
        if (!real.square && Math.hypot(x - real.cx, z - real.cz) > real.radius)
            continue;
        const top = ceiling(x, z, S);
        for (let y = real.floorY + 1; y < top; y++) {
            const t = blockAt(x, y, z);
            if (t && t !== "minecraft:air" && intended.get(`${x},${y},${z}`) !== t)
                strays++;
        }
    }

// --- 1 + 3: the Ascendant lamp line, and the sweep that cleans old courts
const site = { id: "imperial:40,40", kind: "imperial", cx: 600, cz: 600, floorY: 40, radius: 36, blend: 8 };
const f = site.floorY, M3 = site.radius + 26 + 3;
const lampPieces = ascendantPieces(site).filter((p) => p.b === B.imperialLamp);
const lampStrips = lampPieces.filter((p) => p.x1 - p.x0 + p.y1 - p.y0 + p.z1 - p.z0 > 0).length;
function markGenerated(s) {
    const P = s.radius + 40;
    for (let gx = Math.floor((s.cx - P) / 16); gx <= Math.floor((s.cx + P) / 16); gx++)
        for (let gz = Math.floor((s.cz - P) / 16); gz <= Math.floor((s.cz + P) / 16); gz++)
            dim.setBlock({ x: gx * 16, y: 0, z: gz * 16 }, B.shell);
}
setCourt(site);
markGenerated(site);
const king = addPlayer({ loc: { x: 600, y: 41, z: 600 }, name: "LILMONKA26", dim: "hollow:the_hollow" });
await ascendantUpgrade(king);
const postLamp = blockAt(600 + 4, f + 3, 600 + M3) === B.imperialLamp;
const stripClean = blockAt(600 + 25, f + 3, 600 + M3) !== B.imperialLamp;

// plant the old strays by hand, then let the King's rounds sweep them away
dim.setBlock({ x: 625, y: f + 3, z: 600 + M3 }, B.imperialLamp);
dim.setBlock({ x: 605, y: f + 48, z: 605 }, B.crystal);
let sweptLamps = false, sweptCrystal = false;
for (let i = 0; i < 300 && (!sweptLamps || !sweptCrystal); i++) {
    sweepCourt(king, 40);
    sweptLamps ||= blockAt(625, f + 3, 600 + M3) !== B.imperialLamp;
    sweptCrystal ||= blockAt(605, f + 48, 605) !== B.crystal;
}
const postKept = blockAt(604, f + 3, 600 + M3) === B.imperialLamp;

// every tameable royal must actually be tameable: an empty minecraft:tameable {} (the brick golem and the
// frost warden had one) means no royal sigil ever works on them, unlike every sibling
const emptyTameable = [];
for (const file of fs.readdirSync(path.join(BP, "entities")).filter((x) => x.endsWith(".json"))) {
    const doc = JSON.parse(fs.readFileSync(path.join(BP, "entities", file), "utf8"));
    const walk = (o) => {
        if (o && typeof o === "object") {
            for (const [k, v] of Object.entries(o)) {
                if (k === "minecraft:tameable" && (!v || Object.keys(v).length === 0))
                    emptyTameable.push(file);
                walk(v);
            }
        }
    };
    walk(doc);
}

const ok = report("bugs", [
    [lampStrips === 0, "no Ascendant lamp piece spans more than one block (the moat lamp line is gone)", lampStrips],
    [strays === 0, "a freshly generated court holds nothing above its floor the blueprint did not put there", strays],
    [postLamp && stripClean, "the lamp posts stand at the bridge ends, and no line of lamps crosses the moat"],
    [sweptLamps, "the sweep clears the stray lamp line from a court built before 1.19"],
    [sweptCrystal, "the sweep clears ceiling crystals hanging over the court"],
    [postKept, "the sweep leaves the intended lamp posts standing"],
    [emptyTameable.length === 0, "no entity carries an empty minecraft:tameable (brick golem and frost warden fixed)", emptyTameable],
    [mock.errors.length === 0, "no errors raised along the way", mock.errors.slice(0, 3)],
]);
process.exit(ok ? 0 : 1);
