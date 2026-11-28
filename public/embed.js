/* NoirName embeddable launcher. Serve this file from the NoirName site itself. */
(function () {
  'use strict';
  var script=document.currentScript;
  if(!script||!script.src)return;
  // Deliberately derive the host from our script URL, never the embedding page.
  var ownOrigin=new URL(script.src).origin;
  var local=['localhost','127.0.0.1','[::1]'].indexOf(new URL(ownOrigin).hostname)!==-1;
  if(!ownOrigin.startsWith('https://')&&!(local&&ownOrigin.startsWith('http://')))return;
  function mount(target,options) {
    var element=typeof target==='string'?document.querySelector(target):target;
    if(!element)throw new Error('NoirName: mount element not found.');
    var link=document.createElement('a');
    var targetUrl=new URL('/widget/',ownOrigin);
    targetUrl.searchParams.set('site',window.location.origin);
    link.href=targetUrl.href;
    link.target='_blank';link.rel='noopener noreferrer';
    link.className='noirname-launch';
    link.textContent=(options&&options.label)||'Open NoirName';
    link.setAttribute('aria-label',link.textContent+' (opens NoirName in a new tab)');
    // Inline defaults work on any site without requiring a stylesheet. Host
    // sites can override them via their CSS. No wallet SDK runs on the host.
    Object.assign(link.style,{display:'inline-flex',alignItems:'center',justifyContent:'center',
      padding:'14px 26px',minHeight:'52px',boxSizing:'border-box',border:'1px solid #d4ff28',
      borderRadius:'8px',background:'#d4ff28',color:'#121110',fontFamily:'inherit',fontSize:'18px',fontWeight:'500',textDecoration:'none'});
    element.appendChild(link);
    return {element:link,destroy:function(){link.remove();}};
  }
  window.NoirName=Object.freeze({mount:mount});
  if(script.hasAttribute('data-noirname')) {
    var container=document.createElement('span');
    script.parentNode.insertBefore(container,script.nextSibling);
    mount(container,{label:script.getAttribute('data-label')||'Open NoirName'});
  }
})();
