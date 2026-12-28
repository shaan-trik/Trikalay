import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// For slow internet: the opening mark shows before the styles arrive, and the main letters are asked for with the page
// itself, so the words do not change shape.
const quickOpening = {
  name: 'quick-opening',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      if (!bundle) return html;
      const styles = html.match(/<link rel="stylesheet"[^>]*>/g) || [];
      const font = Object.keys(bundle).find((f) => /manrope-latin-wght-normal/.test(f));
      return {
        html: styles.reduce((h, s) => h.replace(s, ''), html).replace('</body>', `${styles.join('')}</body>`),
        tags: font ? [{ tag: 'link', attrs: { rel: 'preload', href: `/${font}`, as: 'font', type: 'font/woff2', crossorigin: '' }, injectTo: 'head' }] : [],
      };
    },
  },
};

export default defineConfig({
  plugins: [react(), quickOpening],
  server: { proxy: { '/api': 'http://localhost:3000', '/media': 'http://localhost:3000' } },
});
