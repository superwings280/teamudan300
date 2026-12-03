export type PortalLinkKind = "modal" | "anchor" | "external" | "empty";

export interface ClassifiedPortalLink {
  kind: PortalLinkKind;
  href: string;
  label: string;
}

const UNSAFE_PROTOCOL_RE = /^(javascript|data|vbscript|file):/i;
const SAFE_PROTOCOL_RE = /^(https?:|mailto:|tel:)/i;
const DOMAIN_LIKE_RE = /^(www\.|[a-z0-9-]+(\.[a-z0-9-]+)+)(\/|\?|#|$)/i;

/**
 * Normalizes admin-entered URLs so links without https:// (e.g. t.me/teamudan,
 * wa.me/91..., www.example.com) work reliably while blocking unsafe schemes.
 */
export function normalizePortalUrl(raw: string | undefined | null, fallback = "#"): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return fallback;
  if (trimmed === "#") return "#";
  if (trimmed.startsWith("#") || trimmed.startsWith("/")) return trimmed;
  if (UNSAFE_PROTOCOL_RE.test(trimmed)) return fallback;

  if (SAFE_PROTOCOL_RE.test(trimmed)) {
    return trimmed;
  }

  if (DOMAIN_LIKE_RE.test(trimmed)) {
    return `https://${trimmed}`;
  }

  return fallback;
}

export function classifyPortalLink(raw: string | undefined | null): ClassifiedPortalLink {
  const normalized = normalizePortalUrl(raw, "");
  if (!normalized || normalized === "#") {
    return { kind: "empty", href: "#", label: "Not Linked" };
  }

  if (
    normalized === "#hub-dashboard" ||
    normalized === "#hub-earnings" ||
    normalized === "#hub-missions"
  ) {
    return { kind: "modal", href: normalized, label: "In-App View" };
  }

  if (normalized.startsWith("#")) {
    return { kind: "anchor", href: normalized, label: "Section Jump" };
  }

  if (SAFE_PROTOCOL_RE.test(normalized) || normalized.startsWith("/")) {
    return { kind: "external", href: normalized, label: "External Link" };
  }

  return { kind: "empty", href: "#", label: "Not Linked" };
}
