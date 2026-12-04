import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {Readable} from 'node:stream';
import {publicAddress,imageDestination,downloadImage} from '../server/remote-images.mjs';
import {renderInline} from '../shared/images.mjs';
import {JSDOM} from 'jsdom';

test('web links render as safe clickable anchors and image links render as previews',()=>{
  const dom=new JSDOM(renderInline('[论文](https://example.org/paper?q=1&x=2) ![图](https://example.org/image(a).png) [不安全](javascript:alert(1)) `![示例](x)`'));
  assert.equal(dom.window.document.querySelectorAll('a').length,1);
  assert.equal(dom.window.document.querySelector('a').textContent,'论文');
  assert.equal(dom.window.document.querySelector('a').href,'https://example.org/paper?q=1&x=2');
  assert.equal(dom.window.document.querySelector('.snap-image').dataset.image,'https://example.org/image(a).png');
  assert.match(dom.window.document.querySelector('code').textContent,/!\[示例\]/);dom.window.close();
});
test('remote image destinations reject private, mapped, credentialed and non-HTTPS URLs',async()=>{
  for(const ip of ['127.0.0.1','10.1.2.3','169.254.169.254','192.168.0.1','::1','::ffff:127.0.0.1','fe80::1','fc00::1','2002:7f00:1::'])assert.equal(publicAddress(ip),false,ip);
  assert.equal(publicAddress('8.8.8.8'),true);assert.equal(publicAddress('2606:4700:4700::1111'),true);
  for(const url of ['http://example.org/x','file:///etc/passwd','https://user:pass@example.org/x','https://example.org:8888/x','https://127.0.0.1/x'])await assert.rejects(imageDestination(url));
  await assert.rejects(imageDestination('https://example.org/x',async()=>[{address:'127.0.0.1',family:4}]),/无法读取/);
});
function sender(responses,seen){return (url,options,callback)=>{
  seen.push(url.href);const req=new EventEmitter();req.destroy=e=>{if(e)req.emit('error',e);};
  req.end=()=>queueMicrotask(()=>{options.lookup(url.hostname,{all:true},(error,addresses)=>{assert.equal(error,null);assert.equal(addresses[0].address,'8.8.8.8');});const r=responses.shift(),res=Readable.from(r.body?[r.body]:[]);res.statusCode=r.status||200;res.headers=r.headers||{};callback(res);});return req;
};}
test('remote downloads pin DNS, follow validated redirects and cap streaming bytes',async()=>{
  const resolve=async()=>[{address:'8.8.8.8',family:4}],seen=[];
  const data=await downloadImage('https://example.org/a',100,{resolve,send:sender([{status:302,headers:{location:'/b'}},{body:Buffer.from('image')}],seen)});
  assert.equal(data.toString(),'image');assert.deepEqual(seen,['https://example.org/a','https://example.org/b']);
  await assert.rejects(downloadImage('https://example.org/a',3,{resolve,send:sender([{body:Buffer.from('oversized')}],[])}),/8 MB/);
  await assert.rejects(downloadImage('https://example.org/a',100,{resolve,send:sender([{status:302,headers:{location:'https://127.0.0.1/secret'}}],[])}),/无法读取/);
});
