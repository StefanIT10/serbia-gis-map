const IKONE = { manastir: "▲", crkva: "●", hram: "★" };

export default function ProstorniUpit({
  aktivan,
  setAktivan,
  radijus,
  setRadijus,
  rezultati,
  status,
  onOcisti,
  onIzaberi,
}) {
  const prikaziRezultate =
    status === "gotovo" || (status === "ucitavanje" && rezultati.length > 0);

  return (
    <section>
      <h2>Prostorni upit (WFS)</h2>

      <button
        className={`dugme ${aktivan ? "aktivno" : "sekundarno"}`}
        onClick={() => setAktivan(!aktivan)}
      >
        {aktivan ? "Klikni na mapu… (isključi)" : "Pronađi objekte oko tačke"}
      </button>

      <label className="polje radijus">
        Radijus: {radijus} km
        <input
          type="range"
          min="5"
          max="150"
          step="5"
          value={radijus}
          onChange={(e) => setRadijus(Number(e.target.value))}
        />
      </label>

      {/* "Pretražujem…" samo za prvi upit; kasnije stari rezultati ostaju
          vidljivi dok ne stignu novi, pa lista ne nestaje i ne treperi */}
      {status === "ucitavanje" && rezultati.length === 0 && (
        <p className="napomena">Pretražujem…</p>
      )}
      {status === "greska" && (
        <p className="napomena greska">Greška pri WFS upitu (vidi Console).</p>
      )}

      {prikaziRezultate && (
        <>
          <p className="napomena">
            Pronađeno objekata: {rezultati.length}
            {status === "ucitavanje" && " (osvežavam…)"}
          </p>
          <ul className="rezultati">
            {rezultati.map((r) => (
              <li key={r.id} onClick={() => onIzaberi(r)}>
                <span className="ikona">{IKONE[r.tip]}</span>
                <span className="naziv">{r.naziv}</span>
                <span className="km">{r.rastojanjeKm.toFixed(1)} km</span>
              </li>
            ))}
          </ul>
          <button className="dugme sekundarno" onClick={onOcisti}>
            Očisti
          </button>
        </>
      )}
    </section>
  );
}
