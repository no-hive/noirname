import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {registrationUrl,widgetUrl,validateSiteOrigin,safeReturnUrl,requestingSite} from '../src/navigation.mjs';

test('New names always use the configured NoirName /app, including an external host context',()=>{
  const config={siteOrigin:'https://names.example'};
  assert.equal(registrationUrl(config,'https://shop.example'),'https://names.example/app/?from=widget');
  assert.equal(widgetUrl(config,'https://shop.example'),'https://names.example/widget/?resume=1');
  assert.equal(registrationUrl({local:true},'http://localhost:5173'),'http://localhost:5173/app/?from=widget');
});
test('Canonical domain rejects credentials, paths, unsafe schemes and non-local HTTP',()=>{
  for(const value of ['javascript:alert(1)','https://user:password@names.example','https://names.example/app','https://names.example?redirect=evil','https://names.example/#evil','http://names.example'])
    assert.throws(()=>validateSiteOrigin(value));
});
function element(tag){return {tag,style:{},children:[],attributes:{},
  appendChild(child){this.children.push(child)},setAttribute(k,v){this.attributes[k]=v},remove(){this.removed=true}}}
function loadEmbed(hostOrigin,scriptUrl,auto=true) {
  const slot=element('div'),parent=element('main');
  parent.insertBefore=child=>parent.appendChild(child);
  const script={src:scriptUrl,parentNode:parent,nextSibling:null,
    hasAttribute:name=>auto&&name==='data-noirname',getAttribute:()=>null};
  const document={currentScript:script,createElement:element,querySelector:()=>slot};
  const window={location:{origin:hostOrigin},ethereum:{request(){throw new Error('Host wallet must never be used')}}};
  const context=vm.createContext({document,window,URL,Object});
  vm.runInContext(fs.readFileSync(new URL('../public/embed.js',import.meta.url),'utf8'),context);
  return {window,slot,parent};
}
test('Embed launcher uses the script host from a foreign website, with no opener or wallet access',()=>{
  const {parent,window}=loadEmbed('https://shop.example','https://names.example/embed.js?host=https://evil.example');
  const link=parent.children[0].children[0];
  assert.equal(link.href,'https://names.example/widget/?site=https%3A%2F%2Fshop.example');
  assert.equal(link.target,'_blank');
  assert.equal(link.rel,'noopener noreferrer');
  assert.ok(Object.isFrozen(window.NoirName));
});
test('Manual mount keeps registration host fixed and inserts labels as text',()=>{
  const {window,slot}=loadEmbed('https://shop.example','https://names.example/embed.js',false);
  const handle=window.NoirName.mount('#slot',{label:'<img onerror=alert(1)>',origin:'https://evil.example',returnUrl:'https://evil.example'});
  assert.equal(slot.children[0].href,'https://names.example/widget/?site=https%3A%2F%2Fshop.example');
  assert.equal(slot.children[0].textContent,'<img onerror=alert(1)>');
  handle.destroy();assert.equal(handle.element.removed,true);
});

test('Try mounts the real wallet widget inline instead of showing a launch link',()=>{
  const html=fs.readFileSync(new URL('../try/index.html',import.meta.url),'utf8');
  assert.match(html,/id="app" aria-label="NoirName application"/);
  assert.match(html,/type="module" src="\/src\/entry.mjs"/);
  assert.doesNotMatch(html,/data-noirname|Open NoirName|<iframe/);
});

test('Return targets cannot become arbitrary open redirects',()=>{
 const config={siteOrigin:'https://names.example',allowedReturnOrigins:['https://shop.example']},fallback='https://names.example/widget/?resume=1';
 for(const unsafe of ['javascript:alert(1)','//evil.example','https://names.example.evil.example','https://user:pw@shop.example','https://names.example/app/?return=https://evil.example','https://shop.example/#secret'])assert.equal(safeReturnUrl(unsafe,config,'https://names.example'),fallback);
 assert.equal(safeReturnUrl('https://shop.example/account?step=1',config,'https://names.example'),'https://shop.example/account?step=1');
 const url=registrationUrl(config,'https://names.example','https://names.example/widget/?site=https%3A%2F%2Fshop.example');assert.equal(new URL(url).pathname,'/app/');assert.match(new URL(url).searchParams.get('return'),/widget/);
 assert.throws(()=>requestingSite(config,'https://names.example','?site=https://evil.example'),/not registered/);
 assert.equal(requestingSite(config,'https://names.example','?site=https://shop.example').label,'shop.example');
});
