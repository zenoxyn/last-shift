// Produce a portable HTML build for machines without Node or a local web server.
import fs from 'node:fs'
const read=p=>fs.readFileSync(p,'utf8')
const out=process.argv[2]||'dist/The-Last-Shift.html'
const embedded={}
for(const file of fs.readdirSync('public')){
 if(file.endsWith('.txt'))continue
 const type=file.endsWith('.mp3')?'audio/mpeg':file.endsWith('.svg')?'image/svg+xml':'image/webp'
 embedded['/'+file]='data:'+type+';base64,'+fs.readFileSync('public/'+file).toString('base64')
}
const fonts={}
for(const file of fs.readdirSync('dist/assets').filter(f=>f.endsWith('.woff2'))){
 fonts['/assets/'+file]='data:font/woff2;base64,'+fs.readFileSync('dist/assets/'+file).toString('base64')
}
let html=read('dist/index.html')
let script=read('dist'+html.match(/<script[^>]*src="([^"]+)"/)[1])
let css=read('dist'+html.match(/<link rel="stylesheet"[^>]*href="([^"]+)"/)[1])
css=css.replace(/url\(["']?([^"')]+)["']?\)/g,(_,src)=>'url('+(fonts[src]||embedded[src]||src)+')')
html=html.replace(/<link rel="preload"[^>]+>/,'').replace(/<link rel="stylesheet"[^>]+>/,()=>'<style>'+css+'</style>').replace(/<script [^>]+><\/script>/,'')
html=html.replace('<script id="startup">',tag=>'<script>window.embedded='+JSON.stringify(embedded)+'</script>'+tag)
html=html.replace('href="/favicon.svg"',()=>`href="${embedded['/favicon.svg']}"`)
html=html.replace('</body>',()=>'<script type="module">'+script.replace(/<\/script/gi,'<\\/script')+'</script></body>')
html=html.replace('</body>',()=>'<script type="text/plain" id="licenses">'+read('public/THIRD-PARTY.txt')+'</script></body>')
fs.writeFileSync(out,html)
