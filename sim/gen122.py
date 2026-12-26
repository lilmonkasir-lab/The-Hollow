#!/usr/bin/env python3
"""1.22.0 — twenty new entities: the Night Court, a new wing of the royal household.

Every one is built from a proven template (the same trick gen112 used for the
Giant Protector): a heavy colossus, a knight, a hound, an archer and a flier.
Each keeps its template's whole life — sigil tameable in the court group (a REAL
tameable, never the empty {} that brick golem shipped with), hired/royal follow
groups that walk (follow_owner can_teleport=false), royal_free and strolling —
with its own name, base health/damage/speed, scale, texture swap within the same
body plan, and spawn-egg colours. Group health/attack overrides scale with the
base stats so the tiers stay in proportion.

Writes BP entities/<id>.json + RP entity/<id>.entity.json for each, and appends
the entity/spawn-egg names to the RP language file (once each).
"""
import copy
import json
import os

BP = "/home/user/hollowkit/pack/TheHollowBP"
RP = "/home/user/hollowkit/pack/TheHollowRP"

# id, display name, template, base hp, base damage (None = template has none), speed, scale, texture, egg base, egg overlay
SPECS = [
    # the heavies — giant_protector template (base 800 hp / 28 dmg)
    ("obsidian_colossus", "Obsidian Colossus", "giant_protector", 950, 34, 0.20, 1.45, "hushed_colossus", "#1a1a22", "#7a5cff"),
    ("iron_bastion", "Iron Bastion", "giant_protector", 1000, 26, 0.19, 1.35, "slag_golem", "#8a8f98", "#e8e8e8"),
    ("thorn_warden", "Thorn Warden", "giant_protector", 850, 30, 0.22, 1.30, "frost_warden", "#3f6b2f", "#d8e6c3"),
    ("grave_warden", "Grave Warden", "giant_protector", 900, 32, 0.21, 1.40, "royal_colossus", "#2b2b33", "#b8b0a0"),
    ("ember_titan", "Ember Titan", "giant_protector", 920, 36, 0.23, 1.50, "meteor_golem", "#7a2a12", "#ffb347"),
    ("tempest_titan", "Tempest Titan", "giant_protector", 880, 33, 0.24, 1.45, "brick_golem", "#2a4a6b", "#bfe3ff"),
    # the knights — royal_guard template (base 160 hp / 12 dmg)
    ("void_reaver", "Void Reaver", "royal_guard", 260, 20, 0.31, 1.15, "silent_knight", "#241a3a", "#9a7bff"),
    ("night_knight", "Night Knight", "royal_guard", 240, 18, 0.32, 1.10, "hushed_one", "#1c2233", "#c8d4f0"),
    ("thorn_knight", "Thorn Knight", "royal_guard", 280, 17, 0.29, 1.15, "gilded_sentry", "#4a5a24", "#e6d88a"),
    ("gilded_lancer", "Gilded Lancer", "royal_guard", 220, 22, 0.34, 1.05, "castellan", "#6b5212", "#ffe08a"),
    ("dusk_duelist", "Dusk Duelist", "royal_guard", 210, 24, 0.36, 1.00, "watcher", "#3a2438", "#f0a8c8"),
    # the beast — royal_hound template (base 140 hp / 11 dmg)
    ("husk_hound", "Husk Hound", "royal_hound", 190, 14, 0.40, 1.15, "shade_hound", "#4a4238", "#d8c8a8"),
    # the archers — royal_archer template (base 120 hp, ranged)
    ("void_archer", "Void Archer", "royal_archer", 180, None, 0.32, None, "hollow_archer", "#241a3a", "#9a7bff"),
    ("gale_archer", "Gale Archer", "royal_archer", 160, None, 0.36, None, "royal_archer", "#7fb2d8", "#ffffff"),
    ("ember_archer", "Ember Archer", "royal_archer", 200, None, 0.30, None, "rebel_crossbowman", "#7a2a12", "#ffb347"),
    ("thorn_archer", "Thorn Archer", "royal_archer", 170, None, 0.31, None, "echo_acolyte", "#3f6b2f", "#d8e6c3"),
    # the fliers — royal_griffin template (base 220 hp / 15 dmg)
    ("night_griffin", "Night Griffin", "royal_griffin", 300, 20, 0.36, 1.15, "royal_griffin", "#1c2233", "#c8d4f0"),
    ("frost_griffin", "Frost Griffin", "royal_griffin", 320, 19, 0.35, 1.20, "storm_drake", "#bfe3f5", "#3a5a7a"),
    ("ember_phoenix", "Ember Phoenix", "royal_griffin", 280, 24, 0.38, 1.10, "petal_drake", "#a83a12", "#ffd23c"),
    ("storm_condor", "Storm Condor", "royal_griffin", 340, 22, 0.40, 1.30, "carrion_wing", "#2a4a6b", "#bfe3ff"),
]


def load(path):
    with open(path) as f:
        return json.load(f)


def save(path, doc, indent):
    with open(path, "w") as f:
        json.dump(doc, f, indent=indent)
        f.write("\n")


def build(spec):
    eid, name, tpl, hp, dmg, speed, scale, tex, egg_base, egg_over = spec
    bp = copy.deepcopy(load(os.path.join(BP, "entities", tpl + ".json")))
    ent = bp["minecraft:entity"]
    ent["description"]["identifier"] = f"hollow:{eid}"
    comps = ent["components"]
    fam = comps["minecraft:type_family"]["family"]
    fam[0] = eid
    # the royal_guard template's own name IS the household family; keep it for the new knights
    if "royal_guard" not in fam:
        fam.insert(1, "royal_guard")
    base_hp = comps["minecraft:health"]["max"]
    comps["minecraft:health"] = {"value": hp, "max": hp}
    comps["minecraft:movement"] = {"value": speed}
    base_dmg = comps.get("minecraft:attack", {}).get("damage")
    if dmg is not None and base_dmg:
        comps["minecraft:attack"] = {"damage": dmg}
    if scale is not None:
        comps["minecraft:scale"] = {"value": scale}
    # scale the hired/royal tier overrides in proportion to the base stats
    hp_f = hp / base_hp
    dmg_f = (dmg / base_dmg) if (dmg is not None and base_dmg) else 1.0
    for group in ent.get("component_groups", {}).values():
        if "minecraft:health" in group:
            h = group["minecraft:health"]
            h["value"] = h["max"] = max(1, round(h["max"] * hp_f))
        if "minecraft:attack" in group and dmg_f != 1.0:
            group["minecraft:attack"]["damage"] = max(1, round(group["minecraft:attack"]["damage"] * dmg_f))
    # the court group must carry a real tameable — never an empty {}
    court = ent["component_groups"]["hollow:court"]
    tame = court.get("minecraft:tameable", {})
    assert tame.get("tame_items") == ["hollow:royal_sigil"] and tame.get("probability", 0) > 0, eid

    rp = copy.deepcopy(load(os.path.join(RP, "entity", tpl + ".entity.json")))
    desc = rp["minecraft:client_entity"]["description"]
    desc["identifier"] = f"hollow:{eid}"
    desc["textures"]["default"] = f"textures/entity/{tex}"
    assert os.path.exists(os.path.join(RP, "textures", "entity", tex + ".png")), tex
    desc["spawn_egg"] = {"base_color": egg_base, "overlay_color": egg_over}
    return bp, rp


lang_path = os.path.join(RP, "texts", "en_US.lang")
with open(lang_path) as f:
    lang = f.read()

for spec in SPECS:
    eid, name = spec[0], spec[1]
    bp, rp = build(spec)
    save(os.path.join(BP, "entities", eid + ".json"), bp, 4)
    save(os.path.join(RP, "entity", eid + ".entity.json"), rp, 2)
    for line in (f"entity.hollow:{eid}.name={name}",
                 f"item.spawn_egg.entity.hollow:{eid}.name={name} Spawn Egg"):
        if line not in lang:
            lang += line + "\n"
    print("built", eid)

with open(lang_path, "w") as f:
    f.write(lang)
print("done:", len(SPECS), "entities")
