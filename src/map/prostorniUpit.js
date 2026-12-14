import Feature from "ol/Feature.js";
import { circular } from "ol/geom/Polygon.js";
import WKT from "ol/format/WKT.js";
import GeoJSON from "ol/format/GeoJSON.js";
import { getDistance } from "ol/sphere.js";
import { toLonLat } from "ol/proj.js";
import { Style, Stroke, Fill, Circle as CircleStyle } from "ol/style.js";

const WFS_URL = "/geoserver/pis/ows";

/**
 * WFS GetFeature: svi verski objekti unutar kruga oko tačke.
 * @param {number[]} lonLat   centar u stepenima [lon, lat]
 * @param {number} radijusKm  poluprečnik u km
 * @param {string|undefined} dodatniCql  filter iz panela (tip, vek)
 */
export async function verskiObjektiURadijusu(lonLat, radijusKm, dodatniCql) {
  // 1) geodetski krug kao poligon sa 64 temena, u EPSG:4326 (lon/lat)
  const krug = circular(lonLat, radijusKm * 1000, 64);

  // 2) poligon -> WKT tekst, npr. "POLYGON((20.53 43.93, ...))"
  const wkt = new WKT().writeGeometry(krug, { decimals: 5 });

  // 3) prostorni predikat + (opciono) atributski filter
  const cql = dodatniCql
    ? `INTERSECTS(geom, ${wkt}) AND ${dodatniCql}`
    : `INTERSECTS(geom, ${wkt})`;

  // 4) WFS zahtev — sve u EPSG:4326, isto kao krug i kolona u bazi
  const parametri = new URLSearchParams({
    service: "WFS",
    version: "1.0.0", // u 1.0.0 je EPSG:4326 uvek lon/lat
    request: "GetFeature",
    typeName: "pis:verski_objekti", // u 1.0.0 se zove typeName (jednina)
    outputFormat: "application/json",
    srsName: "EPSG:4326",
    CQL_FILTER: cql,
  });

  const odgovor = await fetch(`${WFS_URL}?${parametri}`);
  if (!odgovor.ok) {
    throw new Error(`WFS greška ${odgovor.status}: ${await odgovor.text()}`);
  }
  const geojson = await odgovor.json();

  // 5) GeoJSON (4326) -> OpenLayers Feature objekti (3857, projekcija mape)
  const objekti = new GeoJSON().readFeatures(geojson, {
    dataProjection: "EPSG:4326",
    featureProjection: "EPSG:3857",
  });

  // 6) rastojanje od centra (po površini Zemlje) + sortiranje
  objekti.forEach((f) => {
    const objekatLonLat = toLonLat(f.getGeometry().getCoordinates());
    f.set("rastojanjeKm", getDistance(lonLat, objekatLonLat) / 1000);
    f.set("vrsta", "rezultat");
  });
  objekti.sort((a, b) => a.get("rastojanjeKm") - b.get("rastojanjeKm"));

  // 7) krug za prikaz na mapi (4326 -> 3857)
  const krugFeature = new Feature({
    geometry: krug.clone().transform("EPSG:4326", "EPSG:3857"),
    vrsta: "krug",
  });

  return { krug: krugFeature, objekti };
}

// ---------- stil vektorskog sloja (crta ga browser, ne GeoServer!) ----------
const STIL_KRUG = new Style({
  stroke: new Stroke({ color: "#7c3aed", width: 2, lineDash: [8, 6] }),
  fill: new Fill({ color: "rgba(124, 58, 237, 0.08)" }),
});

const STIL_CENTAR = new Style({
  image: new CircleStyle({
    radius: 5,
    fill: new Fill({ color: "#7c3aed" }),
    stroke: new Stroke({ color: "#ffffff", width: 2 }),
  }),
});

const STIL_REZULTAT = new Style({
  image: new CircleStyle({
    radius: 14,
    fill: new Fill({ color: "rgba(124, 58, 237, 0.15)" }),
    stroke: new Stroke({ color: "#7c3aed", width: 3 }),
  }),
});

export function stilUpita(feature) {
  switch (feature.get("vrsta")) {
    case "krug":
      return STIL_KRUG;
    case "centar":
      return STIL_CENTAR;
    default:
      return STIL_REZULTAT;
  }
}
