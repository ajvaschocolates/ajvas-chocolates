/**
 * Deterministically converts any name, title, or label into a clean, URL-safe slug.
 * Uses standard normalization without external services or random keys.
 *
 * Examples:
 * - "Royal Dark Chocolate Hamper" -> "royal-dark-chocolate-hamper"
 * - "Crème Brûlée & Hazelnut (250g)" -> "creme-brulee-hazelnut-250g"
 * - "Box_Hampers  -- Special!" -> "box-hampers-special"
 */
export function generateSlug(text: string): string {
  if (!text) return "";
  return text
    .toString()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s_-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
