import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  // Proposed production domain (spec §3.1); not yet verified as deployed.
  site: 'https://ghostgrime.com',
  vite: {
    plugins: [tailwindcss()],
  },
});
