'use client';
import './globals.css';

export default function GlobalError({ reset }) {
  return (
    <html lang="id">
      <body>
        <main className="wrap" style={{ padding: '80px 0' }}>
          <section className="panel" role="alert">
            <h1 className="h2">Waduh, halaman ini lagi ngadat.</h1>
            <p className="muted" style={{ margin: '14px 0 20px' }}>Ada kendala pas buka datanya. Coba lagi sebentar, ya.</p>
            <button type="button" className="btn btn-blue" onClick={reset}>Coba lagi</button>
          </section>
        </main>
      </body>
    </html>
  );
}
