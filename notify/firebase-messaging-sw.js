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
  const data = payload?.data || {};
  const title = data.title || payload?.notification?.title || 'EduHadir';
  const body = data.body || payload?.notification?.body || 'Ada pembaruan kehadiran siswa.';
  const tagParts = [
    'eduhadir',
    data.kode_aktivasi || 'notif',
    data.tanggal || '',
    data.status_kehadiran || '',
    data.waktu || ''
  ].filter(Boolean);

  const options = {
    body,
    icon: data.icon || '/notify/icon-192.png',
    badge: data.badge || '/notify/icon-192.png',
    tag: tagParts.join('-'),
    renotify: true,
    data: {
      ...data,
      url: data.url || '/notify/'
    }
  };

  return self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/notify/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && client.url.includes('/notify') && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
