import Draw from "ol/interaction/Draw.js";
import Overlay from "ol/Overlay.js";
import Polygon from "ol/geom/Polygon.js";
import { getLength, getArea } from "ol/sphere.js";
import { unByKey } from "ol/Observable.js";
import { Style, Stroke, Fill, Circle as CircleStyle } from "ol/style.js";

// ---------- formatiranje rezultata ----------
// getLength / getArea računaju GEODETSKI (po površini Zemlje), ne u ravni Web Mercator-a.
// U ravni 3857 bi na širini Srbije (~44°) dužine bile ~39% veće, a površine ~93% veće!
export function formatirajDuzinu(linija) {
  const metri = getLength(linija);
  return metri >= 1000
    ? `${(metri / 1000).toFixed(2)} km`
    : `${Math.round(metri)} m`;
}

export function formatirajPovrsinu(poligon) {
  const m2 = getArea(poligon);
  return m2 >= 1_000_000
    ? `${(m2 / 1_000_000).toFixed(2)} km²`
    : `${Math.round(m2)} m²`;
}

// ---------- stilovi ----------
const NARANDZASTA = "#ea580c";

// gotova merenja
export const stilMerenja = new Style({
  fill: new Fill({ color: "rgba(234, 88, 12, 0.12)" }),
  stroke: new Stroke({ color: NARANDZASTA, width: 3 }),
});

// merenje u toku (isprekidana linija + kružić na kursoru)
const stilCrtanja = new Style({
  fill: new Fill({ color: "rgba(234, 88, 12, 0.08)" }),
  stroke: new Stroke({ color: NARANDZASTA, width: 2, lineDash: [10, 8] }),
  image: new CircleStyle({
    radius: 5,
    stroke: new Stroke({ color: NARANDZASTA, width: 2 }),
    fill: new Fill({ color: "rgba(255, 255, 255, 0.9)" }),
  }),
});

// ---------- tooltip sa rezultatom (OpenLayers Overlay) ----------
function napraviTooltip(map) {
  const element = document.createElement("div");
  element.className = "merenje-tooltip";
  const tooltip = new Overlay({
    element,
    offset: [0, -14],
    positioning: "bottom-center",
    stopEvent: false, // da tooltip ne "jede" klikove dok crtamo
  });
  tooltip.set("merenje", true); // oznaka, da bismo kasnije našli i obrisali sve tooltip-ove
  map.addOverlay(tooltip);
  return tooltip;
}

/**
 * Uključuje alat za merenje na mapi.
 * @param {import('ol/Map').default} map
 * @param {import('ol/source/Vector').default} izvor  gde se čuvaju nacrtana merenja
 * @param {'duzina'|'povrsina'} tip
 * @returns {() => void} funkcija koja isključuje alat (za useEffect cleanup)
 */
export function pokreniMerenje(map, izvor, tip) {
  const crtanje = new Draw({
    source: izvor,
    type: tip === "povrsina" ? "Polygon" : "LineString",
    style: stilCrtanja,
  });
  map.addInteraction(crtanje);

  let tooltip = null;
  let slusalac = null;

  crtanje.on("drawstart", (evt) => {
    tooltip = napraviTooltip(map);
    const geometrija = evt.feature.getGeometry();

    // svaki put kad se geometrija promeni (pomeranje miša, novo teme) -> osveži tekst
    slusalac = geometrija.on("change", () => {
      if (geometrija instanceof Polygon) {
        if (getArea(geometrija) === 0) return; // još nema površine (1–2 temena)
        tooltip.getElement().textContent = formatirajPovrsinu(geometrija);
        tooltip.setPosition(
          geometrija.getInteriorPoint().getCoordinates().slice(0, 2),
        );
      } else {
        tooltip.getElement().textContent = formatirajDuzinu(geometrija);
        tooltip.setPosition(geometrija.getLastCoordinate());
      }
    });
  });

  crtanje.on("drawend", () => {
    tooltip.getElement().classList.add("gotovo"); // tooltip ostaje kao "etiketa"
    tooltip = null;
    unByKey(slusalac);
    slusalac = null;
  });

  // Esc prekida merenje koje je u toku
  function naTaster(e) {
    if (e.key === "Escape") {
      crtanje.abortDrawing();
      if (tooltip) map.removeOverlay(tooltip);
      tooltip = null;
    }
  }
  document.addEventListener("keydown", naTaster);

  // cleanup: ukloni alat i nedovršeno merenje
  return () => {
    document.removeEventListener("keydown", naTaster);
    map.removeInteraction(crtanje);
    if (tooltip) map.removeOverlay(tooltip);
    if (slusalac) unByKey(slusalac);
  };
}

// briše sva nacrtana merenja i njihove etikete
export function obrisiMerenja(map, izvor) {
  izvor.clear();
  map
    .getOverlays()
    .getArray()
    .filter((o) => o.get("merenje"))
    .forEach((o) => map.removeOverlay(o));
}
