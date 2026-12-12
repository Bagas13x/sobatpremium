'use client';

export default function MaintenanceScreen({ reset }) {
  return (
    <main className="maintenance-screen" role="alert">
      <section className="maintenance-card" aria-labelledby="maintenance-title">
        <span className="maintenance-spinner" aria-hidden="true" />
        <span className="eyebrow">SOBAT PREMIUM</span>
        <h1 id="maintenance-title" className="maintenance-title">Website Maintenance</h1>
        <p className="muted">Lagi ada kendala sebentar. Kami beresin dulu, ya.</p>
        {reset
          ? <button type="button" className="btn btn-blue" onClick={reset}>Coba lagi</button>
          : <a className="btn btn-blue" href="/">Coba lagi</a>}
      </section>
    </main>
  );
}
