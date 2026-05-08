import { defineConfig } from 'tsup'

export default defineConfig([
  {
    entry: ['src/index.ts'],
    format: ['esm'],
    dts: true,
    sourcemap: true,
    clean: true,
    treeshake: true,
    external: ['maplibre-gl', '@navios-sdk/core'],
  },
  {
    entry: { 'navios-sw': 'src/offline/sw.ts' },
    format: ['iife'],
    dts: false,
    sourcemap: false,
    clean: false,
    treeshake: true,
  },
])
