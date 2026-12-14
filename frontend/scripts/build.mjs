// Construit le front pour la production (servi ensuite par FastAPI sur http://<serveur>:8000/).
// NG_BUILD_OPTIMIZE_CHUNKS=false désactive une optimisation facultative d'Angular qui repose
// sur un module natif (rolldown) parfois bloqué par Windows (Smart App Control).
import { spawnSync } from 'node:child_process';

const result = spawnSync('npx', ['ng', 'build', ...process.argv.slice(2)], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, NG_BUILD_OPTIMIZE_CHUNKS: process.env.NG_BUILD_OPTIMIZE_CHUNKS ?? 'false' },
});
process.exit(result.status ?? 1);
