/** Organizer-wide WhatsApp message templates. A template is plain text with {placeholders}; empty = the built-in default. */
export const TEMPLATE_KEYS = ["announce", "invite", "approved", "match"] as const;
export type TemplateKey = (typeof TEMPLATE_KEYS)[number];
export type MessageTemplates = Partial<Record<TemplateKey, string>>;
export const TEMPLATE_MAX = 1000;

export const TEMPLATE_PLACEHOLDERS: Record<TemplateKey, readonly string[]> = {
  announce: ["name", "date", "time", "venue", "map", "level", "places", "link"],
  invite: ["name", "event", "link"],
  approved: ["player", "event", "date", "time", "venue", "map", "link"],
  match: ["when", "venue", "level", "places", "link"],
};

/** Fill {placeholders}. Unknown ones stay as typed. When `link` is given and the template has no {link}, it is added at the end. */
export function fillTemplate(template: string, vars: Record<string, string>): string {
  const out = template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m));
  return vars.link && !/\{link\}/.test(template) ? `${out.trimEnd()}\n${vars.link}` : out;
}

/** What the database stores: only known keys, trimmed, within the limit; null when nothing is set. */
export function cleanTemplates(input: unknown): MessageTemplates | null {
  if (!input || typeof input !== "object") return null;
  const out: MessageTemplates = {};
  for (const k of TEMPLATE_KEYS) {
    const v = (input as Record<string, unknown>)[k];
    if (typeof v === "string" && v.trim()) out[k] = v.trim().slice(0, TEMPLATE_MAX);
  }
  return Object.keys(out).length ? out : null;
}

/** The organizer's template for a key, when they set one. */
export const templateOf = (all: Record<string, string> | null | undefined, key: TemplateKey): string | null => all?.[key]?.trim() || null;
