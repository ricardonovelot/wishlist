#!/usr/bin/env node
// Guarda la llave de GitHub del repo de datos dentro del sitio (js/keys.js), ofuscada,
// y la publica. Así los visitantes pueden leer la lista y separar regalos.
//
// Uso (desde la carpeta del sitio):  node scripts/setup-key.mjs
//
// La llave se escribe sin mostrarse en pantalla. Nadie más la ve: este script la ofusca y la sube.
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const OWNER = 'ricardonovelot';
const DATA_REPO = 'wishlist-data';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = `https://api.github.com/repos/${OWNER}/${DATA_REPO}/contents`;

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muted = false;
    rl._writeToOutput = (s) => {
      if (!muted) process.stdout.write(s);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      // Drop anything that cannot be part of a token (spaces, paste control codes).
      resolve(answer.replace(/\x1b\[20[01]~/g, '').replace(/[^A-Za-z0-9_]/g, ''));
    });
    muted = true;
  });
}

async function gh(url, token, init = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  return res;
}

async function main() {
  console.log(`\nLlave para el repo privado ${OWNER}/${DATA_REPO}.`);
  const token = await askHidden('Pega la llave (no se verá) y presiona Enter: ');
  if (!token.startsWith('github_pat_')) {
    console.error('✗ Eso no parece una llave fine-grained de GitHub (empieza con github_pat_).');
    process.exit(1);
  }
  console.log(`(Recibí ${token.length} caracteres. Una llave completa tiene unos 93.)`);

  process.stdout.write('Probando la llave… ');
  const me = await gh('https://api.github.com/user', token);
  if (!me.ok) {
    console.error(`✗ (${me.status}). GitHub no reconoce la llave. Cópiala completa otra vez.`);
    process.exit(1);
  }
  const { login } = await me.json();
  console.log(`✓ es de la cuenta «${login}»`);
  if (login !== OWNER) {
    console.error(
      `✗ La llave es de «${login}», pero el repo es de «${OWNER}».\n` +
        `  En github.com, sal de «${login}», entra como «${OWNER}» y crea la llave otra vez.`,
    );
    process.exit(1);
  }

  process.stdout.write(`Probando acceso a ${DATA_REPO}… `);
  const repo = await gh(`https://api.github.com/repos/${OWNER}/${DATA_REPO}`, token);
  if (!repo.ok) {
    console.error(
      `✗ (${repo.status}). La llave no tiene acceso a ${DATA_REPO}.\n` +
        `  Abre https://github.com/settings/personal-access-tokens, toca la llave y revisa\n` +
        `  «Repository access»: debe decir «Only select repositories» con ${DATA_REPO}.`,
    );
    process.exit(1);
  }
  console.log('✓');

  process.stdout.write('Probando lectura… ');
  const read = await gh(`${API}/list.json`, token);
  if (!read.ok) {
    console.error(`✗ (${read.status}). Falta el permiso «Contents: Read and write» en la llave.`);
    process.exit(1);
  }
  console.log('✓');

  process.stdout.write('Probando escritura… ');
  const probe = `.llave-ok`;
  const put = await gh(`${API}/${probe}`, token, {
    method: 'PUT',
    body: JSON.stringify({ message: 'Probar llave', content: Buffer.from('ok\n').toString('base64') }),
  });
  if (!put.ok) {
    console.error(`✗ (${put.status}). Revisa que el permiso «Contents» sea «Read and write».`);
    process.exit(1);
  }
  const { content } = await put.json();
  await gh(`${API}/${probe}`, token, {
    method: 'DELETE',
    body: JSON.stringify({ message: 'Probar llave', sha: content.sha }),
  });
  console.log('✓');

  const k = randomBytes(24);
  const d = Buffer.from(token, 'utf8').map((b, i) => b ^ k[i % k.length]);
  writeFileSync(
    path.join(ROOT, 'js/keys.js'),
    `// Generado por scripts/setup-key.mjs. Llave de escritura SOLO del repo privado ${DATA_REPO},\n` +
      `// ofuscada a propósito para que el sitio funcione sin servidor. Para cambiarla, vuelve a correr el script.\n` +
      `export const KEY = { k: '${k.toString('base64')}', d: '${Buffer.from(d).toString('base64')}' };\n`,
  );

  process.stdout.write('Publicando… ');
  const git = (...args) => execFileSync('git', args, { cwd: ROOT, stdio: 'pipe' });
  git('add', 'js/keys.js');
  git('commit', '-m', 'Actualizar llave del repo de datos');
  git('push', 'origin', 'main');
  console.log('✓');
  console.log(`\nListo. En 1–2 minutos el sitio funciona: https://${OWNER}.github.io/wishlist/\n`);
}

main().catch((e) => {
  console.error('\n✗ Algo falló:', e.message);
  process.exit(1);
});
