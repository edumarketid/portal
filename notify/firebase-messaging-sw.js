importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyApgeBZAxoiOgrZyQwFigG6x3BhocJvXsw',
  authDomain: 'notify-eduhadir.firebaseapp.com',
  projectId: 'notify-eduhadir',
  storageBucket: 'notify-eduhadir.firebasestorage.app',
  messagingSenderId: '42929558053',
  appId: '1:42929558053:web:c7ce6e3c1f637301e665cc'
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  // Jika payload sudah punya `notification`, FCM Web Push biasanya menampilkannya otomatis.
  // Tampilkan manual hanya untuk pesan data-only agar tidak gagal/dobel.
  if (payload && payload.notification) return;

  const data = payload?.data || {};
  const title = data.title || 'EduHadir';
  const options = {
    body: data.body || 'Ada pembaruan kehadiran siswa.',
    icon: '/notify/icon-192.png',
    badge: '/notify/icon-192.png',
    data
  };

  return self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/notify/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
