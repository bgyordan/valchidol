import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "souvalchidol-astro",
		compatibilityDate: "2026-10-01",
		compatibilityFlags: [
			"nodejs_compat",
			"global_fetch_strictly_public",
		],
		entrypoint: "@astrojs/cloudflare/entrypoints/server",
		observability: {
			enabled: true,
		},
		assets: {
			notFoundHandling: "404-page",
			// тези адреси минават през кода (иначе документ, отворен в нов раздел, получава страницата „Няма такава страница“)
			runWorkerFirst: ["/api/*", "/files/*", "/admin", "/admin/*"],
		},
		env: {
			DB: bindings.d1({
				name: "souvalchidol",
				id: "PLACEHOLDER-SET-AFTER-d1-create",
			}),
			FILES: bindings.r2({
				name: "souvalchidol-files",
			}),
			AI: bindings.ai({}),
			ASSETS: bindings.assets(),
		},
	},
});
