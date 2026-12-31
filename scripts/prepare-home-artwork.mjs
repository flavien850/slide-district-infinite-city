import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = resolve(root, 'scripts/home-artwork-source');
const outputDir = resolve(root, 'public/assets/ui');

async function assemble(name) {
  const fragments = [];
  for (let index = 0; index < 4; index += 1) {
    const path = resolve(sourceDir, `${name}-${index}.b64`);
    fragments.push((await readFile(path, 'utf8')).trim());
  }
  const encoded = fragments.join('');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new Error(`Fragments base64 invalides pour ${name}.`);
  }
  const buffer = Buffer.from(encoded, 'base64');
  if (buffer.toString('ascii', 4, 8) !== 'ftyp' || buffer.toString('ascii', 8, 12) !== 'avif') {
    throw new Error(`La ressource ${name} n'est pas un conteneur AVIF valide.`);
  }
  const output = resolve(outputDir, `nfd-home-${name}.avif`);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, buffer);
  return { output, bytes: buffer.length };
}

const generated = await Promise.all([assemble('top'), assemble('bottom')]);
for (const item of generated) {
  process.stdout.write(`Accueil AVIF prêt : ${item.output} (${item.bytes} octets)\\n`);
}
