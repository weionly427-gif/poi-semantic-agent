import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {decide,number,openNow} from '../frontend/engine.mjs';

const kindsData=JSON.parse(readFileSync(new URL('../rules/kinds.json',import.meta.url)));
const labels=new Map(kindsData.items.map(x=>[x.key,x.label.split('/')[0]]));
const amapTypesMap=new Map(Object.entries(kindsData.amap_types_map||{}));
const unsupportedLabels={
  michelin:'米其林',
  black_pearl:'黑珍珠',
  review_count:'评论数',
  wait_time:'实时等位时间',
  quiet:'安静环境',
  private_room:'包间',
  romantic:'约会氛围',
  kid_friendly:'亲子设施'
};

function targetSpec(t) {
  const amapTypes=amapTypesMap.get(t.category)||null;
  const specific=[t.brand,t.name].filter(Boolean).join(' ');
  const kw=amapTypes?specific:[...new Set([t.brand,t.name,t.raw||(!t.name&&labels.get(t.category))].filter(Boolean))].join(' ');
  return {keywords:kw,types:amapTypes,label:kw||labels.get(t.category)||t.category||'',mode:amapTypes?'amap_types':'keywords_fallback'};
}
function flattenAnd(rules) {
  return rules.flatMap(c=>c.all_of?flattenAnd(c.all_of):[c]);
}
function normalize(p,version,center) {
  const b=p.business||{};
  const facilities=(Array.isArray(p.children)?p.children:[]).filter(c=>typeof c.name==='string'&&/停车|卫生间|洗手间|充电|无障碍/.test(c.name+' '+(c.subtype||''))).map(c=>c.name).slice(0,8);
  const hasParkingType=typeof b.parking_type==='string'&&b.parking_type.trim().length>0;
  const hasParkingChild=facilities.some(name=>/停车/.test(name));
  return {
    candidate_id:p.id,list_version:version,name:p.name,
    address:[p.cityname,p.adname,p.address].filter(s=>typeof s==='string').join(''),
    category:typeof p.type==='string'?p.type.split(';').pop():'',
    rating:number(b.rating),hours:b.opentime_today,open_now:openNow(b.opentime_today),
    cost:number(b.cost),phone:b.tel,parking_type:b.parking_type,
    parking:(hasParkingType||hasParkingChild)?true:null,
    facilities,
    distance:center?number(p.distance):null,location:typeof p.location==='string'?p.location:null
  };
}
export async function homeSearch(frame,home,fetcher=fetch,key=process.env.AMAP_WEB_KEY) {
  const trace=[];
  const empty=message=>({message,places:[],unverified:[],suggestions:[],trace});
  if(!frame.ready||frame.intent!=='search')return empty(frame.follow_up||'请补充搜索条件。');
  if(!key)return empty('尚未配置高德 Web 服务密钥 AMAP_WEB_KEY。');
  const scope=frame.scope;
  const city=scope?.type==='city'?scope.name:scope?.city||home.city.trim();
  if(!city)return empty('请先填写城市。');
  const targets=frame.target?.any_of||[frame.target||{}];
  const specs=targets.map(targetSpec).filter(s=>s.keywords||s.types);
  const terms=[...new Set(specs.map(s=>s.label).filter(Boolean))];
  if(!specs.length||specs.length>4)return empty('请指定一到四种地点。');
  const usedFallbackCategory=specs.some(s=>s.mode==='keywords_fallback');
  const categoryMode=usedFallbackCategory?'keywords_fallback':'amap_types';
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

  // Detect L1/L2/L3 fallbacks and rewrite proxy constraints before calling decide()
  const fallbacks=[];
  let forceWeightSort=false;
  const effectiveConstraints=[];
  for(const c of frame.constraints||[]){
    if((c.field==='trendy'||c.field==='popular')&&c.op==='eq'&&c.value===true){
      effectiveConstraints.push({field:'rating',op:'gte',value:4.6});
      forceWeightSort=true;
      fallbacks.push({level:'L1',field:c.field,message:'高德无网红/评论数数据，已按高分热门筛选'});
      continue;
    }
    if(c.field==='free_parking'&&c.op==='eq'&&c.value===true){
      effectiveConstraints.push({field:'parking',op:'eq',value:true});
      fallbacks.push({level:'L2',field:'free_parking',message:'无法确认是否免费停车，建议提前确认'});
      continue;
    }
    if(Object.hasOwn(unsupportedLabels,c.field)){
      fallbacks.push({level:'L3',field:c.field,message:'当前地图数据暂不支持“'+unsupportedLabels[c.field]+'”，已忽略该项筛选'});
      continue;
    }
    effectiveConstraints.push(c);
  }
  const effectiveFrame=fallbacks.length?{...frame,constraints:effectiveConstraints}:frame;
  const hasExplicitOpen=rules.some(c=>c.field==='open_now'||c.field==='open');
  const prefersDistance=!forceWeightSort&&(frame.preference_order?.[0]==='distance'||
    (frame.preferences||[]).some(p=>p.field==='distance'&&p.direction!=='higher'));
  const sortrule=prefersDistance?'distance':'weight';

  const budget=AbortSignal.timeout(14000);
  async function query(path,params) {
    const url=new URL('https://restapi.amap.com/v5/place/'+path);
    const allParams={...(path==='text'?{region:city,city_limit:'true'}:{}),...params};
    url.search=new URLSearchParams({key,...allParams});
    const safeUrl=new URL(url);
    safeUrl.searchParams.set('key','***');
    const response=await fetcher(url,{signal:AbortSignal.any([budget,AbortSignal.timeout(7000)])});
    if(!response.ok){
      trace.push({endpoint:path,url:safeUrl.toString(),params:allParams,http_status:response.status,status:'http_error'});
      throw Error();
    }
    const body=await response.json();
    const pois=Array.isArray(body.pois)?body.pois:[];
    trace.push({
      endpoint:path,url:safeUrl.toString(),params:allParams,
      http_status:response.status,status:body.status,infocode:body.infocode||null,
      count:pois.length,sample_pois:pois.slice(0,3)
    });
    if(body.status!=='1')throw Error('高德查询失败（'+String(body.infocode||'未知错误')+'）');
    return pois;
  }
  try {
    let center;
    let anchorCandidates=[];
    if(anchor) {
      const landmarks=await query('text',{keywords:anchor,page_size:'5'});
      center=landmarks[0];
      if(!center?.location)return empty('在'+city+'未找到地标“'+anchor+'”。');
      anchorCandidates=landmarks.filter(p=>p?.location).map(p=>({
        id:p.id||'',name:p.name||'',
        address:[p.cityname,p.adname,p.address].filter(s=>typeof s==='string').join(''),
        location:p.location
      }));
    }
    const limit=Math.min(10,frame.result_count?.value||5);
    const version=randomUUID(), candidates=new Map();
    const active=new Set(specs);
    let result;
    for(let page=1;page<=3 && active.size;page++){
      const batches=await Promise.all([...active].map(async spec=>{
        const rows=await query(center?'around':'text',{
          ...(spec.keywords?{keywords:spec.keywords}:{}),
          ...(spec.types?{types:spec.types}:{}),
          show_fields:'business,children',page_size:'25',page_num:String(page),
          ...(center?{location:center.location,radius:String(radius),sortrule}:{})
        });
        if(rows.length<25)active.delete(spec);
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
      result=decide([...candidates.values()],effectiveFrame,limit);
      if(result.places.length>=limit)break;
    }

    // Default open-first ranking when no explicit open_now constraint was given
    let closedFallback=false;
    if(!hasExplicitOpen&&result.places.length){
      const openList=result.places.filter(p=>p.open_now===true);
      const unknownList=result.places.filter(p=>p.open_now===null);
      const closedList=result.places.filter(p=>p.open_now===false);
      if(openList.length||unknownList.length){
        result={...result,places:[...openList,...unknownList]};
      }else{
        result={...result,places:closedList};
        closedFallback=true;
      }
    }

    const range=radius>=1000?radius/1000+' 公里':radius+' 米';
    const area=center?city+' · '+center.name+'周边 '+range:city;
    const notes=[area];
    if(center)notes.push(sortrule==='distance'?'高德距离排序':'高德综合排序');
    if(!result.places.length)notes.push('本次候选中未找到可确认匹配的地点');
    if(closedFallback)notes.push('当前暂无营业中地点，已降级展示已打烊地点');
    if(anchorCandidates.length>1)notes.push('发现 '+anchorCandidates.length+' 个同名/相近地标，当前默认第一个');
    if(usedFallbackCategory)notes.push('部分品类暂无高德 types 映射，已降级为关键词检索');
    for(const msg of new Set(fallbacks.map(f=>f.message)))notes.push(msg);
    if(result.unverified.length||frame.preferences?.some(c=>c.field==='other'))notes.push('附加条件尚未核验');
    if(scope?.type==='district')notes.push('商圈/区县按中心周边查询，未核验行政边界');
    return {
      ...result,
      trace,
      category_mode:categoryMode,
      ...(fallbacks.length?{fallbacks}:{}),
      ...(closedFallback?{closed_fallback:true}:{}),
      ...(anchorCandidates.length>1?{anchor_candidates:anchorCandidates}:{}),
      message:notes.join('；'),
      terms
    };
  } catch(e) {
    return empty(e.message.startsWith('高德查询失败')?e.message:'暂时无法连接高德，请稍后重试。');
  }
}
