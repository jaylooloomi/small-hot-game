import { defineConfig } from 'vite';

function singleFilePlugin() {
  return {
    name: 'serpent-single-file',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      let html = bundle['index.html'];
      if (!html) return;
      let js = '';
      let css = '';
      for (const [name, asset] of Object.entries(bundle)) {
        if (name.endsWith('.js')) js += asset.code;
        else if (name.endsWith('.css')) css += asset.source;
      }
      let out = html.source
        .replace(/<link[^>]+rel="stylesheet"[^>]*>/g, '')
        .replace(/<script[^>]+type="module"[^>]*><\/script>/g, '');
      out = out.replace('</head>', () => `<style>${css}</style></head>`);
      out = out.replace('</body>', () => `<script>${js.replace(/<\/script/gi, '<\\/script')}</script></body>`);
      html.source = out;
      for (const name of Object.keys(bundle)) {
        if (name !== 'index.html') delete bundle[name];
      }
    },
  };
}

export default defineConfig({
  plugins: [singleFilePlugin()],
  build: {
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'bundle.js',
        assetFileNames: 'bundle.[ext]',
      },
    },
  },
});
