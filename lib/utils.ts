import { ConvexError } from "convex/values";

export { cn } from "cn";

export function getErrorMessage(err: unknown, fallback: string) {
  if (err instanceof ConvexError) return String(err.data);
  return err instanceof Error && err.message ? err.message : fallback;
}
