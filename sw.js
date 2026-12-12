// 小手机 PWA Service Worker：离线缓存 + 推送 + 版本清理
// 说明：页面/脚本/样式走同源缓存；聊天、Supabase、推送接口等 /api/ 请求一律不缓存。
var CACHE_PREFIX = 'momo-pwa-';
var BUILD = '';
try { BUILD = new URL(self.location.href).searchParams.get('v') || ''; } catch (e) {}
var CACHE = CACHE_PREFIX + (BUILD || 'dev');
var CORE = [
  '/phone',
  '/phone.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png'
];

function isCacheable(res) {
  return !!res && res.ok && res.status === 200 && res.type !== 'opaque';
}

function put(cache, request, response) {
  if (!isCacheable(response)) return;
  try { cache.put(request, response.clone()); } catch (e) {}
}

function offlinePage() {
  return new Response(
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    '<title>言言机 · 离线</title><style>' +
    'html,body{height:100%;margin:0;background:#15171b;color:#e8e8ea;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;}' +
    'body{display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;box-sizing:border-box;}' +
    '.box{max-width:300px}.cat{font-size:44px;margin-bottom:14px}.t{font-size:17px;font-weight:600;margin-bottom:8px}' +
    '.s{font-size:12.5px;line-height:1.7;color:#9a9aa2}.b{margin-top:18px;display:inline-block;padding:9px 16px;border-radius:10px;' +
    'background:#2c2c30;color:#fff;font-size:13px;text-decoration:none}</style></head><body><div class="box">' +
    '<div class="cat">🐈‍⬛</div><div class="t">现在没网，先歇一会儿</div>' +
    '<div class="s">小手机已经装好了，但这一页还没缓存到本机。<br>连上网打开一次，之后断网也能进入桌面。</div>' +
    '<a class="b" href="/phone">重新打开</a></div></body></html>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.allSettled(CORE.map(function (url) {
        return fetch(url, { cache: 'reload' }).then(function (res) {
          if (isCacheable(res)) return cache.put(url, res);
        });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE;
      }).map(function (key) { return caches.delete(key); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function networkFirst(request, fallbackUrl) {
  return caches.open(CACHE).then(function (cache) {
    return fetch(request).then(function (res) {
      put(cache, request, res);
      return res;
    }).catch(function () {
      return cache.match(request).then(function (cached) {
        if (cached) return cached;
        if (fallbackUrl) {
          return cache.match(fallbackUrl).then(function (page) {
            return page || cache.match('/phone.html');
          });
        }
        return null;
      });
    });
  }).then(function (res) {
    return res || (fallbackUrl ? offlinePage() : new Response('', { status: 504, statusText: 'Offline' }));
  });
}

function cacheFirst(request) {
  return caches.open(CACHE).then(function (cache) {
    return cache.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (res) {
        put(cache, request, res);
        return res;
      }).catch(function () {
        return new Response('', { status: 504, statusText: 'Offline' });
      });
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (!request || request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js' || url.pathname.indexOf('/api/') === 0) return;
  if (request.headers.get('range')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, '/phone'));
    return;
  }

  // 带 ?v= 的资源是不可变版本，直接吃缓存；其他同源静态资源先走网络，断网再回缓存。
  if (url.searchParams.has('v')) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(networkFirst(request));
  }
});

self.addEventListener('message', function (event) {
  var data = event.data || {};

  if (data.type === 'MOMO_CACHE_URLS' && Array.isArray(data.urls)) {
    var urls = data.urls.filter(function (url) {
      try {
        var u = new URL(url, self.location.href);
        return u.origin === self.location.origin && u.pathname.indexOf('/api/') !== 0 && u.pathname !== '/sw.js';
      } catch (e) { return false; }
    });
    event.waitUntil(
      caches.open(CACHE).then(function (cache) {
        return Promise.allSettled(urls.map(function (url) { return cache.add(url); }));
      })
    );
    return;
  }

  if (data.type === 'SKIP_WAITING') self.skipWaiting();
});

// ---------- 推送 ----------
self.addEventListener('push', function (event) {
  var payload = {};
  try {
    if (event.data) payload = event.data.json();
  } catch (e) {
    try { payload = { body: event.data ? event.data.text() : '' }; } catch (e2) {}
  }

  var title = payload.title || '小手机';
  var options = {
    body: payload.body || 'TA 发来一条消息',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: payload.tag || 'momo-message',
    renotify: true,
    data: { url: payload.url || '/phone.html?open=chat', charId: payload.charId || '', taskId: payload.taskId || '' }
  };

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      var active = false;
      for (var i = 0; i < list.length; i++) {
        if (list[i].visibilityState === 'visible' && list[i].focused) active = true;
        try { list[i].postMessage({ type: 'momo-push', payload: payload }); } catch (e) {}
      }
      if (active) return;
      return self.registration.showNotification(title, options);
    }).catch(function () {
      return self.registration.showNotification(title, options);
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var data = event.notification.data || {};
  var target = data.url || '/phone.html?open=chat';
  var charId = data.charId || '';
  var taskId = data.taskId || '';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var client = list[i];
        if ('focus' in client) {
          try { client.postMessage({ type: 'momo-open-chat', charId: charId, taskId: taskId }); } catch (e) {}
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
    })
  );
});
