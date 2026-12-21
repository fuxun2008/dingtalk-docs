#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
// 与 scripts/generate_sitemap.py 共用实际路径前缀，马来语用 ms。
const localePrefix = /^\/(zh|ja|id|ms)(?:\/|$)/;
const locale = (path) => path.match(localePrefix)?.[1] ?? 'en';

function localPath(url) {
  const [path] = url.split(/[?#]/);
  if (!/^\/(?!\/)/.test(path) || /[:*[\]\\]/.test(path) || path.split('/').includes('..')) return null;
  return path.replace(/\/+$/, '').replace(/\/index$/, '') || '/';
}

function checkChain(source, routes, exists, hidden) {
  let chain = [source];
  let path = source;
  while (routes.has(path)) {
    const next = routes.get(path);
    if (!next) return { warning: '外部或动态目标 ' + chain.join(' → ') };
    if (chain.includes(next)) return { error: '循环跳转 ' + [...chain, next].join(' → ') };
    chain = [...chain, next];
    if (locale(next) !== locale(path)) return { error: '跨语言跳转 ' + chain.join(' → ') };
    path = next;
  }

  const slug = path.slice(1);
  const files = slug ? [slug + '.mdx', slug + '/index.mdx'] : ['index.mdx'];
  if (!files.some(exists)) return { error: '缺少目标页 ' + chain.join(' → ') };
  if (hidden.has(path.replace(localePrefix, '/').slice(1))) {
    return { warning: '隐藏页 ' + chain.join(' → ') };
  }
  return null;
}

export function checkRedirects(rules, exists, hidden) {
  const sources = rules.map(({ source }) => localPath(source));
  const routes = new Map(rules.map(({ destination }, i) => [sources[i], localPath(destination)]));
  return sources.map((source, i) => {
    if (!source) return { warning: '非静态来源 ' + rules[i].source };
    if (sources.indexOf(source) !== i) return { error: '重复来源 ' + source };
    return checkChain(source, routes, exists, hidden);
  }).filter(Boolean);
}

function main() {
  const { redirects } = JSON.parse(readFileSync(join(root, 'docs.json'), 'utf8'));
  const hidden = readFileSync(join(root, 'scripts/sitemap_hidden.txt'), 'utf8')
    .split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  const issues = checkRedirects(redirects, (path) => existsSync(join(root, path)), new Set(hidden));
  for (const { error, warning } of issues) {
    process.stderr.write((error ? '错误 ' + error : '需核对 ' + warning) + '\n');
  }
  const errors = issues.filter((issue) => issue.error).length;
  process.stdout.write('共 ' + redirects.length + ' 条跳转，' + errors + ' 个错误，' +
    (issues.length - errors) + ' 项需人工核对。\n');
  if (errors) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
