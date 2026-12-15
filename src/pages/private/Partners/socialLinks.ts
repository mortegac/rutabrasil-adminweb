import { safeUrl } from "../Catalog/food/foodShared";

export interface SocialLink { network: string; handle: string; url: string | null }

// Perfil por red a partir de un usuario simple (sin @ ni espacios).
const PROFILE: Record<string, (user: string) => string> = {
  instagram: (u) => `https://www.instagram.com/${u}/`,
  tiktok: (u) => `https://www.tiktok.com/@${u}`,
  facebook: (u) => `https://www.facebook.com/${u}`,
  x: (u) => `https://x.com/${u}`,
  twitter: (u) => `https://x.com/${u}`,
};

const USER_RE = /^[A-Za-z0-9._-]{1,60}$/;

/** Convierte "Instagram: @ana | TikTok: https://…" en enlaces. Lo que no se reconoce queda como texto. */
export function parseSocials(value: string | null | undefined): SocialLink[] {
  if (!value) return [];
  return value
    .split(/\s*[|\n]\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^([^:]{1,20}):\s*(.+)$/);
      const network = m && !/^https?$/i.test(m[1]) ? m[1].trim() : "";
      const handle = (m && network ? m[2] : part).trim();
      const direct = safeUrl(handle);
      if (direct) return { network, handle, url: direct };
      const user = handle.replace(/^@/, "");
      const key = network.toLowerCase();
      const build = Object.prototype.hasOwnProperty.call(PROFILE, key) ? PROFILE[key] : undefined;
      return { network, handle, url: build && USER_RE.test(user) ? build(user) : null };
    });
}
