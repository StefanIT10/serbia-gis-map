import Geolocation from "ol/Geolocation.js";
import Feature from "ol/Feature.js";
import Point from "ol/geom/Point.js";
import { Style, Stroke, Fill, Circle as CircleStyle } from "ol/style.js";

// ---------- stil: plava tačka + providan krug tačnosti (kao na Google/Apple mapama) ----------
const STIL_TACNOST = new Style({
  fill: new Fill({ color: "rgba(37, 99, 235, 0.12)" }),
  stroke: new Stroke({ color: "rgba(37, 99, 235, 0.5)", width: 1 }),
});

const STIL_POZICIJA = new Style({
  image: new CircleStyle({
    radius: 8,
    fill: new Fill({ color: "#2563eb" }),
    stroke: new Stroke({ color: "#ffffff", width: 3 }),
  }),
});

export function stilLokacije(feature) {
  return feature.get("vrsta") === "tacnost" ? STIL_TACNOST : STIL_POZICIJA;
}

// prevod standardnih kodova greške Geolocation API-ja
const GRESKE = {
  1: "Pristup lokaciji je odbijen. Dozvoli ga u browseru (ikonica pored adrese).",
  2: "Lokacija trenutno nije dostupna.",
  3: "Isteklo je vreme za određivanje lokacije.",
};

/**
 * Uključuje praćenje lokacije korisnika.
 * Koristi browserov Geolocation API (GPS na telefonu, Wi-Fi / IP na računaru).
 * @returns {() => void} funkcija koja isključuje praćenje (za useEffect cleanup)
 */
export function pratiLokaciju(map, izvor, { onPozicija, onGreska }) {
  const geolokacija = new Geolocation({
    // OpenLayers sam preračunava lat/lon iz browsera u projekciju mape (EPSG:3857)
    projection: map.getView().getProjection(),
    trackingOptions: { enableHighAccuracy: true },
  });

  const tacka = new Feature({ vrsta: "pozicija" });
  const krugTacnosti = new Feature({ vrsta: "tacnost" });
  izvor.addFeatures([krugTacnosti, tacka]);

  geolokacija.on("change:position", () => {
    const koordinata = geolokacija.getPosition();
    tacka.setGeometry(koordinata ? new Point(koordinata) : undefined);
    onPozicija(koordinata, geolokacija.getAccuracy());
  });

  // poligon kruga tačnosti (poluprečnik = procenjena greška u metrima)
  geolokacija.on("change:accuracyGeometry", () => {
    krugTacnosti.setGeometry(geolokacija.getAccuracyGeometry() ?? undefined);
  });

  geolokacija.on("error", (greska) => {
    onGreska(GRESKE[greska.code] ?? greska.message);
  });

  geolokacija.setTracking(true); // browser tad pita korisnika za dozvolu

  return () => {
    geolokacija.setTracking(false);
    izvor.clear();
  };
}
