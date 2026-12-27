import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import pkg from './package.json'

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/MyGameSite/' : '/',
  plugins: [react(), {
    name: 'ritm-version',
    transformIndexHtml: html => html.replace('__RITM_VERSION__', pkg.version.split('.', 2).join('.')),
  }],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'react', test: /[\\/]node_modules[\\/](?:react|react-dom|scheduler)[\\/]/ }],
        },
      },
    },
  },
}))
