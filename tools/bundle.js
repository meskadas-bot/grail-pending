// Inline style.css and js/*.js into one standalone HTML file: dist/grail-pending.html
// Usage: node tools/bundle.js
const fs = require('fs');
const path = require('path');
const rootDir = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(rootDir, 'style.css'), 'utf8');
html = html.replace(/<link rel="stylesheet" href="style\.css[^"]*">/, () => `<style>\n${css}</style>`);
html = html.replace(/<script src="(js\/[^"?]+)(\?[^"]*)?"><\/script>/g, (_, f) => `<script>\n${fs.readFileSync(path.join(rootDir, f), 'utf8')}</script>`);
// the single-file preview is not an installable app: drop the manifest, icons and service worker hookup
html = html.replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n?/g, '');
fs.mkdirSync(path.join(rootDir, 'dist'), { recursive: true });
fs.writeFileSync(path.join(rootDir, 'dist', 'grail-pending.html'), html);
console.log('wrote dist/grail-pending.html', html.length, 'bytes');
