import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {decide,number,openNow} from '../frontend/engine.mjs';

const labels=new Map(JSON.parse(readFileSync(new URL('../rules/kinds.json',import.meta.url))).items.map(x=>[x.key,x.label.split('/')[0]]));
function keywords(t) {
  return [...new Set([t.brand,t.name,t.raw||(!t.name&&labels.get(t.category))].filter(Boolean))].join(' ');
}
function flattenAnd(rules) {
  return rules.flatMap(c=>c.all_of?flattenAnd(c.all_of):[c]);
}
function normalize(p,version,center) {
  const b=p.business||{};
  return {
    candidate_id:p.id,list_version:version,name:p.name,
    address:[p.cityname,p.adname,p.address].filter(s=>typeof s==='string').join(''),
    category:typeof p.type==='string'?p.type.split(';').pop():'',
    rating:number(b.rating),hours:b.opentime_today,open_now:openNow(b.opentime_today),
    cost:number(b.cost),phone:b.tel,parking_type:b.parking_type,
    parking:typeof b.parking_type==='string'&&/^(免费停车|收费停车|停车免费|停车收费|免费停车场|收费停车场)$/.test(b.parking_type)?true:null,
    facilities:(Array.isArray(p.children)?p.children:[]).filter(c=>typeof c.name==='string'&&/停车|卫生间|洗手间|充电|无障碍/.test(c.name+' '+(c.subtype||''))).map(c=>c.name).slice(0,8),
    distance:center?number(p.distance):null,location:typeof p.location==='string'?p.location:null
  };
}
export async function homeSearch(frame,home,fetcher=fetch,key=process.env.AMAP_WEB_KEY) {
  const empty=message=>({message,places:[],unverified:[],suggestions:[]});
  if(!frame.ready||frame.intent!=='search')return empty(frame.follow_up||'请补充搜索条件。');
  if(!key)return empty('尚未配置高德 Web 服务密钥 AMAP_WEB_KEY。');
  const scope=frame.scope;
  const city=scope?.type==='city'?scope.name:scope?.city||home.city.trim();
  if(!city)return empty('请先填写城市。');
  const targets=frame.target?.any_of||[frame.target||{}];
  const terms=[...new Set(targets.map(keywords).filter(Boolean))];
  if(!terms.length||terms.length>4)return empty('请指定一到四种地点。');
  const anchor=['landmark','district'].includes(scope?.type)?scope.name:
    scope?.type==='city'||city!==home.city.trim()?'':home.anchor.trim();
  const rules=flattenAnd(frame.constraints||[]);
  const distances=rules.filter(c=>c.field==='distance');
  if(!anchor&&(scope?.type==='nearby'||distances.length||frame.preferences?.some(c=>c.field==='distance')))
    return empty('请在位置设置里指定搜索中心地标。');
  const bounds=distances.filter(c=>['lte','lt','eq','range'].includes(c.op)).map(c=>{
    const v=Array.isArray(c.value)?c.value[1]:c.value;
    return Number.isFinite(v)&&['m','km'].includes(c.unit)?v*(c.unit==='km'?1000:1):NaN;
  });
  const upper=bounds.length?Math.min(...bounds):null;
  if(upper!==null&&(!Number.isFinite(upper)||upper<=0||upper>50000))return empty('请选择大于零且不超过50公里的距离。');
  const radius=upper===null?(distances.length?50000:3000):Math.ceil(upper);
  const budget=AbortSignal.timeout(14000);
  async function query(path,params) {
    const url=new URL('https://restapi.amap.com/v5/place/'+path);
    url.search=new URLSearchParams({key,...(path==='text'?{region:city,city_limit:'true'}:{}),...params});
    const response=await fetcher(url,{signal:AbortSignal.any([budget,AbortSignal.timeout(7000)])});
    if(!response.ok)throw Error();
    const body=await response.json();
    if(body.status!=='1')throw Error('高德查询失败（'+String(body.infocode||'未知错误')+'）');
    return body.pois||[];
  }
  try {
    let center;
    if(anchor) {
      [center]=await query('text',{keywords:anchor,page_size:'1'});
      if(!center?.location)return empty('在'+city+'未找到地标“'+anchor+'”。');
    }
    const limit=Math.min(10,frame.result_count?.value||5);
    const version=randomUUID(), candidates=new Map();
    const active=new Set(terms);
    let result;
    for(let page=1;page<=3 && active.size;page++){
      const batches=await Promise.all([...active].map(async term=>{
        const rows=await query(center?'around':'text',{
          keywords:term,show_fields:'business,children',page_size:'25',page_num:String(page),
          ...(center?{location:center.location,radius:String(radius),sortrule:'weight'}:{})
        });
        if(rows.length<25)active.delete(term);
        return rows;
      }));
      // Interleave targets to keep one category from monopolizing the top results.
      for(let i=0;i<25;i++)for(const batch of batches){
        const p=batch[i];
        if(!p?.id||!p.name||candidates.has(p.id))continue;
        const item=normalize(p,version,center);
        if(center&&upper===null&&item.distance!==null&&item.distance>radius)continue;
        candidates.set(p.id,item);
      }
      result=decide([...candidates.values()],frame,limit);
      if(result.places.length>=limit)break;
    }
    const range=radius>=1000?radius/1000+' 公里':radius+' 米';
    const area=center?city+' · '+center.name+'周边 '+range:city;
    const notes=[area];
    if(!result.places.length)notes.push('本次候选中未找到可确认匹配的地点');
    if(result.unverified.length||frame.preferences?.some(c=>c.field==='other'))notes.push('附加条件尚未核验');
    if(scope?.type==='district')notes.push('商圈/区县按中心周边查询，未核验行政边界');
    return {...result,message:notes.join('；'),terms};
  } catch(e) {
    return empty(e.message.startsWith('高德查询失败')?e.message:'暂时无法连接高德，请稍后重试。');
  }
}
