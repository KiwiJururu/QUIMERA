const fs=require('node:fs');
const demo=process.env.QUIMERA_DEMO==='1'||process.env.VERCEL_ENV==='preview'||process.env.VERCEL_GIT_COMMIT_REF==='novo-quimera';
if(demo){
  fs.mkdirSync('dist/preview',{recursive:true});
  fs.copyFileSync('preview/demo.js','dist/preview/demo.js');
  for(const file of ['dist/index.html','dist/sheet.html']){
    const html=fs.readFileSync(file,'utf8');
    fs.writeFileSync(file,html.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2/g,'/preview/demo.js')
      .replaceAll('https://zdhztatcmxxpehbqhvat.supabase.co','https://demo.invalid')
      .replaceAll('sb_publishable_afNazfZ4b57Oggo6VAK3Rg_p8jdsV1A','demo-not-a-key')
      .replaceAll('● online','● demonstração').replaceAll('tempo real','local'));
  }
  const route='dist/novo/route.js';
  fs.writeFileSync(route,fs.readFileSync(route,'utf8')
    .replaceAll('https://zdhztatcmxxpehbqhvat.supabase.co','https://demo.invalid')
    .replaceAll('sb_publishable_afNazfZ4b57Oggo6VAK3Rg_p8jdsV1A','demo-not-a-key')
    .replaceAll('zdhztatcmxxpehbqhvat','demo-preview'));
  console.log('Prévia isolada em modo demonstração, sem acesso ao Supabase real.');
}
