// Only NoirName's own origin may host registration. Never use a host site's
// location, referrer, return URL, or postMessage payload to construct /app.
export function validateSiteOrigin(value) {
  const url=new URL(value);
  const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if((url.protocol!=='https:'&&!(url.protocol==='http:'&&local))||url.username||url.password||url.pathname!=='/'||url.search||url.hash)
    throw new Error('PUBLIC_SITE_ORIGIN must be an HTTPS origin, without a path or credentials (HTTP allowed only on localhost).');
  return url.origin;
}
export function noirnameOrigin(config,currentOrigin) {
  return validateSiteOrigin(config.local?currentOrigin:(config.siteOrigin||currentOrigin));
}
export function registrationUrl(config,currentOrigin,returnTo) {
  const url=new URL('/app/?from=widget',noirnameOrigin(config,currentOrigin));
  if(returnTo)url.searchParams.set('return',safeReturnUrl(returnTo,config,currentOrigin));
  return url.href;
}
export function widgetUrl(config,currentOrigin) {
  return new URL('/widget/?resume=1',noirnameOrigin(config,currentOrigin)).href;
}
// Only explicitly configured HTTPS origins (or this site's widget routes) can be return targets.
export function safeReturnUrl(value,config,currentOrigin){
  const own=noirnameOrigin(config,currentOrigin),fallback=new URL('/widget/?resume=1',own).href;
  if(!value)return fallback;
  try{
    const url=new URL(value,own);
    const origin=validateSiteOrigin(url.origin);
    if(url.username||url.password||url.hash)return fallback;
    if(origin===own){if(!['/try','/try/','/widget','/widget/'].includes(url.pathname))return fallback;return url.href;}
    if((config.allowedReturnOrigins??[]).map(validateSiteOrigin).includes(origin))return url.href;
  }catch{}
  return fallback;
}
export function requestingSite(config,currentOrigin,search=''){
  const site=new URLSearchParams(search).get('site');
  if(!site)return {label:'NoirName ExampleApp',origin:noirnameOrigin(config,currentOrigin)};
  const origin=validateSiteOrigin(site);
  if(origin!==noirnameOrigin(config,currentOrigin)&&!(config.allowedReturnOrigins??[]).map(validateSiteOrigin).includes(origin))throw new Error('This requesting site is not registered. Ask its operator to configure ALLOWED_RETURN_ORIGINS on NoirName.');
  return {label:new URL(origin).hostname,origin};
}
