import http from 'node:http';
import {readFileSync} from 'node:fs';
import {parse,validate} from './src/agent.mjs';
import {homeSearch} from './src/home-search.mjs';
const assets=new Map(['index.html','app.mjs','engine.mjs','demo.mjs','style.css','map.svg'].map(name=>[
  name==='index.html'?'/':'/'+name, {
    content:readFileSync(new URL('frontend/'+name,import.meta.url)),
    type:{html:'text/html',mjs:'text/javascript',css:'text/css',svg:'image/svg+xml'}[name.split('.').pop()]
  }
]));
const live=Boolean((process.env.SILICONFLOW_API_KEY||process.env.LLM_API_KEY)&&process.env.AMAP_WEB_KEY);
const quotas=new Map();
function allowed(ip) {
  const now=Date.now();
  for(const [k,v] of quotas)if(now>=v.until)quotas.delete(k);
  if(!quotas.has(ip))quotas.set(ip,{until:now+60000,n:0});
  return ++quotas.get(ip).n<=40;
}
const onRender = process.env.RENDER === 'true';
const cloud = onRender || Boolean(process.env.PORT);
const port = Number(process.env.PORT || (onRender ? 10000 : 8789));
const address = cloud ? '0.0.0.0' : '127.0.0.1';
const host='127.0.0.1:'+port;
const allowedOrigins = new Set((process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean));
export const server = http.createServer(async(req,res)=>{
  const origin = req.headers.origin;
  const originAllowed = !origin || ['http://'+req.headers.host,'https://'+req.headers.host].includes(origin) || allowedOrigins.has(origin);
  if(origin && originAllowed){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
  function reply(status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
  if(!cloud && req.headers.host!==host)return reply(403,{error:'仅允许本机访问'});
  if(req.method==='GET'&&assets.has(req.url)){
    const asset=assets.get(req.url);
    res.writeHead(200,{'Content-Type':asset.type+'; charset=utf-8','Cache-Control':'no-store'});
    return res.end(asset.content);
  }
  if(req.method==='GET'&&req.url==='/config.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});return res.end('window.POI_API_BASE = ""; window.POI_LIVE = '+live+';');}
  if(req.method==='GET'&&req.url==='/health')return reply(200,{ok:true});
  if(req.method==='OPTIONS'&&['/parse','/search'].includes(req.url)){
    if(!originAllowed)return reply(403,{error:'请求来源无效'});
    res.writeHead(204,{'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600'});return res.end();
  }
  if(req.method!=='POST'||!['/parse','/search'].includes(req.url))return reply(404,{error:'地址无效'});
  if(!originAllowed||req.headers['content-type']?.split(';')[0].trim()!=='application/json')return reply(403,{error:'请求来源或格式无效'});
  if(!allowed(req.socket.remoteAddress))return reply(429,{error:'请求较多，请稍后重试。'});
  let data;
  try {
    let size=0;
    const chunks=[];
    for await (const chunk of req) {
      size+=chunk.length;
      if(size>65536)return reply(413,{error:'请求超过 64 KB'});
      chunks.push(chunk);
    }
    data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }catch{return reply(400,{error:'请求正文不是有效的 UTF-8 JSON'})}
  if(!data || typeof data!=='object'||Array.isArray(data))return reply(400,{error:'请求正文需要 JSON 对象'});
  const home=data.home;
  if(home!=null && (typeof home!=='object'||typeof home.city!=='string'||typeof home.anchor!=='string'||home.city.length>80||home.anchor.length>120||
    (home.candidates!=null && (!Array.isArray(home.candidates)||home.candidates.length>10))))
    return reply(400,{error:'home 需要 city 和 anchor 字符串'});
  if(req.url==='/search'){
    if(!home)return reply(400,{error:'缺少 home 测试位置'});
    try{validate(data.frame)}catch{return reply(400,{error:'frame 不符合一阶段语义 JSON 格式'})}
    return reply(200,await homeSearch(data.frame,home));
  }
  if(typeof data.text!=='string'||!data.text.trim()||data.text.length>4000)return reply(400,{error:'请输入有效指令'});
  try{if(data.previous!=null)validate(data.previous)}catch{return reply(400,{error:'上一轮语义 JSON 无效'})}
  try{const frame=await parse(data.text,{previous:data.previous??null,candidates:data.home?.candidates || []});
    if(!data.home || data.parseOnly===true)return reply(200,frame);
    reply(200,{frame,search:await homeSearch(frame,data.home)})}catch(e){reply(502,{error:e.message==='fetch failed'?'无法连接硅基流动，请检查网络':e.message})}
}).listen(port,address,()=>console.log('Web service listening on '+address+':'+port));

