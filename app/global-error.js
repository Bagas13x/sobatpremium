'use client';
import './globals.css';
import MaintenanceScreen from '@/components/MaintenanceScreen';

export default function GlobalError({ reset }) {
  return (
    <html lang="id">
      <body>
        <MaintenanceScreen reset={reset} />
      </body>
    </html>
  );
}
