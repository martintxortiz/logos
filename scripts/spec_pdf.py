"""Inertia test article specification PDF from a .craft file. Helvetica, A4.

Usage:
    python scripts/spec_pdf.py assets/specs/hyperion-sn1.craft [-o out.pdf]

Part data (mass, thrust, ...) is read from KSP's ModuleManager.ConfigCache
(set KSP_DIR to override the default Steam path), and vector schematics are
generated via the web app's schematic renderer (scripts/craft_schematics.ts).
"""

import argparse
import datetime
import json
import math
import os
import re
import subprocess
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parent.parent
KSP_DIR = Path(os.environ.get("KSP_DIR", "C:/Program Files (x86)/Steam/steamapps/common/Kerbal Space Program"))

W, H = pymupdf.paper_size("a4")
M = 56
BLACK, DARK, GREY, LIGHT, RULE = (0, 0, 0), (0.22, 0.22, 0.22), (0.48, 0.48, 0.48), (0.76, 0.76, 0.76), (0.86, 0.86, 0.86)
HDR_BG, HDR_FG, TOT_BG = (0.94, 0.94, 0.94), (0.20, 0.20, 0.20), (0.97, 0.97, 0.97)
C_RED, C_GREEN, C_BLUE = (0.78, 0.18, 0.18), (0.14, 0.52, 0.28), (0.14, 0.36, 0.70)
C_AMBER, C_TEAL, C_SLATE = (0.82, 0.46, 0.14), (0.11, 0.49, 0.47), (0.32, 0.32, 0.32)
FONTS = {"helv": pymupdf.Font("helv"), "hebo": pymupdf.Font("hebo")}
G0 = 9.80665

SUBSYSTEMS = {
    "STR": "Structures",
    "PRP": "Propulsion",
    "AVN": "Avionics and guidance",
    "EPS": "Electrical power",
    "COM": "Communications",
    "REC": "Recovery",
    "GSE": "Ground support equipment",
    "TPS": "Thermal protection",
}
PROPELLANTS = {"Oxidizer": "Liquid oxygen", "LiquidFuel": "Fuel", "MonoPropellant": "Monopropellant",
               "SolidFuel": "Solid propellant", "XenonGas": "Xenon"}
LITRES_PER_UNIT = {"LiquidFuel": 5, "Oxidizer": 5}
BULKHEADS = {"size0": 0.625, "size1": 1.25, "size1p5": 1.875, "size2": 2.5, "size3": 3.75, "size4": 5.0}
KJ_PER_EC = 1.0  # shortcut: assumes 1 EC = 1 kJ, the usual community convention

SVG_ATTRS = {
    "p": 'fill="#ffffff" fill-rule="evenodd" stroke="none"',
    "t1": 'fill="none" stroke="none"',
    "t2": 'fill="none" stroke="none"',
    "t3": 'fill="none" stroke="none"',
    "t4": 'fill="none" stroke="none"',
    "t5": 'fill="none" stroke="none"',
    "l lo": 'fill="none" stroke="#b8b8b8" stroke-width="0.6" stroke-linecap="round" stroke-linejoin="round"',
    "l mid": 'fill="none" stroke="#808080" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"',
    "l hi": 'fill="none" stroke="#383838" stroke-width="1.0" stroke-linecap="round" stroke-linejoin="round"',
    "l sil": 'fill="none" stroke="#141414" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"',
}


# --- config parsing -----------------------------------------------------------

def parse_cfg(text):
    root = {"name": "root", "values": [], "nodes": []}
    stack, pending = [root], None
    for raw in text.splitlines():
        for tok in re.split(r"([{}])", raw.split("//", 1)[0]):
            tok = tok.strip()
            if not tok:
                continue
            if tok == "{":
                node = {"name": pending or "", "values": [], "nodes": []}
                stack[-1]["nodes"].append(node)
                stack.append(node)
                pending = None
            elif tok == "}":
                if len(stack) > 1:
                    stack.pop()
                pending = None
            elif "=" in tok:
                k, v = tok.split("=", 1)
                stack[-1]["values"].append((k.strip(), v.strip()))
                pending = None
            else:
                pending = tok
    return root


EMPTY = {"name": "", "values": [], "nodes": []}


def val(node, key, default=None):
    return next((v for k, v in node["values"] if k == key), default)


def fval(node, key, default=0.0):
    try:
        return float(val(node, key, default))
    except (TypeError, ValueError):
        return default


def kids(node, name):
    return [n for n in node["nodes"] if n["name"] == name]


def module(cfg, pattern):
    return next((m for m in kids(cfg, "MODULE") if re.search(pattern, val(m, "name", ""))), None)


def load_catalog():
    path = KSP_DIR / "GameData" / "ModuleManager.ConfigCache"
    parts, density = {}, {}
    if path.is_file():
        for url in kids(parse_cfg(path.read_text(encoding="utf-8", errors="replace")), "UrlConfig"):
            for p in kids(url, "PART"):
                if val(p, "name"):
                    parts[val(p, "name").replace("_", ".")] = p
            for r in kids(url, "RESOURCE_DEFINITION"):
                density[val(r, "name")] = fval(r, "density")
    return parts, density


def load_schematics(craft_path):
    """Invoke the web app's schematic renderer via Node to get vehicle and per-part SVGs."""
    bridge = ROOT / "scripts" / "craft_schematics.ts"
    if not bridge.is_file():
        return {"vehicleIso": None, "vehicleSide": None, "tankStack": None, "parts": {}, "bounds": None}
    try:
        res = subprocess.run(
            ["node", "--no-warnings", str(bridge), str(craft_path)],
            capture_output=True, text=True, encoding="utf-8", check=True, cwd=str(ROOT),
        )
        return json.loads(res.stdout)
    except Exception:
        return {"vehicleIso": None, "vehicleSide": None, "tankStack": None, "parts": {}, "bounds": None}


def inline_svg_styles(svg):
    """Inline light-mode SVG attributes because MuPDF ignores <style> CSS classes."""
    svg = re.sub(r"<style>.*?</style>", "", svg, flags=re.S)
    return re.sub(r'class="([^"]+)"', lambda m: SVG_ATTRS.get(m.group(1), m.group(0)), svg)


# --- interpretation -----------------------------------------------------------

def classify(cfg, res):
    """Subsystem code and functional name for a part."""
    if module(cfg, "LaunchClamp"):
        return "GSE", "Hold-down clamp"
    if module(cfg, "^ModuleEngines"):
        return "PRP", "Engine"
    if module(cfg, "ModuleAblator"):
        return "TPS", "Heat shield"
    if module(cfg, "^ModuleCommand$"):
        return "AVN", "Crew module" if fval(cfg, "CrewCapacity") > 0 else "Flight computer"
    if set(res) & set(PROPELLANTS):
        return "PRP", "Propellant tank"
    if module(cfg, "ModuleDataTransmitter"):
        return "COM", "Antenna"
    if module(cfg, "SolarPanel"):
        return "EPS", "Solar array"
    if "ElectricCharge" in res:
        return "EPS", "Battery cell"
    if module(cfg, "Parachute"):
        return "REC", "Parachute"
    if module(cfg, "Decouple"):
        return "STR", "Stage separation ring"
    if module(cfg, "ModuleRCS"):
        return "AVN", "RCS thruster"
    if module(cfg, "ModuleReactionWheel"):
        return "AVN", "Reaction wheel"
    if len(diameters(cfg)) == 2:
        return "STR", "Diameter adapter"
    return "STR", "Structural element"


def diameters(cfg):
    return sorted({BULKHEADS[b.strip()] for b in (val(cfg, "bulkheadProfiles", "") or "").split(",") if b.strip() in BULKHEADS})


def engine_perf(cfg):
    """(vacuum thrust kN, vacuum Isp s, sea-level Isp s, propellant names, atm curve) or None."""
    eng = module(cfg, "^ModuleEngines")
    if not eng:
        return None
    curve = {}
    for node in kids(eng, "atmosphereCurve"):
        for k, v in node["values"]:
            if k == "key":
                parts = v.split()
                if len(parts) >= 2:
                    curve[float(parts[0])] = float(parts[1])
    props = {val(p, "name"): fval(p, "ratio") for p in kids(eng, "PROPELLANT")}
    return fval(eng, "maxThrust"), curve.get(0.0, 0), curve.get(1.0, 0), props, sorted(curve.items())


def eval_curve(curve, x):
    """Piecewise-linear interpolation on sorted [(x, y)] curve keys."""
    if not curve:
        return 0.0
    if x <= curve[0][0]:
        return curve[0][1]
    if x >= curve[-1][0]:
        return curve[-1][1]
    for (x0, y0), (x1, y1) in zip(curve, curve[1:]):
        if x0 <= x <= x1:
            t = (x - x0) / max(x1 - x0, 1e-9)
            return y0 + (y1 - y0) * t
    return curve[-1][1]


def num(x, d=0):
    return f"{x:,.{d}f}"


def wh(ec):
    """Battery energy in Wh. The game gives electric charge no physical unit; we take 1 EC = 1 kJ."""
    return ec * KJ_PER_EC / 3.6


def designation(cfg, pid):
    """Model designation from the part title (X200-32, RC-001S, 24-77); the full name if there is none."""
    title = val(cfg, "title") or pid
    for tok in title.replace('"', " ").split():
        if re.fullmatch(r"(?=.*\d)(?=.*-)[A-Za-z0-9.-]+", tok):
            return tok
    return title


def _mod(i, pattern, key):
    m = module(i["cfg"], pattern)
    return fval(m, key) if m else None


def _isp(i, k):
    return i["eng"][k] if i.get("eng") else None


def _thrust_sl(i):
    thrust, vac, sl, _, _ = i["eng"]
    return thrust * sl / vac if vac else None


def _mdot(i):
    thrust, vac, _, _, _ = i["eng"]
    return 1000 * thrust / (vac * G0) if vac else None


# Subsystem detail tables, one per kind of hardware (Thermal Protection kept last).
# (subsystem, title, selector, show description, [(header, unit, decimals, totalled, value)])
DETAIL = [
    ("PRP", "Propellant tanks", lambda i: i.get("tank"), True, [
        ("Capacity", "L", 0, True, lambda i: i["litres"]),
        ("Propellant", "t", 3, True, lambda i: i["prop"]),
        ("Dry mass", "t", 3, True, lambda i: i["mass"]),
        ("Diameter", "m", 2, False, lambda i: i["dia"] or None)]),
    ("PRP", "Engines", lambda i: i["base"] == "Engine", False, [
        ("Thrust SL", "kN", 1, True, _thrust_sl),
        ("Thrust vac", "kN", 1, True, lambda i: i["eng"][0]),
        ("Isp SL", "s", 0, False, lambda i: _isp(i, 2)),
        ("Isp vac", "s", 0, False, lambda i: _isp(i, 1)),
        ("Mass flow", "kg/s", 2, True, _mdot),
        ("Gimbal", "±°", 1, False, lambda i: _mod(i, "ModuleGimbal", "gimbalRange")),
        ("Mass", "t", 3, True, lambda i: i["mass"])]),
    ("AVN", "Avionics and guidance", lambda i: i["sub"] == "AVN", True, [
        ("Torque", "kN·m", 1, False, lambda i: _mod(i, "ModuleReactionWheel", "PitchTorque")),
        ("Battery", "Wh", 1, False, lambda i: wh(i["res"]["ElectricCharge"]) if i["res"].get("ElectricCharge") else None),
        ("Antenna range", "km", 0, False, lambda i: (_mod(i, "ModuleDataTransmitter", "antennaPower") or 0) / 1000 or None),
        ("Mass", "t", 3, True, lambda i: i["mass"])]),
    ("EPS", "Electrical power", lambda i: i["sub"] == "EPS", True, [
        ("Capacity", "Wh", 1, True, lambda i: wh(i["res"].get("ElectricCharge", 0)) or None),
        ("Mass", "t", 3, True, lambda i: i["mass"])]),
    ("COM", "Communications", lambda i: i["sub"] == "COM", True, [
        ("Range", "km", 0, False, lambda i: (_mod(i, "ModuleDataTransmitter", "antennaPower") or 0) / 1000 or None),
        ("Data rate", "Mbit/s", 2, False, lambda i: (_mod(i, "ModuleDataTransmitter", "packetSize") or 0)
         / max(_mod(i, "ModuleDataTransmitter", "packetInterval") or 1, 1e-9) or None),
        ("Mass", "t", 3, True, lambda i: i["mass"])]),
    ("STR", "Structures", lambda i: i["sub"] == "STR", True, [
        ("Upper dia", "m", 2, False, lambda i: diameters(i["cfg"])[0] if len(diameters(i["cfg"])) >= 2 else None),
        ("Lower dia", "m", 2, False, lambda i: diameters(i["cfg"])[-1] if diameters(i["cfg"]) else None),
        ("Max temp", "K", 0, False, lambda i: fval(i["cfg"], "maxTemp") or None),
        ("Mass", "t", 3, True, lambda i: i["mass"])]),
    ("GSE", "Ground support equipment", lambda i: i["sub"] == "GSE", True, [
        ("Max temp", "K", 0, False, lambda i: fval(i["cfg"], "maxTemp") or None),
        ("Mass", "t", 3, True, lambda i: i["mass"])]),
    ("TPS", "Thermal protection", lambda i: i["sub"] == "TPS", True, [
        ("Diameter", "m", 2, False, lambda i: (diameters(i["cfg"]) or [None])[-1]),
        ("Ablator", "t", 3, False, lambda i: i["ablator"] or None),
        ("Max temp", "K", 0, False, lambda i: fval(i["cfg"], "maxTemp") or None),
        ("Mass", "t", 3, True, lambda i: i["mass"])]),
]


def detail_tables(items):
    """[(title, cols, rows, sel_items)] for the Subsystems section; empty metric columns are dropped."""
    out = []
    for _, title, pick, desc, metrics in DETAIL:
        sel = [i for i in items if pick(i)]
        if not sel:
            continue
        vals = [[m[4](i) for m in metrics] for i in sel]
        keep = [k for k in range(len(metrics)) if any(v[k] is not None for v in vals)]
        cols = [("Ref", "", False), ("Tag", "", False)] + ([("Description", "", False)] if desc else [])
        cols += [(metrics[k][0], metrics[k][1], True) for k in keep]
        lead = lambda i: [i["ref"], i["tag"]] + ([i["name"]] if desc else [])
        rows = [lead(i) + [num(v[k], metrics[k][2]) if v[k] is not None else "-" for k in keep] for i, v in zip(sel, vals)]
        if len(sel) > 1 and any(metrics[k][3] and metrics[k][0] != "Mass" for k in keep):
            total = ["Total", ""] + ([""] if desc else [])
            total += [num(sum(v[k] or 0 for v in vals), metrics[k][2]) if metrics[k][3] else "" for k in keep]
            rows.append({"cells": total, "total": True})
        out.append((title, cols, rows, sel))
    return out


def build(craft_path):
    craft = parse_cfg(craft_path.read_text(encoding="utf-8"))
    catalog, density = load_catalog()
    schematics = load_schematics(craft_path)

    # One item per physical part; symmetry copies are separate units.
    items = []
    for p in kids(craft, "PART"):
        pid = re.sub(r"_\d+$", "", val(p, "part", ""))
        cfg = catalog.get(pid, EMPTY)
        res = {val(r, "name"): fval(r, "maxAmount") for r in kids(p, "RESOURCE")}
        sub, base = classify(cfg, res)
        x, y, z = (float(c) for c in val(p, "pos", "0,0,0").split(","))
        abl = res.get("Ablator", 0) * density.get("Ablator", 0)  # ablator is heat-shield mass, not a consumable
        kos = module(p, "^KOSNameTag$")
        tag = (val(kos, "nameTag", "") or "").strip() if kos else ""
        items.append({
            "pid": pid, "sub": sub, "base": base, "name": base, "cfg": cfg, "res": res,
            "tag": tag or designation(cfg, pid), "eng": engine_perf(cfg), "ablator": abl,
            "mass": fval(cfg, "mass") + fval(p, "modMass") + abl,
            "stage": int(val(p, "dstg", "0")), "y": y,
            "order": (list(SUBSYSTEMS).index(sub), -round(y, 2), math.atan2(z, x) % (2 * math.pi)),
        })

    # Tank parts in one stage form one tank per propellant (LOX, fuel). The structure
    # mass is shared out by propellant mass.
    tanks = [i for i in items if i["base"] == "Propellant tank"]
    items = [i for i in items if i["base"] != "Propellant tank"]
    stages = sorted({i["stage"] for i in tanks}, reverse=True)  # KSP fires the highest stage first
    for n, st in enumerate(stages, 1):
        group = [i for i in tanks if i["stage"] == st]
        load = {}
        for i in group:
            for r, u in i["res"].items():
                if r in PROPELLANTS:
                    load[r] = load.get(r, 0) + u
        pm = {r: u * density.get(r, 0) for r, u in load.items()}
        shell = sum(i["mass"] for i in group)
        top = max(i["y"] for i in group)
        dia = max((d for i in group for d in diameters(i["cfg"])), default=0)
        tag = ", ".join(dict.fromkeys(i["tag"] for i in group))
        for k, r in enumerate(sorted(load, key=list(PROPELLANTS).index)):
            name = f"{PROPELLANTS[r]} tank" + (f", stage {n}" if len(stages) > 1 else "")
            items.append({
                "pid": f"tank-{st}-{r}", "sub": "PRP", "base": name, "name": name, "cfg": EMPTY,
                "res": {r: load[r]}, "tank": True, "dia": dia, "tag": tag, "eng": None,
                "litres": load[r] * LITRES_PER_UNIT[r] if r in LITRES_PER_UNIT else None, "prop": pm[r],
                "mass": shell * pm[r] / (sum(pm.values()) or 1),
                "order": (list(SUBSYSTEMS).index("PRP"), -round(top, 2), k),
            })

    # Top-down, then around the circumference; reference and name each unit.
    items.sort(key=lambda i: i["order"])
    for code in SUBSYSTEMS:
        sub_items = [i for i in items if i["sub"] == code]
        for n, i in enumerate(sub_items, 1):
            i["ref"] = f"{code}-{n:02d}"
        for base in {i["base"] for i in sub_items}:
            same = [i for i in sub_items if i["base"] == base]
            if len(same) == 2 and same[0]["order"][1] != same[1]["order"][1]:
                labels = [f"{base}, forward", f"{base}, aft"]
            elif len(same) > 1:
                labels = [f"{base} {k}" for k in range(1, len(same) + 1)]
            else:
                labels = [base]
            for i, lab in zip(same, labels):
                i["name"] = lab

    flight = [i for i in items if i["sub"] != "GSE"]
    prop = {}
    for i in flight:
        for r, units in i["res"].items():
            if r in PROPELLANTS:
                prop[r] = prop.get(r, 0) + units * density.get(r, 0)
    dry = sum(i["mass"] for i in flight)
    prop_total = sum(prop.values())
    gross = dry + prop_total
    engines = [i["eng"] for i in flight if i["base"] == "Engine"]
    f_vac = sum(e[0] for e in engines)
    f_sl = sum(e[0] * e[2] / e[1] for e in engines if e[1])
    mdot = sum(e[0] / (e[1] * G0) for e in engines if e[1])  # t/s
    size = [float(v) for v in val(craft, "size", "0,0,0").split(",")]
    height = (schematics.get("bounds") or {}).get("height") or size[1]
    env_dia = (schematics.get("bounds") or {}).get("diameter") or max(size[0], size[2])
    core = max((d for i in flight for d in diameters(i["cfg"]) + [i.get("dia", 0)]), default=0)
    ec = sum(i["res"].get("ElectricCharge", 0) for i in flight)

    ov = ["Dimensions", ["Height", num(height, 2), "m"], ["Core diameter", num(core, 2), "m"],
          ["Envelope diameter", num(env_dia, 2), "m"],
          "Mass", ["Dry mass", num(dry, 3), "t"]]
    ov += [[f"Propellant, {PROPELLANTS[r].lower()}", num(m, 3), "t"] for r, m in
           sorted(prop.items(), key=lambda kv: list(PROPELLANTS).index(kv[0]))]
    ov += [["Propellant, total", num(prop_total, 3), "t"], ["Gross mass", num(gross, 3), "t"]]
    if gross:
        ov.append(["Propellant fraction", num(100 * prop_total / gross, 1), "%"])

    perf_curves, burn_profile = None, None
    if mdot:
        isp_sl, isp_vac = f_sl / mdot / G0, f_vac / mdot / G0
        dv = math.log(gross / dry) if dry else 0
        burn_t = prop_total / mdot if prop_total else 0
        ov += ["Propulsion", ["Engines", str(len(engines)), ""]]
        if prop.get("Oxidizer") and prop.get("LiquidFuel"):
            ov.append(["Mixture ratio, oxidizer to fuel", num(prop["Oxidizer"] / prop["LiquidFuel"], 2), ""])
        ov += [["Thrust, sea level", num(f_sl, 1), "kN"], ["Thrust, vacuum", num(f_vac, 1), "kN"],
               ["Specific impulse, sea level", num(isp_sl), "s"], ["Specific impulse, vacuum", num(isp_vac), "s"],
               ["Mass flow", num(mdot * 1000, 1), "kg/s"], ["Burn time", num(burn_t), "s"],
               ["Thrust-to-weight at lift-off", num(f_sl / (gross * G0), 2), ""],
               ["Delta-v, sea level", num(isp_sl * G0 * dv), "m/s"], ["Delta-v, vacuum", num(isp_vac * G0 * dv), "m/s"]]

        # Accurate performance vs. ambient pressure (0.0 to 1.0 atm) from engine atmosphereCurve
        pts_f, pts_isp = [], []
        for step in range(21):
            p_atm = step / 20.0
            f_p = sum(e[0] * (eval_curve(e[4], p_atm) / e[1]) for e in engines if e[1])
            isp_p = f_p / mdot / G0
            pts_f.append((p_atm, f_p))
            pts_isp.append((p_atm, isp_p))
        perf_curves = {"thrust": pts_f, "isp": pts_isp, "f_vac": f_vac, "f_sl": f_sl, "isp_vac": isp_vac, "isp_sl": isp_sl}

        # Accurate burn profile over burn_t: mass(t) and TWR(t)
        if burn_t > 0:
            pts_m, pts_twr_vac, pts_twr_sl = [], [], []
            for step in range(41):
                tt = burn_t * step / 40.0
                mt = max(dry, gross - mdot * tt)
                pts_m.append((tt, mt))
                pts_twr_vac.append((tt, f_vac / (mt * G0)))
                pts_twr_sl.append((tt, f_sl / (mt * G0)))
            t_twr1_sl = (gross - f_sl / G0) / mdot if f_sl / (gross * G0) < 1.0 < f_sl / (dry * G0) else None
            burn_profile = {
                "burn_t": burn_t, "gross": gross, "dry": dry,
                "mass": pts_m, "twr_vac": pts_twr_vac, "twr_sl": pts_twr_sl,
                "t_twr1_sl": t_twr1_sl,
            }

    if ec:
        ov += ["Electrical", ["Battery capacity, total", num(wh(ec), 1), "Wh"]]

    mass_budget = [(PROPELLANTS[r], m) for r, m in sorted(prop.items(), key=lambda kv: list(PROPELLANTS).index(kv[0]))]
    mass_budget.append(("Dry structure & hardware", dry))
    dry_by_sub = sorted(
        [(title, sum(i["mass"] for i in flight if i["sub"] == code))
         for code, title in SUBSYSTEMS.items() if code != "GSE"],
        key=lambda x: -x[1],
    )
    dry_by_sub = [(k, v) for k, v in dry_by_sub if v > 0]

    return {
        "name": val(craft, "ship", craft_path.stem),
        "height": height, "core": core, "env_dia": env_dia,
        "overview": ov, "items": items, "schematics": schematics,
        "mass_budget": mass_budget, "dry_by_sub": dry_by_sub, "gross": gross, "dry": dry,
        "perf_curves": perf_curves, "burn_profile": burn_profile,
    }


# --- layout & vector graphics -------------------------------------------------

SIZE, SMALL, TINY, GAP = 9.5, 7.5, 6.5, 12


def width(s, size=SIZE, bold=False):
    return FONTS["hebo" if bold else "helv"].text_length(str(s), fontsize=size)


class Pages:
    def __init__(self):
        self.doc = pymupdf.open()
        self.page, self.y = None, 0

    def new(self):
        self.page, self.y = self.doc.new_page(width=W, height=H), M
        return self.page

    def text(self, x, y, s, size, bold=False, color=BLACK, right=False, center=False):
        s = str(s)
        if right:
            x -= width(s, size, bold)
        elif center:
            x -= width(s, size, bold) / 2
        self.page.insert_text((x, y), s, fontname="hebo" if bold else "helv", fontsize=size, color=color)

    def heading(self, s, size=19):
        self.text(M, self.y + size, s, size, bold=False)
        self.y += size + 28

    def svg_fit(self, svg_text, box, rotate=0):
        """Render a vector SVG centered inside box (preserving aspect ratio). Returns placed Rect."""
        if not svg_text:
            return None
        with pymupdf.open("svg", inline_svg_styles(svg_text).encode("utf-8")) as svg_doc:
            pdf_bytes = svg_doc.convert_to_pdf()
        with pymupdf.open("pdf", pdf_bytes) as pdf_doc:
            sr = pdf_doc[0].rect
            rw, rh = (sr.height, sr.width) if rotate in (90, 270) else (sr.width, sr.height)
            scale = min(box.width / max(rw, 1), box.height / max(rh, 1))
            pw, ph = rw * scale, rh * scale
            dst = pymupdf.Rect(box.x0 + (box.width - pw) / 2, box.y0 + (box.height - ph) / 2,
                               box.x0 + (box.width + pw) / 2, box.y0 + (box.height + ph) / 2)
            self.page.show_pdf_page(dst, pdf_doc, 0, rotate=rotate)
        return dst

    def caption(self, x, y, fig_num, text, center=False):
        """Academic paper figure caption: regular dark 'Figure N.j:' followed by grey description."""
        lead = f"Figure {fig_num}: "
        if center:
            total_w = width(lead, SMALL, False) + width(text, SMALL, False)
            x = x - total_w / 2
        self.text(x, y, lead, SMALL, bold=False, color=DARK)
        self.text(x + width(lead, SMALL, False), y, text, SMALL, bold=False, color=GREY)

    def arrow(self, p0, p1, color=BLACK, width_pt=0.8, head=4.5):
        self.page.draw_line(p0, p1, color=color, width=width_pt)
        dx, dy = p1[0] - p0[0], p1[1] - p0[1]
        L = math.hypot(dx, dy) or 1
        ux, uy = dx / L, dy / L
        px, py = -uy, ux
        a = (p1[0] - ux * head + px * head * 0.42, p1[1] - uy * head + py * head * 0.42)
        b = (p1[0] - ux * head - px * head * 0.42, p1[1] - uy * head - py * head * 0.42)
        self.page.draw_polyline([a, p1, b], color=color, fill=color, width=0.3, closePath=True)

    def dim_v(self, x, y0, y1, label, tick_x=None):
        """Vertical dimension line with extension ticks and centered label."""
        if tick_x is not None:
            self.page.draw_line((x - 3, y0), (tick_x, y0), color=LIGHT, width=0.45)
            self.page.draw_line((x - 3, y1), (tick_x, y1), color=LIGHT, width=0.45)
        self.page.draw_line((x, y0), (x, y1), color=DARK, width=0.6)
        self.page.draw_line((x - 3, y0), (x + 3, y0), color=DARK, width=0.6)
        self.page.draw_line((x - 3, y1), (x + 3, y1), color=DARK, width=0.6)
        ym = (y0 + y1) / 2
        self.text(x - 6, ym + 3, label, SMALL, bold=False, color=DARK, right=True)

    def dim_h(self, x0, x1, y, label, tick_y=None):
        """Horizontal dimension line with extension ticks and centered label."""
        if tick_y is not None:
            self.page.draw_line((x0, tick_y), (x0, y + 3), color=LIGHT, width=0.45)
            self.page.draw_line((x1, tick_y), (x1, y + 3), color=LIGHT, width=0.45)
        self.page.draw_line((x0, y), (x1, y), color=DARK, width=0.6)
        self.page.draw_line((x0, y - 3), (x0, y + 3), color=DARK, width=0.6)
        self.page.draw_line((x1, y - 3), (x1, y + 3), color=DARK, width=0.6)
        self.text((x0 + x1) / 2, y + 11, label, SMALL, bold=False, color=DARK, center=True)

    def coord_triad(self, ox, oy, length=92, draw_z=True):
        """Color-coded isometric body frame anchored at (ox, oy) matching AZIMUTH=45, ELEVATION=30."""
        ca, sa = math.cos(math.radians(45)), math.sin(math.radians(45))
        ce, se = math.cos(math.radians(30)), math.sin(math.radians(30))
        def proj(v, L):
            w = v[0] * sa + v[1] * ca
            return (ox + (v[0] * ca - v[1] * sa) * L, oy - (v[2] * ce + w * se) * L)
        axes = [((1, 0, 0), "+X", 5, 3, C_RED), ((0, 1, 0), "+Y", -17, 3, C_GREEN)]
        if draw_z:
            axes.append(((0, 0, 1), "+Z", 5, -2, C_BLUE))
        for vec, lab, dx, dy, col in axes:
            p1 = proj(vec, length)
            self.arrow((ox, oy), p1, color=col, width_pt=1.5, head=6.0)
            self.text(p1[0] + dx, p1[1] + dy, lab, 9.0, bold=False, color=col)
        self.page.draw_circle((ox, oy), 2.8, color=BLACK, fill=(1, 1, 1), width=1.1)
        self.text(ox, oy + 12, "O", SMALL, bold=False, color=BLACK, center=True)

    def bar_chart(self, title, rows, box, total, colors=None):
        """Minimalist horizontal bar chart: rows = [(label, value_t)]."""
        self.text(box.x0, box.y0 + 8, title.upper(), SMALL, bold=False, color=HDR_FG)
        y = box.y0 + 15
        self.page.draw_line((box.x0, y), (box.x1, y), color=RULE, width=0.5)
        y += 12
        val_w = 52
        pct_w = 34
        lab_w = min(132, box.width * 0.36)
        bar_x0 = box.x0 + lab_w
        bar_w = max(40, box.width - lab_w - val_w - pct_w - 10)
        vmax = max((v for _, v in rows), default=1) or 1
        palette = colors or [C_BLUE, C_TEAL, C_SLATE, (0.48, 0.48, 0.48), (0.62, 0.62, 0.62), (0.74, 0.74, 0.74)]
        for idx, (lab, v) in enumerate(rows):
            self.text(box.x0, y + 6.5, lab, 8.5, color=BLACK)
            bh = 7.5
            self.page.draw_rect(pymupdf.Rect(bar_x0, y, bar_x0 + bar_w, y + bh), color=None, fill=(0.94, 0.94, 0.94))
            fw = bar_w * (v / vmax)
            fill_c = palette[min(idx, len(palette) - 1)]
            if fw > 0.5:
                self.page.draw_rect(pymupdf.Rect(bar_x0, y, bar_x0 + fw, y + bh), color=None, fill=fill_c)
            self.text(box.x1 - pct_w - 6, y + 6.5, f"{num(v, 3)} t", 8.5, right=True)
            self.text(box.x1, y + 6.5, f"{100 * v / total:.1f}%" if total else "-", 8.0, color=GREY, right=True)
            y += 18

    def line_chart(self, title, x_label, y_label, series, box, x_lim, y_lim, x_ticks, y_ticks, hline=None, y_fmt="{:.0f}", x_fmt="{:.0f}"):
        """Minimalist vector line chart. series = [(points, dashed, label, color)]."""
        self.text(box.x0, box.y0 + 8, title.upper(), SMALL, bold=False, color=HDR_FG)
        px0, py0 = box.x0 + 34, box.y0 + 20
        px1, py1 = box.x1 - 8, box.y1 - 22
        pw, ph = px1 - px0, py1 - py0

        def map_pt(x, y):
            tx = (x - x_lim[0]) / max(x_lim[1] - x_lim[0], 1e-9)
            ty = (y - y_lim[0]) / max(y_lim[1] - y_lim[0], 1e-9)
            return (px0 + tx * pw, py1 - ty * ph)

        for yv in y_ticks:
            _, gy = map_pt(x_lim[0], yv)
            self.page.draw_line((px0, gy), (px1, gy), color=RULE, width=0.45)
            self.text(px0 - 5, gy + 2.5, y_fmt.format(yv), TINY, color=GREY, right=True)

        for xv in x_ticks:
            gx, _ = map_pt(xv, y_lim[0])
            self.page.draw_line((gx, py1), (gx, py1 + 3), color=GREY, width=0.5)
            self.text(gx, py1 + 11, x_fmt.format(xv), TINY, color=GREY, center=True)

        self.page.draw_line((px0, py0), (px0, py1), color=DARK, width=0.6)
        self.page.draw_line((px0, py1), (px1, py1), color=DARK, width=0.6)
        self.text(px0, py0 - 5, y_label, TINY, color=GREY)
        self.text(px1, py1 + 20, x_label, TINY, color=GREY, right=True)

        if hline is not None:
            hy_val, h_lab = hline[:2]
            h_left = hline[2] if len(hline) > 2 else False
            _, hy = map_pt(x_lim[0], hy_val)
            self.page.draw_line((px0, hy), (px1, hy), color=GREY, width=0.6, dashes="[2 2] 0")
            self.text(px0 + 4 if h_left else px1 - 2, hy - 3, h_lab, TINY, color=GREY, right=not h_left)

        for item in series:
            pts, dashed, lab = item[:3]
            col = item[3] if len(item) > 3 else C_BLUE
            mapped = [map_pt(x, y) for x, y in pts]
            if len(mapped) >= 2:
                self.page.draw_polyline(mapped, color=col, width=1.25 if not dashed else 1.05,
                                        dashes="[3 2] 0" if dashed else None)
                self.page.draw_circle(mapped[0], 1.9, color=col, fill=col if not dashed else (1, 1, 1))
                self.page.draw_circle(mapped[-1], 1.9, color=col, fill=col if not dashed else (1, 1, 1))

        named = [(item[1], item[2], item[3] if len(item) > 3 else C_BLUE) for item in series if item[2]]
        if len(named) > 1:
            lx = px0 + 6
            for dashed, lab, col in named:
                self.page.draw_line((lx, py0 + 6), (lx + 12, py0 + 6), color=col, width=1.1,
                                    dashes="[3 2] 0" if dashed else None)
                self.text(lx + 16, py0 + 8, lab, TINY, color=DARK)
                lx += width(lab, TINY) + 28

    def table(self, cols, rows, header=True, flex=None, widths=None):
        """cols: [(title, unit, numeric)]. rows: cell lists, {"cells", "total"} for totals, or a str
        for a group label. Headers and cells share identical column edges with symmetric side padding."""
        pad = 6 if header else 0
        data = [r if isinstance(r, dict) else {"cells": r} for r in rows if not isinstance(r, str)]
        nat = []
        for c, (title, unit, numeric) in enumerate(cols):
            head = max(width(title.upper(), SMALL, False), width(unit, SMALL)) if header else 0
            if numeric:
                nat.append(max([head] + [width(d["cells"][c]) for d in data]))
            else:
                nat.append(max([head] + [width(d["cells"][c]) for d in data if not d.get("total")]))
        w = list(widths) if widths else [n + GAP for n in nat]
        if not widths:
            w[-1] -= GAP
        if flex is None:
            flex = next((c for c, col in enumerate(cols) if col[0] in ("Description", "Parameter")), None)
        inner_w = W - 2 * M - 2 * pad
        spare = inner_w - sum(x for x in w if x)
        if flex is not None:
            w[flex] = (w[flex] or 0) + spare
        else:
            w = [x + spare / len(w) for x in w]
        xs = [M + pad + sum(w[:c]) for c in range(len(cols))]
        right = [xs[c] + w[c] - (0 if c == len(cols) - 1 else GAP) for c in range(len(cols))]
        units = header and any(col[1] for col in cols)

        def draw_header():
            hh = 26 if units else 18
            top = self.y - 10
            self.page.draw_rect(pymupdf.Rect(M, top, W - M, top + hh), color=None, fill=HDR_BG)
            for c, (title, unit, numeric) in enumerate(cols):
                x = right[c] if numeric else xs[c]
                self.text(x, top + 11.5, title.upper(), SMALL, bold=False, color=HDR_FG, right=numeric)
                if unit:
                    self.text(x, top + 21, unit, SMALL, color=GREY, right=numeric)
            self.page.draw_line((M, top + hh), (W - M, top + hh), color=DARK, width=0.55)
            self.y = top + hh

        def fits(h):
            if self.y + h > H - M - 24:
                self.new()
                if header:
                    draw_header()

        fits(60)
        if header:
            draw_header()
        for r in rows:
            if isinstance(r, str):
                fits(18 + 8 + 44)
                self.y += 18
                self.text(M + pad, self.y, r.upper(), SMALL, bold=False, color=GREY)
                self.y += 8
                continue
            d = r if isinstance(r, dict) else {"cells": r}
            bold = d.get("bold", False)
            shaded = d.get("total", False) or bold
            fits(22)
            if shaded:
                self.page.draw_rect(pymupdf.Rect(M, self.y, W - M, self.y + 22), color=None, fill=TOT_BG)
                self.page.draw_line((M, self.y), (W - M, self.y), color=DARK, width=0.55)
            else:
                self.page.draw_line((M, self.y), (W - M, self.y), color=RULE, width=0.5)
            ty = self.y + 14.5
            for c, cell in enumerate(d["cells"]):
                if cols[c][2]:
                    self.text(right[c], ty, cell, SIZE, bold=bold, right=True)
                else:
                    self.text(xs[c], ty, cell, SIZE, bold=bold)
            self.y += 22


def generate_pdf(craft_path, out=None):
    craft_path = Path(craft_path).resolve()
    out = Path(out).resolve() if out else ROOT / "assets" / "pdfs" / f"{craft_path.stem}.pdf"
    v = build(craft_path)
    sch = v["schematics"]
    toc = []
    pg = Pages()

    def section(title):
        pg.new()
        toc.append((str(sum(1 for n, _, _ in toc if "." not in n) + 1), title, len(pg.doc)))
        pg.heading(f"{toc[-1][0]}   {title}")

    # 1 Overview: one table so every value and unit shares a column.
    section("Overview")
    pg.table([("Parameter", "", False), ("Value", "", True), ("Unit", "", False)], v["overview"],
             widths=[None, 90 + GAP, 50])

    # 2 Geometry and coordinate frame
    if sch.get("vehicleIso") or sch.get("vehicleSide"):
        section("Geometry and coordinate frame")
        panel_h = 345
        cw = (W - 2 * M - 28) / 2
        left_box = pymupdf.Rect(M, pg.y, M + cw, pg.y + panel_h)
        right_box = pymupdf.Rect(M + cw + 28, pg.y, W - M, pg.y + panel_h)

        if sch.get("vehicleSide"):
            inner_l = pymupdf.Rect(left_box.x0 + 52, left_box.y0 + 26, left_box.x1 - 28, left_box.y1 - 28)
            placed = pg.svg_fit(sch["vehicleSide"], inner_l)
            if placed:
                cx = (placed.x0 + placed.x1) / 2
                oy = placed.y1 - 11
                pg.page.draw_line((cx, oy), (cx, placed.y0 - 4), color=C_BLUE, width=1.0, dashes="[4 3] 0")
                pg.arrow((cx, placed.y0 - 4), (cx, placed.y0 - 24), color=C_BLUE, width_pt=1.5, head=6.0)
                pg.text(cx + 5, placed.y0 - 17, "+Z", 9.0, bold=False, color=C_BLUE)
                x_end = placed.x1 + 26
                pg.page.draw_line((cx, oy), (placed.x1, oy), color=C_RED, width=1.0, dashes="[4 3] 0")
                pg.arrow((placed.x1, oy), (x_end, oy), color=C_RED, width_pt=1.5, head=6.0)
                pg.text(x_end + 4, oy + 3, "+X", 9.0, bold=False, color=C_RED)
                pg.page.draw_circle((cx, oy), 2.8, color=BLACK, fill=(1, 1, 1), width=1.1)
                pg.text(cx - 8, oy + 11, "O", SMALL, bold=False, color=BLACK, right=True)
                pg.dim_v(placed.x0 - 14, placed.y0 + 10, oy, f"{v['height']:.2f} m", tick_x=placed.x0)
                pg.dim_h(placed.x0 + 10, placed.x1 - 10, placed.y1 + 10, f"{v['env_dia']:.2f} m", tick_y=oy)
            pg.caption((left_box.x0 + left_box.x1) / 2, left_box.y1 + 14, "2.1", "Orthographic elevation.", center=True)

        if sch.get("vehicleIso"):
            inner_r = pymupdf.Rect(right_box.x0 + 36, right_box.y0 + 26, right_box.x1 - 36, right_box.y1 - 28)
            placed_r = pg.svg_fit(sch["vehicleIso"], inner_r)
            if placed_r:
                ox = (placed_r.x0 + placed_r.x1) / 2
                oy = placed_r.y1 - 14
                z_top = placed_r.y0 - 24
                pg.page.draw_line((ox, oy), (ox, placed_r.y0 - 2), color=C_BLUE, width=1.0, dashes="[4 3] 0")
                pg.arrow((ox, placed_r.y0 - 2), (ox, z_top), color=C_BLUE, width_pt=1.5, head=6.0)
                pg.text(ox + 5, z_top + 7, "+Z", 9.0, bold=False, color=C_BLUE)
                pg.coord_triad(ox, oy, length=max(placed_r.width * 0.95, 88), draw_z=False)
            pg.caption((right_box.x0 + right_box.x1) / 2, right_box.y1 + 14, "2.2", "Isometric view and body frame.", center=True)

        pg.y += panel_h + 40
        pg.table(
            [("Axis", "", False), ("Direction", "", False)],
            [
                ["Origin (O)", "Aft base, centerline"],
                ["+Z", "Up, along centerline"],
                ["+X", "Right on elevation"],
                ["+Y", "Into page on elevation"],
            ],
            flex=1, widths=[90, None],
        )

    # 3 Performance and mass profiles
    section("Performance and mass profiles")
    n_sub = len(v["dry_by_sub"])
    mb_h = 24 + 18 * len(v["mass_budget"])
    dry_h = 24 + 18 * n_sub
    pg.bar_chart("Gross Mass Composition", v["mass_budget"],
                 pymupdf.Rect(M, pg.y, W - M, pg.y + mb_h), v["gross"],
                 colors=[C_BLUE, C_AMBER, C_SLATE])
    pg.y += mb_h + 10
    pg.bar_chart("Dry Mass by Subsystem", v["dry_by_sub"],
                 pymupdf.Rect(M, pg.y, W - M, pg.y + dry_h), v["dry"])
    pg.y += dry_h + 6
    pg.caption(M, pg.y, "3.1", "Gross mass composition and dry mass allocation by subsystem.")
    pg.y += 24

    pc = v["perf_curves"]
    if pc:
        cw = (W - 2 * M - 26) / 2
        ch = 142
        if pg.y + ch + 18 > H - M - 24:
            pg.new()
        f_min = math.floor(min(pc["f_sl"], pc["f_vac"]) * 0.9 / 20) * 20
        f_max = math.ceil(max(pc["f_sl"], pc["f_vac"]) * 1.05 / 20) * 20
        f_ticks = [f_min + (f_max - f_min) * k / 4 for k in range(5)]
        pg.line_chart(
            "Total Thrust vs. Ambient Pressure", "Ambient pressure (atm)", "kN",
            [(pc["thrust"], False, "", C_BLUE)],
            pymupdf.Rect(M, pg.y, M + cw, pg.y + ch),
            (0.0, 1.0), (f_min, f_max), [0.0, 0.25, 0.5, 0.75, 1.0], f_ticks,
            y_fmt="{:.0f}", x_fmt="{:.2f}",
        )
        i_min = math.floor(min(pc["isp_sl"], pc["isp_vac"]) * 0.92 / 20) * 20
        i_max = math.ceil(max(pc["isp_sl"], pc["isp_vac"]) * 1.05 / 20) * 20
        i_ticks = [i_min + (i_max - i_min) * k / 4 for k in range(5)]
        pg.line_chart(
            "Specific Impulse vs. Ambient Pressure", "Ambient pressure (atm)", "s",
            [(pc["isp"], False, "", C_TEAL)],
            pymupdf.Rect(M + cw + 26, pg.y, W - M, pg.y + ch),
            (0.0, 1.0), (i_min, i_max), [0.0, 0.25, 0.5, 0.75, 1.0], i_ticks,
            y_fmt="{:.0f}", x_fmt="{:.2f}",
        )
        pg.y += ch + 12
        pg.caption(M, pg.y, "3.2", "Propulsion thrust and specific impulse across ambient pressure (0 to 1 atm).")
        pg.y += 22

    bp = v["burn_profile"]
    if bp:
        cw = (W - 2 * M - 26) / 2
        ch = 144
        if pg.y + ch + 18 > H - M - 24:
            pg.new()
        bt = bp["burn_t"]
        t_ticks = [bt * k / 4 for k in range(5)]
        m_max = math.ceil(bp["gross"] / 10) * 10
        m_ticks = [m_max * k / 3 for k in range(4)]
        pg.line_chart(
            "Vehicle Mass vs. Burn Time", "Burn time (s)", "t",
            [(bp["mass"], False, "", C_BLUE)],
            pymupdf.Rect(M, pg.y, M + cw, pg.y + ch),
            (0, bt), (0, m_max), t_ticks, m_ticks,
            hline=(bp["dry"], f"Dry {bp['dry']:.2f} t", True),
            y_fmt="{:.0f}", x_fmt="{:.0f}",
        )
        twr_max = math.ceil(max(y for _, y in bp["twr_vac"]) / 2) * 2
        twr_step = max(2, math.ceil(twr_max / 5 / 2) * 2)
        twr_ticks = list(range(0, int(twr_max) + 1, twr_step))
        cross = f"TWR = 1.0 (SL {bp['t_twr1_sl']:.0f} s)" if bp["t_twr1_sl"] else "TWR = 1.0"
        pg.line_chart(
            "Thrust-to-Weight vs. Burn Time", "Burn time (s)", "TWR",
            [(bp["twr_vac"], False, "Vacuum", C_BLUE), (bp["twr_sl"], True, "Sea level", C_RED)],
            pymupdf.Rect(M + cw + 26, pg.y, W - M, pg.y + ch),
            (0, bt), (0, twr_max), t_ticks, twr_ticks,
            hline=(1.0, cross, False),
            y_fmt="{:.0f}", x_fmt="{:.0f}",
        )
        pg.y += ch + 12
        pg.caption(M, pg.y, "3.3", "Vehicle mass depletion and thrust-to-weight ratio over full-throttle burn.")
        pg.y += 14

    # 4 Equipment list
    section("Equipment list")
    rows = []
    for code, title in SUBSYSTEMS.items():
        sub = [i for i in v["items"] if i["sub"] == code]
        if sub:
            rows.append({"cells": [title, "", "", num(sum(i["mass"] for i in sub), 3)], "total": True})
            rows += [[i["ref"], i["tag"], i["name"], num(i["mass"], 3)] for i in sub]
    pg.table([("Ref", "", False), ("Tag", "", False), ("Description", "", False), ("Mass", "t", True)], rows)

    # 5 Subsystems: borderless part schematics on white background + academic captions.
    section("Subsystems")
    sec_num = toc[-1][0]
    part_svgs = sch.get("parts") or {}
    fig_idx = 0
    for n, (title, cols, rows, sel) in enumerate(detail_tables(v["items"]), 1):
        # Collect unique part schematics: tank assembly only (rotated horizontally) for tanks.
        figs = []
        if title == "Propellant tanks":
            if sch.get("tankStack"):
                figs.append((sch["tankStack"], "Propellant tank assembly schematic.", 90))
        else:
            seen = set()
            for it in sel:
                pid = it["pid"]
                if pid not in seen and pid in part_svgs:
                    seen.add(pid)
                    figs.append((part_svgs[pid], f"{it['tag']} schematic.", 0))

        is_horiz = bool(figs and figs[0][2] == 90)
        fig_h = (64 if is_horiz else 86) if figs else 0
        need = 28 + (fig_h + 26 if fig_h else 0) + 24 + 22 * min(len(rows), 8)
        if n > 1:
            pg.y += 26
            if pg.y + need > H - M - 24:
                pg.new()
        detail_page = len(pg.doc)
        toc.append((f"{sec_num}.{n}", title, detail_page))
        pg.text(M, pg.y + 12, f"{sec_num}.{n}   {title}", 12.5, bold=False)
        pg.y += 24

        if figs:
            k = len(figs)
            gap = 18
            fw = (W - 2 * M - gap * (k - 1)) / k
            for idx, (svg, cap, rot) in enumerate(figs):
                fig_idx += 1
                fx = M + idx * (fw + gap)
                fbox = pymupdf.Rect(fx, pg.y, fx + fw, pg.y + fig_h)
                pg.svg_fit(svg, fbox, rotate=rot)
                pg.caption((fbox.x0 + fbox.x1) / 2, fbox.y1 + 12, f"{sec_num}.{fig_idx}", cap, center=True)
            pg.y += fig_h + 36

        pg.table(cols, rows)

    # 6 Assumptions and conversions
    section("Assumptions and conversions")
    pg.table(
        [("Parameter", "", False), ("Basis", "", False)],
        [
            ["Electrical energy", f"1 charge unit = {KJ_PER_EC:.1f} kJ; 1 Wh = 3.6 kJ"],
            ["Propellant volume", "5 L per unit for liquid oxygen and fuel"],
            ["Standard gravity", f"{G0:.5f} m/s²"],
            ["Tank dry mass", "Split between liquid oxygen and fuel tanks by propellant mass"],
            ["Thermal ablator", "Included in thermal protection dry mass"],
            ["Ground equipment", "Excluded from flight mass and performance"],
            ["Atmospheric curve", "Interpolated from engine pressure keys, 0 to 1 atm"],
            ["Burn profile", "Constant full-throttle mass flow"],
            ["Coordinate frame", "Right-handed, origin at aft base centerline"],
        ],
        flex=1, widths=[125, None],
    )

    # Footers, then cover and index in front (content pages shift by 2).
    total = len(pg.doc) + 2
    for k, page in enumerate(pg.doc):
        pg.page = page
        pg.text(M, H - M + 12, f"{v['name']} Test Article  ·  Specification Sheet", SMALL, color=GREY)
        pg.text(W - M, H - M + 12, f"Page {k + 3} of {total}", SMALL, color=GREY, right=True)

    # Cover page (clean typography + logo only, no schematic)
    pg.page, pg.y = pg.doc.new_page(0, width=W, height=H), M
    pg.text(M, M + 26, v["name"], 32, bold=True)
    pg.text(M, M + 62, "Test Article", 32, bold=True)
    pg.text(M, M + 90, "Specification Sheet", 14, color=GREY)
    with pymupdf.open(ROOT / "assets" / "icon.svg") as logo:
        lw, lh = logo[0].rect.width, logo[0].rect.height
        logo_pdf_bytes = logo.convert_to_pdf()
    s = 59 / lh  # cap top of title line 1 to baseline of line 2
    with pymupdf.open("pdf", logo_pdf_bytes) as logo_pdf:
        pg.page.show_pdf_page(pymupdf.Rect(W - M - lw * s, M + 3, W - M, M + 62), logo_pdf, 0)
    pg.y = H - M - 100
    pg.table([("", "", False), ("", "", True)], [["Document", f"INR-{v['name']}"], ["Revision", "A"],
             ["Date", datetime.date.today().isoformat()]], header=False, flex=0)

    # Index page: plain list with leader dots, no table borders or headers.
    pg.page, pg.y = pg.doc.new_page(1, width=W, height=H), M
    pg.heading("Index")
    for n, title, start in toc:
        sub = "." in n
        if not sub and n != "1":
            pg.y += 6
        x_num = M + (16 if sub else 0)
        x_title = M + (44 if sub else 24)
        sz = 9.0 if sub else 10.0
        col = DARK if sub else BLACK
        pg.text(x_num, pg.y, n, sz, color=GREY)
        pg.text(x_title, pg.y, title, sz, color=col)
        p_str = str(start + 2)
        pg.text(W - M, pg.y, p_str, sz, color=col, right=True)
        # Subtle dotted leader between title and page number
        dot_x0 = x_title + width(title, sz) + 8
        dot_x1 = W - M - width(p_str, sz) - 8
        if dot_x1 > dot_x0 + 8:
            pg.page.draw_line((dot_x0, pg.y - 2), (dot_x1, pg.y - 2), color=LIGHT, width=0.5, dashes="[1 4] 0")
        pg.y += 18 if sub else 20

    pg.doc.set_metadata({"title": f"{v['name']} Test Article Specification Sheet", "author": "Inertia"})
    out.parent.mkdir(parents=True, exist_ok=True)
    pg.doc.save(out)
    pg.doc.close()
    return out


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("craft", type=Path)
    p.add_argument("-o", "--output", type=Path)
    a = p.parse_args()
    print(f"Generated: {generate_pdf(a.craft, a.output)}")
