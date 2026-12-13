import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, type Plugin } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

// Leave the resvg `.wasm` import for wrangler to bundle as a compiled Worker
// module (Vite cannot import WebAssembly as an ES module). Build only: under
// `vite dev` the og image route catches the failed import and falls back.
const workerWasm: Plugin = {
	name: 'worker-wasm-external',
	apply: 'build',
	enforce: 'pre',
	resolveId(source) {
		if (source.endsWith('.wasm')) return { id: source, external: true };
	},
};

export default defineConfig({
	plugins: [workerWasm, sveltekit(), basicSsl()],
});
