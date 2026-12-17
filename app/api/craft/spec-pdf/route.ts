import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { AUTH_JWT_COOKIE } from "@convex-dev/auth/ssr";
import { fetchQuery } from "convex/nextjs";
import type { NextRequest } from "next/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { MAX_CRAFT_BYTES } from "@/lib/ksp-craft";

export const runtime = "nodejs";

const execFileAsync = promisify(execFile);
const SCRIPT_PATH = join(process.cwd(), "scripts", "spec_pdf.py");

function errorResponse(error: string, status: number, err?: unknown) {
  const detail = process.env.NODE_ENV !== "production" && err instanceof Error ? err.message : undefined;
  return Response.json(detail ? { error, detail } : { error }, { status });
}

function safeFileStem(name: string) {
  return name.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "assembly";
}

// shortcut: shells out to local Python + PyMuPDF; replace with a pure-TS PDF generator or worker when deploying without Python.
async function runSpecPdf(craftPath: string, pdfPath: string) {
  const configured = process.env.PYTHON_BIN;
  const bins = configured ? [configured] : ["python", "python3"];
  let lastError: unknown;
  for (const bin of bins) {
    try {
      await execFileAsync(bin, [SCRIPT_PATH, craftPath, "-o", pdfPath], {
        timeout: 30_000,
        windowsHide: true,
      });
      return;
    } catch (err) {
      lastError = err;
      if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") throw err;
    }
  }
  throw lastError;
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(AUTH_JWT_COOKIE)?.value ?? null;
  if (!token) return Response.json({ error: "Sign in to download specification sheets." }, { status: 401 });

  const { searchParams } = request.nextUrl;
  const programId = searchParams.get("programId");
  const vehicleUuid = searchParams.get("vehicleUuid");
  const assemblyId = searchParams.get("assemblyId");
  if (!programId || !vehicleUuid || !assemblyId) {
    return Response.json({ error: "Missing assembly parameters." }, { status: 400 });
  }

  let assembly: Awaited<ReturnType<typeof fetchQuery<typeof api.assemblies.get>>>;
  try {
    assembly = await fetchQuery(
      api.assemblies.get,
      { programId: programId as Id<"programs">, vehicleUuid, assemblyId },
      { token },
    );
  } catch (err) {
    console.error("[spec-pdf] Convex lookup failed:", err);
    return errorResponse("Invalid assembly reference.", 400, err);
  }

  if (!assembly) return Response.json({ error: "Assembly not found." }, { status: 404 });
  if (!assembly.craftUrl) return Response.json({ error: "No .craft file attached to this assembly." }, { status: 404 });

  const craftResponse = await fetch(assembly.craftUrl, { signal: AbortSignal.timeout(15_000) });
  if (!craftResponse.ok) {
    return Response.json({ error: "Could not retrieve stored .craft file." }, { status: 502 });
  }
  const craftBytes = new Uint8Array(await craftResponse.arrayBuffer());
  if (craftBytes.byteLength === 0 || craftBytes.byteLength > MAX_CRAFT_BYTES) {
    return Response.json({ error: "Stored .craft file is empty or exceeds size limit." }, { status: 413 });
  }

  const stem = safeFileStem(assembly.name);
  const dir = await mkdtemp(join(tmpdir(), "logos-spec-"));
  const craftPath = join(dir, `${stem}.craft`);
  const pdfPath = join(dir, `${stem}-specification.pdf`);
  try {
    await writeFile(craftPath, craftBytes);
    await runSpecPdf(craftPath, pdfPath);
    const pdf = await readFile(pdfPath);
    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${stem}-specification.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[spec-pdf] PDF generation failed:", err);
    return errorResponse("Could not generate specification sheet PDF.", 500, err);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
