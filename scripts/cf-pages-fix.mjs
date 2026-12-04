// Post-traitement du build web pour Cloudflare Pages.
//
// `expo export --platform web` range les polices d'icônes et les images des
// dépendances sous dist/assets/node_modules/…, or `wrangler pages deploy`
// ignore tout dossier nommé node_modules : ces fichiers ne seraient pas
// envoyés et les icônes tomberaient sur le fallback SPA (index.html).
// On renomme donc le dossier en assets/vendor et on réécrit les références
// dans les bundles.
//
//   node scripts/cf-pages-fix.mjs [dist]
import { existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2] ?? 'dist';
const FROM = 'assets/node_modules';
const TO = 'assets/vendor';
const TEXT_EXT = /\.(js|css|html|json|map)$/;

const source = join(dist, FROM);
const target = join(dist, TO);

if (!existsSync(dist)) {
  console.error(`cf-pages-fix : dossier « ${dist} » introuvable (lance d'abord l'export web).`);
  process.exit(1);
}
if (existsSync(target)) {
  console.error(`cf-pages-fix : « ${target} » existe déjà, build déjà traité ?`);
  process.exit(1);
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

let moved = 0;
if (existsSync(source)) {
  moved = walk(source).length;
  renameSync(source, target);
}

let rewritten = 0;
for (const file of walk(dist)) {
  if (!TEXT_EXT.test(file)) continue;
  const before = readFileSync(file, 'utf8');
  if (!before.includes(FROM)) continue;
  const count = before.split(FROM).length - 1;
  writeFileSync(file, before.replaceAll(FROM, TO));
  rewritten += count;
}

// Garde-fou : rien ne doit rester sous un dossier node_modules.
const leftovers = walk(dist).filter((file) => file.split(/[\\/]/).includes('node_modules'));
if (leftovers.length > 0) {
  console.error(`cf-pages-fix : ${leftovers.length} fichier(s) encore sous node_modules, ex. ${leftovers[0]}`);
  process.exit(1);
}

console.log(`cf-pages-fix : ${moved} fichier(s) déplacé(s) vers ${TO}, ${rewritten} référence(s) réécrite(s).`);
