import { defineConfig } from 'vitest/config';
export default defineConfig({test:{include:['tests/**/*.test.ts'],environment:'node',clearMocks:true,coverage:{provider:'v8',include:['src/**/*.ts'],exclude:['src/**/*.d.ts'],reporter:['text','html','lcov','json-summary']}}});
