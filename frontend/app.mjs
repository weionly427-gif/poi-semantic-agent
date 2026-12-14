import {label} from './engine.mjs';
import {sample,localParse,localSearch,followUp,categoriesByKey} from './demo.mjs';
const $=id=>document.getElementById(id);
const live=Boolean(window.POI_LIVE||window.POI_API_BASE);
const home={city:'上海',anchor:'静安寺'};
const paths={
  heart:'M20.8 4.8a5.6 5.6 0 0 0-8 0l-.8.9-.9-.9a5.6 5.6 0 0 0-8 8L12 22l8.8-9.2a5.6 5.6 0 0 0 0-8Z',
  search:'M21 21l-5-5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01',
  pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  close:'M6 6l12 12M6 18 18 6', coffee:'M3 8h14v7a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5ZM17 9h2a3 3 0 0 1 0 6h-2M6 3v2m4-2v2m4-2v2',
  meal:'M5 2v7m3-7v7m3-7v7c0 4-6 4-6 0m3 3v10m11 0V2q-5 3-4 12h4',
  park:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M10 17V7h3a3 3 0 1 1 0 6h-3',
  arrow:'M4 12h16m-7-7 7 7-7 7',bolt:'M14 2 4 14h7l-1 8 10-13h-7Z'
};
function icon(name,size=18) {
  const s=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [a,b] of Object.entries({width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}))s.setAttribute(a,b);
  const path=document.createElementNS(s.namespaceURI,'path');
  path.setAttribute('d',paths[name]);s.append(path);return s;
}
function node(tag,text='',cls=''){
  const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;
}
function button(text,fn,cls=''){
  const b=node('button',text,cls);b.type='button';b.onclick=fn;return b;
}
function art(p,i) {
  const wrap=node('div','','art');
  const palettes=[['#e3d7b4','#38664c','#d89655'],['#f1c9a5','#ae4925','#f8e5bc'],['#bccfce','#224858','#edae54'],['#e5c6bb','#704239','#fff0bf'],['#91a3bc','#34415b','#eeb65b']];
  const [sky,wall,warm]=palettes[(sample.findIndex(x=>x.name===p.name)+5)%5];
  // Inline artwork uses only fixed palette values, never upstream strings.
  wrap.innerHTML='<svg viewBox="0 0 120 112" preserveAspectRatio="xMidYMid slice"><rect width="120" height="112" fill="'+sky+'"/><circle cx="93" cy="21" r="14" fill="#fff4c8"/><path fill="'+wall+'" opacity=".25" d="M0 40h12V19h23v35h62V34h23v78H0z"/><path fill="'+wall+'" d="M18 31h84v70H18z"/><path fill="#f4e9d4" d="M22 34h76v17H22zM23 59h45v40H23zM74 59h22v40H74z"/><path fill="'+warm+'" d="M26 63h39v25H26zM77 62h16v35H77z"/><path stroke="'+wall+'" stroke-width="2" d="M45 63v25m-19-14h39m13 7h15"/><path fill="#f7f2df" d="M18 51h84l6 10H12z"/><path stroke="'+wall+'" stroke-width="7" stroke-dasharray="8 7" d="M14 56h92"/><text x="60" y="46" font-family="monospace" font-weight="bold" font-size="9" text-anchor="middle" letter-spacing="2" fill="'+wall+'">'+(p.kind==='coffee_shop'?'COFFEE':p.kind==='restaurant'?'KITCHEN':'CITY')+'</text><path fill="#272f27" opacity=".24" d="M0 100h120v12H0z"/><g fill="#526d48"><circle cx="10" cy="74" r="12"/><circle cx="108" cy="65" r="15"/><circle cx="112" cy="45" r="10"/></g><path stroke="#665038" stroke-width="3" d="M108 55v46M10 73v27"/><path fill="#ece1cd" d="M30 94h16v3H30zM51 93h9v8h-9z"/></svg>';
  wrap.append(node('span',i+1,'rank'));return wrap;
}
for(const n of document.querySelectorAll('[data-icon]'))n.prepend(icon(n.dataset.icon));
const examples=[
 ['coffee','附近咖啡馆','1公里内找咖啡馆'],
 ['meal','百元内美食','找人均50到100元的餐厅'],
 ['park','地下车库','附近找个地下车库'],
 ['bolt','最近充电站','找最近的充电站'],
 ['pin','试试多条件','找500米内评分至少4.8分、人均50元以下的餐厅']
];
let frame,result,shown=[],zoom=1,busy=false,query='';
const storageKey='poi-saved-'+(live?'live':'demo');
let saved=[];
try{saved=JSON.parse(localStorage.getItem(storageKey)||'[]');if(!Array.isArray(saved))saved=[]}catch{}
const has=p=>saved.some(s=>s.candidate_id===p.candidate_id);
function toggle(p) {
  saved=has(p)?saved.filter(s=>s.candidate_id!==p.candidate_id):[p,...saved].slice(0,80);
  try{localStorage.setItem(storageKey,JSON.stringify(saved))}catch{$('status').textContent='浏览器未开放本地存储，收藏只在本次有效。'}
  if(result)render();
}
function dialog(title,...contents){
  $('heading').textContent=title;$('body').replaceChildren(...contents);
  if(!$('dialog').open)$('dialog').showModal();
}
$('close').onclick=()=>$('dialog').close();
function details(p) {
  const items=[node('p',p.address||'地址暂无')];
  for(const [key,v] of [['距搜索中心',p.distance==null?null:p.distance+' 米'],['评分',p.rating],['人均',p.cost==null?null:p.cost+' 元'],['营业时间',p.hours],['停车',p.parking_type||(p.parking===true?'可停车':p.parking===false?'不可停车':'未知')],['电话',p.phone],['设施',p.facilities?.join('、')],['特色',p.tags]]){
    if(v==null||!String(v))continue;
    const line=node('div',key,'info');line.append(node('strong',v));items.push(line);
  }
  for(const c of p.checks||[])items.push(node('p',(c.state==='pass'?'✓ 已满足　':'? 待确认　')+c.text,c.state==='pass'?'good':'warn'));
  if(!live)items.push(node('small','虚构示例，地址和营业信息仅用于演示。'));
  items.push(button(has(p)?'取消收藏':'收藏地点',()=>{toggle(p);details(p)},'primary'));
  dialog(p.name,...items);
}
$('saved').onclick=()=>dialog('我的收藏',...(!saved.length?[node('p','还没有收藏。点击地点旁的爱心即可保存。')]:saved.map(p=>button(p.name+'　›',()=>details(p),'info'))));
$('help').onclick=$('mode').onclick=()=>dialog('觅点 · v0.7',
 node('p',live?'当前连接语义模型和高德。缺失的信息会单独标记。':'当前为本地规则演示。上海静安寺周边的地点、数据和示意图均为虚构，不提供导航。仅支持示例类别及常见数字条件。'),
 node('p','试试「1公里内的咖啡馆，评分至少4.7分」。继续输入「便宜一点」「改成500米内」「要能停车的」或「第二家」。点击条件标签可以移除条件。'),
 node('p','在营业时间可识别时，按北京时间估算是否营业。临时变动请向商户确认。收藏保存在这台设备上。'));
$('location').onclick=()=>{
  if(!live)return $('help').onclick();
  const inputs=['city','anchor'].map((k,i)=>{const n=node('input');n.value=home[k];n.placeholder=i?'中心地标（可选）':'城市';n.setAttribute('aria-label',n.placeholder);return n});
  dialog('搜索位置',...inputs,button('保存位置',()=>{
    if(!inputs[0].value.trim()||busy)return;
    home.city=inputs[0].value.trim();home.anchor=inputs[1].value.trim();
    $('location').replaceChildren(icon('pin'),[home.city,home.anchor].filter(Boolean).join(' · '));
    $('dialog').close();frame=result=null;shown=[];$('list').replaceChildren();$('filters').replaceChildren();$('alternatives').replaceChildren();$('title').textContent='重新搜索';$('count').textContent='';$('summary').textContent='';$('debug').hidden=true;$('liveInfo').replaceChildren();
  },'primary'));
};
function meta(p) {
  const m=node('div','','meta');
  if(p.rating!=null)m.append(node('span','★ '+p.rating,'rating'));
  if(p.cost!=null)m.append(node('span','¥'+p.cost+' / 人'));
  if(p.distance!=null)m.append(node('span',p.distance>=1000?+(p.distance/1000).toFixed(2)+' 公里':p.distance+' 米'));
  return m;
}
function focusPlace(i){
  const p=shown[i];if(!p)return;
  [...$('list').children].forEach((n,j)=>n.classList.toggle('selected',j===i));
  [...$('markers').children].forEach((n,j)=>n.classList.toggle('active',j===i));
  const preview=node('div',p.name);preview.append(node('small',p.tags||p.address));
  $('preview').replaceChildren(preview,icon('arrow',22));$('preview').onclick=()=>details(p);
}
function render(){
  const key=$('sort').value;shown=[...result.places];
  if(key!=='default')shown.sort((a,b)=>a[key]==null?+(b[key]!=null):b[key]==null?-1:key==='rating'?b[key]-a[key]:a[key]-b[key]);
  const target=frame.target;
  const title=(target.any_of||[target]).map(t=>t.raw||t.brand||t.name||categoriesByKey[t.category]||'地点').join('、');
  $('title').textContent=(live?'':'附近的')+title;
  $('count').textContent=shown.length+' 家';
  const filters=[];
  for(const type of ['constraints','preferences']){
    (frame[type]||[]).forEach((c,i)=>{
      const name=type==='constraints'?label(c):c.raw||({price:'更便宜',distance:'距离近',rating:'高评分'}[c.field]);
      filters.push(button(name+'  ×',()=>remove(type,i)));
    });
  }
  $('filters').replaceChildren(...filters);
  const notes=(frame.preferences||[]).filter(c=>c.field==='other').map(c=>'未核验「'+c.raw+'」');
  $('summary').textContent=[result.message,...notes].filter(Boolean).join(' · ');
  $('list').replaceChildren();$('markers').replaceChildren();$('preview').replaceChildren();
  shown.forEach((p,i)=>{
    const card=node('article','','card');
    const detail=button('',()=>details(p),'details');
    detail.append(node('h3',p.name),meta(p),node('small',p.address||p.category));
    const fav=button('',()=>toggle(p),has(p)?'fav on':'fav');
    fav.setAttribute('aria-label',(has(p)?'取消收藏':'收藏')+p.name);fav.append(icon('heart',20));
    card.append(art(p,i),detail,fav);$('list').append(card);
    card.onmouseenter=detail.onfocus=()=>focusPlace(i);
    if(!live){
      const pin=button(i+1,()=>{focusPlace(i);details(p)},'marker');
      pin.setAttribute('aria-label','查看'+p.name);pin.style.left=p.x+'%';pin.style.top=p.y+'%';pin.onmouseenter=()=>focusPlace(i);
      $('markers').append(pin);
    }
  });
  if(shown.length)focusPlace(0);
  const alt=$('alternatives');alt.replaceChildren();
  if(!shown.length)alt.append(node('p','没有确认符合全部条件的地点。'));
  for(const s of result.suggestions||[])alt.append(button('去掉「'+s.text+'」可匹配 '+s.count+' 家',()=>remove('constraints',s.index)));
  if(result.unverified?.length){
    alt.append(node('p','资料不足 · 暂未计入推荐'));
    for(const p of result.unverified)alt.append(button(p.name+' · '+p.checks.filter(c=>c.state==='unknown').map(c=>c.text+'待确认').join('、'),()=>details(p)));
  }
  $('trace').textContent=JSON.stringify({query,frame,terms:result.terms,examined:result.examined,rejected:result.rejected,checks:shown.map(p=>[p.name,p.checks])},null,2);
  $('debug').hidden=false;
  if(live)$('liveInfo').replaceChildren(node('h2','检索说明'),node('p',result.message),node('p','查询词　'+(result.terms||[]).join('、')),node('p','本次检查 '+(result.examined||0)+' 个候选地点。'));
}
function remove(type,i){run(query,{...frame,[type]:frame[type].filter((_,n)=>i!==n)})}
async function post(route,data) {
  const response=await fetch((window.POI_API_BASE||'').replace(/\/$/,'')+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(22000)});
  const body=await response.json();
  if(!response.ok)throw Error(body.error||'请求失败，请稍后再试。');
  return body;
}
async function run(text,next){
  if(busy||!text)return;
  const index=/^第([一二三四五六七八九十]|10|[1-9])家(?:怎么样|详情)?[？?]?$/.exec(text);
  if(index&&!next){
    const p=shown[(Number(index[1])||'〇一二三四五六七八九十'.indexOf(index[1]))-1];
    if(p){details(p);$('cmd').value='';$('status').textContent=''}else $('status').textContent='当前列表中没有这一项。';
    return;
  }
  busy=true;$('submit').disabled=true;$('status').textContent='正在查找…';
  try{
    const f=next||followUp(text,frame)||(live?await post('/parse',{text,parseOnly:true}):localParse(text));
    if(!f.ready)throw Error(f.follow_up||'请补充地点需求。');
    const r=live?await post('/search',{frame:f,home}):localSearch(f);
    frame=f;result=r;query=text;$('sort').value='default';$('cmd').value='';$('cmd').placeholder=text+' · 继续追问';
    $('status').textContent='';render();
  }catch(e){$('status').textContent=e.message+(result?' 下方保留上次结果。':'')}
  finally{busy=false;$('submit').disabled=false}
}
$('form').onsubmit=e=>{e.preventDefault();run($('cmd').value.trim())};
$('sort').onchange=()=>{if(result)render()};
for(const [key,title,text] of examples){
  const b=button(title,()=>run(text));b.prepend(icon(key,16));$('examples').append(b);
}
for(const [id,d] of [['plus',.15],['minus',-.15]])$(id).onclick=()=>{
  zoom=Math.min(1.35,Math.max(1,zoom+d));$('stage').style.transform='scale('+zoom+')';
};
$('map').hidden=live;$('liveInfo').hidden=!live;$('debug').hidden=true;
$('note').textContent=live?'高德地点数据 · 营业状态按北京时间估算':'示例模式 · 虚构地点与示意图，仅用于体验检索逻辑';
if(live){
  $('mode').querySelector('span').textContent='在线查询';$('title').textContent='搜索结果';
  $('liveInfo').append(node('h2','按你的条件找地点'),node('p','输入完整需求或点击上方示例开始。'));
}else run(examples[0][2]);
