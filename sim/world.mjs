/** Two new biomes + 25 new features (1.23): the Drowned Deep and the Weft.
 *  The lands are carved by a third climate axis, so the pre-1.9 map (which decides where places stand) is
 *  untouched: outer regions still rule where they always did. Both new lands must actually appear, keep a
 *  full palette, and grow their own props, wilds and ground cover. Feature registries must hold the new kinds. */
import fs from "node:fs";
import path from "node:path";
import { boot, mock, report } from "./mock/server.js";

await boot();
mock.noGeneration = true;
const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const RP = `${path.dirname(BP)}/TheHollowRP`;
const { climate } = await import(`${BP}/scripts/climate.js`);
const { LAND, REGION, regionAt } = await import(`${BP}/scripts/regions.js`);
const { PROP_KINDS, propKindForCell, floraAt } = await import(`${BP}/scripts/detail.js`);
const { WILD_KINDS, wildsNear } = await import(`${BP}/scripts/wilds.js`);
const { B } = await import(`${BP}/scripts/constants.js`);

// --- land distribution over a wide sample ---------------------------------------
const SEED = 777;
const counts = new Map();
let outerBroken = 0;
let total = 0;
for (let x = -3000; x <= 3000; x += 37) {
    for (let z = -3000; z <= 3000; z += 37) {
        const c = climate(x, z, SEED);
        counts.set(c.land, (counts.get(c.land) ?? 0) + 1);
        total++;
        if (["rime", "fen", "prism", "marrow"].includes(c.region) && c.land !== c.region)
            outerBroken++;
    }
}
const frac = (r) => (counts.get(r) ?? 0) / total;

// --- palettes --------------------------------------------------------------------
const SCHEMA = ["soil", "sub", "rock", "bed", "vein", "ore", "spire", "drip", "steep", "brick", "trim", "lamp", "plants", "glass", "cloth", "wood", "post"];
const schemaOk = (r) => SCHEMA.every((k) => LAND[r]?.[k] !== undefined) && LAND[r].plants.length === 2;
const soils = Object.values(LAND).map((l) => l.soil);

// --- prop occurrence in the new lands --------------------------------------------
function scanProps(region, seed, want) {
    const found = new Set();
    for (let x = -2600; x <= 2600 && found.size < want.length; x += 23) {
        for (let z = -2600; z <= 2600 && found.size < want.length; z += 23) {
            if (regionAt(x, z, seed) !== region)
                continue;
            const kind = propKindForCell(Math.floor(x / 11), Math.floor(z / 11), seed);
            if (kind && want.includes(kind))
                found.add(kind);
        }
    }
    return found;
}
const drownedProps = scanProps(REGION.drowned, 4242, ["coralspray", "kelpstand", "pearlbed", "ruinpillar"]);
const weftProps = scanProps(REGION.weft, 4242, ["silkpillar", "cocoonpile", "webarch", "bonechime"]);

// --- wild occurrence --------------------------------------------------------------
const wildSeen = new Set();
for (let x = -2000; x <= 2000; x += 64)
    for (let z = -2000; z <= 2000; z += 64)
        for (const f of wildsNear(x, z, 999))
            wildSeen.add(f.name);

// --- ground cover ------------------------------------------------------------------
function floraSeen(region, seed) {
    const seen = new Set();
    for (let x = -2000; x <= 2000 && seen.size < 2; x += 17) {
        for (let z = -2000; z <= 2000 && seen.size < 2; z += 17) {
            if (regionAt(x, z, seed) !== region)
                continue;
            const f = floraAt(x, z, 50, region, LAND[region].soil, 0.5, seed);
            if (f)
                seen.add(f.block);
        }
    }
    return seen;
}
const drownedFlora = floraSeen(REGION.drowned, 31337);
const weftFlora = floraSeen(REGION.weft, 31337);

// --- biome + fog definitions --------------------------------------------------------
const jsonOk = (p, id) => {
    try {
        const d = JSON.parse(fs.readFileSync(p, "utf8"));
        const desc = d["minecraft:biome"]?.description ?? d["minecraft:client_biome"]?.description ?? d["minecraft:fog_settings"]?.description;
        return desc?.identifier === id;
    }
    catch {
        return false;
    }
};
const defsOk =
    jsonOk(path.join(BP, "biomes", "drowned_deep.biome.json"), "hollow:drowned_deep") &&
    jsonOk(path.join(BP, "biomes", "the_weft.biome.json"), "hollow:the_weft") &&
    jsonOk(path.join(RP, "biomes", "drowned_deep.client_biome.json"), "hollow:drowned_deep") &&
    jsonOk(path.join(RP, "biomes", "the_weft.client_biome.json"), "hollow:the_weft") &&
    jsonOk(path.join(RP, "fogs", "drowned_fog_setting.json"), "hollow:fog_drowned") &&
    jsonOk(path.join(RP, "fogs", "drowned_near_fog_setting.json"), "hollow:fog_drowned_near") &&
    jsonOk(path.join(RP, "fogs", "weft_fog_setting.json"), "hollow:fog_weft") &&
    jsonOk(path.join(RP, "fogs", "weft_near_fog_setting.json"), "hollow:fog_weft_near");

const NEW_PROPS = ["coralspray", "kelpstand", "pearlbed", "ruinpillar", "silkpillar", "cocoonpile", "webarch", "bonechime", "runestone", "mushroomring", "deadwood", "frostgarden", "emberrose", "petalring", "glassfield", "ambergeode", "toadstoolring", "snowmantle"];
const NEW_WILDS = ["coralhead", "kelpforest", "silkspire", "weavernest", "runecircle", "slagspires"];
const ok = report("world", [
    [frac(REGION.drowned) > 0.01 && frac(REGION.drowned) < 0.35, "the Drowned Deep is a real country, not a puddle", frac(REGION.drowned).toFixed(3)],
    [frac(REGION.weft) > 0.01 && frac(REGION.weft) < 0.35, "the Weft likewise", frac(REGION.weft).toFixed(3)],
    [Object.values(REGION).every((r) => frac(r) > 0.003), "no old land was wiped off the map by the new axis"],
    [outerBroken === 0, "the outer regions still rule where they always did (nothing that stands has moved)"],
    [schemaOk(REGION.drowned) && schemaOk(REGION.weft), "both new lands carry a complete palette"],
    [new Set(soils).size === soils.length, "every land's soil is its own"],
    [PROP_KINDS.length >= 41 && NEW_PROPS.every((k) => PROP_KINDS.includes(k)), "18 new prop kinds registered", PROP_KINDS.length],
    [WILD_KINDS.length >= 14 && NEW_WILDS.every((k) => WILD_KINDS.includes(k)), "6 new wild kinds registered", WILD_KINDS.length],
    [drownedProps.size >= 2, "drowned props actually grow in the Drowned Deep", [...drownedProps]],
    [weftProps.size >= 2, "weft props actually grow in the Weft", [...weftProps]],
    [wildSeen.has("coralhead") || wildSeen.has("kelpforest"), "the Drowned Deep has its big features", [...wildSeen].filter((n) => NEW_WILDS.includes(n))],
    [wildSeen.has("silkspire") || wildSeen.has("weavernest"), "the Weft has its big features"],
    [wildSeen.has("runecircle"), "and the Starfall Fields gained a rune circle"],
    [drownedFlora.has(B.glassLily) || drownedFlora.has(B.reed), "glass lilies and reeds cover the drowned ground", [...drownedFlora]],
    [weftFlora.has(B.tendrils), "tendrils cover the weft", [...weftFlora]],
    [defsOk, "both biomes ship BP + RP definitions and their own fogs"],
    [mock.errors.length === 0, "no errors raised along the way", mock.errors.slice(0, 3)],
]);
process.exit(ok ? 0 : 1);
