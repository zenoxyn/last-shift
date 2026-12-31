import {defineConfig} from 'vite'
const allowedHosts=process.env.CODEX_PREVIEW_HOST?[process.env.CODEX_PREVIEW_HOST]:[]
export default defineConfig({
 server:{allowedHosts},preview:{allowedHosts},
 // Let the inline startup screen paint while the extracted game CSS downloads.
 plugins:[{
  name:'nonblocking-menu-css', apply:'build',
  transformIndexHtml:{order:'post',handler:html=>html.replace('<link rel="stylesheet"','<link rel="stylesheet" id="gameStyle" media="print"')}
 }]
})
