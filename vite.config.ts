import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { fileURLToPath } from 'node:url'
import { createCrewServer } from './server/crewServer.ts'
import { fileStore } from './server/store.ts'

// The crew server lives inside Vite: one port for the app, the API and the
// live connection, so phones on the same Wi-Fi can all join one night.
function crewServer(): Plugin {
  const attach = (server: { middlewares: { use: (fn: never) => void }; httpServer: import('node:http').Server | import('node:http2').Http2SecureServer | null }) => {
    const s = createCrewServer(fileStore(fileURLToPath(new URL('./server-data', import.meta.url))))
    server.middlewares.use(s.http as never)
    server.httpServer?.on('upgrade', (req, socket, head) => {
      if (req.url?.startsWith('/ws/crew')) s.upgrade(req, socket, head)
    })
  }
  return { name: 'bandwagon-crew', configureServer: attach as never, configurePreviewServer: attach as never }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), crewServer()],
  // cors off: the crew server sets its own headers so the iPhone app (capacitor://localhost) can call it
  server: { host: true, port: Number(process.env.PORT) || 5173, cors: false },
  preview: { host: true, cors: false },
})
