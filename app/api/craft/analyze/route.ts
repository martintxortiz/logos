import { analyzeCraft, MAX_CRAFT_BYTES } from "@/lib/ksp-craft";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  let text = "";

  try {
    if (contentType.includes("multipart/form-data")) {
      const file = (await request.formData()).get("file");
      if (!(file instanceof File)) {
        return Response.json({ error: "Select a .craft file to analyze." }, { status: 400 });
      }
      if (file.size === 0) {
        return Response.json({ error: "The .craft file is empty." }, { status: 400 });
      }
      if (file.size > MAX_CRAFT_BYTES) {
        return Response.json({ error: "Craft files must be 20 MB or smaller." }, { status: 413 });
      }
      text = await file.text();
    } else {
      if (contentType.includes("application/json")) {
        const body = (await request.json()) as { craftText?: unknown };
        if (typeof body?.craftText !== "string" || !body.craftText.trim()) {
          return Response.json({ error: "Missing craftText payload." }, { status: 400 });
        }
        text = body.craftText;
      } else {
        text = await request.text();
        if (!text.trim()) {
          return Response.json({ error: "Empty .craft payload." }, { status: 400 });
        }
      }
      if (Buffer.byteLength(text, "utf8") > MAX_CRAFT_BYTES) {
        return Response.json({ error: "Craft files must be 20 MB or smaller." }, { status: 413 });
      }
    }
  } catch {
    return Response.json({ error: "Could not read .craft request body." }, { status: 400 });
  }

  try {
    return Response.json(analyzeCraft(text));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not analyze this .craft file.";
    return Response.json({ error: message }, { status: 400 });
  }
}
