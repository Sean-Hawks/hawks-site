import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

function loadTs(url, cwd) {
  const compiled = ts.transpileModule(fs.readFileSync(url, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
  const exports = {};
  const require = createRequire(url);
  vm.runInNewContext(compiled, { exports, process: { cwd: () => cwd }, require: id => id.startsWith('.') ? loadTs(new URL(`${id}.ts`, url), cwd) : require(id) });
  return exports;
}
for (const [module, folder, fn, statusField] of [['posts','posts','getSortedPostsData','status'], ['talks','talks','getSortedTalksData','status'], ['library','library','getAllLibraryItems','statusVisibility']]) {
  test(`${module}: private content stays out of public loaders and executable frontmatter is rejected`, t => {
    const previousTimezone = process.env.TZ;
    process.env.TZ = 'America/Los_Angeles';
    t.after(() => { if (previousTimezone === undefined) delete process.env.TZ; else process.env.TZ = previousTimezone; });
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hawks-content-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const dir = path.join(root,'content',folder);
    fs.mkdirSync(dir, { recursive: true });
    for (const status of ['draft','private','published']) fs.writeFileSync(path.join(dir, status+'.md'), `---\ntitle: ${status}\ndate: 2026-09-19\n${statusField}: ${status}\n---\nbody`);
    fs.writeFileSync(path.join(dir,'.DS_Store'),'non-markdown');
    const loader = loadTs(new URL(`../app/lib/${module}.ts`, import.meta.url), root)[fn];
    const records = loader();
    assert.equal(records.length, 1);
    assert.equal(records[0].title, 'published');
    assert.equal(records[0].date, '2026-09-19');
    fs.writeFileSync(path.join(dir,'unsafe.md'), '\ufeff---js\n(() => { throw new Error("PAYLOAD_EXECUTED"); })()\n---\nbody');
    assert.throws(loader, /Executable frontmatter is not supported/);
  });
}

test('unlisted posts resolve by URL without appearing in public lists, tags or mixed series', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hawks-unlisted-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, 'content', 'posts');
  fs.mkdirSync(dir, { recursive: true });
  function write(slug, status, order) {
    fs.writeFileSync(path.join(dir, slug + '.md'), [
      '---', 'title: ' + slug, 'date: 2026-09-19', 'status: "' + status + '"',
      'tags: [' + slug + ']', 'series:', '  slug: guide', '  title: Guide',
      '  order: ' + order, '---', 'body',
    ].join('\n'));
  }
  write('first', ' UNLISTED ', 1);
  write('second', 'unlisted', 2);
  write('secret', 'private', 3);
  write('later', 'draft', 4);
  const api = loadTs(new URL('../app/lib/posts.ts', import.meta.url), root);
  const slugs = posts => Array.from(posts, p => p.slug);
  assert.deepEqual(slugs(api.getRoutablePosts()).sort(), ['first', 'second']);
  assert.equal(api.getPostBySlug('second').content.trim(), 'body');
  assert.equal(api.getPostBySlug('secret'), undefined);
  assert.equal(api.getPostBySlug('later'), undefined);
  assert.equal(api.getSortedPostsData().length, 0);
  assert.equal(api.getAllTags().length, 0);
  assert.equal(api.getPostSeries(api.getRoutablePosts()).length, 0);
  assert.deepEqual(slugs(api.getPostSeriesBySlug('guide').posts), ['first', 'second']);
  write('first', 'published', 1);
  assert.deepEqual(slugs(api.getSortedPostsData()), ['first']);
  assert.deepEqual(slugs(api.getPostSeriesBySlug('guide').posts), ['first']);
  assert.equal(api.getPostsByTagSlug('second').length, 0);
  assert.equal(api.getPostBySlug('second').slug, 'second');
});

test('post series follow reading order and only expose published members with valid metadata', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hawks-series-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, 'content', 'posts');
  fs.mkdirSync(dir, { recursive: true });

  function writePost(slug, date, status, series = '') {
    fs.writeFileSync(path.join(dir, `${slug}.md`), `---\ntitle: ${slug}\ndate: ${date}\nstatus: ${status}\n${series}---\nbody`);
  }

  const seriesDir = path.join(root, 'content', 'series');
  fs.mkdirSync(seriesDir);
  fs.writeFileSync(path.join(seriesDir, 'special-admissions.md'), '---\ntitle: 資工特殊選才\ndesc: 從報名到放榜\n---\n');
  fs.writeFileSync(path.join(seriesDir, 'hidden-series.md'), '---\ntitle: 草稿系列\n---\n');

  const series = (order, slug = 'special-admissions') => `series: ${slug}\nseriesOrder: ${order}\n`;
  const legacySeries = (slug, order) => `series:\n  slug: ${slug}\n  title: 舊系列名稱\n  order: ${order}\n`;

  writePost('overview', '2026-12-10', 'published', series(1));
  writePost('campus-b', '2026-12-09', 'published', series(4));
  writePost('campus-a', '2026-12-08', 'published', legacySeries('special-admissions', 4));
  writePost('draft', '2026-12-11', 'draft', series(2));
  writePost('private', '2026-12-11', 'private', series(1, 'hidden-series'));
  writePost('standalone', '2026-12-07', 'published');
  writePost('invalid', '2026-12-07', 'published', series(0));
  writePost('invalid-slug', '2026-12-07', 'published', series(1, '../outside'));
  writePost('unlinked', '2026-12-07', 'published', series(1, 'missing-series'));
  writePost('legacy', '2026-12-07', 'published', legacySeries('legacy-series', 1));

  const { getPostSeries, getPostSeriesBySlug, getSortedPostsData } = loadTs(new URL('../app/lib/posts.ts', import.meta.url), root);
  const posts = getSortedPostsData();
  const groups = getPostSeries(posts);
  assert.equal(posts.length, 8);
  assert.equal(groups.length, 2);
  const collection = getPostSeriesBySlug('special-admissions');
  assert.equal(collection.title, '資工特殊選才');
  assert.equal(collection.description, '從報名到放榜');
  assert.deepEqual(Array.from(collection.posts, post => post.slug), ['overview', 'campus-a', 'campus-b']);
  assert.equal(getPostSeriesBySlug('hidden-series'), undefined);
  assert.equal(getPostSeriesBySlug('missing-series'), undefined);
  assert.equal(getPostSeriesBySlug('legacy-series').title, '舊系列名稱');

  fs.writeFileSync(path.join(seriesDir, 'special-admissions.md'), '\ufeff---js\n(() => { throw new Error("PAYLOAD_EXECUTED"); })()\n---\n');
  assert.throws(() => getPostSeriesBySlug('special-admissions'), /Executable frontmatter is not supported/);
});
