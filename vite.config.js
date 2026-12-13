import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

const apiTarget = process.env.CAMERA_API_PROXY_TARGET || 'http://127.0.0.1:5000';
const httpsPfxPath =
  process.env.LAN_HTTPS_PFX || path.resolve(process.cwd(), 'certs', 'lan-dev.pfx');
const passphrasePath = path.resolve(process.cwd(), 'certs', 'lan-dev.passphrase');
const httpsOptions = fs.existsSync(httpsPfxPath)
  ? {
      pfx: fs.readFileSync(httpsPfxPath),
      passphrase:
        process.env.LAN_HTTPS_PASSPHRASE ||
        (fs.existsSync(passphrasePath)
          ? fs.readFileSync(passphrasePath, 'utf8').trim()
          : undefined),
    }
  : undefined;

export default defineConfig(({ mode }) => {
  const apiProxy = mode === 'public-demo' ? undefined : { '/api': apiTarget };

  return {
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      proxy: apiProxy,
    },
    preview: {
      host: '0.0.0.0',
      https: httpsOptions,
      proxy: apiProxy,
    },
  };
});
