import {
  PODLOGE,
  GEO_SLOJEVI,
  POCETNI_FILTER,
  legendaUrl,
} from "../map/slojevi.js";

const VEKOVI = [12, 13, 14, 15, 16, 17, 18, 19, 20];

export default function Panel({
  podloga,
  setPodloga,
  vidljivost,
  setVidljivost,
  providnost,
  setProvidnost,
  filter,
  setFilter,
  onCelaSrbija,
  children,
}) {
  const promeniFilter = (polje, vrednost) =>
    setFilter((prethodni) => ({ ...prethodni, [polje]: vrednost }));

  return (
    <aside className="panel">
      <h1>Prostorni prikaz Srbije</h1>

      {/* ---------- PODLOGE ---------- */}
      <section>
        <h2>Osnovna mapa</h2>
        {PODLOGE.map((p) => (
          <label key={p.id} className={p.uskoro ? "uskoro" : ""}>
            <input
              type="radio"
              name="podloga"
              checked={podloga === p.id}
              disabled={p.uskoro}
              onChange={() => setPodloga(p.id)}
            />{" "}
            {p.naslov}
          </label>
        ))}
      </section>

      {/* ---------- SLOJEVI + PROVIDNOST ---------- */}
      <section>
        <h2>Slojevi (GeoServer)</h2>
        {GEO_SLOJEVI.map((s) => (
          <div key={s.id} className="sloj">
            <label>
              <input
                type="checkbox"
                checked={vidljivost[s.id]}
                onChange={(e) =>
                  setVidljivost((prethodno) => ({
                    ...prethodno,
                    [s.id]: e.target.checked,
                  }))
                }
              />{" "}
              {s.naslov}
            </label>

            <div className="providnost">
              <input
                type="range"
                min="0"
                max="100"
                value={providnost[s.id]}
                disabled={!vidljivost[s.id]}
                onChange={(e) =>
                  setProvidnost((prethodno) => ({
                    ...prethodno,
                    [s.id]: Number(e.target.value),
                  }))
                }
              />
              <span>{providnost[s.id]}%</span>
            </div>
          </div>
        ))}
      </section>

      {/* ---------- FILTER (CQL) ---------- */}
      <section>
        <h2>Filter: crkve i manastiri</h2>

        <label className="polje">
          Tip objekta
          <select
            value={filter.tip}
            onChange={(e) => promeniFilter("tip", e.target.value)}
          >
            <option value="svi">Svi</option>
            <option value="manastir">Manastiri</option>
            <option value="crkva">Crkve</option>
            <option value="hram">Hramovi</option>
          </select>
        </label>

        <div className="vekovi">
          <label className="polje">
            Od veka
            <select
              value={filter.vekOd}
              onChange={(e) => promeniFilter("vekOd", Number(e.target.value))}
            >
              {VEKOVI.filter((v) => v <= filter.vekDo).map((v) => (
                <option key={v} value={v}>
                  {v}.
                </option>
              ))}
            </select>
          </label>

          <label className="polje">
            Do veka
            <select
              value={filter.vekDo}
              onChange={(e) => promeniFilter("vekDo", Number(e.target.value))}
            >
              {VEKOVI.filter((v) => v >= filter.vekOd).map((v) => (
                <option key={v} value={v}>
                  {v}.
                </option>
              ))}
            </select>
          </label>
        </div>

        <button
          className="dugme sekundarno"
          onClick={() => setFilter(POCETNI_FILTER)}
        >
          Poništi filter
        </button>
      </section>

      {children}

      {/* ---------- LEGENDA (GetLegendGraphic) ---------- */}
      <section>
        <h2>Legenda</h2>
        {GEO_SLOJEVI.filter((s) => vidljivost[s.id]).map((s) => (
          <div key={s.id} className="legenda-stavka">
            <div className="legenda-naslov">{s.naslov}</div>
            <img src={legendaUrl(s)} alt={`Legenda: ${s.naslov}`} />
          </div>
        ))}
      </section>

      <button className="dugme" onClick={onCelaSrbija}>
        Prikaži celu Srbiju
      </button>
    </aside>
  );
}
