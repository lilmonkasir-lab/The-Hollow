/**
 * Test mock of @minecraft/server for The Hollow. World state is real enough for the pack's
 * scripts to run: blocks in Maps, entities with families and health, events that subscribe and
 * fire, a tick loop, and recorders for commands, particles and sounds.
 * Tests import this file directly; the pack reaches it through the re-exports setup.mjs writes.
 */
import fs from "node:fs";
import path from "node:path";

const BP = process.env.BP || "/home/user/hollowkit/pack/TheHollowBP";
const RP = process.env.RP || "/home/user/hollowkit/pack/TheHollowRP";

// ------------------------------------------------------------------ observed state
export const mock = {
    tick: 0,
    intervals: [],
    timeouts: [],
    props: new Map(),
    players: [],
    dims: new Map(),
    blockComps: new Map(),
    itemComps: new Map(),
    cmds: [],
    particles: [],
    sounds: [],
    titles: [],
    tps: [],
    actions: [],
    errors: [],
    forms: [],
    answer: undefined,
    difficulty: "normal",
    buses: new Map(),
};

function bus(name) {
    if (!mock.buses.has(name))
        mock.buses.set(name, new Set());
    return {
        subscribe(cb) { mock.buses.get(name).add(cb); },
        unsubscribe(cb) { mock.buses.get(name).delete(cb); },
    };
}
function emit(name, ev) {
    for (const cb of [...(mock.buses.get(name) ?? [])]) {
        try {
            cb(ev);
        }
        catch (e) {
            mock.errors.push(`${name}: ${e && e.stack ? e.stack.split("\n")[0] : e}`);
        }
    }
}
export { emit };

// ------------------------------------------------------------------ lazy event proxies
function lazyBus(prefix) {
    return new Proxy({}, {
        get(_, prop) {
            if (typeof prop !== "string")
                return undefined;
            return bus(`${prefix}.${prop}`);
        },
    });
}

// ------------------------------------------------------------------ registries (scan the pack)
function scanIds(dir, pick) {
    const out = new Map();
    if (!fs.existsSync(dir))
        return out;
    for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith(".json"))
            continue;
        try {
            const d = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
            const id = pick(d, f);
            if (id)
                out.set(id, d);
        }
        catch (e) {
            mock.errors.push(`scan ${f}: ${e}`);
        }
    }
    return out;
}
let cache;
function pack() {
    if (!cache) {
        const blockJsons = scanIds(path.join(BP, "blocks"), (d) => d["minecraft:block"]?.description?.identifier);
        const itemJsons = scanIds(path.join(BP, "items"), (d) => d["minecraft:item"]?.description?.identifier);
        const entJsons = scanIds(path.join(BP, "entities"), (d) => d["minecraft:entity"]?.description?.identifier);
        const blockItems = new Set(blockJsons.keys());
        const fams = new Map();
        for (const [id, d] of entJsons)
            fams.set(id, d["minecraft:entity"]?.components?.["minecraft:type_family"]?.family ?? []);
        const tickInfo = new Map();
        for (const [id, d] of blockJsons) {
            const c = d["minecraft:block"].components ?? {};
            const t = c["minecraft:tick"];
            if (t)
                tickInfo.set(id, { interval: Math.min(...(t.interval_range ?? [20])), comps: Object.keys(c).filter((k) => k.startsWith("hollow:")) });
            else {
                const comps = Object.keys(c).filter((k) => k.startsWith("hollow:"));
                if (comps.length)
                    tickInfo.set(id, { interval: 0, comps });
            }
        }
        cache = { blockJsons, itemJsons, entJsons, blockItems, fams, tickInfo };
    }
    return cache;
}
const hollowIds = (m) => [...m.keys()].filter((id) => id.startsWith("hollow:")).sort();
export const BlockTypes = {
    getAll() { return [...pack().blockJsons.keys()].map((id) => ({ id })); },
    get(id) { return pack().blockJsons.has(id) ? { id } : undefined; },
};
export const ItemTypes = {
    getAll() {
        const ids = [...pack().itemJsons.keys(), ...pack().blockItems];
        return [...new Set(ids)].map((id) => ({ id }));
    },
    get(id) { return ItemTypes.getAll().some((t) => t.id === id) ? { id } : undefined; },
};
export const EntityTypes = {
    getAll() { return [...pack().entJsons.keys()].map((id) => ({ id })); },
    get(id) { return pack().entJsons.has(id) ? { id } : undefined; },
};
export const DimensionTypes = { get(id) { return { id }; }, getAll() { return [{ id: "hollow:the_hollow" }, { id: "minecraft:overworld" }]; } };
export const BiomeTypes = { get(id) { return { id }; } };

// ------------------------------------------------------------------ blocks
function makeBlock(dim, loc, type, states) {
    const l = { x: Math.floor(loc.x), y: Math.floor(loc.y), z: Math.floor(loc.z) };
    const cur = () => dim.blocks.get(dim.k(l))?.type ?? type;
    const curStates = () => dim.blocks.get(dim.k(l))?.states ?? states;
    return {
        get typeId() { return cur(); },
        location: l,
        dimension: dim,
        get isAir() { return cur() === "minecraft:air"; },
        isLiquid: false,
        get permutation() {
            const t = cur();
            return {
                type: { id: t },
                getState(n) { return curStates()?.[n]; },
                withState(n, v) { return { __perm: true, typeId: t, states: { ...(curStates() ?? {}), [n]: v } }; },
            };
        },
        setPermutation(p) { dim.setBlock(l, p.typeId ?? cur(), p.states); },
        setType(t) { dim.setBlock(l, t, curStates()); },
        getComponent() { return undefined; },
    };
}
export class BlockPermutation {
    constructor(typeId, states) { this.typeId = typeId; this.states = states ?? {}; }
    getState(n) { return this.states[n]; }
    withState(n, v) { return new BlockPermutation(this.typeId, { ...this.states, [n]: v }); }
    static resolve(id, states) { return new BlockPermutation(id, states); }
}

// ------------------------------------------------------------------ entities
let nextId = 1;
const PASSABLE = new Set(["minecraft:air", "minecraft:cave_vines", "minecraft:water", "minecraft:lava", "hollow:petal_tuft"]);
function healthComp(e) {
    return {
        get currentValue() { return e.hp; },
        get effectiveMax() { return e.maxHp; },
        setCurrentValue(v) { e.hp = v; },
    };
}
function makeEntity(type, loc, dim, isPlayer) {
    const e = {
        id: `${isPlayer ? "p" : "e"}${nextId++}`,
        typeId: type,
        location: { x: loc.x, y: loc.y, z: loc.z },
        dimension: dim,
        valid: true,
        isPlayer: !!isPlayer,
        families: isPlayer ? [] : [...(pack().fams.get(type) ?? [])],
        tags: new Set(),
        effects: new Map(),
        hp: type === "minecraft:player" ? 20 : 20,
        maxHp: 20,
        vel: { x: 0, y: 0, z: 0 },
        onGround: true,
        isSneaking: false,
        isFlying: false,
        isInWater: false,
        isGliding: false,
        gamemode: "survival",
        props: new Map(),
        matches(q) {
            if (q.type && q.type !== e.typeId)
                return false;
            if (q.families && !q.families.some((f) => e.families.includes(f)))
                return false;
            if (q.tags && !q.tags.every((t) => e.tags.has(t)))
                return false;
            return true;
        },
        addTag(t) { e.tags.add(t); },
        hasTag(t) { return e.tags.has(t); },
        removeTag(t) { e.tags.delete(t); },
        getComponent(name) {
            if (name === "minecraft:health")
                return healthComp(e);
            if (name === "minecraft:equippable")
                return { getEquipment: () => e.hand ?? undefined, setEquipment: (s, v) => { e.hand = v; }, getEquipmentSlot: (s) => ({ type: { id: s === "Mainhand" ? e.hand?.typeId : undefined } }) };
            if (name === "minecraft:inventory")
                return { container: { addItem: () => undefined, size: 36 } };
            if (name === "minecraft:tameable")
                return e.tame;
            if (name === "minecraft:is_sitting")
                return e.sitting;
            if (name === "minecraft:projectile")
                return e.proj;
            return undefined;
        },
        applyDamage(n) { e.hp -= n; if (e.hp <= 0) { e.valid = false; emit("afterEvents.entityDie", { deadEntity: e, entity: e, damageSource: { cause: "magic" } }); } },
        addEffect(id, ticks, opts) { e.effects.set(id, { duration: ticks, amplifier: opts?.amplifier ?? 0, showParticles: opts?.showParticles }); },
        getEffect(id) { const v = e.effects.get(id); return v ? { typeId: id, duration: v.duration, amplifier: v.amplifier ?? 0 } : undefined; },
        getEffects() { return [...e.effects.entries()].map(([typeId, v]) => ({ typeId, duration: v.duration, amplifier: v.amplifier ?? 0 })); },
        removeEffect(id) { e.effects.delete(id); },
        applyKnockback(dir, power = 0) { e.vel.x += (dir?.x ?? 0) * power * 0.35; e.vel.z += (dir?.z ?? 0) * power * 0.35; },
        applyImpulse(v) { e.vel.x += v?.x ?? 0; e.vel.y += v?.y ?? 0; e.vel.z += v?.z ?? 0; },
        setOnFire(s) { e.fire = s; },
        remove() { e.valid = false; },
        getHeadLocation() { return { x: e.location.x, y: e.location.y + 1.6, z: e.location.z }; },
        getVelocity() { return e.vel; },
        getGameMode() { return e.gamemode; },
        teleport(l, opts) { mock.tps.push({ typeId: e.typeId, from: { ...e.location }, to: { x: l.x, y: l.y, z: l.z }, dimension: opts?.dimension?.id }); e.location = { x: l.x, y: l.y, z: l.z }; if (opts?.dimension) e.dimension = opts.dimension; },
        playSound() { },
        addExperience() { },
        getViewDirection() { return { x: 0, y: 0, z: 1 }; },
        getEntitiesFromViewDirection() { return []; },
        getBlockFromViewDirection() { return null; },
        getDynamicProperty(k) { return e.props.get(k); },
        setDynamicProperty(k, v) { e.props.set(k, v); },
        runCommand(c) { mock.cmds.push(c); },
        name: isPlayer ? (loc.name ?? "Tester") : type,
    };
    Object.defineProperty(e, "isValid", { get: () => e.valid });
    if (isPlayer) {
        e.sendMessage = (m) => { mock.titles.push(String(typeof m === "string" ? m : JSON.stringify(m))); };
        e.fogTags = new Set();
        e.fogSettings = {
            getTags: () => [...e.fogTags],
            push(id, tag) { e.fogTags.add(tag); },
            remove(tag) { e.fogTags.delete(tag); },
        };
        e.onScreenDisplay = {
            setActionBar(m) { mock.titles.push(String(typeof m === "string" ? m : JSON.stringify(m))); },
            setTitle() { },
        };
        Object.setPrototypeOf(e, Player.prototype);
    }
    return e;
}
export class Player { }

// ------------------------------------------------------------------ dimension
class Dim {
    constructor(id) {
        this.id = id;
        this.blocks = new Map();
        this.entities = [];
    }
    k(l) { return `${Math.floor(l.x)},${Math.floor(l.y)},${Math.floor(l.z)}`; }
    getBlock(l) {
        const rec = this.blocks.get(this.k(l));
        return makeBlock(this, l, rec?.type ?? "minecraft:air", rec?.states);
    }
    setBlock(l, type, states) { this.blocks.set(this.k(l), { type, states }); }
    setBlockPermutation(l, perm) { this.setBlock(l, perm.typeId ?? perm.type?.id ?? "minecraft:air", perm.states); }
    spawnItem(stack, loc) { const e = makeEntity("minecraft:item", loc, this, false); e.stack = stack; this.entities.push(e); return e; }
    fillBlocks(vol, block) {
        const a = vol.from ?? vol.min ?? vol.a;
        const b = vol.to ?? vol.max ?? vol.b;
        for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++)
            for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++)
                for (let z = Math.min(a.z, b.z); z <= Math.max(a.z, b.z); z++)
                    this.setBlock({ x, y, z }, block.typeId ?? block, block.states);
    }
    spawnEntity(type, loc) {
        const e = makeEntity(type, loc, this, type === "minecraft:player");
        this.entities.push(e);
        if (e.isPlayer)
            mock.players.push(e);
        return e;
    }
    spawnParticle(id, loc) { mock.particles.push(id); }
    playSound(id) { mock.sounds.push(id); }
    runCommand(c) { mock.cmds.push(c); return { status: 0 }; }
    get heightRange() { return { min: 0, max: 191 }; }
    getBlockFromRay(from, dir, opts) {
        const max = opts?.maxDistance ?? 16;
        for (let t = 0.5; t <= max; t += 0.5) {
            const l = { x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t };
            const b = this.getBlock(l);
            if (b.typeId !== "minecraft:air" && !PASSABLE.has(b.typeId))
                return { block: b, distance: t };
        }
        return undefined;
    }
    getEntities(q = {}) {
        return this.entities.filter((e) => {
            if (!e.valid)
                return false;
            if (q.excludeTypes && q.excludeTypes.includes(e.typeId))
                return false;
            if (q.excludeFamilies && q.excludeFamilies.some((f) => e.families.includes(f)))
                return false;
            if (q.type && q.type !== e.typeId)
                return false;
            if (q.families && !q.families.some((f) => e.families.includes(f)))
                return false;
            if (q.tags && !q.tags.every((t) => e.tags.has(t)))
                return false;
            if (q.location && q.maxDistance !== undefined) {
                const d = Math.hypot(e.location.x - q.location.x, e.location.y - q.location.y, e.location.z - q.location.z);
                if (d > q.maxDistance)
                    return false;
            }
            return true;
        });
    }
    getPlayers(q = {}) {
        return this.getEntities(q).filter((e) => e.isPlayer);
    }
    isChunkLoaded() { return true; }
}

// ------------------------------------------------------------------ world / system
export const world = {
    beforeEvents: lazyBus("beforeEvents"),
    afterEvents: lazyBus("afterEvents"),
    getDimension(id) { return mock.dims.get(id); },
    getAllPlayers() { return mock.players.filter((p) => p.valid); },
    getDynamicProperty(id) { return mock.props.get(id); },
    setDynamicProperty(id, v) { mock.props.set(id, v); },
    getDifficulty() { return mock.difficulty; },
    tickingAreaManager: {
        _areas: new Set(),
        hasTickingArea(id) { return this._areas.has(id); },
        async createTickingArea(id) { this._areas.add(id); },
        removeTickingArea(id) { this._areas.delete(id); },
    },
};
export const system = {
    get currentTick() { return mock.tick; },
    run(fn) { mock.timeouts.push({ fn, at: mock.tick + 1 }); return 0; },
    runTimeout(fn, d = 1) { mock.timeouts.push({ fn, at: mock.tick + Math.max(1, d) }); return 0; },
    runInterval(fn, every = 1) { mock.intervals.push({ fn, every, next: mock.tick + every }); return 0; },
    runJob(gen) { try { for (const _ of gen) { } } catch (e) { mock.errors.push(`runJob: ${e}`); } return 0; },
    waitTicks(n) { return new Promise((r) => mock.timeouts.push({ fn: r, at: mock.tick + n })); },
    afterEvents: lazyBus("system.afterEvents"),
    beforeEvents: lazyBus("system.beforeEvents"),
};

// ------------------------------------------------------------------ enums and helpers
export const EntityDamageCause = { generic: "generic", contact: "contact", fire: "fire", lightning: "lightning", magic: "magic", projectile: "projectile", entityAttack: "entityAttack", poison: "poison", fall: "fall", suffocation: "suffocation", void: "void", drown: "drown", explosion: "explosion", wither: "wither", starving: "starving", cold: "cold", heat: "heat", sonics: "sonics", thorns: "thorns", fallingBlock: "fallingBlock", anvil: "anvil", fallingAnvil: "fallingAnvil", charging: "charging", temp: "temp" };
export const EquipmentSlot = { Mainhand: "Mainhand", Offhand: "Offhand", Head: "Head", Chest: "Chest", Legs: "Legs", Feet: "Feet", Saddle: "Saddle" };
export const GameMode = { Survival: "survival", Creative: "creative", Adventure: "adventure", Spectator: "spectator" };
export const Difficulty = { Peaceful: "peaceful", Easy: "easy", Normal: "normal", Hard: "hard" };
export const Direction = { Down: "down", Up: "up", North: "north", South: "south", East: "east", West: "west" };
export const EntityComponentTypes = { Armor: "minecraft:armor", Equippable: "minecraft:equippable", Health: "minecraft:health", Inventory: "minecraft:inventory", Tameable: "minecraft:tameable", Projectile: "minecraft:projectile" };
export const EnchantmentType = class EnchantmentType { constructor(id) { this.id = id; } };
export const BlockVolume = class BlockVolume { constructor(a, b) { this.from = a; this.to = b; } };
export const ButtonState = { Pressed: "pressed", Released: "released" };
export const InputButton = { Jump: "jump", Sneak: "sneak", Screenshot: "screenshot" };
export const ItemStack = class ItemStack { constructor(id, amount = 1) { this.typeId = id; this.amount = amount; this.enchantments = []; } };
export const MolangVariableMap = class MolangVariableMap { constructor() { this.vars = new Map(); } setFloat(k, v) { this.vars.set(k, v); } setVector(k, v) { this.vars.set(k, v); } };

// ------------------------------------------------------------------ harness controls
export function addPlayer(opts = {}) {
    const dim = mock.dims.get(opts.dim ?? "hollow:the_hollow") ?? [...mock.dims.values()][0];
    const p = dim.spawnEntity("minecraft:player", opts.loc ?? { x: 0, y: 42, z: 0 });
    if (opts.name)
        p.name = opts.name;
    return p;
}
export function tick(n = 1) {
    for (let i = 0; i < n; i++) {
        mock.tick++;
        const due = mock.timeouts.filter((t) => t.at <= mock.tick);
        mock.timeouts = mock.timeouts.filter((t) => t.at > mock.tick);
        for (const t of due) {
            try { t.fn(); } catch (e) { mock.errors.push(`timeout: ${e && e.stack ? e.stack.split("\n")[0] : e}`); }
        }
        for (const iv of mock.intervals) {
            // behaviour tests place blocks by hand; generation would pave over them (in game those chunks are long generated)
            if (mock.noGeneration && iv.fn?.name === "tickGeneration")
                continue;
            if (iv.next <= mock.tick) {
                iv.next = mock.tick + iv.every;
                try { iv.fn(); } catch (e) { mock.errors.push(`interval: ${e && e.stack ? e.stack.split("\n")[0] : e}`); }
            }
        }
        // block onTick dispatch for ticking blocks (respect minecraft:tick interval)
        for (const [type, info] of pack().tickInfo) {
            if (!info.interval)
                continue;
            if (mock.tick % info.interval !== 0)
                continue;
            for (const dim of mock.dims.values()) {
                for (const [k, rec] of dim.blocks) {
                    if (rec.type !== type)
                        continue;
                    const [x, y, z] = k.split(",").map(Number);
                    for (const cid of info.comps) {
                        const h = mock.blockComps.get(cid);
                        if (h?.onTick) {
                            try { h.onTick({ block: makeBlock(dim, { x, y, z }, type, rec.states), dimension: dim }); }
                            catch (e) { mock.errors.push(`onTick ${cid}: ${e && e.stack ? e.stack.split("\n")[0] : e}`); }
                        }
                    }
                }
            }
        }
        // bodies in motion: impulses and knockbacks carry entities along, ground friction bleeding off speed
        for (const dim of mock.dims.values())
            for (const e of dim.entities) {
                if (!e.valid || (!e.vel.x && !e.vel.y && !e.vel.z))
                    continue;
                e.location.x += e.vel.x;
                e.location.y += e.vel.y;
                e.location.z += e.vel.z;
                e.vel.x *= 0.82;
                e.vel.y *= 0.82;
                e.vel.z *= 0.82;
                if (Math.abs(e.vel.x) < 0.002) e.vel.x = 0;
                if (Math.abs(e.vel.y) < 0.002) e.vel.y = 0;
                if (Math.abs(e.vel.z) < 0.002) e.vel.z = 0;
            }
        // keep only valid players
        mock.players = mock.players.filter((p) => p.valid);
    }
}
export function stepOn(entity, loc) {
    const dim = entity.dimension;
    const rec = dim.blocks.get(dim.k(loc));
    if (!rec)
        return;
    for (const cid of Object.keys(pack().blockJsons.get(rec.type)?.["minecraft:block"]?.components ?? {}).filter((k) => k.startsWith("hollow:"))) {
        const h = mock.blockComps.get(cid);
        if (h?.onStepOn) {
            try { h.onStepOn({ entity, block: makeBlock(dim, loc, rec.type, rec.states), dimension: dim }); }
            catch (e) { mock.errors.push(`onStepOn ${cid}: ${e}`); }
        }
    }
}
export function interact(player, loc) {
    const dim = player.dimension;
    const rec = dim.blocks.get(dim.k(loc));
    if (!rec)
        return;
    for (const cid of Object.keys(pack().blockJsons.get(rec.type)?.["minecraft:block"]?.components ?? {}).filter((k) => k.startsWith("hollow:"))) {
        const h = mock.blockComps.get(cid);
        if (h?.onPlayerInteract) {
            try { h.onPlayerInteract({ player, block: makeBlock(dim, loc, rec.type, rec.states), dimension: dim }); }
            catch (e) { mock.errors.push(`onPlayerInteract ${cid}: ${e}`); }
        }
    }
}
export function scriptEvent(id, message = "", sourceEntity) {
    emit("system.afterEvents.scriptEventReceive", { id, message, sourceEntity });
}
/** Fill simple ground so worldgen's isGenerated and surface scans work. */
export function fillGround(cx, cz, radius = 4, floorY = 40) {
    const dim = mock.dims.get("hollow:the_hollow");
    for (let x = cx - radius * 16; x < cx + radius * 16 + 16; x++)
        for (let z = cz - radius * 16; z < cz + radius * 16 + 16; z++) {
            dim.setBlock({ x, y: 0, z }, "hollow:abyssal_shell");
            for (let y = 1; y <= floorY; y++)
                dim.setBlock({ x, y, z }, y === floorY ? "hollow:hollowstone" : "hollow:abyssal_shell");
        }
}
export async function boot() {
    // the dimension: JSON definition would create it; the script path registers it at startup
    mock.dims.set("hollow:the_hollow", new Dim("hollow:the_hollow"));
    mock.dims.set("minecraft:overworld", new Dim("minecraft:overworld"));
    await import(path.join(BP, "scripts", "main.js"));
    emit("system.beforeEvents.startup", {
        blockComponentRegistry: { registerCustomComponent: (id, h) => mock.blockComps.set(id, h) },
        itemComponentRegistry: { registerCustomComponent: (id, h) => mock.itemComps.set(id, h) },
        dimensionRegistry: { registerCustomDimension: (id) => { if (!mock.dims.has(id)) mock.dims.set(id, new Dim(id)); } },
    });
    emit("afterEvents.worldLoad", {});
    if (mock.errors.length)
        throw new Error(`boot errors:\n${mock.errors.join("\n")}`);
}
export function report(name, checks) {
    const bad = checks.filter((c) => !c[0]);
    for (const c of checks)
        console.log(`  ${c[0] ? "PASS" : "FAIL"} ${c[1]}${c[0] ? "" : ` — got ${JSON.stringify(c[2])}`}`);
    console.log(`${bad.length ? "FAIL" : "PASS"} ${name} (${checks.length - bad.length}/${checks.length})`);
    if (mock.errors.length)
        console.log("  runtime errors:", mock.errors.slice(0, 8));
    return bad.length === 0 && mock.errors.length === 0;
}
