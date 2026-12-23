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
  const title = payload.notification?.title || 'EduHadir';
  const options = {
    body: payload.notification?.body || 'Ada pembaruan kehadiran siswa.',
    icon: payload.notification?.icon || './icon-192.png',
    badge: payload.notification?.badge || './icon-192.png',
    data: payload.data || {}
  };

  self.registration.showNotification(title, options);
});
