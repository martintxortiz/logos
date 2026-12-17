import { MAX_CRAFT_BYTES, parseCraftAndRender } from "@/lib/ksp-craft";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Expected multipart form data with a .craft file." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Select a .craft file to import." }, { status: 400 });
  }
  if (file.size === 0) {
    return Response.json({ error: "The selected .craft file is empty." }, { status: 400 });
  }
  if (file.size > MAX_CRAFT_BYTES) {
    return Response.json({ error: "Craft files must be 20 MB or smaller." }, { status: 413 });
  }

  try {
    const text = await file.text();
    const result = parseCraftAndRender(text);
    return Response.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not parse this .craft file.";
    return Response.json({ error: message }, { status: 400 });
  }
}
