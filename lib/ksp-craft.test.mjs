import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { parseGithubRepository } from "./assembly-specs.ts";
import { analyzeCraft, parseConfig, parseCraftAndRender } from "./ksp-craft.ts";

test("parseGithubRepository normalizes URLs, shorthand, and subpaths", () => {
  assert.deepEqual(parseGithubRepository("owner/flight-sw"), {
    url: "https://github.com/owner/flight-sw",
    owner: "owner",
    repo: "flight-sw",
  });
  assert.deepEqual(parseGithubRepository("https://github.com/owner/flight-sw.git"), {
    url: "https://github.com/owner/flight-sw",
    owner: "owner",
    repo: "flight-sw",
  });
  assert.deepEqual(parseGithubRepository("https://github.com/owner/flight-sw/tree/main/vehicles/hyperion"), {
    url: "https://github.com/owner/flight-sw/tree/main/vehicles/hyperion",
    owner: "owner",
    repo: "flight-sw",
    branch: "main",
    path: "vehicles/hyperion",
  });
  assert.equal(parseGithubRepository("https://gitlab.com/owner/repo"), null);
  assert.equal(parseGithubRepository("not-a-repo"), null);
});

test("parseCraftAndRender rejects non-craft text", () => {
  assert.throws(() => parseCraftAndRender("not a craft file"), /valid KSP \.craft/i);
});

test("parseCraftAndRender degrades cleanly when KSP directory is missing", () => {
  const sample = `
ship = Test Probe
version = 1.12.5
type = VAB
description = Line 1¨Line 2
size = 1.25,2.5,1.25
PART
{
  part = probeCoreOcto2.v2_4294
  istg = -1
  sepI = -1
  autostrutMode = Heaviest
  rigidAttachment = True
  RESOURCE
  {
    name = LiquidFuel
    amount = 90
    maxAmount = 180
  }
  RESOURCE
  {
    name = Oxidizer
    amount = 110
    maxAmount = 220
  }
  MODULE
  {
    name = ModuleDeployableSolarPanel
    ACTIONS
    {
      ExtendAction
      {
        actionGroup = Custom01
      }
    }
  }
}
`;
  const result = parseCraftAndRender(sample, "C:/__nonexistent_ksp_dir__");
  assert.equal(result.craftName, "Test Probe");
  assert.equal(result.stats.kspVersion, "1.12.5");
  assert.equal(result.stats.editorType, "VAB");
  assert.equal(result.stats.description, "Line 1\nLine 2");
  assert.equal(result.stats.parts, 1);
  assert.equal(result.stats.height, 2.5);
  assert.equal(result.stats.diameter, 1.25);
  assert.equal(result.stats.propellantMass, 1);
  assert.equal(result.stats.maxPropellantMass, 2);
  assert.equal(result.stats.autostrutParts, 1);
  assert.equal(result.stats.rigidParts, 1);
  assert.equal(result.stats.actionGroups?.length, 1);
  assert.equal(result.stats.actionGroups?.[0].group, "Custom01");
  assert.equal(result.parts.length, 1);
  assert.equal(result.parts[0].partId, "probeCoreOcto2.v2");
  assert.deepEqual(result.parts[0].pos, [0, 0, 0]);
  assert.equal(result.schematicSvg, null);
  assert.equal(result.mesh, null);
  assert.match(result.warning ?? "", /not found/i);
});

test("analyzeCraft preserves per-instance part positions and persistentIds without ConfigCache", () => {
  const sample = `
ship = Twin Tank
size = 2.5,5.0,2.5
PART
{
  part = fuelTank_1
  persistentId = 1001
  pos = -1.25,2.5,0
  RESOURCE
  {
    name = LiquidFuel
    amount = 180
    maxAmount = 180
  }
}
PART
{
  part = fuelTank_2
  persistentId = 1002
  pos = 1.25,2.5,0
  RESOURCE
  {
    name = LiquidFuel
    amount = 180
    maxAmount = 180
  }
}
`;
  const res = analyzeCraft(sample, "C:/__nonexistent_ksp_dir__");
  assert.equal(res.parts.length, 2);
  assert.equal(res.parts[0].persistentId, "1001");
  assert.deepEqual(res.parts[0].pos, [-1.25, 2.5, 0]);
  assert.equal(res.parts[1].persistentId, "1002");
  assert.deepEqual(res.parts[1].pos, [1.25, 2.5, 0]);
  assert.equal(res.stats.uniqueParts, 1);
  assert.equal(res.stats.propellantMass, 1.8);
});

test("parseConfig parses nested blocks and ignores comments", () => {
  const root = parseConfig("ship = Falcon // comment\nPART {\n part = fuelTank_1\n}");
  assert.equal(root.values[0][1], "Falcon");
  assert.equal(root.nodes.length, 1);
  assert.equal(root.nodes[0].name, "PART");
});

function findSampleCraft() {
  const ksp = process.env.KSP_DIR ?? "C:/Program Files (x86)/Steam/steamapps/common/Kerbal Space Program";
  const saves = join(ksp, "saves");
  if (!existsSync(saves)) return null;
  for (const save of readdirSync(saves)) {
    const vab = join(saves, save, "Ships", "VAB");
    if (!existsSync(vab)) continue;
    const match = readdirSync(vab).find(f => f.endsWith(".craft") && !/^Auto-Saved/i.test(f));
    if (match) return join(vab, match);
  }
  return null;
}

const sampleCraft = findSampleCraft();
if (sampleCraft) {
  test(`parseCraftAndRender builds SVG schematic, stats, and BOM from real .craft (${sampleCraft})`, () => {
    const result = parseCraftAndRender(readFileSync(sampleCraft, "utf8"));
    assert.ok(result.craftName.length > 0);
    assert.ok(result.stats.parts > 0);
    assert.ok(result.parts.length > 0);
    if (result.mesh) {
      assert.ok(result.schematicSvg?.startsWith("<svg "));
      assert.ok(result.mesh.triangleCount > 0);
      const bytes = Buffer.from(result.mesh.positionsB64, "base64");
      assert.equal(bytes.byteLength, result.mesh.triangleCount * 9 * 2);
    } else {
      assert.ok(result.warning);
    }
  });
}
