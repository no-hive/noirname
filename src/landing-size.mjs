// Match Try's outer frame to About at the current width, without changing About.
export async function matchAboutHeight(doc=document,load=fetch,Observer=globalThis.ResizeObserver){
  const stage=doc.querySelector('.try-page'),frame=doc.querySelector('.page-shell');
  if(!stage||!frame)return;
  const response=await load('/',{cache:'force-cache'});
  if(!response.ok)return;
  const page=new doc.defaultView.DOMParser().parseFromString(await response.text(),'text/html');
  const about=page.querySelector('.about');if(!about)return;
  about.querySelectorAll('script').forEach(node=>node.remove());
  about.querySelectorAll('a').forEach(link=>{const text=doc.createElement('span');text.className=link.className;text.innerHTML=link.innerHTML;link.replaceWith(text)});
  const reference=doc.createElement('div');reference.className='page-shell layout-reference';
  reference.setAttribute('aria-hidden','true');reference.inert=true;reference.append(about);doc.body.append(reference);
  const measure=()=>{
    reference.style.width=`${frame.clientWidth||Math.max(0,frame.getBoundingClientRect().width-2)}px`;
    const height=Math.ceil(about.getBoundingClientRect().height);
    if(height>0&&stage.style.getPropertyValue('--about-height')!==`${height}px`)stage.style.setProperty('--about-height',`${height}px`);
  };
  measure();
  if(Observer){const observer=new Observer(measure);observer.observe(frame);observer.observe(about)}
  else doc.defaultView.addEventListener('resize',measure);
  doc.fonts?.ready?.then(measure);
}
if(typeof document!=='undefined')void matchAboutHeight().catch(()=>{});
