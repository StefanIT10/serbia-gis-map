const ALATI = [
  { id: "duzina", naslov: "📏 Dužina" },
  { id: "povrsina", naslov: "⬠ Površina" },
];

export default function Merenje({ alat, setAlat, onObrisi }) {
  return (
    <section>
      <h2>Merenje</h2>

      <div className="merenje-dugmad">
        {ALATI.map((a) => (
          <button
            key={a.id}
            className={`dugme ${alat === a.id ? "aktivno-merenje" : "sekundarno"}`}
            onClick={() => setAlat(alat === a.id ? null : a.id)}
          >
            {a.naslov}
          </button>
        ))}
      </div>

      {alat && (
        <p className="napomena">
          Klikći po mapi da dodaješ temena, <b>dvoklik</b> završava merenje,{" "}
          <b>Esc</b> prekida.
        </p>
      )}

      <button className="dugme sekundarno" onClick={onObrisi}>
        Obriši merenja
      </button>
    </section>
  );
}
