import { defineConfig } from 'vite';

// The app is served from a project page, so every asset URL needs the repo prefix.
export default defineConfig({
  base: '/mixread/',
});
