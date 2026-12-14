import { useEffect, useRef, useState } from "react";
import Map from "ol/Map.js";
import View from "ol/View.js";
import Overlay from "ol/Overlay.js";
import {
  defaults as defaultControls,
  ScaleLine,
  MousePosition,
} from "ol/control.js";
import { fromLonLat, toLonLat, transformExtent } from "ol/proj.js";
import VectorLayer from "ol/layer/Vector.js";
import VectorSource from "ol/source/Vector.js";
import Feature from "ol/Feature.js";
import Point from "ol/geom/Point.js";

import { verskiObjektiURadijusu, stilUpita } from "./map/prostorniUpit.js";
import ProstorniUpit from "./components/ProstorniUpit.jsx";
import {
  pokreniMerenje,
  obrisiMerenja,
  stilMerenja,
} from "./map/merenje.js";
import Merenje from "./components/Merenje.jsx";
import { pratiLokaciju, stilLokacije } from "./map/lokacija.js";
import MojaLokacija from "./components/MojaLokacija.jsx";

import "ol/ol.css";
import "./App.css";

import {
  GEO_SLOJEVI,
  POCETNI_FILTER,
  napraviPodloge,
  napraviGeoSlojeve,
  napraviCqlFilter,
} from "./map/slojevi.js";
import Panel from "./components/Panel.jsx";

// Obuhvat Srbije: zadat u stepenima, preračunat u Web Mercator (metri)
const OBUHVAT_SRBIJE = transformExtent(
  [18.8, 41.8, 23.1, 46.3],
  "EPSG:4326",
  "EPSG:3857",
);

export default function App() {
  // --- reference na DOM i OpenLayers objekte ---
  const mapDivRef = useRef(null);
  const mapRef = useRef(null);
  const podlogeRef = useRef({});
  const slojeviRef = useRef([]);
  const popupRef = useRef(null);
  const overlayRef = useRef(null);
  // --- prostorni upit ---
  const upitIzvorRef = useRef(null); // VectorSource sa krugom i rezultatima
  const upitFnRef = useRef(null); // funkcija upita (da je zovemo iz efekata)
  const posledniCentarRef = useRef(null); // gde je poslednji put kliknuto
  const brojacZahtevaRef = useRef(0); // za ignorisanje zastarelih odgovora
  const rezimRef = useRef(false);
  const radijusRef = useRef(50);
  const filterRef = useRef(POCETNI_FILTER);

  const [rezimUpita, setRezimUpita] = useState(false);
  const [radijus, setRadijus] = useState(50);
  const [rezultati, setRezultati] = useState([]);
  const [upitStatus, setUpitStatus] = useState("");

  // --- merenje ---
  const merenjeIzvorRef = useRef(null); // VectorSource sa nacrtanim merenjima
  const merenjeRef = useRef(null); // trenutni alat, za naKlik (stale closure)
  const [alatMerenja, setAlatMerenja] = useState(null); // null | 'duzina' | 'povrsina'

  // --- moja lokacija ---
  const lokacijaIzvorRef = useRef(null); // VectorSource sa tačkom i krugom tačnosti
  const [lokacijaAktivna, setLokacijaAktivna] = useState(false);
  const [lokacija, setLokacija] = useState(null); // { koordinata, tacnost } ili null
  const [lokacijaGreska, setLokacijaGreska] = useState(null);

  // --- stanje UI-ja ---
  const [podloga, setPodloga] = useState("osm");
  const [vidljivost, setVidljivost] = useState(() =>
    Object.fromEntries(GEO_SLOJEVI.map((s) => [s.id, s.vidljiv])),
  );
  const [providnost, setProvidnost] = useState(() =>
    Object.fromEntries(
      GEO_SLOJEVI.map((s) => [s.id, Math.round((s.providnost ?? 1) * 100)]),
    ),
  );
  const [filter, setFilter] = useState(POCETNI_FILTER);
  const [info, setInfo] = useState(null);

  // 1) Kreiranje mape — samo jednom
  useEffect(() => {
    const podloge = napraviPodloge();
    const geoSlojevi = napraviGeoSlojeve();

    const overlay = new Overlay({
      element: popupRef.current,
      positioning: "bottom-center",
      offset: [0, -12],
      autoPan: { animation: { duration: 250 } },
    });

    // kontrole: podrazumevane (zoom, atribucije) + razmera + koordinate kursora
    const kontrole = defaultControls().extend([
      new ScaleLine({ units: "metric", bar: true, text: true, minWidth: 120 }),
      new MousePosition({
        projection: "EPSG:4326", // prikazuj u stepenima, iako mapa radi u 3857
        coordinateFormat: (k) =>
          `${k[1].toFixed(4)}° N   ${k[0].toFixed(4)}° E`,
        placeholder: "Pomeri kursor preko mape",
      }),
    ]);
    // vektorski sloj za rezultate prostornog upita — crta ga browser
    const upitIzvor = new VectorSource();
    const upitSloj = new VectorLayer({
      source: upitIzvor,
      style: stilUpita,
      zIndex: 100, // uvek iznad WMS slojeva
    });
    // vektorski sloj za merenja — takođe ga crta browser
    const merenjeIzvor = new VectorSource();
    const merenjeSloj = new VectorLayer({
      source: merenjeIzvor,
      style: stilMerenja,
      zIndex: 101,
    });
    // vektorski sloj za moju lokaciju — uvek na vrhu
    const lokacijaIzvor = new VectorSource();
    const lokacijaSloj = new VectorLayer({
      source: lokacijaIzvor,
      style: stilLokacije,
      zIndex: 102,
    });
    const map = new Map({
      target: mapDivRef.current,
      layers: [
        ...Object.values(podloge),
        ...geoSlojevi,
        upitSloj,
        merenjeSloj,
        lokacijaSloj,
      ],
      overlays: [overlay],
      controls: kontrole,
      view: new View({ center: fromLonLat([20.9, 44.0]), zoom: 7 }),
    });

    // --- prostorni upit (WFS) ---
    async function prostorniUpit(koordinata) {
      posledniCentarRef.current = koordinata;
      const mojBroj = ++brojacZahtevaRef.current;
      setUpitStatus("ucitavanje");

      try {
        const { krug, objekti } = await verskiObjektiURadijusu(
          toLonLat(koordinata),
          radijusRef.current,
          napraviCqlFilter(filterRef.current),
        );

        // ako je u međuvremenu poslat noviji zahtev, ovaj odgovor je zastareo
        if (mojBroj !== brojacZahtevaRef.current) return;

        const centar = new Feature({
          geometry: new Point(koordinata),
          vrsta: "centar",
        });
        upitIzvor.clear();
        upitIzvor.addFeatures([krug, centar, ...objekti]);

        setRezultati(
          objekti.map((f) => ({
            id: f.getId(),
            naziv: f.get("naziv"),
            tip: f.get("tip"),
            rastojanjeKm: f.get("rastojanjeKm"),
            koordinata: f.getGeometry().getCoordinates(),
          })),
        );
        setUpitStatus("gotovo");
      } catch (greska) {
        console.error(greska);
        setUpitStatus("greska");
      }
    }

    // --- klik: GetFeatureInfo ---
    async function naKlik(evt) {
      // dok se meri, klikovi služe za crtanje — ne otvaramo popup
      if (merenjeRef.current) return;

      // u režimu upita klik NE otvara popup, nego pokreće WFS upit
      if (rezimRef.current) {
        prostorniUpit(evt.coordinate);
        return;
      }
      const view = map.getView();
      const kandidati = geoSlojevi
        .filter((s) => s.getVisible() && s.get("upit"))
        .reverse();

      for (const sloj of kandidati) {
        const url = sloj
          .getSource()
          .getFeatureInfoUrl(
            evt.coordinate,
            view.getResolution(),
            view.getProjection(),
            { INFO_FORMAT: "application/json", FEATURE_COUNT: 1, BUFFER: 8 },
          );
        if (!url) continue;

        try {
          const odgovor = await fetch(url);
          const geojson = await odgovor.json();

          if (geojson.features && geojson.features.length > 0) {
            const atributi = geojson.features[0].properties;
            const { naslovPolje, polja, formati = {} } = sloj.get("upit");

            setInfo({
              sloj: sloj.get("naslov"),
              naslov: atributi[naslovPolje],
              redovi: Object.entries(polja)
                .filter(
                  ([kljuc]) =>
                    atributi[kljuc] != null && atributi[kljuc] !== "",
                )
                .map(([kljuc, oznaka]) => [
                  oznaka,
                  formati[kljuc]
                    ? formati[kljuc](atributi[kljuc]) // npr. "12. vek", "344.8 km²"
                    : atributi[kljuc],
                ]),
            });
            overlay.setPosition(evt.coordinate);
            return;
          }
        } catch (greska) {
          console.error("GetFeatureInfo greška:", greska);
        }
      }

      setInfo(null);
      overlay.setPosition(undefined);
    }

    map.on("singleclick", naKlik);

    mapRef.current = map;
    overlayRef.current = overlay;
    podlogeRef.current = podloge;
    slojeviRef.current = geoSlojevi;
    upitIzvorRef.current = upitIzvor;
    upitFnRef.current = prostorniUpit;
    merenjeIzvorRef.current = merenjeIzvor;
    lokacijaIzvorRef.current = lokacijaIzvor;

    return () => {
      map.un("singleclick", naKlik);
      map.setTarget(undefined);
    };
  }, []);

  // 2) Stanje -> OpenLayers: podloga
  useEffect(() => {
    Object.entries(podlogeRef.current).forEach(([id, sloj]) => {
      sloj.setVisible(id === podloga);
    });
  }, [podloga]);

  // 3) Stanje -> OpenLayers: vidljivost slojeva
  useEffect(() => {
    slojeviRef.current.forEach((sloj) => {
      sloj.setVisible(vidljivost[sloj.get("id")]);
    });
  }, [vidljivost]);

  // 4) Stanje -> OpenLayers: providnost slojeva
  useEffect(() => {
    slojeviRef.current.forEach((sloj) => {
      sloj.setOpacity(providnost[sloj.get("id")] / 100);
    });
  }, [providnost]);

  // 5) Stanje -> GeoServer: CQL filter
  useEffect(() => {
    filterRef.current = filter;

    const sloj = slojeviRef.current.find(
      (s) => s.get("id") === "verski_objekti",
    );
    if (!sloj) return;
    sloj.getSource().updateParams({ CQL_FILTER: napraviCqlFilter(filter) });

    // ako postoji aktivan prostorni upit, ponovi ga sa novim filterom
    if (posledniCentarRef.current)
      upitFnRef.current?.(posledniCentarRef.current);
  }, [filter]);

  // 6) režim upita: samo ga zapamti u ref (za naKlik)
  useEffect(() => {
    rezimRef.current = rezimUpita;
  }, [rezimUpita]);

  // 8) alat za merenje: uključi Draw interakciju; cleanup je isključuje
  useEffect(() => {
    merenjeRef.current = alatMerenja;
    if (!alatMerenja) return;
    return pokreniMerenje(mapRef.current, merenjeIzvorRef.current, alatMerenja);
  }, [alatMerenja]);

  // 7) promena radijusa: ponovi poslednji upit sa novim radijusom.
  // Zahtev se šalje tek kad klizač miruje 300 ms (debounce), a ne na svaki
  // korak od 5 km; cleanup otkazuje tajmer ako se klizač pomeri ponovo.
  useEffect(() => {
    radijusRef.current = radijus;
    if (!posledniCentarRef.current) return;
    const tajmer = setTimeout(
      () => upitFnRef.current?.(posledniCentarRef.current),
      300,
    );
    return () => clearTimeout(tajmer);
  }, [radijus]);

  // 9) moja lokacija: uključi praćenje; cleanup ga isključuje
  useEffect(() => {
    if (!lokacijaAktivna) return;

    let prvaPozicija = true;
    return pratiLokaciju(mapRef.current, lokacijaIzvorRef.current, {
      onPozicija: (koordinata, tacnost) => {
        setLokacija(koordinata ? { koordinata, tacnost } : null);
        setLokacijaGreska(null);
        // na prvu poziciju zumiraj na korisnika
        if (koordinata && prvaPozicija) {
          prvaPozicija = false;
          mapRef.current
            .getView()
            .animate({ center: koordinata, zoom: 14, duration: 800 });
        }
      },
      onGreska: (poruka) => setLokacijaGreska(poruka),
    });
  }, [lokacijaAktivna]);

  // --- handleri: posledice korisničke akcije rešavamo ODMAH, ne u efektu ---
  function promeniFilter(azuriranje) {
    setFilter(azuriranje); // prima i vrednost i funkciju (prethodni => novi)
    zatvoriPopup(); // objekat iz popup-a možda više nije prikazan
  }

  function promeniRezimUpita(ukljucen) {
    setRezimUpita(ukljucen);
    if (ukljucen) {
      setAlatMerenja(null); // upit i merenje ne mogu istovremeno
      zatvoriPopup();
    }
  }

  function promeniAlatMerenja(alat) {
    setAlatMerenja(alat);
    if (alat) {
      setRezimUpita(false); // upit i merenje ne mogu istovremeno
      zatvoriPopup();
    }
  }

  function promeniLokaciju(ukljucena) {
    setLokacijaAktivna(ukljucena);
    if (!ukljucena) {
      setLokacija(null);
      setLokacijaGreska(null);
    }
  }

  function centrirajNaMene() {
    if (!lokacija) return;
    mapRef.current
      .getView()
      .animate({ center: lokacija.koordinata, zoom: 14, duration: 600 });
  }

  // prostorni upit (WFS) sa centrom na mojoj lokaciji umesto na kliku
  function crkveOkoMene() {
    if (!lokacija) return;
    upitFnRef.current(lokacija.koordinata);
    mapRef.current
      .getView()
      .animate({ center: lokacija.koordinata, zoom: 9, duration: 600 });
  }

  function prikaziCeluSrbiju() {
    mapRef.current
      .getView()
      .fit(OBUHVAT_SRBIJE, { duration: 600, padding: [20, 20, 20, 20] });
  }

  function ocistiUpit() {
    brojacZahtevaRef.current++; // odgovor koji možda još putuje biće ignorisan
    upitIzvorRef.current.clear();
    posledniCentarRef.current = null;
    setRezultati([]);
    setUpitStatus("");
  }

  function obrisiSvaMerenja() {
    obrisiMerenja(mapRef.current, merenjeIzvorRef.current);
  }

  function izaberiRezultat(r) {
    mapRef.current
      .getView()
      .animate({ center: r.koordinata, zoom: 12, duration: 600 });
  }

  function zatvoriPopup() {
    overlayRef.current?.setPosition(undefined);
    setInfo(null);
  }

  return (
    <div className="app">
      <Panel
        podloga={podloga}
        setPodloga={setPodloga}
        vidljivost={vidljivost}
        setVidljivost={setVidljivost}
        providnost={providnost}
        setProvidnost={setProvidnost}
        filter={filter}
        setFilter={promeniFilter}
        onCelaSrbija={prikaziCeluSrbiju}
      >
        <ProstorniUpit
          aktivan={rezimUpita}
          setAktivan={promeniRezimUpita}
          radijus={radijus}
          setRadijus={setRadijus}
          rezultati={rezultati}
          status={upitStatus}
          onOcisti={ocistiUpit}
          onIzaberi={izaberiRezultat}
        />
        <Merenje
          alat={alatMerenja}
          setAlat={promeniAlatMerenja}
          onObrisi={obrisiSvaMerenja}
        />
        <MojaLokacija
          aktivna={lokacijaAktivna}
          setAktivna={promeniLokaciju}
          lokacija={lokacija}
          greska={lokacijaGreska}
          onCentriraj={centrirajNaMene}
          onCrkveOkoMene={crkveOkoMene}
        />
      </Panel>

      <div className="mapa-omotac">
        <div
          ref={mapDivRef}
          className={`mapa ${rezimUpita || alatMerenja ? "rezim-upita" : ""}`}
        />
        {podloga === "google" && (
          <img
            className="google-logo"
            src="/google-maps-logo.png"
            alt="Google Maps"
          />
        )}
      </div>

      <div ref={popupRef} className="popup">
        {info && (
          <>
            <button className="popup-zatvori" onClick={zatvoriPopup}>
              ×
            </button>
            <div className="popup-sloj">{info.sloj}</div>
            <h3>{info.naslov}</h3>
            <table>
              <tbody>
                {info.redovi.map(([oznaka, vrednost]) => (
                  <tr key={oznaka}>
                    <th>{oznaka}</th>
                    <td>{vrednost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}
