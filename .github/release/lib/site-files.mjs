import { cpSync, lstatSync, mkdirSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

import { requireThat } from './refusal.mjs';

const ALLOWED_HIDDEN = new Set(['.well-known', '.assetsignore']);

export function copySiteFiles(source, destination) {
  requireSiteFiles(source);
  mkdirSync(destination, { recursive: true });
  cpSync(source, destination, { recursive: true, verbatimSymlinks: true });
}

function requireSiteFiles(root, folder = root) {
  requireThat(lstatSync(folder).isDirectory(), 'The build has no site folder.');
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    const entry = lstatSync(path);
    const shown = JSON.stringify(relative(root, path));
    requireThat(!name.startsWith('.') || ALLOWED_HIDDEN.has(name), `The build has a hidden file: ${shown}.`);
    requireThat(entry.isDirectory() || entry.isFile(), `The build has a link or special file: ${shown}.`);
    if (entry.isDirectory()) requireSiteFiles(root, path);
  }
}
