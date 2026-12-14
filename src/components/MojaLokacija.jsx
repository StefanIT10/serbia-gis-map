export default function MojaLokacija({
  aktivna,
  setAktivna,
  lokacija,
  greska,
  onCentriraj,
  onCrkveOkoMene,
}) {
  return (
    <section>
      <h2>Moja lokacija</h2>

      <button
        className={`dugme ${aktivna ? "aktivno-lokacija" : "sekundarno"}`}
        onClick={() => setAktivna(!aktivna)}
      >
        {aktivna ? "📍 Sakrij moju lokaciju" : "📍 Prikaži moju lokaciju"}
      </button>

      {aktivna && !lokacija && !greska && (
        <p className="napomena">Određujem lokaciju…</p>
      )}
      {greska && <p className="napomena greska">{greska}</p>}

      {lokacija && (
        <>
          <p className="napomena">
            Tačnost: ±{Math.round(lokacija.tacnost)} m
          </p>
          <div className="merenje-dugmad">
            <button className="dugme sekundarno" onClick={onCentriraj}>
              Centriraj
            </button>
            <button className="dugme sekundarno" onClick={onCrkveOkoMene}>
              Crkve oko mene
            </button>
          </div>
        </>
      )}
    </section>
  );
}
