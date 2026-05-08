import { defineConfig } from 'tsup'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    route: 'src/route.ts',
    geocode: 'src/geocode.ts',
    autocomplete: 'src/autocomplete.ts',
    errors: 'src/errors.ts',
    cache: 'src/cache.ts',
    queue: 'src/queue.ts',
  },
  format: ['esm'],
  dts: true,
  sourcemap: true,
  clean: true,
  splitting: true,
  treeshake: true,
})
