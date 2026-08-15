export type LinkItem = { id: string; url: string; label: string };

export function parseLinks(json: unknown): LinkItem[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== "string" || typeof obj.url !== "string" || typeof obj.label !== "string") return [];
    return [{ id: obj.id, url: obj.url, label: obj.label }];
  });
}

export function isValidUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}
