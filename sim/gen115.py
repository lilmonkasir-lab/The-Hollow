#!/usr/bin/env python3
"""1.15.0: seventeen new engines of war for the Ascendant Court (handlers in defences.js).
Same pattern as gen111.py: BP block (1.26.30 template), shaped recipe (1.21.110),
RP blocks.json sound, terrain texture entry, procedural 16x16 texture, lang name.
Kinds: "tick" blocks carry minecraft:tick (turrets/zones/pulses); traps are stepped on.
"""
import json, os, struct, zlib

PACK = os.environ.get("PACK", "/home/user/hollowkit/pack")
BP = os.path.join(PACK, "TheHollowBP")
RP = os.path.join(PACK, "TheHollowRP")

IRON = "minecraft:iron_ingot"
GOLD = "minecraft:gold_ingot"
COPPER = "minecraft:copper_ingot"
REDSTONE = "minecraft:redstone"
OBSIDIAN = "minecraft:obsidian"
DIAMOND = "minecraft:diamond"
RIFT = "hollow:rift_shard"
STEEL = "hollow:silent_steel"

P_A = ["A A", "ABA", "C C"]
P_B = ["ABA", "BCB", "ABA"]
P_C = [" A ", "BBB", "C C"]

# bid, display name, kind, motif, light, map_color, sound, accent(r,g,b), (ia, ib, ic), pattern
BLOCKS = [
    ("sky_fang", "Sky Fang", "tick", "turret", 6, "#7fb8d8", "amethyst_block", (150, 220, 255), (IRON, RIFT, OBSIDIAN), P_A),
    ("hail_spitter", "Hail Spitter", "tick", "turret", 3, "#c8a050", "amethyst_block", (255, 200, 120), (IRON, GOLD, REDSTONE), P_B),
    ("king_spear", "King's Spear", "tick", "turret", 8, "#d8b830", "amethyst_block", (255, 215, 80), (DIAMOND, STEEL, OBSIDIAN), P_A),
    ("cluster_mortar", "Cluster Mortar", "tick", "pulse", 9, "#c87030", "stone", (255, 140, 60), (IRON, RIFT, REDSTONE), P_C),
    ("rime_spike", "Rime Spike", "tick", "turret", 5, "#a8d8e8", "amethyst_block", (170, 230, 255), (IRON, STEEL, OBSIDIAN), P_A),
    ("ember_sprayer", "Ember Sprayer", "tick", "turret", 10, "#d05028", "amethyst_block", (255, 90, 40), (GOLD, RIFT, REDSTONE), P_B),
    ("venom_spitter", "Venom Spitter", "tick", "turret", 4, "#58a838", "amethyst_block", (120, 255, 140), (IRON, RIFT, GOLD), P_C),
    ("static_lance", "Static Lance", "tick", "turret", 7, "#8a7fd8", "copper", (180, 160, 255), (COPPER, RIFT, REDSTONE), P_A),
    ("doom_beacon", "Doom Beacon", "tick", "pulse", 6, "#a82828", "copper", (255, 80, 80), (GOLD, STEEL, OBSIDIAN), P_B),
    ("crush_hammer", "Crush Hammer", "tick", "pulse", 5, "#a88858", "stone", (200, 170, 120), (IRON, STEEL, OBSIDIAN), P_C),
    ("maw_trap", "Maw Trap", "step", "trap", 0, "#8a2838", "stone", (255, 110, 140), (IRON, RIFT, REDSTONE), P_A),
    ("sun_spike", "Sun Spike", "step", "trap", 6, "#d8c040", "stone", (255, 230, 130), (GOLD, RIFT, IRON), P_B),
    ("storm_caller", "Storm Caller", "tick", "pulse", 8, "#6088c8", "deepslate", (160, 200, 255), (COPPER, STEEL, OBSIDIAN), P_A),
    ("furnace_vent", "Furnace Vent", "tick", "ward", 12, "#b04820", "stone", (255, 120, 50), (IRON, RIFT, OBSIDIAN), P_B),
    ("trident_post", "Trident Post", "tick", "turret", 5, "#48b8a8", "amethyst_block", (140, 255, 230), (GOLD, RIFT, IRON), P_C),
    ("headsman", "Headsman", "tick", "turret", 4, "#9098a8", "amethyst_block", (220, 220, 230), (DIAMOND, STEEL, IRON), P_A),
    ("frost_nova", "Frost Nova", "tick", "pulse", 9, "#98c8e8", "deepslate", (190, 240, 255), (IRON, STEEL, REDSTONE), P_B),
]


def png_bytes(px):
    """px: 16x16 list of (r,g,b). Minimal RGB PNG writer."""
    raw = b""
    for row in px:
        raw += b"\x00" + b"".join(struct.pack("BBB", *c) for c in row)

    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", 16, 16, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


def shade(c, f):
    return tuple(max(0, min(255, int(v * f))) for v in c)


def texture(bid, motif, accent):
    seed = sum(bid.encode())
    base = (92 + seed % 24, 88 + seed % 18, 82 + (seed * 3) % 20)
    px = [[base for _ in range(16)] for _ in range(16)]
    for y in range(16):
        for x in range(16):
            n = (x * 7 + y * 13 + seed) % 11
            if n == 0:
                px[y][x] = shade(base, 0.8)
            elif n == 5:
                px[y][x] = shade(base, 1.18)
    dark, lite = shade(accent, 0.45), shade(accent, 1.25)

    def rect(x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                px[y][x] = c

    if motif == "turret":
        rect(1, 1, 14, 14, shade(base, 0.75))
        rect(5, 2, 10, 14, base)
        rect(6, 3, 9, 11, lite)
        rect(7, 3, 8, 4, accent)
        rect(4, 12, 11, 13, dark)
        rect(3, 14, 12, 14, accent)
    elif motif == "trap":
        rect(1, 1, 14, 14, shade(base, 1.1))
        rect(0, 0, 15, 15, dark)
        for x in range(1, 15, 3):
            rect(x, 3, x, 6, lite); rect(x, 3, x + 1, 4, accent)
            rect(x, 9, x, 12, lite); rect(x, 11, x + 1, 12, accent)
        rect(7, 7, 8, 8, accent)
    elif motif == "pulse":
        rect(1, 1, 14, 14, shade(base, 0.8))
        for y in range(16):
            for x in range(16):
                d = abs((x + y) - 15)
                if 4 <= abs(x - y) <= 5 and 2 <= x <= 13 and 2 <= y <= 13:
                    px[y][x] = accent
        rect(6, 6, 9, 9, lite); rect(7, 7, 8, 8, accent)
    else:  # ward
        rect(1, 1, 14, 14, shade(base, 1.05))
        rect(0, 0, 15, 15, dark)
        rect(1, 1, 14, 1, lite); rect(1, 14, 14, 14, lite)
        for y in range(16):
            for x in range(16):
                if abs(x - 7.5) + abs(y - 7.5) < 3.2:
                    px[y][x] = accent
        rect(7, 7, 8, 8, lite)
        for cx, cy in [(2, 2), (13, 2), (2, 13), (13, 13)]:
            px[cy][cx] = accent
    return png_bytes(px)


def main():
    made = []
    for bid, name, kind, motif, light, color, sound, accent, (ia, ib, ic), pattern in BLOCKS:
        comps = {
            "minecraft:destructible_by_mining": {"seconds_to_destroy": 4.0},
            "minecraft:destructible_by_explosion": {"explosion_resistance": 1200.0},
            "minecraft:map_color": color,
            "minecraft:material_instances": {"*": {"texture": bid, "render_method": "opaque"}},
            "minecraft:tags": ["minecraft:is_pickaxe_item_destructible", "stone"],
        }
        if light:
            comps["minecraft:light_emission"] = light
        comps[f"hollow:{bid}"] = {}
        if kind == "tick":
            comps["minecraft:tick"] = {"interval_range": [20, 20], "looping": True}
        doc = {"format_version": "1.26.30", "minecraft:block": {"description": {"identifier": f"hollow:{bid}", "menu_category": {"category": "construction"}}, "components": comps}}
        with open(os.path.join(BP, "blocks", bid + ".block.json"), "w") as f:
            json.dump(doc, f, indent=4)
        recipe = {
            "format_version": "1.21.110",
            "minecraft:recipe_shaped": {
                "description": {"identifier": f"hollow:{bid}"},
                "tags": ["crafting_table"],
                "pattern": pattern,
                "key": {"A": {"item": ia}, "B": {"item": ib}, "C": {"item": ic}},
                "unlock": [{"item": ia}],
                "result": {"item": f"hollow:{bid}", "count": 1},
            },
        }
        with open(os.path.join(BP, "recipes", bid + ".json"), "w") as f:
            json.dump(recipe, f, indent=4)
        with open(os.path.join(RP, "textures", "blocks", bid + ".png"), "wb") as f:
            f.write(texture(bid, motif, accent))
        made.append((bid, name, sound))
    p = os.path.join(RP, "blocks.json")
    blocks = json.load(open(p))
    for bid, name, sound in made:
        blocks[f"hollow:{bid}"] = {"sound": sound}
    with open(p, "w") as f:
        json.dump(blocks, f, indent=4)
        f.write("\n")
    p = os.path.join(RP, "textures", "terrain_texture.json")
    tt = json.load(open(p))
    for bid, name, sound in made:
        tt["texture_data"][bid] = {"textures": f"textures/blocks/{bid}"}
    with open(p, "w") as f:
        json.dump(tt, f, indent=4)
        f.write("\n")
    p = os.path.join(RP, "texts", "en_US.lang")
    lang = open(p, encoding="utf-8").read()
    add = ""
    for bid, name, sound in made:
        key = f"tile.hollow:{bid}.name="
        if key not in lang:
            add += f"{key}{name}\n"
    if add:
        with open(p, "a", encoding="utf-8") as f:
            f.write(add)
    print(f"generated {len(made)} offence blocks into {PACK}")


if __name__ == "__main__":
    main()
