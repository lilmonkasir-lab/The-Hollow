/** Exploratory audit (1.19 bug hunt): malformed box() calls, strip-shaped pieces, and stray
 *  worldgen blocks inside the King's court. Prints findings; always exits 0. */
import fs from "node:fs";
import path from "node:path";
import { addPlayer, boot, mock } from "./mock/server.js";

const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const SCR = path.join(BP, "scripts");

// ---- 1. static arg-count audit (multi-line aware) ----
function countArgs(src, openIdx) {
    let depth = 0, commas = 0, i = openIdx;
    while (i < src.length) {
        const c = src[i];
        if (c === '"' || c === "'" || c === "`") { const q = c; i++; while (i < src.length && src[i] !== q) { if (src[i] === "\\") i++; i++; } i++; continue; }
        if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
        if (c === "/" && src[i + 1] === "*") { i += 2; while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) i++; i += 2; continue; }
        if (c === "(" || c === "[" || c === "{") depth++;
        else if (c === ")" || c === "]" || c === "}") { depth--; if (depth === 0) return commas + 1; }
        else if (c === "," && depth === 1) commas++;
        i++;
    }
    return -1;
}
console.log("== static box()/put() arg counts ==");
for (const file of ["king.js", "grand.js", "court.js", "places.js", "keeps.js", "youngs.js", "structures.js"]) {
    const src = fs.readFileSync(path.join(SCR, file), "utf8");
    const re = file === "king.js" ? /(?<![\w.])box\s*\(/g : /\.box\s*\(/g;
    let m, bad = 0;
    while ((m = re.exec(src))) {
        const open = src.indexOf("(", m.index);
        const n = countArgs(src, open);
        if (n !== 7 && n !== 8) { bad++; console.log(`  BAD ${file}:${src.slice(0, m.index).split("\n").length} box() args=${n}`); }
    }
    const re2 = /\.put\s*\(/g;
    while ((m = re2.exec(src))) {
        const open = src.indexOf("(", m.index);
        const n = countArgs(src, open);
        if (n < 3 || n > 5) console.log(`  BAD ${file}:${src.slice(0, m.index).split("\n").length} put() args=${n}`);
    }
    console.log(`  ${file}: ${bad} bad box()`);
}

await boot();
mock.noGeneration = true;
const dim = mock.dims.get("hollow:the_hollow");
const { B } = await import(`${BP}/scripts/constants.js`);
const { blueprint } = await import(`${BP}/scripts/structures.js`);
const { GRANDS } = await import(`${BP}/scripts/grand.js`);
const { COURTS } = await import(`${BP}/scripts/court.js`);
const { PLACES } = await import(`${BP}/scripts/places.js`);
const { KEEPS } = await import(`${BP}/scripts/keeps.js`);
const { YOUNGS } = await import(`${BP}/scripts/youngs.js`);
const king = await import(`${BP}/scripts/king.js`);
const { theCourt } = await import(`${BP}/scripts/rarity.js`);
const { generateArea, seed } = await import(`${BP}/scripts/worldgen.js`);
const { ceiling } = await import(`${BP}/scripts/terrain.js`);

const LONG_OK = new Set([B.marbleBricks, B.gildedMarble, B.marbleTiles, B.marblePillar, B.stone, B.velvet, "minecraft:air", B.marble, B.silentBricks, B.silentTiles]);
function stripReport(label, pieces, ox = 0, oy = 0, oz = 0) {
    const out = [];
    for (const p of pieces) {
        const lx = p.x1 - p.x0 + 1, ly = p.y1 - p.y0 + 1, lz = p.z1 - p.z0 + 1;
        const vol = lx * ly * lz;
        const dims1 = [lx, ly, lz].filter((n) => n === 1).length;
        const blk = p.block ?? p.b;
        if (dims1 === 2 && Math.max(lx, ly, lz) > 4 && !LONG_OK.has(blk))
            out.push(`${label} STRIP ${blk} len=${Math.max(lx, ly, lz)} at rel(${p.x0 - ox},${p.y0 - oy},${p.z0 - oz})..(${p.x1 - ox},${p.y1 - oy},${p.z1 - oz})`);
        else if (/[Ll]amp|[Ll]antern|banner|torch/i.test(blk ?? "") && vol > 1)
            out.push(`${label} POINT-VOL ${blk} vol=${vol} at rel(${p.x0 - ox},${p.y0 - oy},${p.z0 - oz})..(${p.x1 - ox},${p.y1 - oy},${p.z1 - oz})`);
    }
    return out;
}

// ---- 2. blueprint audit for every structure kind ----
console.log("== blueprint strips ==");
const allKinds = [...Object.keys(GRANDS), ...Object.keys(COURTS), ...Object.keys(PLACES), ...Object.keys(KEEPS), ...Object.keys(YOUNGS)];
for (const kind of allKinds) {
    try {
        const site = { id: `${kind}:0,0`, kind, cx: 0, cz: 0, floorY: 40, radius: 36, blend: 8, region: "hollow" };
        const bp = blueprint(site);
        const hits = stripReport(kind, bp.ops, 0, 40, 0);
        for (const h of hits) console.log(" ", h);
    } catch (e) { console.log(`  ${kind}: blueprint threw ${e}`); }
}
console.log("  (done)");

// ---- 3. king.js upgrade pieces audit ----
console.log("== king upgrade piece strips ==");
const sites = {
    plain: { id: "court:20,20", kind: "court", cx: 300, cz: 300, floorY: 40, radius: 20, blend: 6 },
    imperial: { id: "imperial:40,40", kind: "imperial", cx: 600, cz: 600, floorY: 40, radius: 36, blend: 8 },
};
for (const [label, site] of Object.entries(sites)) {
    for (const [name, fn] of Object.entries({ giant: king.giantPieces, ascendant: king.ascendantPieces, undercroft: king.undercroftPieces, crownworks: king.crownworksPieces, everward: king.everwardPieces })) {
        if (!fn) { console.log(`  ${label}/${name}: NOT EXPORTED`); continue; }
        try {
            const hits = stripReport(`${label}/${name}`, fn(site), site.cx, site.floorY, site.cz);
            for (const h of hits) console.log(" ", h);
        } catch (e) { console.log(`  ${label}/${name}: threw ${e}`); }
    }
}
console.log("  (done)");

// ---- 4. worldgen stray scan over the King's court ----
console.log("== worldgen strays inside the King's court ==");
const site = theCourt();
console.log("  court:", JSON.stringify(site), "seed:", seed());
if (site) {
    const R = site.radius + (site.blend ?? 0);
    const cx0 = Math.floor((site.cx - R) / 16), cx1 = Math.floor((site.cx + R) / 16);
    const cz0 = Math.floor((site.cz - R) / 16), cz1 = Math.floor((site.cz + R) / 16);
    await generateArea(dim, cx0, cz0, cx1, cz1);
    const bp = blueprint(site);
    const intended = new Map();
    for (const o of bp.ops)
        for (let x = o.x0; x <= o.x1; x++)
            for (let y = o.y0; y <= o.y1; y++)
                for (let z = o.z0; z <= o.z1; z++)
                    intended.set(`${x},${y},${z}`, o.block);
    const strays = new Map();
    const counts = new Map();
    const S = seed();
    const inside = (x, z) => site.square ? Math.max(Math.abs(x - site.cx), Math.abs(z - site.cz)) <= site.radius : Math.hypot(x - site.cx, z - site.cz) <= site.radius;
    for (let x = site.cx - R; x <= site.cx + R; x++)
        for (let z = site.cz - R; z <= site.cz + R; z++) {
            if (!inside(x, z)) continue;
            const ceil = ceiling(x, z, S);
            for (let y = site.floorY + 1; y < ceil; y++) {
                const t = dim.getBlock({ x, y, z })?.typeId;
                if (!t || t === "minecraft:air") continue;
                if (intended.get(`${x},${y},${z}`) === t) continue;
                const key = t;
                counts.set(key, (counts.get(key) ?? 0) + 1);
                if (!strays.has(key)) strays.set(key, []);
                if (strays.get(key).length < 8) strays.get(key).push(`(${x - site.cx},${y - site.floorY},${z - site.cz})`);
            }
        }
    for (const [t, ex] of strays) console.log(`  STRAY ${t} x${counts.get(t)} e.g. ${ex.join(" ")}`);
    if (!strays.size) console.log("  none found");
    console.log("  errors:", mock.errors.length, mock.errors.slice(0, 5));
}
process.exit(0);
