#!/usr/bin/env python3
"""Generate the 28 defence blocks of 1.11.0 into the pack at PACK (default /home/user/hollowkit/pack).

Idempotent: safe to re-run. Writes BP block definitions + recipes, RP blocks.json entries,
terrain_texture entries, 16x16 procedural textures (pure-python PNG, no Pillow needed),
and en_US.lang names. Handler logic lives in scripts/defences.js (registerDefences).
"""
import json, os, struct, zlib

PACK = os.environ.get("PACK", "/home/user/hollowkit/pack")
BP = os.path.join(PACK, "TheHollowBP")
RP = os.path.join(PACK, "TheHollowRP")

# id, display name, kind(tick|trap), motif, light, map_color, rp_sound, accent(rgb), recipe(A,B,C), pattern
BLOCKS = [
    # the five featured protections
    ("storm_spire", "Storm Spire", "tick", "turret", 6, "#5a6a9a", "amethyst_block", (140, 170, 255), ("minecraft:iron_ingot", "hollow:storm_core", "hollow:resonite_ingot"), ["A A", "ABA", "C C"]),
    ("marksman_lantern", "Marksman Lantern", "tick", "turret", 9, "#c9a13a", "lantern", (255, 210, 90), ("minecraft:gold_ingot", "hollow:echo_mark", "minecraft:iron_ingot"), ["AAA", "ABA", "C C"]),
    ("cleansing_font", "Cleansing Font", "tick", "ward", 7, "#7fb8a4", "deepslate", (140, 240, 200), ("minecraft:prismarine_crystals", "hollow:bloom_quartz", "hollow:resonite_ingot"), ["A A", "ABA", "C C"]),
    ("caltrop_den", "Caltrop Den", "trap", "trap", 0, "#8a8a8a", "stone", (200, 200, 205), ("minecraft:iron_ingot", "hollow:slag_plate", "minecraft:cobblestone"), ["AAA", "BAB", "C C"]),
    ("dawn_shrine", "Dawn Shrine", "tick", "ward", 10, "#e0b04a", "gold_block", (255, 190, 70), ("minecraft:gold_ingot", "hollow:sun_amber", "hollow:silent_steel"), ["A A", "ABA", "C C"]),
    # twenty for the King's Court
    ("royal_crossbow", "Royal Crossbow", "tick", "turret", 0, "#8a6a3a", "wood", (220, 170, 80), ("minecraft:iron_ingot", "hollow:silent_steel", "minecraft:oak_planks"), ["AAA", "BCB", "D D".replace("D", "C")]),
    ("gilded_arc_post", "Gilded Arc Post", "tick", "turret", 5, "#c9a13a", "wood", (255, 215, 110), ("minecraft:gold_ingot", "hollow:storm_core", "minecraft:oak_planks"), ["A A", "ABA", "C C"]),
    ("sentinel_statue", "Sentinel Statue", "tick", "turret", 0, "#9a958c", "stone", (230, 225, 210), ("minecraft:iron_block", "hollow:echo_mark", "hollow:resonite_ingot"), ["AAA", "ABA", "CCC"]),
    ("sunlit_ballista", "Sunlit Ballista", "tick", "turret", 0, "#c9a13a", "wood", (255, 200, 80), ("minecraft:iron_block", "hollow:sun_amber", "minecraft:iron_ingot"), ["AAA", "BCB", "C C"]),
    ("ember_mortar", "Ember Mortar", "tick", "ward", 9, "#d07030", "amethyst_block", (255, 140, 60), ("minecraft:iron_ingot", "hollow:rift_shard", "minecraft:obsidian"), ["A A", "ABA", "C C"]),
    ("rime_bastion", "Rime Bastion", "tick", "ward", 0, "#9ad0e8", "deepslate", (170, 225, 255), ("minecraft:iron_ingot", "hollow:rime_shard", "hollow:resonite_ingot"), ["AAA", "ABA", "C C"]),
    ("storm_pillar", "Storm Pillar", "tick", "turret", 6, "#6a7ac9", "amethyst_block", (150, 170, 255), ("minecraft:iron_ingot", "hollow:storm_core", "minecraft:iron_ingot"), ["A A", "ABA", "C C"]),
    ("briar_ward", "Briar Ward", "tick", "ward", 0, "#4a7a3a", "grass", (120, 200, 90), ("minecraft:stick", "hollow:mire_root", "minecraft:cobblestone"), ["A A", "ABA", "C C"]),
    ("binding_rune", "Binding Rune", "tick", "ward", 5, "#8a6ac9", "deepslate", (180, 150, 255), ("minecraft:paper", "hollow:echo_mark", "hollow:resonite_ingot"), ["AAA", "ABA", "CCC"]),
    ("repulse_fountain", "Repulse Fountain", "tick", "pulse", 4, "#4ab8c9", "amethyst_block", (100, 220, 240), ("minecraft:iron_ingot", "hollow:prism_shard", "minecraft:iron_ingot"), ["A A", "ABA", "C C"]),
    ("gravity_cannon", "Gravity Cannon", "tick", "pulse", 5, "#7a5ac9", "amethyst_block", (170, 140, 255), ("minecraft:iron_ingot", "hollow:star_fragment", "minecraft:iron_ingot"), ["AAA", "ABA", "C C"]),
    ("mending_obelisk", "Mending Obelisk", "tick", "ward", 6, "#a4c9a4", "deepslate", (170, 240, 170), ("minecraft:iron_ingot", "hollow:bloom_quartz", "hollow:resonite_ingot"), ["A A", "ABA", "C C"]),
    ("bulwark_stone", "Bulwark Stone", "tick", "ward", 0, "#8a8a8a", "stone", (190, 190, 200), ("minecraft:cobblestone", "hollow:silent_steel", "minecraft:cobblestone"), ["AAA", "ABA", "AAA"]),
    ("war_banner", "War Banner", "tick", "ward", 0, "#c94a4a", "wool", (255, 110, 90), ("minecraft:red_wool", "hollow:war_horn", "minecraft:stick"), ["AAA", "ABA", " C "]),
    ("swift_banner", "Swift Banner", "tick", "ward", 0, "#4a9ac9", "wool", (110, 200, 255), ("minecraft:light_blue_wool", "hollow:echo_mark", "minecraft:stick"), ["AAA", "ABA", " C "]),
    ("horn_pylon", "Horn Pylon", "tick", "pulse", 7, "#c04040", "metal", (255, 120, 90), ("minecraft:gold_ingot", "hollow:war_horn", "minecraft:iron_ingot"), ["A A", "ABA", "C C"]),
    ("thorn_runway", "Thorn Runway", "trap", "trap", 0, "#6a8a4a", "stone", (160, 210, 110), ("minecraft:stick", "hollow:slag_plate", "minecraft:cobblestone"), ["AAA", "BBB", "C C"]),
    ("frostbite_rune", "Frostbite Rune", "trap", "trap", 3, "#9ad0e8", "deepslate", (180, 235, 255), ("minecraft:ice", "hollow:rime_shard", "minecraft:stone"), ["AAA", "BBB", "C C"]),
    ("acid_trap", "Acid Trap", "trap", "trap", 0, "#7ac94a", "deepslate", (150, 255, 90), ("minecraft:iron_ingot", "hollow:mire_root", "minecraft:cobblestone"), ["ABA", "BBB", "C C"]),
    ("lantern_mine", "Lantern Mine", "trap", "trap", 8, "#e8c05a", "lantern", (255, 220, 120), ("minecraft:gold_nugget", "hollow:rift_shard", "minecraft:iron_ingot"), ["AAA", "BBB", "C C"]),
    # three for the Hollow wilds
    ("void_spire", "Void Spire", "tick", "turret", 5, "#4a3a6a", "amethyst_block", (160, 120, 255), ("minecraft:iron_ingot", "hollow:rift_shard", "hollow:resonite_ingot"), ["A A", "ABA", "C C"]),
    ("hush_ward", "Hush Ward", "tick", "ward", 4, "#5a5a7a", "deepslate", (150, 150, 220), ("minecraft:amethyst_shard", "hollow:echo_mark", "hollow:resonite_ingot"), ["AAA", "ABA", "C C"]),
    ("soul_trap", "Soul Trap", "trap", "trap", 4, "#3a6a8a", "deepslate", (110, 200, 255), ("minecraft:soul_sand", "hollow:rift_shard", "minecraft:stone"), ["AAA", "BBB", "C C"]),
]

# fix the ballista pattern (no D keys): AAA / BCB / C C already valid via replace above


def png_bytes(px):
    """px: 16x16 list of (r,g,b). Minimal RGB PNG writer."""
    raw = b"".join(b"\x00" + b"".join(bytes(p) for p in row) for row in px)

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
        # --- BP block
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
        # --- recipe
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
        # --- texture
        with open(os.path.join(RP, "textures", "blocks", bid + ".png"), "wb") as f:
            f.write(texture(bid, motif, accent))
        made.append((bid, name, sound, light))
    # --- RP blocks.json
    p = os.path.join(RP, "blocks.json")
    blocks = json.load(open(p))
    for bid, name, sound, light in made:
        blocks[f"hollow:{bid}"] = {"sound": sound}
    with open(p, "w") as f:
        json.dump(blocks, f, indent=4)
        f.write("\n")
    # --- terrain texture atlas
    p = os.path.join(RP, "textures", "terrain_texture.json")
    tt = json.load(open(p))
    for bid, name, sound, light in made:
        tt["texture_data"][bid] = {"textures": f"textures/blocks/{bid}"}
    with open(p, "w") as f:
        json.dump(tt, f, indent=4)
        f.write("\n")
    # --- lang names
    p = os.path.join(RP, "texts", "en_US.lang")
    lang = open(p, encoding="utf-8").read()
    add = ""
    for bid, name, sound, light in made:
        key = f"tile.hollow:{bid}.name="
        if key not in lang:
            add += f"{key}{name}\n"
    if add:
        with open(p, "a", encoding="utf-8") as f:
            f.write(add)
    print(f"generated {len(made)} defence blocks into {PACK}")


if __name__ == "__main__":
    main()
