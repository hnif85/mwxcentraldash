export function formatDate(value?: string | null | Date): string {
  if (!value) return "-";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date
    .toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" })
    .replace(/\//g, "-");
}
