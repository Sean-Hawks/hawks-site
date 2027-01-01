import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

function render(environment) {
  const url = new URL("../app/components/CloudflareAnalytics.tsx", import.meta.url);
  const code = ts.transpileModule(fs.readFileSync(url, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports,
    require: createRequire(url),
    process: { env: { NODE_ENV: environment } },
  });
  return renderToStaticMarkup(exports.default());
}

function page(origin, scripts = []) {
  const markup = render("production");
  const source = markup.match(/<script[^>]*>([\s\S]*)<\/script>/)?.[1];
  assert.ok(source, "production HTML must include the analytics bootstrap");
  const document = {
    querySelector: () => scripts.find((script) => script["data-cf-beacon"]),
    createElement: (tag) => ({
      tag,
      setAttribute(key, value) { this[key] = value; },
    }),
    body: { appendChild: (script) => scripts.push(script) },
  };
  return {
    scripts,
    run: () => vm.runInNewContext(source, { window: { location: { origin } }, document }),
  };
}

test("production loads the official module beacon once and leaves native SPA tracking enabled", () => {
  const context = page("https://hawks.tw");
  context.run();
  context.run();
  assert.equal(context.scripts.length, 1);
  const script = context.scripts[0];
  assert.equal(script.tag, "script");
  assert.equal(script.type, "module");
  assert.equal(script.async, true);
  assert.equal(script.src, "https://static.cloudflareinsights.com/beacon.min.js");
  assert.deepEqual(JSON.parse(script["data-cf-beacon"]), {
    token: "430b038461df4770b3b0c08cea7572e6",
  });
});

test("production previews and lookalike hosts never load analytics", () => {
  for (const origin of [
    "http://localhost:3000", "http://localhost:4175", "http://127.0.0.1:4175",
    "https://sean-hawks.github.io", "https://preview.pages.dev", "null",
    "http://hawks.tw", "https://hawks.tw:8443", "https://www.hawks.tw",
    "https://hawks.tw.example.com", "https://nothawks.tw",
  ]) {
    const context = page(origin);
    context.run();
    assert.equal(context.scripts.length, 0, origin);
  }
});

test("an existing Cloudflare snippet is not inserted a second time", () => {
  const existing = { "data-cf-beacon": '{"token":"existing-site"}' };
  const context = page("https://hawks.tw", [existing]);
  context.run();
  assert.deepEqual(context.scripts, [existing]);
});

test("development and test rendering include no analytics bootstrap", () => {
  assert.equal(render("development"), "");
  assert.equal(render("test"), "");
});

function visitorBrowser(origin="https://hawks.tw",preferences={}) {
  const code=ts.transpileModule(fs.readFileSync(new URL("../app/lib/visitor-analytics.ts",import.meta.url),"utf8"),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}
  }).outputText;
  const exports={}, store=new Map(), posts=[];
  const document=Object.assign(new EventTarget(),{
    hidden:false,referrer:"https://search.example/results?q=private",documentElement:{scrollHeight:2000},
  });
  const window=Object.assign(new EventTarget(),{crypto,setInterval:()=>1,clearInterval:()=>{}});
  const context={exports,window,document,location:{origin},navigator:preferences,URL,Event,crypto,
    localStorage:{getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)},
    scrollY:0,innerHeight:600,performance:{now:()=>context.now},now:0,
    fetch:async (url,init)=>posts.push({url,init,body:JSON.parse(init.body)}),
  };
  vm.runInNewContext(code,context);
  return {api:exports,posts,context,store};
}

test("visitor details require opt-in and stop on withdrawal, privacy signals, or preview hosts",()=>{
  for(const browser of [visitorBrowser("http://localhost:3000"),visitorBrowser(undefined,{doNotTrack:"1"}),
    visitorBrowser(undefined,{globalPrivacyControl:true})])assert.equal(browser.api.choice(),"disabled");
  const {api,posts,context,store}=visitorBrowser();
  assert.equal(api.choice(),"ask");
  api.saveChoice(false);
  assert.equal(api.choice(),"off");
  assert.equal(posts.length,0);
  api.saveChoice(true);
  const id=api.choice();
  const stop=api.observeView(id,"/blog/",false);
  assert.equal(posts.length,1);
  assert.equal(posts[0].body.source,"search.example");
  assert.equal(posts[0].init.referrerPolicy,"no-referrer");
  assert.equal(posts[0].init.credentials,"omit");
  context.now=5000;
  api.saveChoice(false);
  stop();
  assert.equal(posts.length,1);
  assert.ok(![...store.values()].join().includes(id));
});
test("reading progress pauses when hidden and keeps one event per path",()=>{
  const {api,posts,context}=visitorBrowser();
  api.saveChoice(true);
  const id=api.choice();
  const stop=api.observeView(id,"/",false);
  context.now=2000;context.scrollY=1000;context.window.dispatchEvent(new Event("scroll"));
  context.document.hidden=true;context.document.dispatchEvent(new Event("visibilitychange"));
  context.now=12000;context.document.hidden=false;context.document.dispatchEvent(new Event("visibilitychange"));
  context.now=15000;stop();
  assert.deepEqual(posts.map(p=>p.body.seconds),[0,2,5]);
  assert.equal(posts.at(-1).body.depth,80);
  assert.equal(new Set(posts.map(p=>p.body.event)).size,1);
  api.observeView(api.choice(),"/talk/",true)();
  assert.notEqual(posts.at(-1).body.event,posts[0].body.event);
  assert.equal(posts.at(-1).body.id,id);
  assert.equal(posts.at(-1).body.source,"hawks.tw");
});
