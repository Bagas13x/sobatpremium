export default function manifest() {
  return {
    id: '/',
    name: 'Sobat Premium',
    short_name: 'Sobat',
    description: 'Aplikasi premium harga pelajar.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F7F8FC',
    theme_color: '#3A55C4',
    icons: [
      { src: '/pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
    ]
  };
}