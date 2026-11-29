#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const targetVersion = process.argv[2];

if (!targetVersion) {
  console.error('Usage: node scripts/bump-version.mjs <new-version>');
  console.error('Example: node scripts/bump-version.mjs 0.1.1');
  process.exit(1);
}

// Basic SemVer pattern validation
const semverRegex = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const cleanVersion = targetVersion.startsWith('v') ? targetVersion.slice(1) : targetVersion;

if (!semverRegex.test(cleanVersion)) {
  console.error(`Error: "${targetVersion}" is not a valid Semantic Version (e.g. 0.1.1)`);
  process.exit(1);
}

console.log(`Bumping project version to v${cleanVersion} across all target manifests...\n`);

// 1. package.json
const pkgPath = path.join(rootDir, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const oldPkgVer = pkg.version;
pkg.version = cleanVersion;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
console.log(`✓ Updated package.json: ${oldPkgVer} -> ${cleanVersion}`);

// 2. src-tauri/tauri.conf.json
const tauriConfPath = path.join(rootDir, 'src-tauri', 'tauri.conf.json');
const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf8'));
const oldTauriVer = tauriConf.version;
tauriConf.version = cleanVersion;
fs.writeFileSync(tauriConfPath, JSON.stringify(tauriConf, null, 2) + '\n', 'utf8');
console.log(`✓ Updated src-tauri/tauri.conf.json: ${oldTauriVer} -> ${cleanVersion}`);

// 3. src-tauri/Cargo.toml
const cargoTomlPath = path.join(rootDir, 'src-tauri', 'Cargo.toml');
let cargoToml = fs.readFileSync(cargoTomlPath, 'utf8');
const cargoVerMatch = cargoToml.match(/\[package\][\s\S]*?version\s*=\s*"([^"]+)"/);
if (cargoVerMatch) {
  const oldCargoVer = cargoVerMatch[1];
  cargoToml = cargoToml.replace(
    /(\[package\][\s\S]*?version\s*=\s*")[^"]+(")/,
    `$1${cleanVersion}$2`
  );
  fs.writeFileSync(cargoTomlPath, cargoToml, 'utf8');
  console.log(`✓ Updated src-tauri/Cargo.toml: ${oldCargoVer} -> ${cleanVersion}`);
} else {
  console.warn(`! Could not find [package] version in ${cargoTomlPath}`);
}

console.log(`\nSuccessfully synchronized version ${cleanVersion}!`);
