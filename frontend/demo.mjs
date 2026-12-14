import {decide,openNow} from './engine.mjs';

const categories=[
  ['coffee_shop','咖啡馆',/咖啡|拿铁|美式|coffee/i],
  ['restaurant','餐厅',/餐厅|饭店|吃饭|美食|餐馆|火锅|面馆|川菜|日料|午饭|晚饭|吃的/],
  ['tea_shop','茶饮',/茶饮|奶茶/],['parking','停车场',/停车场|车库|停车位/],
  ['hotel','住宿',/民宿|酒店|住宿|宾馆/],['convenience_store','便利店',/便利店|杂货/],
  ['charger','充电站',/充电/],['gas','加油站',/加油/]
];
export const categoriesByKey=Object.fromEntries(categories.map(([key,title])=>[key,title]));
const rows=[
  ['coffee_shop','木禾咖啡','愚园路 86 号',320,36,4.9,'08:00-21:30',true,32,37,'庭院 · 手冲 · 安静'],
  ['coffee_shop','半日焙煎所','南京西路 1538 号',480,42,4.8,'09:00-22:00',null,77,30,'自家烘焙 · 窗边座位'],
  ['coffee_shop','巷口咖啡','华山路 18 号',160,25,4.6,'07:00-19:00',false,43,65,'意式 · 外带'],
  ['coffee_shop','漫岛 Coffee','常德路 207 号',640,48,4.7,'08:30-23:00',true,74,71,'安静 · 适合办公'],
  ['coffee_shop','夜航咖啡馆','延安中路 112 号',850,32,4.5,'24小时',false,17,79,'通宵 · 插座'],
  ['coffee_shop','日光小馆','愚园路 331 号',1150,62,4.9,'10:00-18:00',true,14,21,'早午餐 · 露台'],
  ['restaurant','晚风小厨','愚园路 59 号',240,88,4.8,'10:00-22:00',true,32,37,'本帮菜 · 包间'],
  ['restaurant','石桥面馆','华山路 39 号',180,32,4.6,'06:00-20:00',false,43,65,'汤面 · 现浇'],
  ['restaurant','山城小院','南京西路 1666 号',690,106,4.9,'11:00-02:00',true,77,30,'川菜 · 火锅'],
  ['restaurant','里巷食堂','延安中路 95 号',810,48,4.8,'24小时',null,17,79,'家常菜 · 夜宵'],
  ['restaurant','小森食屋','常德路 223 号',530,78,4.7,'11:00-22:00',true,74,71,'日料 · 安静'],
  ['tea_shop','早春茶事','常德路 15 号',410,19,4.7,'10:00-22:00',null,68,43,'鲜奶茶'],
  ['tea_shop','山南茶铺','愚园路 215 号',770,23,4.9,'09:00-21:00',true,24,63,'果茶'],
  ['parking','静安广场地下车库','南京西路 121 号',210,null,4.6,'24小时',true,56,28,'地下车库'],
  ['parking','南园停车场','常德路 68 号',520,null,null,'07:00-23:00',true,63,83,'地面停车'],
  ['hotel','泊寓民宿','愚园路 108 号',360,null,4.7,'24小时',false,25,57,'民宿'],
  ['hotel','岚庭酒店','常德路 66 号',570,null,4.8,'24小时',true,75,67,'酒店'],
  ['convenience_store','晨光便利店','常德路 182 号',260,15,4.7,'24小时',false,63,57,'日用品'],
  ['convenience_store','小满便利店','愚园路 66 号',380,18,4.5,'06:00-23:00',null,22,48,'鲜食'],
  ['charger','东庭快充站','常德路 153 号',720,null,4.6,'24小时',true,77,30,'快充'],
  ['charger','西园充电站','愚园路 355 号',410,null,4.8,'08:00-22:00',true,32,37,'慢充'],
  ['gas','西街加油站','愚园路 478 号',1350,null,4.7,'24小时',null,15,28,'加油站']
];
export const sample=rows.map(([kind,name,address,distance,cost,rating,hours,parking,x,y,tags],i)=>({
  candidate_id:'demo-'+i,kind,name,address,distance,cost,rating,hours,parking,x,y,tags,
  category:categoriesByKey[kind],review_count:137+i*85
}));


const op=t=>/不超过/.test(t)?'lte':/至少|以上|不低于|起/.test(t)?'gte':/超过|高于|大于/.test(t)&&!t.includes('不超过')?'gt':/低于|小于|不到/.test(t)?'lt':'lte';
export function localParse(input) {
  const text=input.replace(/\s/g,'').replace(/一公里/g,'1公里').replace(/两公里/g,'2公里').replace(/五百米/g,'500米');
  if(/北京|杭州|深圳|广州|南京市|成都|西湖|西安|中山公园|外滩|三里屯|徐家汇|陆家嘴|人民广场|浦东|沿途|高速|导航|地铁站|火车站/.test(text))
    throw Error('演示范围仅限上海静安寺周边，请换个示例试试。');
  const found=categories.filter(([, ,re])=>re.test(text));
  if(found.length>1&&!/或者|或|都行/.test(text)){
    const i=found.findIndex(([key])=>key==='parking');
    if(i!==-1)found.splice(i,1);
    if(found.length>1)throw Error('请指定一个类别，或用“或”连接两种地点。');
  }
  const targets=found.map(([category])=>{
    const raw=({parking:/地下车库/,hotel:/民宿/,restaurant:/火锅|面馆|川菜|日料/})[category]?.exec(text)?.[0];
    return raw&&['parking','hotel','restaurant'].includes(category)?{category,raw}:{category};
  });
  const constraints=[],preferences=[];
  const put=(field,op,value,unit)=>constraints.push({field,op,value,...(unit?{unit}:{})});
  const prefer=(field,direction)=>preferences.push({field,direction});
  const d=/(不超过|至少|超过|不到|小于)?(\d+\.?\d*)(?:到|至|[-~–])?(\d+\.?\d*)?(公里|千米|km|米|m)(以上|以内|内)?/i.exec(text);
  if(d) {
    const k=/^(米|m)$/i.test(d[4])?1:1000;
    put('distance',d[3]?'range':op(d[0]),d[3]?[+d[2]*k,+d[3]*k]:+d[2]*k,'m');
  }
  const price=/(?:人均|预算|价格)?(?:不超过|最多|至少|高于|低于|不低于|小于|超过)?(\d+)(?:到|至|[-~–])(\d+)(?:元|块)/.exec(text)
    || /(?:人均|预算|价格)?(?:不超过|最多|至少|高于|低于|不低于|小于|超过)?(\d+)(?:元|块)(?:以下|以上|以内)?/.exec(text)
    || /(?:人均|预算)(?:不超过|最多|至少|高于|低于)?(\d+)(?:以下|以上|以内)?/.exec(text);
  if(price)put('price_per_person',price[2]?'range':op(price[0]),price[2]?[+price[1],+price[2]]:+price[1],'CNY');
  const r=/(?:评分|打分)(?:不低于|至少|超过|高于|低于)?(\d+\.?\d*)|(\d+\.?\d*)分/.exec(text);
  if(r) {
    const value=Number(r[1]||r[2]);
    if(value>5)throw Error('评分请填写 0 到 5 之间的数字。');
    put('rating',/低于/.test(r[0])&&!/不低于/.test(r[0])?'lt':/高于|超过/.test(r[0])?'gt':'gte',value);
  }
  if(constraints.some(c=>c.op==='range'&&c.value[0]>c.value[1]))throw Error('区间的下限大于上限，请调整数字。');
  if(/营业|开着|开门/.test(text))put('open_now','eq',true);
  if(/停车|车位/.test(text)&&!targets.some(t=>t.category==='parking')){
    if(/好停车|最好.*停车/.test(text))preferences.push({field:'other',raw:'好停车'});
    else put('parking','eq',true);
  }
  if(/网红|必打卡/.test(text))constraints.push({any_of:[{field:'rating',op:'gte',value:4.7},{field:'review_count',op:'gte',value:1000}]});
  if(/近一点|再近|近点|最近|不要太远|又近/.test(text))prefer('distance','lower');
  if(/便宜|实惠|省钱|低价/.test(text))prefer('price','lower');
  if(/评分高|高分|口碑好/.test(text))prefer('rating','higher');
  for(const raw of ['安静','人少','办公','洗手间','不用排队','无障碍'])if(text.includes(raw))
    (/必须|一定|要有/.test(text)?constraints:preferences).push({field:'other',raw});
  if(!targets.length)throw Error('示例支持咖啡、餐厅、茶饮、停车、住宿、便利店、充电和加油。请补充想找的地点。');
  return {intent:'search',ready:true,target:targets.length===1?targets[0]:{any_of:targets},
    scope:{type:'landmark',city:'上海',name:'静安寺'},constraints,preferences,dialogue:{relation:'new_task',rule_id:'T40'}};
}
export function localSearch(frame) {
  const targets=frame.target.any_of||[frame.target];
  const places=sample.filter(p=>targets.some(t=>t.category===p.kind&&(!t.raw||(p.name+p.tags).includes(t.raw))));
  return decide(places.map(p=>({...p,open_now:openNow(p.hours,new Date(),true)})),frame,10);
}
export function followUp(text,previous){
  if(!previous)return null;
  const s=text.trim().replace(/[。！!，,？?]/g,'');
  if(/^(?:改为|改成|换成|限制在|只看)?(?:人均|预算|评分|至少|不超过|最多|以内|以下|以上|内|到|至|公里|千米|米|元|块|分|[0-9. -])+$/.test(s)){
    const changed=localParse(s+'的餐厅').constraints;
    if(changed.length){
      const keep=(previous.constraints||[]).filter(c=>!changed.some(d=>d.field===c.field));
      return {...previous,constraints:[...keep,...changed]};
    }
  }
  const m=/^(?:再|更)?(便宜|近|评分高|高分)(?:一?点|些|的)?$/.exec(s);
  if(m){
    const field={便宜:'price',近:'distance',评分高:'rating',高分:'rating'}[m[1]];
    return {...previous,preferences:[{field,direction:field==='rating'?'higher':'lower'}]};
  }
  if(/^(?:还要|要|必须|只看|加上|能|可以|现在|有)*(?:停车场?|营业中?|开着)(?:的)?$/.test(s)){
    const field=s.includes('停车')?'parking':'open_now';
    return {...previous,constraints:[...(previous.constraints||[]).filter(c=>c.field!==field),{field,op:'eq',value:true}]};
  }
  return null;
}
