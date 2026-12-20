import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({plugins:[react(),tailwindcss()],server:{strictPort:true,proxy:{'/api':{target:process.env.ELVIS_API??'http://127.0.0.1:8123'}}},test:{include:['src/**/*.test.ts']}})
