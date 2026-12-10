import test from 'node:test';
import assert from 'node:assert/strict';
import {homeSearch} from '../../src/home-search.mjs';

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
  assert.ok(other.search.message.includes('尚未核验'));
});
test('无中心、无效单位和超出接口范围时不忽略用户距离',async()=>{
  for(const [value,unit,area] of [[200,'m',''],[200,'min','静安寺'],[51,'km','静安寺']]){
    const {search,requests}=await run([{field:'distance',op:'lte',value,unit}],area);
    assert.equal(requests.length,0);
    assert.equal(search.places.length,0);
    assert.ok(search.message);
  }
});

test('指定地标覆盖模拟车机位置，并以地标为中心搜索',async()=>{
  const requests=[];
  const frame={intent:'search',ready:true,target:{category:'gas'},scope:{type:'landmark',name:'中山公园'},constraints:[{field:'distance',op:'lte',value:1000,unit:'m'}]};
  const search=await homeSearch(frame,{city:'上海',anchor:'静安寺'},async url=>{
    requests.push(new URL(url));
    return new Response(JSON.stringify({status:'1',pois:url.pathname.endsWith('/text')
      ? [{name:'中山公园',location:'121.42,31.22'}] : [{id:'gas-1',name:'加油站',distance:'700'}]}));
  },'test');
  assert.equal(requests.length,2);
  assert.equal(requests[0].searchParams.get('keywords'),'中山公园');
  assert.equal(requests[1].searchParams.get('location'),'121.42,31.22');
  assert.equal(requests[1].searchParams.get('radius'),'1000');
  assert.equal(search.places[0].name,'加油站');
  const crossCity=[];
  await homeSearch({...frame,scope:{type:'landmark',name:'静安寺'}},{city:'北京',anchor:'中关村'},async url=>{
    crossCity.push(new URL(url));
    return new Response(JSON.stringify({status:'1',pois:url.pathname.endsWith('/text')
      ? [{name:'静安寺',location:'121.44,31.22'}] : [{id:'gas-2',name:'加油站',distance:'700'}]}));
  },'test');
  assert.equal(crossCity[0].searchParams.get('keywords'),'静安寺');
  assert.equal(crossCity[0].searchParams.has('region'),false);
  assert.equal(crossCity[1].searchParams.get('location'),'121.44,31.22');
});

test('行政区按区域文本搜索，不使用车机地标或虚构中心',async()=>{
  const requests=[];
  const frame={intent:'search',ready:true,target:{category:'hotel'},scope:{type:'district',name:'朝阳区'}};
  const search=await homeSearch(frame,{city:'北京',anchor:'天安门'},async url=>{
    requests.push(new URL(url));
    return new Response(JSON.stringify({status:'1',pois:[{id:'hotel-1',name:'朝阳酒店'}]}));
  },'test');
  assert.equal(requests.length,1);
  assert.ok(requests[0].pathname.endsWith('/text'));
  assert.equal(requests[0].searchParams.get('region'),'朝阳区');
  assert.equal(requests[0].searchParams.get('keywords'),'酒店');
  assert.equal(requests[0].searchParams.has('location'),false);
  assert.equal(search.places[0].name,'朝阳酒店');
  const noVehicleRequests=[];
  const noVehicle=await homeSearch(frame,{city:'',anchor:''},async url=>{
    noVehicleRequests.push(new URL(url));
    return new Response(JSON.stringify({status:'1',pois:[{id:'hotel-2',name:'另一家酒店'}]}));
  },'test');
  assert.equal(noVehicleRequests.length,1);
  assert.equal(noVehicleRequests[0].searchParams.get('region'),'朝阳区');
  assert.equal(noVehicle.places[0].name,'另一家酒店');
});

test('奶茶店使用独立类别映射为地图检索关键词',async()=>{
  const requests=[];
  const search=await homeSearch({intent:'search',ready:true,target:{category:'tea_shop'},scope:{type:'district',name:'朝阳区'}},
    {city:'',anchor:''},async url=>{
      requests.push(new URL(url));
      return new Response(JSON.stringify({status:'1',pois:[{id:'tea-1',name:'奶茶店'}]}));
    },'test');
  assert.equal(requests[0].searchParams.get('keywords'),'奶茶店');
  assert.equal(search.places[0].name,'奶茶店');
});

test('评分门槛只返回可核实达标的店，参照 5 分时返回空结果',async()=>{
  for(const [minimum,expected] of [[4.6,['4.6','4.8']],[5.1,[]]]){
    const requests=[];
    const search=await homeSearch({intent:'search',ready:true,target:{category:'restaurant'},scope:{type:'district',name:'朝阳区'},
      constraints:[{field:'rating',op:'gte',value:minimum}]},{city:'',anchor:''},async url=>{
      requests.push(new URL(url));
      return new Response(JSON.stringify({status:'1',pois:[
        {id:'1',name:'店1',business:{rating:'4.5'}},{id:'2',name:'店2',business:{rating:'4.6'}},
        {id:'3',name:'店3',business:{rating:'4.8'}},{id:'4',name:'店4',business:{rating:''}}
      ]}));
    },'test');
    assert.deepEqual(search.places.map(p=>p.rating),expected);
    assert.equal(requests[0].searchParams.get('page_size'),'25');
    assert.ok(!search.message.includes('尚未核验'));
    if(!expected.length) assert.ok(search.message.includes('没有可确认符合条件'));
  }
});

test('缺少附近位置与路线时返回明确状态，指定地标不依赖车机位置',async()=>{
  const nearby={intent:'search',ready:true,target:{category:'gas'},scope:{type:'nearby'}};
  const missing=await homeSearch(nearby,{city:'',anchor:''},async()=>{throw Error('不应请求高德')},'test');
  assert.equal(missing.status,'location_unavailable');
  const route=await homeSearch({...nearby,scope:{type:'along_route'}},{city:'',anchor:''},async()=>{throw Error('不应请求高德')},'test');
  assert.equal(route.status,'route_unavailable');
  const requests=[];
  const landmark=await homeSearch({...nearby,scope:{type:'landmark',name:'静安寺'}},{city:'',anchor:''},async url=>{
    requests.push(new URL(url));
    return new Response(JSON.stringify({status:'1',pois:url.pathname.endsWith('/text')
      ? [{name:'静安寺',location:'121.44,31.22'}] : [{id:'gas-1',name:'加油站',distance:'100'}]}));
  },'test');
  assert.equal(requests[0].searchParams.has('region'),false);
  assert.equal(landmark.places.length,1);
});
