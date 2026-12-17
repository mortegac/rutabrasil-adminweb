// Tarjeta flotante del lugar. Todo texto va con textContent y las imágenes pasan por safeUrl (solo http/https).
import type { Place } from "../../../../types/schema";
import { brl } from "../catalogShared";
import { parseStrings, safeUrl } from "../food/foodShared";
import { PIN_BLUE, TIPO_LABEL, svgIcon } from "./placeIcons";

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, css: string, text?: string) => {
  const e = document.createElement(tag);
  e.style.cssText = css;
  if (text != null) e.textContent = text;
  return e;
};

export function buildPlaceCard(p: Place, onMore: () => void): HTMLElement {
  const root = el("div", "width:240px;font-family:inherit;color:#18372e");
  const img = parseStrings(p.imagenesJson).map(safeUrl).find((u): u is string => !!u);
  const head = el("div", `height:110px;background:${PIN_BLUE};display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:10px 10px 0 0`);
  if (img) {
    const im = document.createElement("img");
    im.src = img; im.alt = p.nombre; im.loading = "lazy"; im.referrerPolicy = "no-referrer";
    im.style.cssText = "width:100%;height:100%;object-fit:cover";
    im.onerror = () => { im.remove(); head.appendChild(svgIcon(p.tipo, 40, "#fff")); };
    head.appendChild(im);
  } else head.appendChild(svgIcon(p.tipo, 40, "#fff"));
  root.appendChild(head);

  const body = el("div", "padding:10px 12px 12px");
  body.appendChild(el("div", "font-weight:800;font-size:14px;line-height:1.25", p.nombre));
  const sub = [p.tipo ? TIPO_LABEL[p.tipo] ?? p.tipo : "", p.zona ?? ""].filter(Boolean).join(" · ");
  if (sub) body.appendChild(el("div", "font-size:12px;color:#5a7566;margin-top:2px", sub));
  const costo = (p.costoAccesoBRL ?? 0) === 0 ? "Gratis" : brl(p.costoAccesoBRL);
  body.appendChild(el("div", "font-size:12px;margin-top:6px", `Acceso: ${costo}`));
  if (p.horario) body.appendChild(el("div", "font-size:12px;margin-top:2px;white-space:pre-line;max-height:48px;overflow:hidden", `Horario: ${p.horario}`));
  const more = el("button", `margin-top:10px;padding:0;border:none;background:none;cursor:pointer;font:inherit;font-size:12px;font-weight:800;letter-spacing:.05em;color:${PIN_BLUE}`, "VER MÁS →");
  more.type = "button";
  more.addEventListener("click", onMore);
  body.appendChild(more);
  root.appendChild(body);
  return root;
}
