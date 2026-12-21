import { deepEqual, match } from 'node:assert/strict';
import { test } from 'node:test';
import { checkRedirects } from './check-redirects.mjs';

const pages = new Set(['index.mdx', 'zh/start.mdx', 'ms/docs/index.mdx', 'ja/old.mdx']);
const check = (...rules) => checkRedirects(
  rules.map(([source, destination]) => ({ source, destination })),
  (path) => pages.has(path),
  new Set(['old']),
);

test('支持首页、同语种多跳、锚点和目录首页', () => {
  deepEqual(check(
    ['/home', '/'],
    ['/zh/first', '/zh/next'],
    ['/zh/next', '/zh/start?share#top'],
    ['/ms/root', '/ms/docs'],
    ['/ms/alias', '/ms/docs/index'],
  ), []);
});

test('识别同一来源的不同写法及循环跳转', () => {
  match(check(['/a', '/'], ['/a/index', '/'])[0].error, /重复/);
  match(check(['/a', '/b'], ['/b', '/a/'])[0].error, /循环/);
});

test('拒绝跨语种跳转，包含马来语目录', () => {
  match(check(['/zh/from', '/ms/docs'])[0].error, /跨语言/);
});

test('定位失效跳转链的最终路径', () => {
  match(check(['/a', '/b'], ['/b', '/missing'])[0].error, /缺少.*\/a → \/b → \/missing/);
});

test('隐藏页、外部目标与动态路径仅提示人工核对', () => {
  const issues = check(['/ja/new', '/ja/old'], ['/out', 'https://example.org/'], ['/docs/:id', '/']);
  deepEqual(issues.map((issue) => Boolean(issue.warning)), [true, true, true]);
});
