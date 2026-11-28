import test from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
import {matchAboutHeight} from '../src/landing-size.mjs';
test('Try matches About at the current width and updates after a resize',async()=>{
 const w=new Window({url:'http://localhost:5173/try/'}),doc=w.document;
 doc.body.innerHTML='<div class="page-shell"><main class="try-page"></main></div>';
 let width=1240,height=482,callback;
 w.HTMLElement.prototype.getBoundingClientRect=function(){return {width,height:this.matches('.about')?height:0}};
 class Observer{constructor(fn){callback=fn}observe(){}}
 await matchAboutHeight(doc,async()=>({ok:true,text:async()=>'<section class="about"><p>About content</p><a class="text-link" href="https://docs.example">Docs</a></section>'}),Observer);
 const stage=doc.querySelector('.try-page'),reference=doc.querySelector('.layout-reference');
 assert.equal(stage.style.getPropertyValue('--about-height'),'482px');assert.equal(reference.style.width,'1238px');
 assert.equal(reference.getAttribute('aria-hidden'),'true');assert.equal(reference.querySelector('a'),null);
 width=390;height=768;callback();assert.equal(stage.style.getPropertyValue('--about-height'),'768px');assert.equal(reference.style.width,'388px');
 await w.happyDOM.close();
});
test('Unavailable About page leaves the CSS fallback usable',async()=>{
 const w=new Window();w.document.body.innerHTML='<div class="page-shell"><main class="try-page"></main></div>';
 await matchAboutHeight(w.document,async()=>({ok:false}),undefined);
 assert.equal(w.document.querySelector('.layout-reference'),null);await w.happyDOM.close();
});
