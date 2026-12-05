import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import ts from 'typescript';

const root = new URL('../', import.meta.url);
const repository = fileURLToPath(root);
const git = (...args: string[]) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const files = git('ls-files', '-z').split('\0').filter(Boolean);
const failures: string[] = [];
const scopes = /^(apps|packages)\/[^/]+/;
const source = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const localArtifacts =
  /(?:^|\/)(?:\.playwright-mcp|\.wrangler|coverage|outputs|evidence|node_modules)(?:\/|$)|^apps\/mobile\/(?:ios|android)\//;
const credentials =
  /(?:^|\/)(?:\.env(?!\.example$)[^/]*|\.dev\.vars(?:\.[^/]*)?)$|\.(?:pem|key|p12|pfx|jks|keystore)$/i;

for (const file of files) {
  if (localArtifacts.test(file) || credentials.test(file))
    failures.push(`${file} is local-only`);

  const scope = scopes.exec(file)?.[0];
  if (!scope || !source.test(file)) continue;

  const code = readFileSync(path.join(repository, file), 'utf8');
  const { importedFiles, referencedFiles } = ts.preProcessFile(
    code,
    true,
    true,
  );
  for (const { fileName: specifier, pos } of [
    ...importedFiles,
    ...referencedFiles,
  ]) {
    const relative = specifier.startsWith('.');
    const target = relative
      ? path.join(path.dirname(file), specifier)
      : specifier.startsWith('@/')
        ? path.join(scope, specifier.slice(2))
        : undefined;
    const location = `${file}:${code.slice(0, pos).split('\n').length}`;

    if (target && target !== scope && !target.startsWith(scope + '/'))
      failures.push(`${location} crosses a package boundary via ${specifier}`);

    if (
      specifier.startsWith('@myactivity/') &&
      !specifier.startsWith('@myactivity/shared/')
    )
      failures.push(`${location} must use a public @myactivity/shared subpath`);

    if (!file.startsWith('packages/shared/src/')) continue;

    if (
      !target &&
      !specifier.startsWith('@myactivity/shared/') &&
      specifier !== 'zod' &&
      specifier !== '@tanstack/query-core'
    )
      failures.push(`${location} imports ${specifier} into portable code`);

    if (
      file.startsWith('packages/shared/src/domain/') &&
      (target?.startsWith('packages/shared/src/api/') ||
        specifier === '@myactivity/shared/api' ||
        specifier.startsWith('@myactivity/shared/api/'))
    )
      failures.push(`${location} imports workspace transport into the domain`);
  }
}

if (!files.includes('apps/mobile/NOTICE.md'))
  failures.push('apps/mobile/NOTICE.md must accompany the mobile primitives');

const [base] = process.argv.slice(2);
if (base && !/^0+$/.test(base)) {
  const journal = 'apps/backend/drizzle/meta/_journal.json';
  const changed = git(
    'diff',
    '--diff-filter=DMRT',
    '--name-only',
    '-z',
    '--no-renames',
    base,
    'HEAD',
    '--',
    'apps/backend/drizzle',
  )
    .split('\0')
    .filter((file) => file && file !== journal);
  for (const file of changed)
    failures.push(
      `${file} is an existing migration. Add a new migration instead.`,
    );

  const journalExists = git('ls-tree', '--name-only', base, '--', journal);
  if (journalExists && files.includes(journal)) {
    const previous = JSON.parse(git('show', `${base}:${journal}`)).entries;
    const current = JSON.parse(
      readFileSync(path.join(repository, journal), 'utf8'),
    ).entries;
    if (!isDeepStrictEqual(previous, current.slice(0, previous.length)))
      failures.push(`${journal} must keep its existing entries in order`);
  } else if (journalExists) {
    failures.push(`${journal} must keep its existing entries`);
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}
