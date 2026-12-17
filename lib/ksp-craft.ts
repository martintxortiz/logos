// Server-only KSP .craft parser, mesh assembler, and Anatomy-style isometric SVG renderer.
// Ported from Signal's scripts/figure/{ksp,build,catalog}.mjs.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  ACTION_GROUP_ORDER,
  formatDistancePower,
  formatNum,
  type CraftActionGroup,
  type CraftEngineData,
  type CraftPartEntry,
  type CraftPartResource,
  type CraftResourceSummary,
  type CraftStats,
  type PartSubsystem,
} from "./assembly-specs.ts";

export const MAX_CRAFT_BYTES = 20 * 1024 * 1024;

type Vec3 = [number, number, number];
type Triangle = [Vec3, Vec3, Vec3];

export type PackedMesh = {
  positionsB64: string;
  bounds: { center: Vec3; halfSpan: number };
  triangleCount: number;
};

type CraftAnalysisResult = {
  craftName: string;
  stats: CraftStats;
  parts: CraftPartEntry[];
  warning?: string;
};

export type CraftPreviewResult = CraftAnalysisResult & {
  schematicSvg: string | null;
  mesh: PackedMesh | null;
  missingParts: string[];
};

type ConfigNode = {
  name: string;
  values: [string, string][];
  nodes: ConfigNode[];
};

type Mat4 = number[];
type Quat = [number, number, number, number];

type MuMesh = {
  verts: Vec3[];
  tris: number[][];
  weights: number[][] | null;
  bindPoses: Mat4[] | null;
  materials: number[];
  bones: string[] | null;
};

type MuCurve = { path: string; prop: string; first: number; last: number };
type MuClip = { name: string; curves: MuCurve[] };

type MuNode = {
  name: string;
  position: Vec3;
  rotation: Quat;
  scale: Vec3;
  children: MuNode[];
  meshes: MuMesh[];
  clips: MuClip[];
};

const DEFAULT_KSP_DIR = "C:/Program Files (x86)/Steam/steamapps/common/Kerbal Space Program";

type ResourceDef = { density: number; unitCost: number };

const DEFAULT_RESOURCES: Record<string, ResourceDef> = {
  LiquidFuel: { density: 0.005, unitCost: 0.8 },
  Oxidizer: { density: 0.005, unitCost: 0.18 },
  MonoPropellant: { density: 0.004, unitCost: 1.2 },
  SolidFuel: { density: 0.0075, unitCost: 0.6 },
  XenonGas: { density: 0.0001, unitCost: 4.0 },
  LqdMethane: { density: 0.0004256, unitCost: 0.45 },
  LqdHydrogen: { density: 0.00007085, unitCost: 0.3675 },
  ElectricCharge: { density: 0, unitCost: 0 },
  Ablator: { density: 0.001, unitCost: 0.5 },
  Ore: { density: 0.01, unitCost: 0.02 },
  IntakeAir: { density: 0.005, unitCost: 0 },
};
const DEFAULT_RESOURCE_MAP = new Map<string, ResourceDef>(Object.entries(DEFAULT_RESOURCES));
const ACTION_GROUP_INDEX = new Map<string, number>(ACTION_GROUP_ORDER.map((group, idx) => [group, idx]));

const NON_PROPELLANT_RESOURCES = new Set([
  "ElectricCharge",
  "Ablator",
  "Ore",
  "IntakeAir",
  "EVA Propellant",
  "RefundingForKSP111x",
  "StealBackMyFunds",
]);

const CATEGORY_LABELS: Record<string, string> = {
  Pods: "Command & Pods",
  FuelTank: "Fuel Tank",
  Engine: "Propulsion",
  Control: "Control",
  Structural: "Structural",
  Coupling: "Coupling",
  Payload: "Payload",
  Aero: "Aerodynamics",
  Ground: "Ground",
  Thermal: "Thermal",
  Electrical: "Electrical",
  Communication: "Communication",
  Science: "Science",
  Utility: "Utility",
  Cargo: "Cargo",
  Robotics: "Robotics",
};

// ---------- ConfigNode (.craft, .cfg, ConfigCache) ----------

export function parseConfig(text: string): ConfigNode {
  const root: ConfigNode = { name: "root", values: [], nodes: [] };
  const stack: ConfigNode[] = [root];
  let pending: string | null = null;
  const push = (token: string) => {
    const top = stack[stack.length - 1];
    if (token === "{") {
      const node: ConfigNode = { name: pending ?? "", values: [], nodes: [] };
      top.nodes.push(node);
      stack.push(node);
      pending = null;
    } else if (token === "}") {
      if (stack.length > 1) stack.pop();
      pending = null;
    } else {
      const at = token.indexOf("=");
      if (at >= 0) {
        top.values.push([token.slice(0, at).trim(), token.slice(at + 1).trim()]);
        pending = null;
      } else pending = token;
    }
  };
  let pos = 0;
  let nextComment = text.indexOf("//");
  while (pos < text.length) {
    let nl = text.indexOf("\n", pos);
    if (nl < 0) nl = text.length;
    let end = nl > pos && text.charCodeAt(nl - 1) === 13 ? nl - 1 : nl;
    if (nextComment >= 0 && nextComment < pos) nextComment = text.indexOf("//", pos);
    if (nextComment >= 0 && nextComment < end) end = nextComment;
    const line = text.slice(pos, end).trim();
    pos = nl + 1;
    if (!line) continue;
    if (!line.includes("{") && !line.includes("}")) {
      push(line);
      continue;
    }
    let i = 0;
    for (let j = 0; j < line.length; j++) {
      const ch = line.charCodeAt(j);
      if (ch === 123 || ch === 125) {
        const part = line.slice(i, j).trim();
        if (part) push(part);
        push(ch === 123 ? "{" : "}");
        i = j + 1;
      }
    }
    const tail = line.slice(i).trim();
    if (tail) push(tail);
  }
  return root;
}

const value = (node: ConfigNode | undefined, key: string) => node?.values.find(([k]) => k === key)?.[1];
const valuesOf = (node: ConfigNode, key: string) => node.values.filter(([k]) => k === key).map(([, v]) => v);
const nodesOf = (node: ConfigNode, name: string) => node.nodes.filter(n => n.name === name);
const findModule = (mods: ConfigNode[], name: string | RegExp) =>
  mods.find(m => (typeof name === "string" ? value(m, "name") === name : name.test(value(m, "name") ?? "")));
const modulesNamed = (mods: ConfigNode[], name: string) => mods.filter(m => value(m, "name") === name);
const hasModule = (mods: ConfigNode[], pattern: RegExp) => Boolean(findModule(mods, pattern));
const numbers = <T extends number[]>(text: string | undefined, fallback: T): T =>
  (text ? text.split(",").map(Number) : fallback) as T;

function tweakScaleOf(savedMods: ConfigNode[]): number {
  const ts = findModule(savedMods, "TweakScale");
  const cur = Number(value(ts, "currentScale") ?? 0);
  const def = Number(value(ts, "defaultScale") ?? 0);
  return cur > 0 && def > 0 ? cur / def : 1;
}

// ---------- Unity math (left-handed, column vectors, row-major 4x4) ----------

const identity = (): Mat4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Array<number>(16).fill(0);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      for (let k = 0; k < 4; k++) out[r * 4 + c] += a[r * 4 + k] * b[k * 4 + c];
    }
  }
  return out;
}

function trs([px, py, pz]: Vec3, [qx, qy, qz, qw]: Quat, [sx, sy, sz]: Vec3): Mat4 {
  const n = Math.hypot(qx, qy, qz, qw) || 1;
  const x = qx / n, y = qy / n, z = qz / n, w = qw / n;
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y - z * w) * sy, 2 * (x * z + y * w) * sz, px,
    2 * (x * y + z * w) * sx, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z - x * w) * sz, py,
    2 * (x * z - y * w) * sx, 2 * (y * z + x * w) * sy, (1 - 2 * (x * x + y * y)) * sz, pz,
    0, 0, 0, 1,
  ];
}

// Unity Quaternion.Euler: Z, then X, then Y.
function euler([ex, ey, ez]: Vec3): Quat {
  const r = Math.PI / 360;
  const [cx, sx, cy, sy, cz, sz] = [
    Math.cos(ex * r), Math.sin(ex * r),
    Math.cos(ey * r), Math.sin(ey * r),
    Math.cos(ez * r), Math.sin(ez * r),
  ];
  return [
    sx * cy * cz + cx * sy * sz,
    cx * sy * cz - sx * cy * sz,
    cx * cy * sz - sx * sy * cz,
    cx * cy * cz + sx * sy * sz,
  ];
}

const apply = (m: Mat4, [x, y, z]: Vec3): Vec3 => [
  m[0] * x + m[1] * y + m[2] * z + m[3],
  m[4] * x + m[5] * y + m[6] * z + m[7],
  m[8] * x + m[9] * y + m[10] * z + m[11],
];

// ---------- .mu binary reader ----------

const SKIP_SHADER = /Particles|Unlit|Translucent|Additive|DepthMask|Transparent/i;
const SHADERS_V3 = [
  "", "KSP/Diffuse", "KSP/Specular", "KSP/Bumped", "KSP/Bumped Specular",
  "KSP/Emissive/Diffuse", "KSP/Emissive/Specular", "KSP/Emissive/Bumped Specular",
  "KSP/Alpha/Cutoff", "KSP/Alpha/Cutoff Bumped", "KSP/Alpha/Translucent",
  "KSP/Alpha/Translucent Specular", "KSP/Alpha/Unlit Transparent", "KSP/Unlit",
  "KSP/Particles/Alpha Blended", "KSP/Particles/Additive",
];
const V3_LAYOUT: ([number, number] | null)[] = [
  null, [1, 0], [1, 5], [2, 0], [2, 5], [2, 4], [2, 9], [3, 9],
  [1, 1], [2, 1], [1, 0], [1, 6], [1, 4], [1, 4], [1, 5], [1, 5],
];

function readMu(filePath: string) {
  const buf = readFileSync(filePath);
  let at = 0;
  const int = () => ((at += 4), buf.readInt32LE(at - 4));
  const float = () => ((at += 4), buf.readFloatLE(at - 4));
  const byte = () => buf[at++];
  const floats = (n: number) => Array.from({ length: n }, float);
  const str = () => {
    let size = 0;
    let shift = 0;
    for (;;) {
      const b = byte();
      size |= (b & 127) << shift;
      if (b < 128) break;
      shift += 7;
    }
    at += size;
    return buf.toString("latin1", at - size, at);
  };

  if (int() !== 76543) throw new Error(`${filePath}: not a .mu file`);
  const version = int();
  str();

  function readMesh() {
    if (int() !== 13) throw new Error(`${filePath}: bad mesh at ${at}`);
    const count = int();
    int();
    const out: { verts: Vec3[]; tris: number[][]; weights: number[][] | null; bindPoses: Mat4[] | null } = {
      verts: [], tris: [], weights: null, bindPoses: null,
    };
    for (;;) {
      const type = int();
      if (type === 22) return out;
      if (type === 14) for (let i = 0; i < count; i++) out.verts.push(floats(3) as Vec3);
      else if (type === 15 || type === 16) at += count * 8;
      else if (type === 17) at += count * 12;
      else if (type === 18) at += count * 16;
      else if (type === 20) {
        out.weights = [];
        for (let i = 0; i < count; i++) {
          const w: number[] = [];
          for (let j = 0; j < 4; j++) w.push(int(), float());
          out.weights.push(w);
        }
      } else if (type === 21) {
        const poses = int();
        out.bindPoses = Array.from({ length: poses }, () => floats(16));
      } else if (type === 32) at += count * 4;
      else if (type === 19) {
        const n = int();
        const tris: number[] = [];
        for (let i = 0; i < n; i++) tris.push(int());
        out.tris.push(tris);
      } else throw new Error(`${filePath}: mesh entry ${type} at ${at}`);
    }
  }

  const materials: { name: string; shader: string }[] = [];
  function readMaterial() {
    const name = str();
    if (version >= 4) {
      const shader = str();
      for (let n = int(); n > 0; n--) {
        str();
        const type = int();
        at += type <= 1 ? 16 : type <= 3 ? 4 : 20;
      }
      return { name, shader };
    }
    const type = int();
    const layout = V3_LAYOUT[type];
    if (layout) at += layout[0] * 20 + layout[1] * 4;
    return { name, shader: SHADERS_V3[type] ?? "" };
  }

  let done = false;
  function readObject(): MuNode {
    const node: MuNode = {
      name: str(),
      position: floats(3) as Vec3,
      rotation: floats(4) as Quat,
      scale: floats(3) as Vec3,
      children: [],
      meshes: [],
      clips: [],
    };
    let filter: ReturnType<typeof readMesh> | null = null;
    let renderer: number[] | null = null;
    while (at < buf.length && !done) {
      const type = int();
      if (type === 0) node.children.push(readObject());
      else if (type === 1) break;
      else if (type === 24) {
        str();
        int();
      } else if (type === 3 || type === 25) {
        if (type === 25) byte();
        byte();
        readMesh();
      } else if (type === 4 || type === 26) at += (type === 26 ? 1 : 0) + 16;
      else if (type === 5 || type === 27) at += (type === 27 ? 1 : 0) + 24;
      else if (type === 6 || type === 28) at += (type === 28 ? 1 : 0) + 24;
      else if (type === 29) at += 4 * 3 + 12 + 12 + 40;
      else if (type === 7) filter = readMesh();
      else if (type === 8) {
        if (version > 0) at += 2;
        const n = int();
        renderer = Array.from({ length: n }, int);
      } else if (type === 9) {
        const mats = Array.from({ length: int() }, int);
        at += 24 + 4 + 1;
        const bones = Array.from({ length: int() }, str);
        node.meshes.push({ ...readMesh(), materials: mats, bones });
      } else if (type === 2) {
        for (let clips = int(); clips > 0; clips--) {
          const clipName = str();
          at += 28;
          const curves: MuCurve[] = [];
          for (let count = int(); count > 0; count--) {
            const cpath = str();
            const prop = str();
            const curveType = int();
            const wrap = [int(), int()];
            const keys = curveType === 8 ? wrap[1] : int();
            let first: number | null = null;
            let last: number | null = null;
            for (let i = 0; i < keys; i++) {
              float(); // time
              const v = float();
              at += 12; // in/out tangents + tangentMode
              if (i === 0) first = v;
              if (i === keys - 1) last = v;
            }
            if (first !== null && last !== null && /^m_Local(Position|Rotation|Scale)\.[xyzw]$/.test(prop)) {
              curves.push({ path: cpath, prop, first, last });
            }
          }
          node.clips.push({ name: clipName, curves });
        }
        str();
        byte();
      } else if (type === 30) at += 4 + 16 + 4 + 1 + 16;
      else if (type === 31) at += 290;
      else if (type === 23) at += 4 + 4 + 4 + 16 + 4 + (version > 1 ? 4 : 0);
      else if (type === 10) for (let n = int(); n > 0; n--) materials.push(readMaterial());
      else if (type === 12) {
        for (let n = int(); n > 0; n--) {
          str();
          int();
        }
        done = true;
      } else throw new Error(`${filePath}: entry ${type} at ${at - 4}`);
    }
    if (filter && renderer) node.meshes.push({ ...filter, materials: renderer, bones: null });
    return node;
  }

  const root = readObject();
  return { root, materials };
}

// ---------- Craft assembly & stats ----------

type PartConfigEntry = { part: ConfigNode; dir: string; mod: string };
type ConfigCacheData = {
  parts: Map<string, PartConfigEntry>;
  resources: Map<string, ResourceDef>;
};
const configCacheByDir = new Map<string, ConfigCacheData>();

function loadConfigCache(gameData: string): ConfigCacheData | null {
  const cached = configCacheByDir.get(gameData);
  if (cached) return cached;
  const cachePath = join(gameData, "ModuleManager.ConfigCache");
  if (!existsSync(cachePath)) return null;
  const parts = new Map<string, PartConfigEntry>();
  const resources = new Map<string, ResourceDef>(Object.entries(DEFAULT_RESOURCES));
  const cache = parseConfig(readFileSync(cachePath, "utf8"));
  for (const url of nodesOf(cache, "UrlConfig")) {
    const parentUrl = value(url, "parentUrl") ?? "";
    const mod = parentUrl.split("/")[0] || "Stock";
    const dir = dirname(parentUrl);
    for (const part of nodesOf(url, "PART")) {
      const name = value(part, "name");
      if (name) parts.set(name.replace(/_/g, "."), { part, dir, mod });
    }
    for (const res of nodesOf(url, "RESOURCE_DEFINITION")) {
      const name = value(res, "name");
      if (!name) continue;
      const density = Number(value(res, "density") ?? 0);
      const unitCost = Number(value(res, "unitCost") ?? 0);
      resources.set(name, {
        density: Number.isFinite(density) ? density : 0,
        unitCost: Number.isFinite(unitCost) ? unitCost : 0,
      });
    }
  }
  const data = { parts, resources };
  configCacheByDir.set(gameData, data);
  return data;
}

function animationStates(configMods: ConfigNode[], saved: ConfigNode[]) {
  const states = new Map<string, "first" | "last">();
  let anyExtended = false;

  for (const mod of configMods) {
    const kind = value(mod, "name") ?? "";
    const anim = value(mod, "animationName") ?? value(mod, "animationStateName");
    if (!anim) continue;
    if (/^ModuleDeployable/.test(kind)) {
      const ext = value(findModule(saved, kind), "deployState")?.toUpperCase() === "EXTENDED";
      if (ext) anyExtended = true;
      states.set(anim, ext ? "last" : "first");
    } else if (kind === "ModuleWheelDeployment") {
      const strState = value(findModule(saved, kind), "stateString");
      const ext = strState ? strState.toLowerCase() === "deployed" : value(mod, "startDeployed")?.toLowerCase() === "true";
      states.set(anim, ext ? "last" : "first");
    } else if (kind === "ModuleAnimateGeneric") {
      const s = saved.find(m => value(m, "name") === kind && (!value(m, "animationName") || value(m, "animationName") === anim));
      const ext = Number(value(s, "animTime") ?? 0) > 0.5;
      if (ext) anyExtended = true;
      states.set(anim, ext ? "last" : "first");
    }
  }
  return { states, anyExtended };
}

function hiddenTransforms(configMods: ConfigNode[], craftPart: ConfigNode, saved: ConfigNode[], anyExtended: boolean) {
  const hidden = new Set<string>();
  const attachedNodes = new Set(
    valuesOf(craftPart, "attN")
      .map(s => s.split(","))
      .filter(([, target]) => target && !target.startsWith("Null"))
      .map(([name]) => name.trim()),
  );
  for (const mod of configMods) {
    const kind = value(mod, "name");
    if (kind === "ModuleB9DisableTransform") valuesOf(mod, "transform").forEach(t => hidden.add(t));
    if (kind === "ModuleParachute") valuesOf(mod, "canopyName").forEach(t => hidden.add(t));
    if (kind === "ModuleRestockDepthMask") {
      valuesOf(mod, "maskTransform").forEach(t => hidden.add(t));
      valuesOf(mod, "transformName").forEach(t => hidden.add(t));
    }
    if (kind === "ModuleWheelDamage") valuesOf(mod, "damagedTransformName").forEach(t => hidden.add(t));
    if (kind === "ModuleRestockDeployableMeshHider" && !anyExtended) {
      valuesOf(mod, "transformName").forEach(t => hidden.add(t));
    }
    if (kind === "ModuleB9PartSwitch") {
      const id = value(mod, "moduleID");
      const current = value(saved.find(m => value(m, "moduleID") === id), "currentSubtype");
      const subtypes = nodesOf(mod, "SUBTYPE");
      const active = subtypes.find(s => value(s, "name") === current) ?? subtypes[0];
      const keep = new Set(active ? valuesOf(active, "transform") : []);
      for (const s of subtypes) for (const t of valuesOf(s, "transform")) if (!keep.has(t)) hidden.add(t);
    }
    if (kind === "ModulePartVariants") {
      const current = value(findModule(saved, "ModulePartVariants"), "selectedVariant") ?? value(mod, "baseVariant");
      const variants = nodesOf(mod, "VARIANT");
      const active = variants.find(v => value(v, "name") === current) ?? variants[0];
      for (const objects of active ? nodesOf(active, "GAMEOBJECTS") : []) {
        for (const [name, on] of objects.values) if (on.toLowerCase() === "false") hidden.add(name);
      }
    }
    if (kind === "ModuleJettison") {
      const bottom = value(mod, "bottomNodeName") ?? "bottom";
      const hideOverride = value(findModule(saved, "ModuleJettison"), "shroudHideOverride")?.toLowerCase() === "true";
      if (hideOverride || !attachedNodes.has(bottom)) {
        for (const raw of valuesOf(mod, "jettisonName")) {
          for (const name of raw.split(",").map(s => s.trim()).filter(Boolean)) hidden.add(name);
        }
      }
    }
  }
  return hidden;
}

type MuTransform = { position: Vec3; rotation: Quat; scale: Vec3 };

function applyAnimations(root: MuNode, states: Map<string, "first" | "last">): Map<MuNode, MuTransform> {
  const overrides = new Map<MuNode, MuTransform>();
  if (!states.size) return overrides;
  const findPath = (base: MuNode, rel: string) => {
    if (!rel) return base;
    let cur: MuNode | undefined = base;
    for (const seg of rel.split("/")) {
      cur = cur.children.find(c => c.name === seg);
      if (!cur) return null;
    }
    return cur;
  };
  const axis: Record<string, number> = { x: 0, y: 1, z: 2, w: 3 };
  const walk = (node: MuNode) => {
    for (const clip of node.clips) {
      const end = states.get(clip.name);
      if (!end) continue;
      for (const curve of clip.curves) {
        const target = findPath(node, curve.path);
        if (!target) continue;
        let xf = overrides.get(target);
        if (!xf) {
          xf = { position: [...target.position], rotation: [...target.rotation], scale: [...target.scale] };
          overrides.set(target, xf);
        }
        const [prop, comp] = curve.prop.split(".");
        const i = axis[comp];
        const v = curve[end];
        if (prop === "m_LocalPosition") xf.position[i] = v;
        else if (prop === "m_LocalRotation") xf.rotation[i] = v;
        else if (prop === "m_LocalScale") xf.scale[i] = v;
      }
    }
    node.children.forEach(walk);
  };
  walk(root);
  return overrides;
}

function fairingTriangles(mod: ConfigNode | undefined, partMatrix: Mat4, pivotY = 0): Triangle[] {
  const sections = mod ? nodesOf(mod, "XSECTION").map(x => [Number(value(x, "h")), Number(value(x, "r"))] as const) : [];
  if (sections.length < 2) return [];
  const segs = 28;
  const toWorld = (h: number, r: number, i: number): Vec3 => {
    const a = (i / segs) * Math.PI * 2;
    const [x, y, z] = apply(partMatrix, [Math.cos(a) * r, h + pivotY, Math.sin(a) * r]);
    return [x, z, y];
  };
  const out: Triangle[] = [];
  for (let s = 0; s + 1 < sections.length; s++) {
    const [h0, r0] = sections[s];
    const [h1, r1] = sections[s + 1];
    const ring0 = Array.from({ length: segs }, (_, i) => toWorld(h0, r0, i));
    const ring1 = Array.from({ length: segs }, (_, i) => toWorld(h1, r1, i));
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      if (r0 > 1e-4) out.push([ring0[i], ring0[j], ring1[j]]);
      if (r1 > 1e-4) out.push([ring0[i], ring1[j], ring1[i]]);
    }
  }
  return out;
}

function resolveFallbackMu(gameData: string, dir: string, meshName: string | undefined) {
  const direct = join(/*turbopackIgnore: true*/ gameData, dir, meshName ?? "model.mu");
  if (existsSync(/*turbopackIgnore: true*/ direct)) return direct;
  const folder = join(/*turbopackIgnore: true*/ gameData, dir);
  const first = existsSync(/*turbopackIgnore: true*/ folder) ? readdirSync(/*turbopackIgnore: true*/ folder).find(f => f.endsWith(".mu")) : null;
  return first ? join(/*turbopackIgnore: true*/ folder, first) : direct;
}

function roundTo(n: number, decimals: number): number {
  const f = 10 ** decimals;
  const v = Math.round(n * f) / f;
  return Object.is(v, -0) ? 0 : v;
}

function cleanVec(vec: number[], decimals = 4): number[] {
  return vec.map(v => (Number.isFinite(v) && Math.abs(v) >= 1e-6 ? roundTo(v, decimals) : 0));
}

function evalAtmCurve(curveNode: ConfigNode | undefined, pressure: number): number {
  if (!curveNode) return 0;
  const pts: [number, number][] = [];
  for (const raw of valuesOf(curveNode, "key")) {
    const nums = raw.trim().split(/\s+/).map(Number);
    if (nums.length >= 2 && Number.isFinite(nums[0]) && Number.isFinite(nums[1])) {
      pts.push([nums[0], nums[1]]);
    }
  }
  if (!pts.length) return 0;
  pts.sort((a, b) => a[0] - b[0]);
  if (pressure <= pts[0][0]) return pts[0][1];
  if (pressure >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [p0, v0] = pts[i];
    const [p1, v1] = pts[i + 1];
    if (pressure >= p0 && pressure <= p1) {
      const t = p1 === p0 ? 0 : (pressure - p0) / (p1 - p0);
      return v0 + (v1 - v0) * t;
    }
  }
  return pts[0][1];
}

function parseActiveEngine(cfgMods: ConfigNode[], savedMods: ConfigNode[], tweak: number): CraftEngineData | null {
  const engMods = cfgMods.filter(m => /ModuleEngines/.test(value(m, "name") ?? ""));
  if (!engMods.length) return null;

  const multi = findModule(cfgMods, "MultiModeEngine");
  let chosen = engMods[0];
  if (multi) {
    const runningPrimary = value(findModule(savedMods, "MultiModeEngine"), "runningPrimary")?.toLowerCase() !== "false";
    const targetId = value(multi, runningPrimary ? "primaryEngineID" : "secondaryEngineID");
    if (targetId) chosen = engMods.find(m => value(m, "engineID") === targetId) ?? engMods[0];
  }

  const chosenId = value(chosen, "engineID");
  const savedEng =
    savedMods.find(m => /ModuleEngines/.test(value(m, "name") ?? "") && (!chosenId || value(m, "engineID") === chosenId)) ??
    savedMods.find(m => /ModuleEngines/.test(value(m, "name") ?? ""));

  const thrustPctRaw = Number(value(savedEng, "thrustPercentage") ?? 100);
  const thrustPercentage = Number.isFinite(thrustPctRaw) ? roundTo(Math.max(0, Math.min(100, thrustPctRaw)), 1) : 100;
  const maxThrustBase = Number(value(chosen, "maxThrust") ?? 0);
  const minThrustBase = Number(value(chosen, "minThrust") ?? 0);
  if (!Number.isFinite(maxThrustBase) || maxThrustBase <= 0) return null;

  const curve = nodesOf(chosen, "atmosphereCurve")[0];
  const ispVac = roundTo(evalAtmCurve(curve, 0), 1);
  const ispSl = roundTo(evalAtmCurve(curve, 1), 1);
  const maxThrust = roundTo(maxThrustBase * (thrustPercentage / 100) * tweak * tweak, 2);
  const minThrust = Number.isFinite(minThrustBase) && minThrustBase > 0 ? roundTo(minThrustBase * tweak * tweak, 2) : 0;
  const throttleable = value(chosen, "throttleLocked")?.toLowerCase() !== "true";

  const gimbalMod = findModule(cfgMods, "ModuleGimbal");
  const savedGimbal = findModule(savedMods, "ModuleGimbal");
  let gimbalRange: number | undefined;
  let gimbalLocked: boolean | undefined;
  if (gimbalMod) {
    const rawRange = Number(value(gimbalMod, "gimbalRange") ?? value(gimbalMod, "gimbalRangeXP") ?? 0);
    const locked = value(savedGimbal, "gimbalLock")?.toLowerCase() === "true";
    const limRaw = Number(value(savedGimbal, "gimbalLimiter") ?? 100);
    const lim = Number.isFinite(limRaw) ? Math.max(0, Math.min(100, limRaw)) / 100 : 1;
    gimbalLocked = locked;
    if (Number.isFinite(rawRange) && rawRange > 0) {
      gimbalRange = roundTo(locked ? 0 : rawRange * lim, 2);
    }
  }

  const propellants = nodesOf(chosen, "PROPELLANT")
    .map(p => ({
      name: value(p, "name") ?? "",
      ratio: Number(value(p, "ratio") ?? 1),
    }))
    .filter(p => p.name && Number.isFinite(p.ratio) && p.ratio > 0);

  return {
    maxThrust,
    minThrust,
    thrustPercentage,
    ispSl,
    ispVac,
    throttleable,
    ...(gimbalRange !== undefined ? { gimbalRange } : {}),
    ...(gimbalLocked !== undefined ? { gimbalLocked } : {}),
    propellants,
  };
}

function summarizeCraftAnalysis(
  craft: ConfigNode,
  cache: ConfigCacheData | null,
): { stats: CraftStats; parts: CraftPartEntry[] } {
  const craftName = value(craft, "ship") || "Untitled Craft";
  const craftPersistentId = value(craft, "persistentId");
  const kspVersion = value(craft, "version");
  const editorType = value(craft, "type");
  const rawDesc = value(craft, "description")?.replace(/¨/g, "\n").trim();
  const missionFlag = value(craft, "missionFlag");
  const vesselType = value(craft, "vesselType");

  const configs = cache?.parts ?? null;
  const resDefs = cache?.resources ?? DEFAULT_RESOURCE_MAP;
  const getResDef = (name: string): ResourceDef => resDefs.get(name) ?? { density: 0, unitCost: 0 };

  const craftParts = nodesOf(craft, "PART");
  const parts: CraftPartEntry[] = [];
  const uniquePartIds = new Set<string>();

  let flightParts = 0;
  let launchClamps = 0;
  let struts = 0;
  let hasMass = false;
  let dryMassTotal = 0;
  let wetMassTotal = 0;
  let propMassTotal = 0;
  let maxPropMassTotal = 0;
  let ablatorMassTotal = 0;

  const bulkheadSet = new Set<string>();
  const resourceTotals = new Map<string, { name: string; amount: number; maxAmount: number; density: number; mass: number; maxMass: number }>();

  let crewCapacity = 0;
  let minimumCrew = 0;
  let commandPods = 0;
  let probeCores = 0;
  let sasLevel = -1;
  let rwPitch = 0;
  let rwYaw = 0;
  let rwRoll = 0;
  let rcsThrusterCount = 0;
  let rcsThrust = 0;
  const rcsPropSet = new Set<string>();
  let controlSurfaces = 0;

  let solarPanels = 0;
  let solarPeakOutput = 0;
  let generatorOutput = 0;
  let antennaCount = 0;
  let antennaPower = 0;
  let relayAntennaCount = 0;
  let directAntennaCount = 0;
  let internalAntennaCount = 0;

  let minMaxTemp = Infinity;
  let minMaxTempPart: string | undefined;
  let maxHeatShieldTemp = 0;
  let minCrashTolerance = Infinity;
  let minCrashTolerancePart: string | undefined;
  let parachutes = 0;
  let landingLegs = 0;
  let dockingPorts = 0;
  let fairings = 0;
  let decouplers = 0;
  let scienceExperiments = 0;
  let autostrutParts = 0;
  let rigidParts = 0;

  let engineCount = 0;
  let throttleableEngines = 0;
  let maxGimbalRange = 0;
  let totalThrustVac = 0;
  const engineNameCounts = new Map<string, number>();

  const actionGroupMap = new Map<string, Map<string, { part: string; module: string; action: string; count: number }>>();

  for (const cp of craftParts) {
    const uid = value(cp, "part");
    if (!uid) continue;
    const persistentId = value(cp, "persistentId");
    const partId = uid.replace(/_\d+$/, "");
    const entry = configs?.get(partId);
    const cfg = entry?.part;

    const cfgMods = cfg ? nodesOf(cfg, "MODULE") : [];
    const savedMods = nodesOf(cp, "MODULE");

    const isClamp = hasModule(cfgMods, /LaunchClamp/i) || hasModule(savedMods, /LaunchClamp/i);
    const isStrut = hasModule(cfgMods, /CModuleStrut|CompoundPart/i) || hasModule(savedMods, /CModuleStrut|CompoundPart/i) || /strutConnector/i.test(partId);

    const title = value(cfg, "title") || partId;
    const rawCategory = value(cfg, "category") || "Other";
    const category = CATEGORY_LABELS[rawCategory] ?? (rawCategory === "none" ? "Other" : rawCategory);
    const manufacturer = value(cfg, "manufacturer");
    const mod = entry?.mod;

    const pos = cleanVec(numbers<Vec3>(value(cp, "pos"), [0, 0, 0]), 4);
    const rot = cleanVec(numbers<Quat>(value(cp, "rot"), [0, 0, 0, 1]), 4);

    const scale = roundTo(tweakScaleOf(savedMods), 3);

    const variant =
      value(findModule(savedMods, "ModulePartVariants"), "selectedVariant") ??
      value(findModule(savedMods, "ModuleB9PartSwitch"), "currentSubtype");

    const autostrut = (value(cp, "autostrutMode") ?? "Off").toLowerCase() !== "off";
    const rigid = (value(cp, "rigidAttachment") ?? "False").toLowerCase() === "true";

    const rawBulkhead = value(cfg, "bulkheadProfiles");
    if (rawBulkhead && !isClamp && !isStrut) {
      for (const b of rawBulkhead.split(",").map(s => s.trim()).filter(Boolean)) {
        if (b !== "srf") bulkheadSet.add(b);
      }
    }

    const partResources: CraftPartResource[] = [];
    let partResMass = 0;
    let partPropMass = 0;
    let partMaxPropMass = 0;
    let partAblatorMass = 0;
    let hasPropellantResource = false;

    for (const r of nodesOf(cp, "RESOURCE")) {
      const rn = value(r, "name");
      if (!rn || rn === "RefundingForKSP111x" || rn === "StealBackMyFunds" || rn === "IntakeAir") continue;
      const amt = Math.max(0, Number(value(r, "amount") ?? 0));
      const maxAmt = Math.max(amt, Number(value(r, "maxAmount") ?? amt));
      if (!Number.isFinite(amt) || !Number.isFinite(maxAmt)) continue;
      partResources.push({ name: rn, amount: roundTo(amt, 2), maxAmount: roundTo(maxAmt, 2) });

      if (!isClamp && !isStrut) {
        const def = getResDef(rn);
        const m = amt * def.density;
        const mm = maxAmt * def.density;
        partResMass += m;
        if (rn === "Ablator") {
          partAblatorMass += m;
        } else if (!NON_PROPELLANT_RESOURCES.has(rn) && def.density > 0) {
          hasPropellantResource = true;
          partPropMass += m;
          partMaxPropMass += mm;
        }
        const existing = resourceTotals.get(rn);
        if (existing) {
          existing.amount += amt;
          existing.maxAmount += maxAmt;
          existing.mass += m;
          existing.maxMass += mm;
        } else {
          resourceTotals.set(rn, { name: rn, amount: amt, maxAmount: maxAmt, density: def.density, mass: m, maxMass: mm });
        }
      }
    }

    const cfgMass = Number(value(cfg, "mass") ?? 0);
    const modMass = Number(value(cp, "modMass") ?? 0);
    const partDryMass = cfg ? Math.max(0, (Number.isFinite(cfgMass) ? cfgMass : 0) + (Number.isFinite(modMass) ? modMass : 0)) : 0;
    const partWetMass = partDryMass + partResMass;

    const maxTempRaw = Number(value(cfg, "maxTemp") ?? 0);
    const maxTemp = Number.isFinite(maxTempRaw) && maxTempRaw > 0 ? Math.round(maxTempRaw) : undefined;
    const crashRaw = Number(value(cfg, "crashTolerance") ?? 0);
    const crashTolerance = Number.isFinite(crashRaw) && crashRaw > 0 ? roundTo(crashRaw, 1) : undefined;

    const decMod = findModule(cfgMods, /^Module(Anchored)?Decouple/i);
    const isHeatShield = Boolean(findModule(cfgMods, "ModuleAblator"));
    const isDecoupler = Boolean(decMod && !isHeatShield);
    const isFairing = hasModule(cfgMods, /ProceduralFairing/i);
    const isParachute = hasModule(cfgMods, /Parachute|RealChute/i);
    const isLandingLeg = hasModule(cfgMods, /ModuleWheelDeployment|LandingLeg/i) || /Leg/i.test(partId);
    const isDocking = Boolean(findModule(cfgMods, "ModuleDockingNode"));
    const isControlSurface = hasModule(cfgMods, /ControlSurface|FARControllableSurface/i);
    const isScience = Boolean(findModule(cfgMods, "ModuleScienceExperiment"));

    const engine = cfg && !isClamp && !isStrut ? parseActiveEngine(cfgMods, savedMods, scale) : null;

    // Action groups from craftPart MODULE->ACTIONS
    for (const m of savedMods) {
      const modName = value(m, "name") ?? "Module";
      const actNode = nodesOf(m, "ACTIONS")[0];
      if (!actNode) continue;
      for (const act of actNode.nodes) {
        const rawGroup = value(act, "actionGroup");
        if (!rawGroup || rawGroup === "None") continue;
        for (const group of rawGroup.split(",").map(s => s.trim()).filter(g => g && g !== "None")) {
          let groupEntries = actionGroupMap.get(group);
          if (!groupEntries) {
            groupEntries = new Map();
            actionGroupMap.set(group, groupEntries);
          }
          const key = `${title}|${modName}|${act.name}`;
          const prev = groupEntries.get(key);
          if (prev) prev.count++;
          else groupEntries.set(key, { part: title, module: modName, action: act.name, count: 1 });
        }
      }
    }

    const summaryBits: string[] = [];
    let isControlPart = isControlSurface;
    let isPowerCommsPart = false;
    let isThermalRecoveryPart = isHeatShield || isParachute || isLandingLeg || isDocking || isDecoupler || isFairing;

    if (engine) {
      summaryBits.push(`${formatNum(engine.maxThrust, engine.maxThrust >= 100 ? 0 : 1)} kN`);
      if (engine.ispVac > 0) summaryBits.push(`${Math.round(engine.ispSl)}/${Math.round(engine.ispVac)} s Isp`);
      if (engine.gimbalLocked) summaryBits.push("Gimbal locked");
      else if (engine.gimbalRange && engine.gimbalRange > 0) summaryBits.push(`±${roundTo(engine.gimbalRange, 1)}° gimbal`);
    }

    if (isClamp) {
      launchClamps++;
    } else if (isStrut) {
      struts++;
    } else {
      flightParts++;
      uniquePartIds.add(partId);
      if (autostrut) autostrutParts++;
      if (rigid) rigidParts++;

      if (partResMass > 0 || partMaxPropMass > 0) {
        hasMass = true;
        wetMassTotal += partResMass;
        propMassTotal += partPropMass;
        maxPropMassTotal += partMaxPropMass;
        ablatorMassTotal += partAblatorMass;
      }

      if (cfg) {
        hasMass = true;
        dryMassTotal += partDryMass;
        wetMassTotal += partDryMass;

        if (maxTemp && maxTemp < minMaxTemp) {
          minMaxTemp = maxTemp;
          minMaxTempPart = title;
        }
        if (isHeatShield && maxTemp && maxTemp > maxHeatShieldTemp) {
          maxHeatShieldTemp = maxTemp;
        }
        if (crashTolerance && crashTolerance < minCrashTolerance) {
          minCrashTolerance = crashTolerance;
          minCrashTolerancePart = title;
        }

        const partCrew = Number(value(cfg, "CrewCapacity") ?? 0);
        if (partCrew > 0) {
          crewCapacity += partCrew;
          summaryBits.push(`Crew ${partCrew}`);
        }

        const cmdMod = findModule(cfgMods, "ModuleCommand");
        if (cmdMod) {
          isControlPart = true;
          const minC = Number(value(cmdMod, "minimumCrew") ?? 0);
          if (minC > 0 || partCrew > 0) {
            commandPods++;
            minimumCrew = Math.max(minimumCrew, minC);
          } else {
            probeCores++;
          }
        }

        const sasMod = findModule(cfgMods, "ModuleSAS");
        if (sasMod) {
          isControlPart = true;
          const lvl = Number(value(sasMod, "SASServiceLevel") ?? 0);
          if (Number.isFinite(lvl) && lvl > sasLevel) sasLevel = lvl;
          summaryBits.push(`SAS Lv ${lvl}`);
        }

        const rwMod = findModule(cfgMods, "ModuleReactionWheel");
        if (rwMod) {
          isControlPart = true;
          const pt = Number(value(rwMod, "PitchTorque") ?? 0);
          const yt = Number(value(rwMod, "YawTorque") ?? 0);
          const rt = Number(value(rwMod, "RollTorque") ?? 0);
          rwPitch += pt;
          rwYaw += yt;
          rwRoll += rt;
          if (pt > 0 || yt > 0 || rt > 0) summaryBits.push(`${formatNum(pt, 1)}/${formatNum(yt, 1)}/${formatNum(rt, 1)} kN·m`);
        }

        const rcsMod = findModule(cfgMods, /^ModuleRCS/i);
        if (rcsMod) {
          isControlPart = true;
          const tp = Number(value(rcsMod, "thrusterPower") ?? 0);
          const rcsRes = value(rcsMod, "resourceName") ?? value(nodesOf(rcsMod, "PROPELLANT")[0], "name") ?? "MonoPropellant";
          rcsThrusterCount++;
          if (Number.isFinite(tp) && tp > 0) {
            rcsThrust += tp;
            summaryBits.push(`${formatNum(tp, 1)} kN RCS (${rcsRes})`);
          }
          if (rcsRes) rcsPropSet.add(rcsRes);
        }

        if (isControlSurface) {
          controlSurfaces++;
          summaryBits.push("Control surface");
        }

        const solarMod = findModule(cfgMods, /SolarPanel/i);
        if (solarMod) {
          isPowerCommsPart = true;
          const rate = Number(value(solarMod, "chargeRate") ?? 0);
          solarPanels++;
          if (Number.isFinite(rate) && rate > 0) {
            solarPeakOutput += rate;
            summaryBits.push(`${formatNum(rate, 2)} EC/s`);
          }
        }

        for (const genMod of modulesNamed(cfgMods, "ModuleGenerator")) {
          const out = nodesOf(genMod, "OUTPUT_RESOURCE").find(o => value(o, "name") === "ElectricCharge");
          const rate = Number(value(out, "rate") ?? 0);
          if (Number.isFinite(rate) && rate > 0) {
            isPowerCommsPart = true;
            generatorOutput += rate;
            summaryBits.push(`${formatNum(rate, 2)} EC/s gen`);
          }
        }

        for (const antMod of modulesNamed(cfgMods, "ModuleDataTransmitter")) {
          const power = Number(value(antMod, "antennaPower") ?? 0);
          const type = (value(antMod, "antennaType") ?? "DIRECT").toUpperCase();
          if (Number.isFinite(power) && power > 0) {
            if (!cmdMod) isPowerCommsPart = true;
            antennaCount++;
            if (power > antennaPower) antennaPower = power;
            if (type === "RELAY") relayAntennaCount++;
            else if (type === "INTERNAL") internalAntennaCount++;
            else if (type === "DIRECT") directAntennaCount++;
            summaryBits.push(`${type === "RELAY" ? "Relay" : type === "INTERNAL" ? "Internal" : "Direct"} ${formatDistancePower(power)}`);
          }
        }

        if (isParachute) {
          parachutes++;
          summaryBits.push("Parachute");
        }
        if (isLandingLeg) {
          landingLegs++;
          summaryBits.push("Landing gear");
        }
        if (isDocking) {
          dockingPorts++;
          summaryBits.push("Docking port");
        }
        if (isFairing) {
          fairings++;
          summaryBits.push("Fairing");
        }
        if (isDecoupler) {
          decouplers++;
          const ej = Number(value(decMod, "ejectionForce") ?? 0);
          if (ej > 0) summaryBits.push(`Ejection ${Math.round(ej)} kN`);
        }
        if (isHeatShield) {
          const abl = partResources.find(r => r.name === "Ablator");
          if (abl) summaryBits.push(`${formatNum(abl.amount, 0)}/${formatNum(abl.maxAmount, 0)} Ablator`);
        }
        if (isScience) scienceExperiments++;

        if (engine) {
          engineCount++;
          totalThrustVac += engine.maxThrust;
          if (engine.throttleable) throttleableEngines++;
          if (engine.gimbalRange && engine.gimbalRange > maxGimbalRange) maxGimbalRange = engine.gimbalRange;
          engineNameCounts.set(title, (engineNameCounts.get(title) ?? 0) + 1);
        }
      }
    }

    const hasEcOnly = !hasPropellantResource && !isHeatShield && partResources.some(r => r.name === "ElectricCharge");
    if (hasEcOnly && !isControlPart) isPowerCommsPart = true;

    let subsystem: PartSubsystem = "structure";
    if (engine) subsystem = "engine";
    else if (hasPropellantResource) subsystem = "tank";
    else if (isControlPart) subsystem = "control";
    else if (isPowerCommsPart) subsystem = "power_comms";
    else if (isThermalRecoveryPart) subsystem = "thermal_recovery";

    if (!summaryBits.length && partResources.length) {
      summaryBits.push(
        partResources
          .slice(0, 3)
          .map(r => `${formatNum(r.amount, 0)}/${formatNum(r.maxAmount, 0)} ${r.name}`)
          .join(" · "),
      );
    }

    parts.push({
      uid,
      ...(persistentId ? { persistentId } : {}),
      partId,
      title,
      category,
      ...(manufacturer ? { manufacturer } : {}),
      ...(mod ? { mod } : {}),
      pos,
      rot,
      ...(isClamp ? { isClamp: true } : {}),
      ...(isStrut ? { isStrut: true } : {}),
      subsystem,
      dryMass: roundTo(partDryMass, 4),
      wetMass: roundTo(partWetMass, 4),
      ...(maxTemp !== undefined ? { maxTemp } : {}),
      ...(crashTolerance !== undefined ? { crashTolerance } : {}),
      ...(rawBulkhead ? { bulkhead: rawBulkhead } : {}),
      ...(variant ? { variant } : {}),
      ...(scale !== 1 ? { scale } : {}),
      ...(autostrut ? { autostrut: true } : {}),
      ...(rigid ? { rigid: true } : {}),
      ...(partResources.length ? { resources: partResources } : {}),
      ...(engine ? { engine } : {}),
      ...(summaryBits.length ? { summary: summaryBits.slice(0, 4).join(" · ") } : {}),
    });
  }

  // Raw dimensions from craft `size = X,Y,Z`
  const size = (value(craft, "size") ?? "").split(",").map(Number);
  const width = Number.isFinite(size[0]) && size[0] > 0 ? roundTo(size[0], 2) : undefined;
  const height = Number.isFinite(size[1]) && size[1] > 0 ? roundTo(size[1], 2) : undefined;
  const length = Number.isFinite(size[2]) && size[2] > 0 ? roundTo(size[2], 2) : undefined;
  const diameter = width && length ? roundTo(Math.max(width, length), 2) : width ?? length;

  const ecRes = resourceTotals.get("ElectricCharge");
  const ablRes = resourceTotals.get("Ablator");
  const resources: CraftResourceSummary[] = [...resourceTotals.values()]
    .map(r => ({
      name: r.name,
      amount: roundTo(r.amount, 2),
      maxAmount: roundTo(r.maxAmount, 2),
      density: r.density,
      mass: roundTo(r.mass, 3),
      maxMass: roundTo(r.maxMass, 3),
    }))
    .sort((a, b) => b.maxMass - a.maxMass || b.maxAmount - a.maxAmount);

  const groupOrderIndex = (g: string) => ACTION_GROUP_INDEX.get(g) ?? 99;
  const actionGroups: CraftActionGroup[] = [...actionGroupMap.entries()]
    .sort((a, b) => groupOrderIndex(a[0]) - groupOrderIndex(b[0]) || a[0].localeCompare(b[0]))
    .map(([group, map]) => ({
      group,
      bindings: [...map.values()].sort((a, b) => a.part.localeCompare(b.part)),
    }));

  const rootPart = parts[0];
  const engineSummary = engineNameCounts.size
    ? [...engineNameCounts.entries()].map(([name, cnt]) => `${cnt}× ${name}`).join(" + ")
    : undefined;

  const stats: CraftStats = {
    craftName,
    ...(craftPersistentId ? { craftPersistentId } : {}),
    ...(kspVersion ? { kspVersion } : {}),
    ...(editorType ? { editorType } : {}),
    ...(rawDesc ? { description: rawDesc } : {}),
    ...(missionFlag ? { missionFlag } : {}),
    ...(vesselType ? { vesselType } : {}),
    ...(rootPart
      ? {
          rootPart: rootPart.partId,
          rootPartTitle: rootPart.title,
          ...(rootPart.persistentId ? { rootPersistentId: rootPart.persistentId } : {}),
          ...(rootPart.pos ? { rootPos: rootPart.pos } : {}),
        }
      : {}),
    hasConfigCache: Boolean(configs),

    parts: flightParts,
    totalParts: parts.length,
    uniqueParts: uniquePartIds.size,
    ...(launchClamps > 0 ? { launchClamps } : {}),
    ...(struts > 0 ? { struts } : {}),

    ...(height !== undefined ? { height } : {}),
    ...(diameter !== undefined ? { diameter } : {}),
    ...(width !== undefined ? { width } : {}),
    ...(length !== undefined ? { length } : {}),
    ...(bulkheadSet.size > 0 ? { bulkheadProfiles: [...bulkheadSet].sort() } : {}),

    ...(hasMass
      ? {
          wetMass: roundTo(wetMassTotal, 3),
          dryMass: roundTo(dryMassTotal, 3),
          propellantMass: roundTo(propMassTotal, 3),
          maxPropellantMass: roundTo(maxPropMassTotal, 3),
          ...(ablatorMassTotal > 0 ? { ablatorMass: roundTo(ablatorMassTotal, 3) } : {}),
        }
      : {}),

    ...(totalThrustVac > 0 ? { liftoffThrustVac: roundTo(totalThrustVac, 1) } : {}),
    ...(engineCount > 0 ? { engineCount } : {}),
    ...(maxGimbalRange > 0 ? { maxGimbalRange: roundTo(maxGimbalRange, 1) } : {}),
    ...(throttleableEngines > 0 ? { throttleableEngines } : {}),
    ...(engineSummary ? { engineSummary } : {}),

    ...(configs ? { crewCapacity, minimumCrew, commandPods, probeCores } : {}),
    ...(sasLevel >= 0 ? { sasLevel } : {}),
    ...(rwPitch > 0 || rwYaw > 0 || rwRoll > 0
      ? {
          reactionWheelPitch: roundTo(rwPitch, 2),
          reactionWheelYaw: roundTo(rwYaw, 2),
          reactionWheelRoll: roundTo(rwRoll, 2),
        }
      : {}),
    ...(rcsThrusterCount > 0 ? { rcsThrusterCount, rcsThrust: roundTo(rcsThrust, 2) } : {}),
    ...(rcsPropSet.size > 0 ? { rcsPropellants: [...rcsPropSet] } : {}),
    ...(controlSurfaces > 0 ? { controlSurfaces } : {}),

    ...(ecRes ? { electricCharge: roundTo(ecRes.amount, 1), electricChargeMax: roundTo(ecRes.maxAmount, 1) } : {}),
    ...(solarPanels > 0 ? { solarPanels, solarPeakOutput: roundTo(solarPeakOutput, 2) } : {}),
    ...(generatorOutput > 0 ? { generatorOutput: roundTo(generatorOutput, 2) } : {}),
    ...(antennaCount > 0
      ? {
          antennaCount,
          antennaPower: Math.round(antennaPower),
          relayAntennaCount,
          directAntennaCount,
          internalAntennaCount,
        }
      : {}),

    ...(Number.isFinite(minMaxTemp) ? { minMaxTemp, ...(minMaxTempPart ? { minMaxTempPart } : {}) } : {}),
    ...(maxHeatShieldTemp > 0 ? { maxHeatShieldTemp } : {}),
    ...(ablRes ? { ablatorAmount: roundTo(ablRes.amount, 1), ablatorMax: roundTo(ablRes.maxAmount, 1) } : {}),
    ...(Number.isFinite(minCrashTolerance) ? { minCrashTolerance, ...(minCrashTolerancePart ? { minCrashTolerancePart } : {}) } : {}),
    ...(parachutes > 0 ? { parachutes } : {}),
    ...(landingLegs > 0 ? { landingLegs } : {}),
    ...(dockingPorts > 0 ? { dockingPorts } : {}),
    ...(fairings > 0 ? { fairings } : {}),
    ...(decouplers > 0 ? { decouplers } : {}),
    ...(scienceExperiments > 0 ? { scienceExperiments } : {}),
    ...(autostrutParts > 0 ? { autostrutParts } : {}),
    ...(rigidParts > 0 ? { rigidParts } : {}),

    ...(resources.length > 0 ? { resources } : {}),
    ...(actionGroups.length > 0 ? { actionGroups } : {}),
  };

  return { stats, parts };
}

// ---------- Anatomy-style isometric SVG renderer (from Signal build.mjs) ----------

const AZIMUTH = (45 * Math.PI) / 180;
const ELEVATION = (30 * Math.PI) / 180;
const TARGET_SPAN = 460;
const CREASE_SOFT = Math.cos((35 * Math.PI) / 180);
const CREASE_SHARP = Math.cos((58 * Math.PI) / 180);

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normal = ([a, b, c]: Triangle): Vec3 | null => {
  const u = sub(b, a), v = sub(c, a);
  const n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(n[0], n[1], n[2]);
  return l ? [n[0] / l, n[1] / l, n[2] / l] : null;
};

const SVG_STYLE_LIGHT = `
path{fill-rule:evenodd}
.l{fill:none;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.p,.t1{fill:#fbfbfa}.t2{fill:#d9d9d6}.t3{fill:#e4e4e1}.t4{fill:#ecece9}.t5{fill:#f4f4f1}
.sil{stroke:#18181b;stroke-width:.95}.hi{stroke:#3f3f46;stroke-width:.65}.mid{stroke:#8a8a8f;stroke-width:.5}.lo{stroke:#bcbcc0;stroke-width:.4}`;

const SVG_STYLE = `
path{fill-rule:evenodd}
.l{fill:none;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.p{fill:#131313}.t1{fill:#242424}.t2{fill:#101010}.t3{fill:#141414}.t4{fill:#191919}.t5{fill:#1f1f1f}
.sil{stroke:#d4d4d4;stroke-width:.85}.hi{stroke:#b8b8b8;stroke-width:.65}.mid{stroke:#6a6a6a;stroke-width:.55}.lo{stroke:#3e3e3e;stroke-width:.45}
@media (prefers-color-scheme:light){
.p,.t1{fill:#fbfbfa}.t2{fill:#d9d9d6}.t3{fill:#e4e4e1}.t4{fill:#ecece9}.t5{fill:#f4f4f1}
.sil{stroke:#26262a;stroke-width:.85}.hi{stroke:#3f3f46;stroke-width:.65}.mid{stroke:#8a8a8f;stroke-width:.55}.lo{stroke:#b4b4b8;stroke-width:.45}
}`;

type Pt2 = [number, number];

function chainSegments(segments: [Pt2, Pt2][]): Pt2[][] {
  const key = ([x, y]: Pt2) => `${Math.round(x * 2)},${Math.round(y * 2)}`;
  const adj = new Map<string, { i: number; end: 0 | 1 }[]>();
  segments.forEach(([a, b], i) => {
    const ka = key(a), kb = key(b);
    if (!adj.has(ka)) adj.set(ka, []);
    if (!adj.has(kb)) adj.set(kb, []);
    adj.get(ka)!.push({ i, end: 0 });
    adj.get(kb)!.push({ i, end: 1 });
  });
  const used = new Uint8Array(segments.length);
  const extend = (out: Pt2[], startTip: Pt2) => {
    let tip = startTip;
    for (;;) {
      const hit = adj.get(key(tip))?.find(e => !used[e.i]);
      if (!hit) return;
      used[hit.i] = 1;
      tip = segments[hit.i][hit.end === 0 ? 1 : 0];
      out.push(tip);
    }
  };
  const polys: Pt2[][] = [];
  for (let i = 0; i < segments.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const tail: Pt2[] = [segments[i][0], segments[i][1]];
    const head: Pt2[] = [];
    extend(tail, tail[1]);
    extend(head, tail[0]);
    polys.push(head.length ? [...head.reverse(), ...tail] : tail);
  }
  return polys;
}

function polylineLength(poly: Pt2[]) {
  let s = 0;
  for (let i = 1; i < poly.length; i++) s += Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]);
  return s;
}

function trace(W: number, H: number, inside: (i: number) => boolean): Pt2[][] {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && inside(y * W + x);
  const next = new Map<number, Pt2[]>();
  const add = (ax: number, ay: number, bx: number, by: number) => {
    const k = ay * (W + 1) + ax;
    if (!next.has(k)) next.set(k, []);
    next.get(k)!.push([bx, by]);
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!at(x, y)) continue;
      if (!at(x, y - 1)) add(x, y, x + 1, y);
      if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!at(x - 1, y)) add(x, y + 1, x, y);
    }
  }
  const loops: Pt2[][] = [];
  for (const [start, outs] of next) {
    while (outs.length) {
      const loop: Pt2[] = [[start % (W + 1), Math.floor(start / (W + 1))]];
      let [x, y] = outs.pop()!;
      while (y * (W + 1) + x !== start) {
        loop.push([x, y]);
        const bucket = next.get(y * (W + 1) + x);
        if (!bucket?.length) break;
        [x, y] = bucket.pop()!;
      }
      loops.push(loop);
    }
  }
  return loops;
}

function dpCore(pts: Pt2[], tol: number): Pt2[] {
  const a = pts[0], b = pts[pts.length - 1];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let worst = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / len;
    if (d > worst) {
      worst = d;
      at = i;
    }
  }
  return worst <= tol ? [a] : [...dpCore(pts.slice(0, at + 1), tol), ...dpCore(pts.slice(at), tol)];
}

const simplifyOpen = (pts: Pt2[], tol: number) => (pts.length < 3 ? pts : [...dpCore(pts, tol), pts[pts.length - 1]]);

function simplifyLoop(loop: Pt2[], tol: number): Pt2[] {
  if (loop.length < 4) return loop;
  let far = 0, bestDist = -1;
  for (let i = 0; i < loop.length; i++) {
    const d = Math.hypot(loop[i][0] - loop[0][0], loop[i][1] - loop[0][1]);
    if (d > bestDist) {
      bestDist = d;
      far = i;
    }
  }
  return [...dpCore(loop.slice(0, far + 1), tol), ...dpCore([...loop.slice(far), loop[0]], tol)];
}

function renderSchematicSvg(
  triangles: Triangle[],
  { ss = 2, azimuth = AZIMUTH, elevation = ELEVATION, light = false, span = TARGET_SPAN, tol = 0.55 } = {},
): string {
  const cA = Math.cos(azimuth), sA = Math.sin(azimuth), cE = Math.cos(elevation), sE = Math.sin(elevation);
  const viewVec: Vec3 = [-sA * cE, -cA * cE, sE];
  const rightVec: Vec3 = [cA, -sA, 0];
  const proj = ([x, y, z]: Vec3): Vec3 => {
    const w = x * sA + y * cA;
    return [x * cA - y * sA, -(z * cE + w * sE), w * cE - z * sE];
  };
  const shadeOf = (n: Vec3): number => {
    const o: Vec3 = dot(n, viewVec) < 0 ? [-n[0], -n[1], -n[2]] : n;
    if (o[2] > 0.62) return 1;
    return 2 + Math.max(0, Math.min(3, Math.floor(((1 - dot(o, rightVec)) / 2) * 4)));
  };

  const tris: { world: Triangle; n: Vec3; p: [Vec3, Vec3, Vec3]; s: [Vec3, Vec3, Vec3] }[] = [];
  for (const t of triangles) {
    const n = normal(t);
    if (n) {
      const p = [proj(t[0]), proj(t[1]), proj(t[2])] as [Vec3, Vec3, Vec3];
      tris.push({ world: t, n, p, s: p });
    }
  }

  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const { p } of tris) {
    for (const [x, y] of p) {
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
  }

  const pxPerM = span / Math.max(x1 - x0, y1 - y0, 1e-3);
  const k = pxPerM * ss;
  const W = Math.ceil((x1 - x0) * k) + 4;
  const H = Math.ceil((y1 - y0) * k) + 4;
  const toPx = ([x, y, d]: Vec3): Vec3 => [(x - x0) * k + 2, (y - y0) * k + 2, d];

  const depth = new Float64Array(W * H).fill(Infinity);
  const owner = new Int32Array(W * H).fill(-1);
  tris.forEach((tri, id) => {
    tri.s = [toPx(tri.p[0]), toPx(tri.p[1]), toPx(tri.p[2])];
    const [[ax, ay, ad], [bx, by, bd], [cx, cy, cd]] = tri.s;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-9) return;
    const minY = Math.max(0, Math.floor(Math.min(ay, by, cy)));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
    const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
    for (let y = minY; y <= maxY; y++) {
      const py = y + 0.5;
      const cyPy = cy - py;
      const byPy = by - py;
      const ayPy = ay - py;
      const row = y * W;
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const w0 = ((bx - px) * cyPy - byPy * (cx - px)) / area;
        const w1 = ((cx - px) * ayPy - cyPy * (ax - px)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const d = w0 * ad + w1 * bd + w2 * cd;
        const idx = row + x;
        if (d < depth[idx]) {
          depth[idx] = d;
          owner[idx] = id;
        }
      }
    }
  });

  let vote = 0;
  for (let i = 0; i < owner.length; i++) if (owner[i] >= 0) vote += Math.sign(dot(tris[owner[i]].n, viewVec));
  const frontSign = Math.sign(vote || 1);
  const front = (tri: (typeof tris)[number]) => dot(tri.n, viewVec) * frontSign > 0;

  const tone = new Uint8Array(W * H);
  for (let i = 0; i < owner.length; i++) if (owner[i] >= 0) tone[i] = shadeOf(tris[owner[i]].n);
  const toSvg = ([x, y]: Pt2) => `${(((x - 2) / k + x0) * pxPerM).toFixed(1)} ${(((y - 2) / k + y0) * pxPerM).toFixed(1)}`;
  const fillPath = (inside: (i: number) => boolean, tol = 0.85) =>
    trace(W, H, inside)
      .map(loop => "M" + simplifyLoop(loop, tol).map(toSvg).join("L") + "Z")
      .join("");

  const silhouette = fillPath(i => tone[i] > 0, 0.7);
  const fills = [`<path class="p" d="${silhouette}"/>`];
  for (let t = 1; t <= 5; t++) {
    const d = fillPath(i => tone[i] === t, 0.85);
    if (d) fills.push(`<path class="t${t}" d="${d}"/>`);
  }

  const weld = new Map<string, number>();
  const vid = (v: Vec3) => {
    const key = `${Math.round(v[0] * 1000)},${Math.round(v[1] * 1000)},${Math.round(v[2] * 1000)}`;
    const found = weld.get(key);
    if (found !== undefined) return found;
    const nextId = weld.size;
    weld.set(key, nextId);
    return nextId;
  };
  const edges = new Map<number, { s: [Vec3, Vec3]; tris: number[] }>();
  tris.forEach((tri, id) => {
    const i0 = vid(tri.world[0]), i1 = vid(tri.world[1]), i2 = vid(tri.world[2]);
    const ids = [i0, i1, i2];
    for (let e = 0; e < 3; e++) {
      const a = ids[e], b = ids[(e + 1) % 3];
      if (a === b) continue;
      const key = a < b ? a * 0x4000000 + b : b * 0x4000000 + a;
      let entry = edges.get(key);
      if (!entry) {
        entry = { s: [tri.s[e], tri.s[(e + 1) % 3]], tris: [] };
        edges.set(key, entry);
      }
      entry.tris.push(id);
    }
  });

  const isOwnedNearby = (px: number, py: number, frontIds: number[]) => {
    const len = frontIds.length, f0 = frontIds[0], f1 = len === 2 ? frontIds[1] : -1;
    for (let yy = Math.max(0, py - 1), y1 = Math.min(H - 1, py + 1); yy <= y1; yy++) {
      for (let xx = Math.max(0, px - 1), x1 = Math.min(W - 1, px + 1); xx <= x1; xx++) {
        const o = owner[yy * W + xx];
        if (len === 1 ? o === f0 : len === 2 ? o === f0 || o === f1 : frontIds.includes(o)) return true;
      }
    }
    return false;
  };

  const thinEps = 0.35 / k;
  const segs: Record<"hi" | "mid" | "lo", [Pt2, Pt2][]> = { hi: [], mid: [], lo: [] };
  for (const { s, tris: ids } of edges.values()) {
    const frontIds = ids.filter(id => front(tris[id]));
    if (!frontIds.length) continue;
    const outline = frontIds.length < ids.length || ids.length === 1;
    let tier: "hi" | "mid" | "lo" | null = null;
    if (outline) {
      tier = "hi";
    } else {
      let minDot = 1;
      for (let i = 0; i < frontIds.length; i++) {
        for (let j = i + 1; j < frontIds.length; j++) {
          minDot = Math.min(minDot, dot(tris[frontIds[i]].n, tris[frontIds[j]].n));
        }
      }
      if (minDot < CREASE_SHARP) tier = "mid";
      else if (minDot < CREASE_SOFT) tier = "lo";
    }
    if (!tier) continue;

    const [[ax, ay, ad], [bx, by, bd]] = s;
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(len * 1.5));
    let run: Pt2 | null = null;
    let last: Pt2 | null = null;
    const flush = (end: Pt2 | null) => {
      if (run && end && Math.hypot(end[0] - run[0], end[1] - run[1]) >= 1.2) segs[tier].push([run, end]);
      run = null;
    };
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p: Pt2 = [ax + (bx - ax) * t, ay + (by - ay) * t];
      const px = Math.max(0, Math.min(W - 1, Math.floor(p[0])));
      const py = Math.max(0, Math.min(H - 1, Math.floor(p[1])));
      if (isOwnedNearby(px, py, frontIds) || ad + (bd - ad) * t <= depth[py * W + px] + thinEps) {
        run ??= p;
        last = p;
      } else {
        flush(last);
      }
    }
    flush(last);
  }

  const linesOf = (list: [Pt2, Pt2][], minPx = ss * 1.4) =>
    chainSegments(list)
      .filter(poly => polylineLength(poly) >= minPx)
      .map(poly => "M" + simplifyOpen(poly, tol).map(toSvg).join("L"))
      .join("");

  const pad = 18;
  const minX = x0 * pxPerM - pad;
  const minY = y0 * pxPerM - pad;
  const width = (x1 - x0) * pxPerM + pad * 2;
  const height = (y1 - y0) * pxPerM + pad * 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[minX, minY, width, height].map(v => v.toFixed(1)).join(" ")}">
<style>${light ? SVG_STYLE_LIGHT : SVG_STYLE}</style>
${fills.join("\n")}
<path class="l lo" d="${linesOf(segs.lo, ss * 2.4)}"/>
<path class="l mid" d="${linesOf(segs.mid, ss * 2.0)}"/>
<path class="l hi" d="${linesOf(segs.hi, ss * 1.4)}"/>
<path class="l sil" d="${silhouette}"/>
</svg>
`;
}

// ---------- Mesh packing for rotating WebGL preview ----------

function packMesh(triangles: Triangle[]): { mesh: PackedMesh; height: number; diameter: number } {
  const mn: Vec3 = [Infinity, Infinity, Infinity];
  const mx: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const tri of triangles) {
    for (const p of tri) {
      for (let k = 0; k < 3; k++) {
        if (p[k] < mn[k]) mn[k] = p[k];
        if (p[k] > mx[k]) mx[k] = p[k];
      }
    }
  }
  const center: Vec3 = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
  const halfSpan = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2], 1e-3) / 2;

  const packed = new Int16Array(triangles.length * 9);
  let offset = 0;
  const scale = 32767 / halfSpan;
  for (const tri of triangles) {
    for (const p of tri) {
      for (let k = 0; k < 3; k++) {
        packed[offset++] = Math.max(-32767, Math.min(32767, Math.round((p[k] - center[k]) * scale)));
      }
    }
  }

  return {
    mesh: {
      positionsB64: Buffer.from(packed.buffer, packed.byteOffset, packed.byteLength).toString("base64"),
      bounds: { center, halfSpan },
      triangleCount: triangles.length,
    },
    height: Number((mx[2] - mn[2]).toFixed(2)),
    diameter: Number(Math.max(mx[0] - mn[0], mx[1] - mn[1]).toFixed(2)),
  };
}

// ---------- Public entrypoints ----------

function parseAndAnalyzeCraft(craftText: string, kspDir: string) {
  const craft = parseConfig(craftText);
  const craftParts = nodesOf(craft, "PART");
  if (!craftParts.length) {
    throw new Error("This file does not look like a valid KSP .craft file (no PART blocks found).");
  }
  const gameData = join(kspDir, "GameData");
  const cache = loadConfigCache(gameData);
  const { stats, parts } = summarizeCraftAnalysis(craft, cache);
  return {
    craftParts,
    gameData,
    cache,
    craftName: stats.craftName ?? "Untitled Craft",
    stats,
    parts,
  };
}

export function analyzeCraft(craftText: string, kspDir = process.env.KSP_DIR ?? DEFAULT_KSP_DIR): CraftAnalysisResult {
  const { cache, craftName, stats, parts } = parseAndAnalyzeCraft(craftText, kspDir);
  return {
    craftName,
    stats,
    parts,
    ...(!cache
      ? { warning: "KSP GameData / ModuleManager.ConfigCache not found on this machine. Basic .craft metadata and parts were extracted." }
      : {}),
  };
}

function extractCraftPartTriangles(
  craftPart: ConfigNode,
  entry: { part: ConfigNode; dir: string },
  gameData: string,
  loadMu: (file: string) => ReturnType<typeof readMu> | null,
  localOnly = false,
): { triangles: Triangle[]; missing: boolean } {
  const { part, dir } = entry;
  const partMods = nodesOf(part, "MODULE");
  const savedMods = nodesOf(craftPart, "MODULE");
  const rescale = Number(value(part, "rescaleFactor") ?? 1.25);
  const s = rescale * tweakScaleOf(savedMods);

  const partMatrix = localOnly
    ? trs([0, 0, 0], [0, 0, 0, 1], [s, s, s])
    : multiply(
        trs(numbers<Vec3>(value(craftPart, "pos"), [0, 0, 0]), numbers<Quat>(value(craftPart, "rot"), [0, 0, 0, 1]), [1, 1, 1]),
        trs([0, 0, 0], [0, 0, 0, 1], [s, s, s]),
      );
  const fairingMod = findModule(savedMods, "ModuleProceduralFairing");
  const trussOn = value(fairingMod, "interstageNodes")?.toLowerCase() === "true";
  const models = nodesOf(part, "MODEL")
    .filter(m => trussOn || !/AutoTruss$/i.test(value(m, "model") ?? ""))
    .map(m => ({
      file: join(gameData, `${value(m, "model")}.mu`),
      matrix: trs(
        numbers<Vec3>(value(m, "position"), [0, 0, 0]),
        euler(numbers<Vec3>(value(m, "rotation"), [0, 0, 0])),
        numbers<Vec3>(value(m, "scale"), [1, 1, 1]),
      ),
    }));
  if (!models.length) models.push({ file: resolveFallbackMu(gameData, dir, value(part, "mesh")), matrix: identity() });

  const { states, anyExtended } = animationStates(partMods, savedMods);
  const hidden = hiddenTransforms(partMods, craftPart, savedMods, anyExtended);
  const triangles: Triangle[] = [];
  let missing = false;

  for (const model of models) {
    const mu = loadMu(model.file);
    if (!mu) {
      missing = true;
      continue;
    }
    const { root, materials } = mu;
    const overrides = applyAnimations(root, states);

    const bonesByName = new Map<string, Mat4>();
    const drawList: { node: MuNode; matrix: Mat4 }[] = [];
    const computeMatrices = (node: MuNode, parent: Mat4, isRoot: boolean, visible: boolean) => {
      const xf = overrides.get(node) ?? node;
      const local = isRoot ? identity() : trs(xf.position, xf.rotation, xf.scale);
      const matrix = multiply(parent, local);
      if (!bonesByName.has(node.name)) bonesByName.set(node.name, matrix);
      const show = visible && !hidden.has(node.name);
      if (show && node.meshes.length) drawList.push({ node, matrix });
      node.children.forEach(child => computeMatrices(child, matrix, false, show));
    };
    computeMatrices(root, multiply(partMatrix, model.matrix), true, true);

    for (const { node, matrix } of drawList) {
      for (const mesh of node.meshes) {
        let verts: Vec3[];
        if (mesh.bones?.length && mesh.bindPoses?.length && mesh.weights?.length) {
          const skinMats = mesh.bones.map((boneName, i) => {
            const boneMat = bonesByName.get(boneName) ?? matrix;
            return multiply(boneMat, mesh.bindPoses![i] ?? identity());
          });
          verts = mesh.verts.map((v, vi) => {
            const bw = mesh.weights![vi];
            let x = 0, y = 0, z = 0;
            for (let j = 0; j < 8; j += 2) {
              const w = bw[j + 1];
              if (w <= 0) continue;
              const p = apply(skinMats[bw[j]] ?? matrix, v);
              x += p[0] * w;
              y += p[1] * w;
              z += p[2] * w;
            }
            return [x, z, y];
          });
        } else {
          verts = mesh.verts.map(v => {
            const [x, y, z] = apply(matrix, v);
            return [x, z, y];
          });
        }
        mesh.tris.forEach((triIndices, sub) => {
          const shader = materials[mesh.materials[sub] ?? mesh.materials[0]]?.shader ?? "";
          if (SKIP_SHADER.test(shader)) return;
          for (let i = 0; i + 2 < triIndices.length; i += 3) {
            const a = verts[triIndices[i]], b = verts[triIndices[i + 1]], c = verts[triIndices[i + 2]];
            if (a && b && c) triangles.push([a, b, c]);
          }
        });
      }
    }
  }

  const fairingCfg = findModule(partMods, "ModuleProceduralFairing");
  if (fairingCfg) {
    const pivot = numbers<Vec3>(value(fairingCfg, "pivot"), [0, 0, 0]);
    triangles.push(...fairingTriangles(fairingMod, partMatrix, pivot[1] ?? 0));
  }
  return { triangles, missing };
}

type CraftSchematicsBundle = {
  vehicleIso: string | null;
  vehicleSide: string | null;
  tankStack: string | null;
  parts: Record<string, string>;
  bounds: { height: number; diameter: number } | null;
};

function createMuLoader() {
  const muCache = new Map<string, ReturnType<typeof readMu> | null>();
  return (file: string) => {
    if (muCache.has(file)) return muCache.get(file)!;
    let mu: ReturnType<typeof readMu> | null = null;
    if (existsSync(file)) {
      try { mu = readMu(file); } catch { mu = null; }
    }
    muCache.set(file, mu);
    return mu;
  };
}

function shiftTrianglesToFloor(triangles: Triangle[]) {
  let floor = Infinity;
  for (const tri of triangles) {
    for (const p of tri) if (p[2] < floor) floor = p[2];
  }
  const shifted = new Set<Vec3>();
  for (const tri of triangles) {
    for (const p of tri) if (!shifted.has(p)) { shifted.add(p); p[2] -= floor; }
  }
}

export function renderCraftSchematics(
  craftText: string,
  kspDir = process.env.KSP_DIR ?? DEFAULT_KSP_DIR,
): CraftSchematicsBundle {
  const { craftParts, gameData, cache } = parseAndAnalyzeCraft(craftText, kspDir);
  const configs = cache?.parts ?? null;
  if (!configs) return { vehicleIso: null, vehicleSide: null, tankStack: null, parts: {}, bounds: null };

  const loadMu = createMuLoader();
  const PROPS = new Set(["LiquidFuel", "Oxidizer", "MonoPropellant", "SolidFuel", "XenonGas"]);
  const vehicleTris: Triangle[] = [];
  const tankTris: Triangle[] = [];
  const parts: Record<string, string> = {};
  const seenParts = new Set<string>();

  for (const craftPart of craftParts) {
    const rawId = value(craftPart, "part");
    if (!rawId) continue;
    const id = rawId.replace(/_\d+$/, "");
    const entry = configs.get(id);
    if (!entry) continue;
    const partMods = nodesOf(entry.part, "MODULE");
    const isGround = hasModule(partMods, /LaunchClamp|CModuleStrut/i);

    if (!isGround) {
      const { triangles } = extractCraftPartTriangles(craftPart, entry, gameData, loadMu, false);
      vehicleTris.push(...triangles);
      const resNames = nodesOf(craftPart, "RESOURCE").map(r => value(r, "name") ?? "");
      if (!hasModule(partMods, /^ModuleEngines/) && resNames.some(r => PROPS.has(r))) {
        tankTris.push(...triangles);
      }
    }

    if (!seenParts.has(id)) {
      seenParts.add(id);
      const { triangles } = extractCraftPartTriangles(craftPart, entry, gameData, loadMu, true);
      if (triangles.length >= 3) {
        parts[id] = renderSchematicSvg(triangles, { ss: 4, span: 680, tol: 0.3, light: true });
      }
    }
  }

  let vehicleIso: string | null = null;
  let vehicleSide: string | null = null;
  let bounds: { height: number; diameter: number } | null = null;
  if (vehicleTris.length >= 3) {
    shiftTrianglesToFloor(vehicleTris);
    const packed = packMesh(vehicleTris);
    bounds = { height: packed.height, diameter: packed.diameter };
    vehicleIso = renderSchematicSvg(vehicleTris, { ss: 4, span: 680, tol: 0.3, light: true });
    vehicleSide = renderSchematicSvg(vehicleTris, { ss: 4, span: 680, tol: 0.3, azimuth: 0, elevation: 0, light: true });
  }

  const tankStack = tankTris.length >= 3 ? renderSchematicSvg(tankTris, { ss: 4, span: 680, tol: 0.3, light: true }) : null;
  return { vehicleIso, vehicleSide, tankStack, parts, bounds };
}

export function parseCraftAndRender(craftText: string, kspDir = process.env.KSP_DIR ?? DEFAULT_KSP_DIR): CraftPreviewResult {
  const { craftParts, gameData, cache, craftName, stats, parts } = parseAndAnalyzeCraft(craftText, kspDir);
  const configs = cache?.parts ?? null;

  if (!configs) {
    return {
      craftName,
      stats,
      parts,
      schematicSvg: null,
      mesh: null,
      missingParts: [],
      warning: "KSP GameData / ModuleManager.ConfigCache not found on this machine. The .craft file can still be backed up.",
    };
  }

  const triangles: Triangle[] = [];
  const missingSet = new Set<string>();
  const loadMu = createMuLoader();

  for (const craftPart of craftParts) {
    const rawId = value(craftPart, "part");
    if (!rawId) continue;
    const id = rawId.replace(/_\d+$/, "");
    const entry = configs.get(id);
    if (!entry) {
      missingSet.add(id);
      continue;
    }
    const partMods = nodesOf(entry.part, "MODULE");
    if (hasModule(partMods, /LaunchClamp|CModuleStrut/i)) continue;

    const { triangles: partTris, missing } = extractCraftPartTriangles(craftPart, entry, gameData, loadMu, false);
    if (missing) missingSet.add(id);
    triangles.push(...partTris);
  }

  const missingParts = [...missingSet];
  if (triangles.length < 3) {
    return {
      craftName,
      stats,
      parts,
      schematicSvg: null,
      mesh: null,
      missingParts,
      warning: missingParts.length
        ? `Could not render schematic because ${missingParts.length} mod part(s) are not installed locally.`
        : "No renderable 3D geometry found for this craft.",
    };
  }

  shiftTrianglesToFloor(triangles);

  const { mesh, height, diameter } = packMesh(triangles);
  const schematicSvg = renderSchematicSvg(triangles, { ss: 3 });

  return {
    craftName,
    stats: {
      ...stats,
      height,
      diameter,
    },
    parts,
    schematicSvg,
    mesh,
    missingParts,
    ...(missingParts.length
      ? { warning: `${missingParts.length} missing mod part(s) omitted from the schematic.` }
      : {}),
  };
}
