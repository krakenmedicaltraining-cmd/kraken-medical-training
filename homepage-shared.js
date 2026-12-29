(()=>{"use strict";
const defaults=[["training","Training and resources"],["membership","Membership"],["latest","Latest courses"],["featuredWrap","Featured course"],["collections","Collections"],["news","News"],["mailingList","Mailing list"]];
const safe=(v)=>{try{const u=new URL(v,location.href);return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return ""}};
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e};
const active=x=>x.enabled!==false&&(!x.start||Date.parse(x.start)<=Date.now())&&(!x.end||Date.parse(x.end)>Date.now());
function card(x,banner){const e=el("article","","kh-custom-card"+(banner?" kh-custom-banner":""));const url=safe(x.image);if(url){const im=el("img");im.src=url;im.alt=x.alt||"";e.append(im)}const body=el("div","","kh-custom-copy");if(x.badge)body.append(el("strong",x.badge));body.append(el(banner?"h1":"h3",x.title),el("p",x.description));if(x.button&&safe(x.link)){const a=el("a",x.button,"kh-btn");a.href=safe(x.link);body.append(a)}e.append(body);return e}
window.KrakenHomepage={defaults,card,active,safe};
})();