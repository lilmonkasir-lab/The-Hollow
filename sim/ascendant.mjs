/** Ascendant Court test (1.15): seventeen new engines of war (registration + behaviour of the new
 *  factories), and the second court-raising order — bailey, moat, great bastions and sky-spire —
 *  which raises the Giant ring first when it does not stand yet, and only ever once. */
import { addPlayer, boot, mock, report, stepOn, tick } from "./mock/server.js";

await boot();
mock.noGeneration = true;
const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const { ascendantPieces, ascendantUpgrade, ascendantUpgraded, giantUpgrade, giantUpgraded } = await import(`${BP}/scripts/king.js`);
const { setCourt } = await import(`${BP}/scripts/rarity.js`);
const { B } = await import(`${BP}/scripts/constants.js`);

const dim = mock.dims.get("hollow:the_hollow");
const blockAt = (x, y, z) => dim.getBlock({ x, y, z }).typeId;
const foe = (x, y, z) => dim.spawnEntity("hollow:rebel_crossbowman", { x, y, z });

// ------------------------------------------------------------------ the seventeen register
const NEW = ["sky_fang", "hail_spitter", "king_spear", "cluster_mortar", "rime_spike", "ember_sprayer", "venom_spitter", "static_lance", "doom_beacon", "crush_hammer", "maw_trap", "sun_spike", "storm_caller", "furnace_vent", "trident_post", "headsman", "frost_nova"];
const registered = NEW.filter((id) => mock.blockComps.has(`hollow:${id}`)).length;

// sky_fang (flak): only foes above its eye
dim.setBlock({ x: 0, y: 40, z: 0 }, "hollow:sky_fang");
const groundFoe = foe(10, 40, 0);
const skyFoe = foe(12, 47, 0);
tick(45);
const flakWorks = groundFoe.hp === 20 && skyFoe.hp < 20;

// headsman (boss): the mightiest foe takes the shot, not the nearest
dim.setBlock({ x: 40, y: 40, z: 0 }, "hollow:headsman");
const weakNear = foe(48, 40, 0);
const beefyFar = foe(60, 40, 0);
beefyFar.hp = 60;
tick(30);
const bossWorks = beefyFar.hp === 48 && weakNear.hp === 20;

// cluster_mortar: full burst on the huddle, half to those beside it
dim.setBlock({ x: 100, y: 40, z: 0 }, "hollow:cluster_mortar");
const c1 = foe(120, 40, 0);
const c2 = foe(121, 40, 1);
const c3 = foe(150, 40, 0);
tick(70);
const mortarWorks = c1.hp <= 11 && c2.hp < 20 && c3.hp === 20;

// storm_caller: lightning finds a few of them, whoever they are
dim.setBlock({ x: 200, y: 40, z: 0 }, "hollow:storm_caller");
const sGroup = [foe(210, 40, 0), foe(212, 40, 2), foe(214, 40, -2), foe(216, 40, 0)];
tick(30);
const stormWorks = sGroup.reduce((n, e) => n + (20 - e.hp), 0) >= 14;

// rime_spike (effect shot): damage and a chill that bites
dim.setBlock({ x: 260, y: 40, z: 0 }, "hollow:rime_spike");
const chilled = foe(268, 40, 0);
tick(35);
const rimeWorks = chilled.hp < 20 && !!chilled.getEffect("slowness");

// hail_spitter: little shots, all the time
dim.setBlock({ x: 300, y: 40, z: 0 }, "hollow:hail_spitter");
const hailed = foe(306, 40, 0);
tick(45);
const hailWorks = hailed.hp <= 16;

// maw_trap: bites, and drags the trespasser toward its mouth
dim.setBlock({ x: 340, y: 40, z: 0 }, "hollow:maw_trap");
const dragged = foe(342.5, 40, 0);
const draggedX = dragged.location.x;
stepOn(dragged, { x: 340, y: 40, z: 0 });
tick(12);
const mawWorks = dragged.hp < 20 && dragged.location.x < draggedX && !!dragged.getEffect("slowness");

// ------------------------------------------------------------------ the Ascendant Court rises
function markGenerated(site) {
    const P = site.radius + 34;
    for (let gx = Math.floor((site.cx - P) / 16); gx <= Math.floor((site.cx + P) / 16); gx++)
        for (let gz = Math.floor((site.cz - P) / 16); gz <= Math.floor((site.cz + P) / 16); gz++)
            dim.setBlock({ x: gx * 16, y: 0, z: gz * 16 }, B.shell);
}
const giantsNear = (site, r = 80) => dim.entities.filter((e) => e.typeId === "hollow:giant_protector" && Math.hypot(e.location.x - site.cx, e.location.z - site.cz) < r).length;
const king = addPlayer({ loc: { x: 300, y: 41, z: 300 }, name: "LILMONKA26", dim: "hollow:the_hollow" });

// a plain court, ascendant ordered straight away: the Giant ring rises first, then the great one
const plain = { id: "court:20,20", kind: "court", cx: 300, cz: 300, floorY: 40, radius: 20, blend: 6 };
setCourt(plain);
markGenerated(plain);
const f = plain.floorY, W = plain.radius + 8, W2 = plain.radius + 22, M = plain.radius + 26;
const ascPieces = ascendantPieces(plain);
await ascendantUpgrade(king);
const plainRaisedBoth = giantUpgraded(plain) && ascendantUpgraded(plain);
const plainGiants = giantsNear(plain);
await ascendantUpgrade(king);

// the Imperial Court, raised in due order, spire and all
const imperial = { id: "imperial:40,40", kind: "imperial", cx: 600, cz: 600, floorY: 40, radius: 36, blend: 8 };
setCourt(imperial);
markGenerated(imperial);
king.location = { x: 600, y: 41, z: 600 };
await giantUpgrade(king);
await ascendantUpgrade(king);
const impGiants = giantsNear(imperial, 110);

const ok = report("ascendant", [
    [registered === 17, "all seventeen new engines are registered", registered],
    [flakWorks, "sky_fang ignores ground foes and burns the one aloft", { ground: groundFoe.hp, sky: skyFoe.hp }],
    [bossWorks, "headsman shoots the mightiest, not the nearest", { weak: weakNear.hp, beefy: beefyFar.hp }],
    [mortarWorks, "cluster_mortar bursts on the huddle, spares the stray", { c1: c1.hp, c2: c2.hp, c3: c3.hp }],
    [stormWorks, "storm_caller strikes some of them from a clear sky", sGroup.map((e) => e.hp)],
    [rimeWorks, "rime_spike chills whoever it hits"],
    [hailWorks, "hail_spitter plinks away without pause", hailed.hp],
    [mawWorks, "maw_trap bites and drags the trespasser to its mouth", { hp: dragged.hp, x: dragged.location.x }],
    [ascPieces.length > 300, "the Ascendant blueprint is a whole mightier ring of works", ascPieces.length],
    [plainRaisedBoth, "the ascendant order raises the Giant ring first, then its own"],
    [blockAt(310, f + 2, 300 + W) === B.marbleBricks, "the Giant ring stands (raised on the way)"],
    [blockAt(310, f + 4, 300 + W2) === B.marbleBricks && blockAt(310, f + 9, 300 + W2) === B.gildedMarble, "the outer ring wall stands eight high with gilded trim"],
    [blockAt(300, f - 3, 300 + M) === "minecraft:water", "the moat is dug and full"],
    [blockAt(302, f, 300 + M + 1) === B.marbleBricks && blockAt(300, f, 300 + M + 1) === B.mawTrap, "the south bridge decks the moat, trap and all"],
    [blockAt(300 - W2, f + 31, 300 - W2) === B.skyFang, "the first great bastion carries a Sky Fang"],
    [blockAt(316, f + 10, 300 + W2) === B.hailSpitter, "hail spitters line the outer wall"],
    [blockAt(276, f + 1, 300 + W2 + 4) === B.rimeSpike, "the new engines stand on the bailey"],
    [plainGiants === 4 && giantsNear(plain) === 4, "two gatekeepers a ring: four in all, and a second order raises none", plainGiants],
    [blockAt(596, f + 42, 592) === B.hailSpitter, "guns take the crown corners at the Imperial Court"],
    [blockAt(600, f + 55, 596) === B.sunLance, "a Sun Lance crowns the sky-spire"],
    [blockAt(542, f + 31, 658) === B.kingSpear, "the second bastion carries the King's Spear"],
    [blockAt(300, f + 55, 296) !== B.sunLance, "no sky-spire over a plain court"],
    [ascendantUpgraded(imperial) && impGiants === 6, "the Imperial Court ascendant: six Giant Protectors keep its gates", impGiants],
    [mock.errors.length === 0, "no errors raised along the way", mock.errors.slice(0, 3)],
]);
process.exit(ok ? 0 : 1);
