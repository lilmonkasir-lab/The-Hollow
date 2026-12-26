#!/usr/bin/env python3
"""1.12.0 entity work: boss-strength royal guard, following brick golems, bodyguard-ready
Frost Wardens, and the new Giant Protector. Idempotent; sets absolute values."""
import json, os, copy

PACK = os.environ.get("PACK", "/home/user/hollowkit/pack")
BP = os.path.join(PACK, "TheHollowBP")
RP = os.path.join(PACK, "TheHollowRP")
ENT = os.path.join(BP, "entities")

# file -> (base_hp, base_atk, royal_hp, royal_atk)  hired = 70% hp / 75% atk of royal
STATS = {
    "royal_guard": (160, 12, 420, 20),
    "royal_shieldbearer": (260, 12, 700, 20),
    "royal_archer": (120, None, 300, None),
    "court_magus": (140, None, 340, None),
    "royal_hound": (140, 11, 360, 17),
    "royal_griffin": (220, 15, 600, 24),
    "royal_colossus": (520, 24, 1400, 34),
    "brick_golem": (500, None, 900, 26),
    "frost_warden": (250, 13, 700, 22),
}

ROYAL_TARGET = {
    "priority": 5, "must_see": True, "reselect_targets": True, "within_radius": 24,
    "must_see_forget_duration": 8,
    "entity_types": [
        {"filters": {"all_of": [
            {"test": "is_family", "subject": "other", "value": "monster"},
            {"test": "is_family", "subject": "other", "value": "hollow_hostile", "operator": "not"},
            {"test": "is_family", "subject": "other", "value": "creeper", "operator": "not"},
            {"test": "is_family", "subject": "other", "value": "royal_guard", "operator": "not"},
        ]}, "max_dist": 20},
        {"filters": {"all_of": [
            {"test": "has_tag", "subject": "other", "value": "hollow:foe"},
            {"test": "is_family", "subject": "other", "value": "royal_guard", "operator": "not"},
        ]}, "max_dist": 24},
    ],
}


def set_hp_atk(comp, hp, atk):
    if hp:
        comp["minecraft:health"] = {"value": hp, "max": hp}
    if atk:
        old = comp.get("minecraft:attack") or {}
        new = {"damage": atk}
        for k in ("effect_name", "effect_duration"):
            if k in old:
                new[k] = old[k]
        comp["minecraft:attack"] = new


def follow_set(hp, atk, melee, speed=1.25):
    g = {
        "minecraft:is_tamed": {},
        "minecraft:sittable": {},
        "minecraft:behavior.follow_owner": {"priority": 6, "speed_multiplier": speed, "start_distance": 8, "stop_distance": 3, "can_teleport": True},
        "minecraft:behavior.owner_hurt_by_target": {"priority": 1},
        "minecraft:behavior.owner_hurt_target": {"priority": 2},
        "minecraft:behavior.nearest_attackable_target": copy.deepcopy(ROYAL_TARGET),
        "minecraft:health": {"value": hp, "max": hp},
    }
    if atk:
        g["minecraft:attack"] = {"damage": atk}
    if melee:
        g["minecraft:behavior.melee_box_attack"] = melee
    return g


def add_royal_pattern(e, hp, atk, melee, speed=1.25):
    """court (tameable) / royal / royal_free / hired groups + events, following the royal_guard pattern."""
    groups = e.setdefault("component_groups", {})
    groups["hollow:court"] = {"minecraft:tameable": {"probability": 0.35, "tame_items": ["hollow:royal_sigil"], "tame_event": {"event": "hollow:on_tame", "target": "self"}}}
    groups["hollow:royal"] = follow_set(hp, atk, melee, speed)
    groups["hollow:royal_free"] = follow_set(hp, atk, melee, speed)
    groups["hollow:hired"] = follow_set(round(hp * 0.7), round(atk * 0.75) if atk else None, melee, speed)
    ev = e.setdefault("events", {})
    ev["minecraft:entity_spawned"] = {"add": {"component_groups": ["hollow:court"]}}
    ev["hollow:serve_king"] = {"remove": {"component_groups": ["hollow:court", "hollow:hired", "hollow:royal_free"]}, "add": {"component_groups": ["hollow:royal"]}}
    ev["hollow:roam_free"] = {"remove": {"component_groups": ["hollow:court", "hollow:hired", "hollow:royal"]}, "add": {"component_groups": ["hollow:royal_free"]}}
    ev["hollow:on_tame"] = {"remove": {"component_groups": ["hollow:court", "hollow:royal", "hollow:royal_free"]}, "add": {"component_groups": ["hollow:hired"]}}
    ev["hollow:serve_player"] = copy.deepcopy(ev["hollow:on_tame"])


def main():
    for fname, (bhp, batk, rhp, ratk) in STATS.items():
        path = os.path.join(ENT, fname + ".json")
        doc = json.load(open(path))
        e = doc["minecraft:entity"]
        set_hp_atk(e["components"], bhp, batk)
        # existing royal pattern units: scale their groups
        for gname, hp, atk in [("hollow:royal", rhp, ratk), ("hollow:royal_free", rhp, ratk), ("hollow:hired", round(rhp * 0.7), round(ratk * 0.75) if ratk else None)]:
            g = (e.get("component_groups") or {}).get(gname)
            if g:
                set_hp_atk(g, hp, atk)
        # brick golem and frost warden gain the whole pattern
        if fname == "brick_golem":
            melee = {"priority": 4, "speed_multiplier": 1.1, "track_target": True, "horizontal_reach": 1.8, "cooldown_time": 1.4}
            add_royal_pattern(e, rhp, ratk, melee, speed=1.1)
            e["components"]["minecraft:knockback_resistance"] = {"value": 0.85}
        elif fname == "frost_warden":
            melee = {"priority": 3, "speed_multiplier": 1.15, "track_target": True, "horizontal_reach": 1.6, "cooldown_time": 1.3}
            add_royal_pattern(e, rhp, ratk, melee, speed=1.1)
            # keep the frost bite in royal form too
            for gname in ("hollow:royal", "hollow:royal_free", "hollow:hired"):
                e["component_groups"][gname]["minecraft:attack"] = {"damage": e["component_groups"][gname]["minecraft:attack"]["damage"], "effect_name": "slowness", "effect_duration": 4}
        with open(path, "w") as f:
            json.dump(doc, f, indent=4)
            f.write("\n")
        print("buffed", fname, "base", bhp, batk, "royal", rhp, ratk)

    # --- Giant Protector: a greater colossus of the King's household
    src = json.load(open(os.path.join(ENT, "royal_colossus.json")))
    e = src["minecraft:entity"]
    e["description"]["identifier"] = "hollow:giant_protector"
    fams = [f for f in e["components"]["minecraft:type_family"]["family"] if f != "royal_colossus"]
    e["components"]["minecraft:type_family"]["family"] = ["giant_protector"] + fams
    set_hp_atk(e["components"], 800, 28)
    e["components"]["minecraft:scale"] = {"value": 1.3}
    e["components"]["minecraft:knockback_resistance"] = {"value": 1.0}
    for gname, hp, atk in [("hollow:royal", 1800, 40), ("hollow:royal_free", 1800, 40), ("hollow:hired", 1260, 30)]:
        g = (e.get("component_groups") or {}).get(gname)
        if g:
            set_hp_atk(g, hp, atk)
    # 1.13: gatekeepers stand their post — stroll only when roaming free; stand_guard sheds every follow posture
    stroll = e["components"].pop("minecraft:behavior.random_stroll", {"priority": 19, "speed_multiplier": 0.7, "interval": 160})
    e.setdefault("component_groups", {})["hollow:strolling"] = {"minecraft:behavior.random_stroll": stroll}
    ev = e.setdefault("events", {})
    ev["hollow:stand_guard"] = {"remove": {"component_groups": ["hollow:royal", "hollow:hired", "hollow:royal_free", "hollow:strolling"]}}
    ev["hollow:roam_free"] = {"remove": {"component_groups": ["hollow:court", "hollow:hired", "hollow:royal"]}, "add": {"component_groups": ["hollow:royal_free", "hollow:strolling"]}}
    for ename in ("hollow:on_tame", "hollow:serve_king", "hollow:serve_player"):
        if ename in ev:
            ev[ename].setdefault("remove", {}).setdefault("component_groups", [])
            if "hollow:strolling" not in ev[ename]["remove"]["component_groups"]:
                ev[ename]["remove"]["component_groups"].append("hollow:strolling")
    with open(os.path.join(ENT, "giant_protector.json"), "w") as f:
        json.dump(src, f, indent=4)
        f.write("\n")
    # RP client entity: colossus body in the hushed skin
    rp_src = json.load(open(os.path.join(RP, "entity", "royal_colossus.entity.json")))
    rp_src["minecraft:client_entity"]["description"]["identifier"] = "hollow:giant_protector"
    rp_src["minecraft:client_entity"]["description"]["textures"]["default"] = "textures/entity/hushed_colossus"
    with open(os.path.join(RP, "entity", "giant_protector.entity.json"), "w") as f:
        json.dump(rp_src, f, indent=4)
        f.write("\n")
    # stronger royal shots
    for fname, dmg in [("royal_arrow", 11)]:
        path = os.path.join(ENT, fname + ".json")
        doc = json.load(open(path))
        onhit = doc["minecraft:entity"]["components"]["minecraft:projectile"]["on_hit"]["impact_damage"]
        onhit["damage"] = dmg
        with open(path, "w") as f:
            json.dump(doc, f, indent=4)
            f.write("\n")
        print("buffed projectile", fname, dmg)
    # lang names
    p = os.path.join(RP, "texts", "en_US.lang")
    lang = open(p, encoding="utf-8").read()
    add = ""
    for key, val in [("entity.hollow:giant_protector.name", "Giant Protector"), ("item.spawn_egg.entity.hollow:giant_protector.name", "Giant Protector Spawn Egg")]:
        if f"{key}=" not in lang:
            add += f"{key}={val}\n"
    if add:
        with open(p, "a", encoding="utf-8") as f:
            f.write(add)
    print("giant_protector created")

    # 1.14: the household walks its posts — no wandering off, no teleporting at the King.
    # follow_owner must never teleport (can_teleport False: vanilla pet-teleport was half the popping),
    # and random stroll leaves base components for a hollow:strolling group only roam_free giants/guards get.
    for fname in list(STATS.keys()) + ["giant_protector"]:
        path = os.path.join(ENT, fname + ".json")
        doc = json.load(open(path))
        e = doc["minecraft:entity"]
        comps = e.setdefault("components", {})
        groups = e.setdefault("component_groups", {})
        events = e.setdefault("events", {})
        if "minecraft:behavior.random_stroll" in comps:
            groups.setdefault("hollow:strolling", {})["minecraft:behavior.random_stroll"] = comps.pop("minecraft:behavior.random_stroll")
        groups.setdefault("hollow:strolling", {"minecraft:behavior.random_stroll": {"priority": 19, "speed_multiplier": 0.7, "interval": 160}})
        for grp in groups.values():
            fo = grp.get("minecraft:behavior.follow_owner")
            if fo is not None:
                fo["can_teleport"] = False
        if "hollow:roam_free" in events:
            add = events["hollow:roam_free"].setdefault("add", {}).setdefault("component_groups", [])
            if "hollow:strolling" not in add:
                add.append("hollow:strolling")
        for ename in ("hollow:serve_king", "hollow:serve_player", "hollow:on_tame", "hollow:stand_guard"):
            if ename in events:
                rem = events[ename].setdefault("remove", {}).setdefault("component_groups", [])
                if "hollow:strolling" not in rem:
                    rem.append("hollow:strolling")
        with open(path, "w") as f:
            json.dump(doc, f, indent=4)
            f.write("\n")
        print("walks, never teleports:", fname)


if __name__ == "__main__":
    main()
