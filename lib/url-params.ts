import type { ReadonlyURLSearchParams } from "next/navigation";

export function readParamList(searchParams: ReadonlyURLSearchParams, key: string) {
  return [...new Set(searchParams.getAll(key).filter(Boolean))];
}

export function updateSearchParams(updates: Record<string, string | readonly string[] | null | undefined>) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(updates)) {
    params.delete(key);
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item) params.append(key, item);
      }
    } else if (typeof value === "string" && value) {
      params.set(key, value);
    }
  }
  const query = params.toString();
  const next = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.history.replaceState(null, "", next);
  }
}
