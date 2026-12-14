import TileLayer from "ol/layer/Tile.js";
import OSM from "ol/source/OSM.js";
import ImageLayer from "ol/layer/Image.js";
import ImageWMS from "ol/source/ImageWMS.js";
import Google from "ol/source/Google.js";
import XYZ from "ol/source/XYZ.js";
import { register } from "ol/proj/proj4.js";
import { get as getProjection } from "ol/proj.js";
import proj4 from "proj4";

// ---------- EPSG:3395 (World Mercator, elipsoid) — projekcija Yandex pločica ----------
proj4.defs(
  "EPSG:3395",
  "+proj=merc +lon_0=0 +k=1 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs",
);
register(proj4); // OpenLayers sada "zna" za sve što je definisano u proj4

// granice sveta u 3395 – potrebne da bi OL znao kako je napravljena mreža pločica
getProjection("EPSG:3395").setExtent([
  -20037508.342789244, -20037508.342789244, 20037508.342789244,
  20037508.342789244,
]);

// ---------- Google ključ iz .env.local ----------
const GOOGLE_KLJUC = import.meta.env.VITE_GOOGLE_MAPS_KEY;

// relativna adresa -> ide preko Vite proxy-ja
export const GEOSERVER_WMS = "/geoserver/pis/wms";

// ---------- OPIS podloga i slojeva (koristi ga i Panel) ----------
export const PODLOGE = [
  { id: "osm", naslov: "OpenStreetMap" },
  { id: "google", naslov: "Google Maps", uskoro: !GOOGLE_KLJUC }, // bez ključa – onemogućeno
  { id: "yandex", naslov: "Yandex" },
];

// Opis popup-a za opštine (koriste ga oba prikaza opština)
const UPIT_OPSTINE = {
  naslovPolje: "Naziv",
  polja: { Post_broj: "Poštanski broj", Br_stan_op: "Broj stanovnika" },
};

// Redosled u nizu = redosled crtanja (prvi je na dnu)
// "upit" opisuje šta se prikazuje u popup-u; sloj bez "upit" se ne može kliknuti
// "sloj" = ime sloja na GeoServer-u (ako se razlikuje od id-a)
// "stil" = SLD stil kojim se sloj crta (ako nije podrazumevani)
export const GEO_SLOJEVI = [
  { id: "drzava", naslov: "Država Srbija", vidljiv: true, providnost: 0.4 },
  {
    // isti GeoServer sloj kao "opstine", ali drugi SLD stil -> tematska (koropletna) karta
    id: "opstine_stanovnistvo",
    sloj: "opstine",
    stil: "pis_opstine_stanovnistvo",
    naslov: "Opštine – broj stanovnika",
    vidljiv: false,
    providnost: 0.75,
    upit: UPIT_OPSTINE,
  },
  {
    id: "opstine",
    naslov: "Opštine",
    vidljiv: false,
    providnost: 1,
    upit: UPIT_OPSTINE,
  },
  {
    id: "zasticena_podrucja",
    naslov: "Zaštićena područja",
    vidljiv: true,
    providnost: 1,
    upit: {
      naslovPolje: "naziv",
      polja: { grupa: "Kategorija", povrsina: "Površina" },
      // povrsina je u shapefile-u u m² (računata u GK7) -> prikaz u km²
      formati: { povrsina: (m2) => `${(m2 / 1_000_000).toFixed(1)} km²` },
    },
  },
  {
    id: "reke",
    naslov: "Reke",
    vidljiv: true,
    providnost: 1,
    upit: { naslovPolje: "naziv", polja: { komentar: "Deonica" } },
  },
  {
    id: "verski_objekti",
    naslov: "Crkve i manastiri",
    vidljiv: true,
    providnost: 1,
    upit: {
      naslovPolje: "naziv",
      polja: {
        tip: "Tip",
        konfesija: "Konfesija",
        mesto: "Mesto",
        vek: "Vek nastanka",
      },
      formati: { vek: (v) => `${v}. vek` },
    },
  },
];

// ---------- FABRIKE: prave prave OpenLayers objekte ----------
export function napraviPodloge() {
  const podloge = {
    osm: new TileLayer({ source: new OSM() }),

    yandex: new TileLayer({
      source: new XYZ({
        url: "https://core-renderer-tiles.maps.yandex.net/tiles?l=map&x={x}&y={y}&z={z}&scale=1&lang=en_US",
        projection: "EPSG:3395", // ključno: pločice NISU u 3857!
        attributions: "© Yandex",
        maxZoom: 19,
      }),
    }),
  };

  if (GOOGLE_KLJUC) {
    podloge.google = new TileLayer({
      source: new Google({
        key: GOOGLE_KLJUC,
        mapType: "roadmap",
        //language: "sr",
        //region: "RS",
        scale: "scaleFactor2x",
        highDpi: true,
      }),
    });
  }

  return podloge;
}

export function napraviGeoSlojeve() {
  return GEO_SLOJEVI.map(
    (opis) =>
      new ImageLayer({
        opacity: opis.providnost,
        properties: { id: opis.id, naslov: opis.naslov, upit: opis.upit },
        source: new ImageWMS({
          url: GEOSERVER_WMS,
          params: {
            LAYERS: `pis:${opis.sloj ?? opis.id}`,
            STYLES: opis.stil ?? "", // prazno = podrazumevani stil sloja
            FORMAT: "image/png",
            TRANSPARENT: true,
          },
          serverType: "geoserver",
          ratio: 1, // slika tačno veličine ekrana
        }),
      }),
  );
}

// ---------- LEGENDA: WMS GetLegendGraphic ----------
export function legendaUrl(opis) {
  const parametri = new URLSearchParams({
    SERVICE: "WMS",
    VERSION: "1.1.1",
    REQUEST: "GetLegendGraphic",
    FORMAT: "image/png",
    TRANSPARENT: "true",
    LAYER: `pis:${opis.sloj ?? opis.id}`,
    WIDTH: "18",
    HEIGHT: "18",
    // svetla slova jer je panel taman; forceLabels prikazuje naziv i kad je pravilo jedno
    LEGEND_OPTIONS:
      "fontName:Arial;fontAntiAliasing:true;fontColor:0xF3F4F6;forceLabels:on;dx:6",
  });
  if (opis.stil) parametri.set("STYLE", opis.stil); // legenda za baš taj stil
  return `${GEOSERVER_WMS}?${parametri}`;
}

// ---------- FILTER: CQL ----------
export const POCETNI_FILTER = { tip: "svi", vekOd: 12, vekDo: 20 };

// pretvara stanje filtera u CQL izraz koji razume GeoServer
export function napraviCqlFilter({ tip, vekOd, vekDo }) {
  const uslovi = [];

  if (tip !== "svi") {
    uslovi.push(`tip = '${tip}'`);
  }
  if (vekOd !== POCETNI_FILTER.vekOd || vekDo !== POCETNI_FILTER.vekDo) {
    uslovi.push(`vek BETWEEN ${vekOd} AND ${vekDo}`);
  }

  // undefined = "bez filtera" -> OpenLayers tada uopšte ne šalje parametar
  return uslovi.length > 0 ? uslovi.join(" AND ") : undefined;
}
