// 生成 fs-test.html：从正式 phone.html 复制，只改全屏相关的 meta 和布局。
// 不碰数据存储、角色卡、世界书逻辑。
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DEPLOY = path.join(ROOT, '_deploy');
const SRC = path.join(ROOT, 'phone.html');
const OUT = path.join(DEPLOY, 'fs-test.html');
const MANIFEST = path.join(DEPLOY, 'manifest-fs-test.webmanifest');

const css = fs.readFileSync(path.join(__dirname, 'fs-test.css'), 'utf8').trim();
const js = fs.readFileSync(path.join(__dirname, 'fs-test.js'), 'utf8').trim();

let html = fs.readFileSync(SRC, 'utf8');

html = html.replace(/<meta\s+name="apple-mobile-web-app-status-bar-style"[^>]*>\s*/gi, '');
html = html.replace(/<link\s+rel="manifest"\s+href="\/manifest\.json"\s*\/?>\s*/gi, '');

const swBlocker = `<script>
/* FS-TEST: 禁止注册正式版 Service Worker，避免测试页污染正式缓存 */
(function(){
  try {
    if (navigator.serviceWorker) {
      navigator.serviceWorker.register = function(){
        return Promise.resolve({ scope: '/', active: null, installing: null, waiting: null, addEventListener: function(){}, update: function(){ return Promise.resolve(); } });
      };
    }
  } catch (e) {}
})();
</script>`;
if (!html.includes('<meta charset="UTF-8" />')) throw new Error('charset meta not found');
html = html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n${swBlocker}`);

const headExtra = `<meta name="apple-mobile-web-app-status-bar-style" content="black" />
<meta name="apple-mobile-web-app-title" content="言言机测试" />
<link rel="manifest" href="/manifest-fs-test.webmanifest" />`;
const capable = '<meta name="apple-mobile-web-app-capable" content="yes" />';
if (html.includes(capable)) {
  html = html.replace(capable, `${capable}\n${headExtra}`);
} else {
  const viewport = /<meta\s+name="viewport"[^>]*>/i;
  if (!viewport.test(html)) throw new Error('viewport meta not found');
  html = html.replace(viewport, (m) => `${m}\n${headExtra}`);
}

html = html.replace(/<title>言言机<\/title>/, '<title>言言机 · 全屏测试</title>');
html = html.replace(/<meta\s+name="apple-mobile-web-app-title"\s+content="言言机"\s*\/?>/g, '<meta name="apple-mobile-web-app-title" content="言言机测试" />');
html = html.replace(/<meta\s+name="theme-color"\s+content="#15171b"\s*\/?>/g, '<meta name="theme-color" content="#000000" />');

const block = `<style id="fs-test-style">\n${css}\n</style>\n${js}`;
if (!html.includes('</body>')) throw new Error('body end not found');
html = html.replace('</body>', `${block}\n</body>`);

fs.mkdirSync(DEPLOY, { recursive: true });
fs.writeFileSync(OUT, html, 'utf8');

const manifest = {
  name: '言言机 · 全屏测试',
  short_name: '言言测试',
  description: '全屏与状态栏测试版，不影响正式版',
  id: '/fs-test.html',
  start_url: '/fs-test.html',
  scope: '/',
  display: 'standalone',
  display_override: ['standalone'],
  background_color: '#000000',
  theme_color: '#000000',
  orientation: 'portrait',
  categories: ['entertainment', 'social'],
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ],
};
fs.writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

console.log(`wrote ${path.relative(ROOT, OUT)} (${fs.statSync(OUT).size} bytes)`);
console.log(`wrote ${path.relative(ROOT, MANIFEST)}`);
