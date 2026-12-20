import test from 'node:test';
import assert from 'node:assert/strict';
import {homeSearch, isOpenAt} from '../../src/home-search.mjs';

const frame = constraints => ({intent:'search',ready:true,target:{category:'coffee_shop'},scope:{type:'area',area:'静安寺'},result_count:{type:'exact',value:10},constraints});
async function run(constraints, area='静安寺') {
  const requests=[];
  const value=frame(constraints);
  value.scope.area=area;
  const search=await homeSearch(value,{city:'上海',anchor:''},async url=>{
    requests.push(new URL(url));
    const pois=url.pathname.endsWith('/text') ? [{name:area,location:area==='静安寺'?'121.445,31.223':'121.437,31.194'}] : [0,100,200,300,439,500,501,null,'',-1,'bad'].map((distance,i)=>({id:String(i),name:'店'+i,distance}));
    return new Response(JSON.stringify({status:'1',pois}));
  },'test');
  return {search,requests};
}
test('200、300、500米实际参数、边界过滤和摘要一致',async()=>{
  for(const radius of [200,300,500]){
    const {search,requests}=await run([{field:'distance',op:'lte',value:radius,unit:'m'}]);
    assert.equal(requests[1].searchParams.get('radius'),String(radius));
    assert.equal(requests[1].searchParams.get('location'),'121.445,31.223');
    assert.deepEqual(search.places.map(p=>p.distance),[0,100,200,300,439,500].filter(d=>d<=radius));
    assert.deepEqual(search.places.map(p=>p.ordinal),search.places.map((_,i)=>i+1));
    assert.ok(search.message.includes(`周边 ${radius} 米`));
    assert.ok(!search.message.includes('尚未核验'));
  }
});
test('默认3公里、1公里改2公里，以及更换地标',async()=>{
  for(const [value,expected] of [[null,'3000'],[1,'1000'],[2,'2000']]){
    const {requests}=await run(value===null?[]:[{field:'distance',op:'lte',value,unit:'km'}]);
    assert.equal(requests[1].searchParams.get('radius'),expected);
  }
  const {requests}=await run([{field:'distance',op:'lte',value:2,unit:'km'}],'徐家汇');
  assert.equal(requests[1].searchParams.get('location'),'121.437,31.194');
  assert.equal(requests[1].searchParams.get('radius'),'2000');
});
test('严格小于保留边界区别，多个上限取交集，偏好不改变硬半径',async()=>{
  const {search,requests}=await run([{field:'distance',op:'lt',value:200,unit:'m'},{field:'distance',op:'lte',value:0.3,unit:'km'}]);
  assert.equal(requests[1].searchParams.get('radius'),'200');
  assert.deepEqual(search.places.map(p=>p.distance),[0,100]);
  const other=await run([{field:'wait_time',op:'lte',value:200,unit:'m'}]);
  assert.equal(other.requests[1].searchParams.get('radius'),'3000');
  assert.ok(other.search.message.includes('当前地图数据暂不支持“实时等位时间”'));
});
test('无中心、无效单位和超出接口范围时不忽略用户距离',async()=>{
  for(const [value,unit,area] of [[200,'m',''],[200,'min','静安寺'],[51,'km','静安寺']]){
    const {search,requests}=await run([{field:'distance',op:'lte',value,unit}],area);
    assert.equal(requests.length,0);
    assert.equal(search.places.length,0);
    assert.ok(search.message);
  }
});
test('偏好距离近时切换为 distance 排序，地标查询返回多候选',async()=>{
  const requests=[];
  const value={intent:'search',ready:true,target:{category:'coffee_shop'},scope:{type:'area',area:'万达广场'},preferences:[{field:'distance',direction:'lower'}],constraints:[]};
  const search=await homeSearch(value,{city:'上海',anchor:''},async url=>{
    const u=new URL(url);
    requests.push(u);
    const pois=u.pathname.endsWith('/text')
      ? [{id:'A1',name:'五角场万达广场',cityname:'上海市',adname:'杨浦区',address:'邯郸路600号',location:'121.514,31.300'},{id:'A2',name:'周浦万达广场',cityname:'上海市',adname:'浦东新区',address:'年家浜路518号',location:'121.573,31.116'}]
      : [{id:'C1',name:'最近咖啡',distance:'50'}];
    return new Response(JSON.stringify({status:'1',pois}));
  },'test');
  assert.equal(requests[0].searchParams.get('page_size'),'5');
  assert.equal(requests[1].searchParams.get('sortrule'),'distance');
  assert.equal(search.anchor_candidates.length,2);
  assert.ok(search.message.includes('高德距离排序'));
  assert.ok(search.message.includes('2 个同名/相近地标'));
});
test('已映射品类走高德 types 编码，未映射品类降级为关键词',async()=>{
  const {search:coffee,requests:coffeeReq}=await run([]);
  assert.equal(coffeeReq[1].searchParams.get('types'),'050500');
  assert.equal(coffeeReq[1].searchParams.get('keywords'),null);
  assert.equal(coffee.category_mode,'amap_types');

  const ktvReq=[];
  const ktv=await homeSearch({intent:'search',ready:true,target:{category:'ktv'},scope:{type:'area',area:'静安寺'},constraints:[]},{city:'上海',anchor:''},async url=>{
    const u=new URL(url);
    ktvReq.push(u);
    const pois=u.pathname.endsWith('/text') ? [{name:'静安寺',location:'121.445,31.223'}] : [{id:'K1',name:'测试KTV',distance:'100'}];
    return new Response(JSON.stringify({status:'1',pois}));
  },'test');
  assert.equal(ktvReq[1].searchParams.get('types'),null);
  assert.equal(ktvReq[1].searchParams.get('keywords'),'KTV');
  assert.equal(ktv.category_mode,'keywords_fallback');
  assert.ok(ktv.message.includes('降级为关键词检索'));
});
test('营业时间解析支持午休、24点和跨零点，异常格式返回 null',()=>{
  assert.equal(isOpenAt('10:30-14:00 16:30-21:00', 12*60), true);
  assert.equal(isOpenAt('10:30-14:00 16:30-21:00', 15*60), false);
  assert.equal(isOpenAt('10:30-14:00 16:30-21:00', 18*60), true);
  assert.equal(isOpenAt('09:00-24:00', 23*60+30), true);
  assert.equal(isOpenAt('09:00-24:00', 1*60), false);
  assert.equal(isOpenAt('11:00-02:00', 1*60), true);
  assert.equal(isOpenAt('11:00-02:00', 23*60), true);
  assert.equal(isOpenAt('11:00-02:00', 5*60), false);
  assert.equal(isOpenAt('24小时营业', 3*60), true);
  assert.equal(isOpenAt('节假日详询', 12*60), null);
  assert.equal(isOpenAt('', 12*60), null);
});
test('三值过滤：确定符合进 places，确定超标踢掉，缺数据进 unverified',async()=>{
  const value={
    intent:'search',ready:true,target:{category:'restaurant'},scope:{type:'area',area:'静安寺'},
    constraints:[
      {field:'price_per_person',op:'lte',value:80,unit:'CNY'},
      {field:'rating',op:'gte',value:4.5},
      {field:'open_now',op:'eq',value:true}
    ]
  };
  const search=await homeSearch(value,{city:'上海',anchor:'',nowMinutes:15*60},async url=>{
    const u=new URL(url);
    const pois=u.pathname.endsWith('/text')
      ? [{name:'静安寺',location:'121.445,31.223'}]
      : [
          {id:'1',name:'符合且开门',distance:'100',business:{cost:'65.00',rating:'4.6',opentime_today:'09:00-22:00'}},
          {id:'2',name:'超预算',distance:'120',business:{cost:'123.00',rating:'4.8',opentime_today:'09:00-22:00'}},
          {id:'3',name:'午休关门',distance:'130',business:{cost:'60.00',rating:'4.7',opentime_today:'10:30-14:00 16:30-21:00'}},
          {id:'4',name:'缺价格',distance:'140',business:{cost:'',rating:'4.7',opentime_today:'09:00-22:00'}},
          {id:'5',name:'营业时间不明',distance:'150',business:{cost:'70.00',rating:'4.6',opentime_today:'节假日详询'}}
        ];
    return new Response(JSON.stringify({status:'1',pois}));
  },'test');
  assert.deepEqual(search.places.map(p=>p.name),['符合且开门']);
  assert.deepEqual(search.unverified.map(p=>({name:p.name,reasons:p.unverified_reasons})),[
    {name:'缺价格',reasons:['价格未知']},
    {name:'营业时间不明',reasons:['营业时间待确认']}
  ]);
  assert.ok(search.message.includes('另有 2 家待确认'));
});
test('默认首选正在营业，仅当全部打烊时才降级展示',async()=>{
  const base={intent:'search',ready:true,target:{category:'restaurant'},scope:{type:'area',area:'静安寺'},constraints:[]};
  const mixed=await homeSearch(base,{city:'上海',anchor:'',nowMinutes:15*60},async url=>{
    const u=new URL(url);
    const pois=u.pathname.endsWith('/text')
      ? [{name:'静安寺',location:'121.445,31.223'}]
      : [
          {id:'1',name:'午休店',distance:'50',business:{opentime_today:'10:30-14:00 16:30-21:00'}},
          {id:'2',name:'时间未知店',distance:'80',business:{opentime_today:''}},
          {id:'3',name:'营业中店',distance:'120',business:{opentime_today:'09:00-22:00'}}
        ];
    return new Response(JSON.stringify({status:'1',pois}));
  },'test');
  assert.deepEqual(mixed.places.map(p=>p.name),['营业中店','时间未知店']);
  assert.equal(mixed.closed_fallback,undefined);

  const allClosed=await homeSearch(base,{city:'上海',anchor:'',nowMinutes:4*60},async url=>{
    const u=new URL(url);
    const pois=u.pathname.endsWith('/text')
      ? [{name:'静安寺',location:'121.445,31.223'}]
      : [{id:'1',name:'已打烊店',distance:'50',business:{opentime_today:'09:00-22:00'}}];
    return new Response(JSON.stringify({status:'1',pois}));
  },'test');
  assert.deepEqual(allClosed.places.map(p=>p.name),['已打烊店']);
  assert.equal(allClosed.closed_fallback,true);
  assert.ok(allClosed.message.includes('已降级展示已打烊地点'));
});
test('三级降级：L1网红代理高分热门，L2免费停车提示待核实，L3无数据源明确告知',async()=>{
  const value={
    intent:'search',ready:true,target:{category:'restaurant'},scope:{type:'area',area:'静安寺'},
    constraints:[
      {field:'trendy',op:'eq',value:true},
      {field:'free_parking',op:'eq',value:true},
      {field:'michelin',op:'eq',value:true}
    ]
  };
  const requests=[];
  const search=await homeSearch(value,{city:'上海',anchor:'',nowMinutes:12*60},async url=>{
    const u=new URL(url);
    requests.push(u);
    const pois=u.pathname.endsWith('/text')
      ? [{name:'静安寺',location:'121.445,31.223'}]
      : [
          {id:'1',name:'高分有停车场',distance:'100',business:{rating:'4.8',opentime_today:'09:00-22:00'},children:[{name:'地下停车场'}]},
          {id:'2',name:'低分店',distance:'50',business:{rating:'4.2',opentime_today:'09:00-22:00'}}
        ];
    return new Response(JSON.stringify({status:'1',pois}));
  },'test');
  assert.equal(requests[1].searchParams.get('sortrule'),'weight');
  assert.deepEqual(search.places.map(p=>p.name),['高分有停车场']);
  assert.deepEqual(search.fallbacks.map(f=>f.level),['L1','L2','L3']);
  assert.ok(search.message.includes('高德无网红/评论数数据，已按高分热门筛选'));
  assert.ok(search.message.includes('无法确认是否免费停车，建议提前确认'));
  assert.ok(search.message.includes('当前地图数据暂不支持“米其林”'));
});
