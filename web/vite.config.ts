import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), tailwindcss()],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(
        env.SUPABASE_URL || env.VITE_SUPABASE_URL || ''
      ),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(
        env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || ''
      )
    },
    server: {
      port: 5173,
      proxy: {
        '/api/usda': {
          target: 'https://api.nal.usda.gov',
          changeOrigin: true,
          rewrite: (path) => {
            const queryString = path.split('?')[1] || '';
            const params = new URLSearchParams(queryString);
            params.set('api_key', env.USDA_API_KEY || 'DEMO_KEY');
            return `/fdc/v1/foods/search?${params.toString()}`;
          }
        },
        '/api/cf-ai': {
          target: 'https://api.cloudflare.com/client/v4',
          changeOrigin: true,
          headers: env.CLOUDFLARE_API_TOKEN
            ? { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}` }
            : {},
          rewrite: (path) => {
            const model = new URL(path, 'http://localhost').searchParams.get('model');
            return `/accounts/${env.VITE_CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`;
          }
        }
      }
    }
  };
});
