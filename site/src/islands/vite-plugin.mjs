// Vite: файловете с 'use client' стават „острови“.
//  - при сглобяване (SSR) основният им компонент се обвива в island(...) — HTML + данните за съживяване;
//  - в браузъра virtual:islands дава списък за зареждане само на нужните.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const VIRT = 'virtual:islands';

function scan(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) scan(p, out);
    else if (/\.tsx$/.test(f) && /^\s*['"]use client['"]/.test(readFileSync(p, 'utf8'))) out.push(p);
  }
  return out;
}

export default function islands(root) {
  const appDir = join(root, 'src', 'app');
  const id = (p) => relative(appDir, p).replace(/\\/g, '/').replace(/\.tsx$/, '');
  return {
    name: 'site-islands',
    enforce: 'pre',
    resolveId(s) { if (s === VIRT) return '\0' + VIRT; },
    load(s) {
      if (s !== '\0' + VIRT) return;
      const files = scan(appDir);
      return 'export const islands = {\n' + files.map((f) => `  ${JSON.stringify(id(f))}: () => import(${JSON.stringify(f)}),`).join('\n') + '\n};';
    },
    transform(code, file, opts) {
      if (opts?.ssr && file.startsWith(appDir) && /\.tsx?$/.test(file) && /^\s*['"]use server['"]/.test(code)) {
        const names = [...code.matchAll(/export\s+async\s+function\s+([A-Za-z0-9_]+)/g)].map((m) => m[1]);
        const fid = relative(appDir, file).replace(/\\/g, '/').replace(/\.tsx?$/, '');
        return { code: code + `\nimport { registerActions as __reg } from ${JSON.stringify(join(root, 'src/islands/actions.ts'))};\n__reg(${JSON.stringify(fid)}, { ${names.join(', ')} });\n`, map: null };
      }
      if (!opts?.ssr || !file.startsWith(appDir) || !file.endsWith('.tsx')) return;
      if (!/^\s*['"]use client['"]/.test(code)) return;
      let name;
      let out = code.replace(/export\s+default\s+function\s+([A-Za-z0-9_]+)/, (_m, n) => { name = n; return `function ${n}`; });
      if (!name) {
        const m = out.match(/export\s+default\s+([A-Za-z0-9_]+)\s*;?/);
        if (!m) return;
        name = m[1];
        out = out.replace(m[0], '');
      }
      out += `\nimport { island as __island } from ${JSON.stringify(join(root, 'src/islands/server.tsx'))};\nexport default __island(${JSON.stringify(id(file))}, ${name});\n`;
      return { code: out, map: null };
    },
  };
}
