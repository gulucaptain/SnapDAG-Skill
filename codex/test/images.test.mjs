import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {EventEmitter} from 'node:events';
import {JSDOM} from 'jsdom';
import {Images,maxImageBytes} from '../server/images.mjs';
import {Store} from '../server/store.mjs';
import {Jobs} from '../server/jobs.mjs';
import {imageTokens,renderInline} from '../shared/images.mjs';
import {hydrateImages} from '../app/images.mjs';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3ioAAAAASUVORK5CYII=','base64');
function setup(t){const dir=mkdtempSync(join(tmpdir(),'snapdag-images-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return {dir,images:new Images(dir)};}
test('chat image imports survive deleted temporary files and reopening',t=>{
  const {dir,images}=setup(t),source=join(dir,'chat image (1).png');writeFileSync(source,png);
  const markdown=images.preserve(`正文\n![生成图](<${source}>)\n\n\`![代码示例](${source})\``);
  const uri=imageTokens(markdown)[0].src;assert.match(uri,/^snapdag-asset:/);
  rmSync(source);assert.equal(new Images(dir).read(uri).dataUri,'data:image/png;base64,'+png.toString('base64'));
  assert.equal(images.upload(png.toString('base64')).uri,uri);
  assert.match(markdown,/`!\[代码示例\]/);
});
test('image parser preserves code and escaped text, handles brackets and blocks HTML injection',()=>{
  const uri='snapdag-asset://'+'a'.repeat(64)+'.png';
  assert.deepEqual(imageTokens('```md\n![x](/secret.png)\n```\n`![x](/code.png)`'),[]);
  assert.equal(imageTokens('![x](<file:///tmp/my image (1).png>)')[0].src,'file:///tmp/my image (1).png');
  assert.equal(imageTokens('![x](https://example.test/a(b).png "title")')[0].src,'https://example.test/a(b).png');
  const html=renderInline(`**图** ![\" onerror=\"bad](${uri}) <script>bad</script> ![bad](javascript:alert(1))`);
  const dom=new JSDOM(html);assert.equal(dom.window.document.querySelectorAll('img').length,1);assert.equal(dom.window.document.querySelector('img').hasAttribute('onerror'),false);assert.equal(dom.window.document.querySelector('script'),null);dom.window.close();
});
test('image storage rejects traversal, non-images and oversized files',t=>{
  const {dir,images}=setup(t);assert.throws(()=>images.read('snapdag-asset://../../secret'),/编号/);
  assert.throws(()=>images.upload(Buffer.from('<svg onload="bad"></svg>').toString('base64')),/仅支持/);
  assert.throws(()=>images.store(Buffer.alloc(maxImageBytes+1)),/8 MB/);
  assert.throws(()=>images.importPath('relative.png'),/绝对路径/);
  const text=join(dir,'fake.png');writeFileSync(text,'not an image');assert.throws(()=>images.importPath(text),/仅支持/);
});
test('rendered image loads from persisted asset bytes; failures show an actionable retry',async t=>{
  const {images}=setup(t),uri=images.store(png).uri,dom=new JSDOM(renderInline(`![测试图](${uri})`));t.after(()=>dom.window.close());
  const root=dom.window.document.body;await hydrateImages(root,async x=>images.read(x));
  assert.equal(root.querySelector('img').hidden,false);assert.match(root.querySelector('img').src,/^data:image\/png;base64,/);
  const failed=new JSDOM(renderInline(`![丢失图](snapdag-asset://${'b'.repeat(64)}.png)`));t.after(()=>failed.window.close());
  await hydrateImages(failed.window.document.body,async()=>{throw Error('图片不存在');});
  assert.match(failed.window.document.querySelector('.image-note').title,/图片不存在/);assert.equal(failed.window.document.querySelector('button').hidden,false);
});
test('generation sends only selected branch images as real App Server localImage inputs',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'snapdag-vision-')),images=new Images(dir),asset=images.store(png),store=new Store(dir);
  store.mutate([{type:'putMap',mapId:'mtest',data:{title:'图像'}}]);
  store.mutate([{type:'putNode',mapId:'mtest',nodeId:'nroot',data:{t:'看图',a:`![图](${asset.uri})`}},{type:'putNode',mapId:'mtest',nodeId:'nother',data:{t:'无关',a:`![图](snapdag-asset://${'c'.repeat(64)}.png)`}}]);
  let sent;class Fake extends EventEmitter{dir=dir;async connect(){return {models:[]};}async rpc(name,args){if(name==='thread/start')return {thread:{id:'thread'},model:'test'};if(name==='turn/start'){sent=args;return {turn:{id:'turn'}};}return {};};close(){}}
  const jobs=new Jobs(store,new Fake(),images);t.after(()=>{jobs.close();store.close();rmSync(dir,{recursive:true,force:true});});jobs.start({mapId:'mtest',parentId:'nroot',nodeId:'nnew',question:'这张图是什么？'});await new Promise(r=>setImmediate(r));
  assert.equal(sent.input.length,2);assert.equal(sent.input[1].type,'localImage');assert.deepEqual(readFileSync(sent.input[1].path),png);
});
test('a branch with many images sends the 8 nearest and skips the rest instead of failing',async t=>{
  const {images}=setup(t),uris=[];
  for(let i=0;i<10;i++){const b=Buffer.from(png);b[b.length-1]^=i;uris.push(images.store(b).uri);}
  const texts=uris.map((u,i)=>`![图${i}](${u})`),input=await images.modelInput(texts);
  assert.equal(input.length,8);assert.deepEqual(input.used,uris.slice(0,8));assert.deepEqual(input.skipped,uris.slice(8));
  const missing=await images.modelInput([`![丢失](snapdag-asset://${'e'.repeat(64)}.png)`,texts[0]]);assert.equal(missing.length,1);assert.equal(missing.skipped.length,1);
});
