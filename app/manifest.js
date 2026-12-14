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
      { src: '/app-icon-192.jpg', sizes: '192x192', type: 'image/jpeg', purpose: 'any' },
      { src: '/app-icon-512.jpg', sizes: '512x512', type: 'image/jpeg', purpose: 'any maskable' }
    ]
  };
}