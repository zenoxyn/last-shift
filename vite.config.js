import {defineConfig} from 'vite'
const allowedHosts=process.env.CODEX_PREVIEW_HOST?[process.env.CODEX_PREVIEW_HOST]:[]
export default defineConfig({server:{allowedHosts},preview:{allowedHosts}})
