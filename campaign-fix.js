// Run after all classic sheet extensions have been assembled. The template
// keeps controls and scripts inert until the campaign has been verified.
const fs = require('node:fs');
const file = 'dist/sheet.html';
const html = fs.readFileSync(file,'utf8');
const version = process.env.QUIMERA_RELEASE || '34';
fs.cpSync('novo','dist/novo',{recursive:true});
if (!html.includes('<body>') || !html.includes('</body>')) throw Error('Estrutura da ficha mudou');
fs.writeFileSync(file,html.replace('<body>', '<body><template id="classic-sheet">')
  .replace('</body>',`</template>
    <div id="loading" role="status" style="padding:30px;text-align:center">Abrindo ficha…</div>
    <script src="/novo/rules.js?v=${version}"></script>
    <script src="/novo/route.js?v=${version}"></script></body>`));
