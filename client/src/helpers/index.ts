export function getInitials(name: string): string {
  const nameParts = name.trim().split(/\s+/).filter(Boolean);
  const firstInitial = nameParts[0]?.[0] ?? "U";
  const secondInitial = nameParts[1]?.[0] ?? "";

  return `${firstInitial}${secondInitial}`?.toUpperCase();
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
