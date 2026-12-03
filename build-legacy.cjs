'use strict';
// Legacy build (removed at the Solid cutover): inlines styles, fonts and scripts into one self-contained page, dist/index.html.
const fs = require('fs');
const path = require('path');
const root = __dirname;
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const CORE_PARTS = ['rules', 'play', 'match', 'setup', 'i18n'];           // same order as src/core.js
const UI_PARTS = fs.readdirSync(path.join(root, 'src/ui')).filter(f => f.endsWith('.js')).sort();

const fontDir = path.join(root, 'node_modules/@fontsource/titillium-web/files');
const fontFace = w => {
  const b64 = fs.readFileSync(path.join(fontDir, `titillium-web-latin-${w}-normal.woff2`)).toString('base64');
  return `@font-face{font-family:"Titillium Web";font-style:normal;font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${b64}) format("woff2")}`;
};
const css = '/* Titillium Web by Accademia di Belle Arti di Urbino, SIL Open Font License 1.1, https://openfontlicense.org */\n' +
  [400, 600, 700].map(fontFace).join('\n') + '\n' + read('src/styles.css');

const core = CORE_PARTS.map(p => `(function(){var module={};\n${read('src/core/' + p + '.js').replace(/^export default /m, 'module.exports = ')}\nmodule.exports(VB);})();`).join('\n');
const ui = UI_PARTS.map(f => `/* ---- ${f} ---- */\n` + read('src/ui/' + f)).join('\n');
const js = `'use strict';\nconst VB = {};\n${core}\n(function(){\n${ui}\n})();`;
if (/<\/script/i.test(js)) throw new Error('script would close early');

const html = read('src/index.template.html').replace('/*{{CSS}}*/', () => css).replace('/*{{JS}}*/', () => js);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/index.html'), html);
fs.writeFileSync(path.join(root, 'index.html'), html);                    // the copy GitHub Pages serves from the repository root
if (require.main === module) console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
