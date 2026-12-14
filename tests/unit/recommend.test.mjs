import test from 'node:test';
import assert from 'node:assert/strict';
import {decide,evidence,openNow} from '../../frontend/engine.mjs';
import {localParse,localSearch,followUp} from '../../frontend/demo.mjs';
import {validate} from '../../src/agent.mjs';
import {homeSearch} from '../../src/home-search.mjs';
import {cases} from '../../doubao/benchmark/cases.mvp.doubao.mjs';
import {judge} from '../../doubao/benchmark/judge.mvp.doubao.mjs';

const price={field:'price_per_person',op:'range',value:[50,100],unit:'CNY'};
const rating={field:'rating',op:'gte',value:4.5};
const parking={field:'parking',op:'eq',value:true};
test('区间端点、价格未知、评分不达标分别处理',()=>{
  const out=decide([50,100,49,101,null,80].map((cost,i)=>({cost,rating:i===5?3.8:4.5})),{constraints:[price,rating]});
  assert.deepEqual(out.places.map(p=>p.cost),[50,100]);
  assert.equal(out.unverified.length,1);
  assert.equal(out.rejected,3);
});
test('复合条件使用三值逻辑，未知不等于否定',()=>{
  const c={all_of:[price,{any_of:[parking,rating]}]};
  assert.equal(evidence(c,{cost:80,parking:false}).state,'unknown');
  assert.equal(evidence(c,{cost:80,rating:4.8}).state,'pass');
  assert.equal(evidence(c,{cost:180,rating:4.8}).state,'fail');
  assert.equal(evidence(c,{cost:80,parking:false,rating:3}).state,'fail');
});
test('北京时间、跨午夜、分段营业和未知格式',()=>{
  const t=new Date('2026-12-12T17:30:00Z');
  assert.equal(openNow('20:00-02:00',t,true),true);
  assert.equal(openNow('20:00-02:00',t,false),null);
  assert.equal(openNow('00:30-01:30;09:00-12:00',t),false);
  assert.equal(openNow('营业时间以现场为准',t),null);
  assert.equal(openNow('24小时',t),true);
});
test('缺失字段排后，排序不放宽硬条件',()=>{
  const out=decide([{distance:null,cost:80},{distance:600,cost:60},{distance:30,cost:110},{distance:80,cost:50}],
    {constraints:[price],preferences:[{field:'distance',direction:'lower'}]});
  assert.deepEqual(out.places.map(p=>p.distance),[80,600,null]);
});
test('无结果时只计算可放宽的条件，不直接修改原条件',()=>{
  const f=localParse('找500米内评分至少4.8分、人均50元以下的餐厅');
  const out=localSearch(validate(f));
  assert.equal(out.places.length,0);
  assert.equal(out.suggestions.length,3);
  assert.equal(f.constraints.length,3);
  for(const s of out.suggestions){
    assert.equal(localSearch({...f,constraints:f.constraints.filter((_,i)=>i!==s.index)}).places.length,s.count);
  }
});
test('短指令继承上轮并保留距离范围，完整新任务不继承',()=>{
  const f=localParse('1公里内的咖啡馆');
  const g=followUp('再近一点',f);
  assert.equal(localSearch(g).places[0].distance,160);
  const h=followUp('要能停车的',g);
  assert.equal(localSearch(h).places[0].distance,320);
  assert.equal(h.constraints.length,2);
  assert.equal(f.constraints.length,1);
  assert.equal(followUp('改成500米内',h).constraints.at(-1).value,500);
  assert.equal(followUp('附近找个餐厅',h),null);
  assert.throws(()=>localParse('北京找一家咖啡店'));
});
test('多目标检索保留细分类、去重且交错展示',async()=>{
  const terms=[];
  const f=validate(localParse('地下车库或便利店'));
  const result=await homeSearch(f,{city:'上海',anchor:'静安寺'},async url=>{
    const q=url.searchParams.get('keywords');
    terms.push(q);
    return Response.json({status:'1',pois:q==='静安寺'?[{name:q,location:'121,31'}]:
      [{name:q,id:q},{name:'重复',id:'same'}]});
  },'mock');
  assert.deepEqual(terms,['静安寺','地下车库','便利店']);
  assert.equal(result.places.length,3);
  assert.equal(result.places[1].name,terms[2]);
});
test('评分器拦截凭空添加的品牌和城市',()=>{
  const c=cases.find(c=>c.id==='008');
  assert.ok(judge({...c.expect,target:{...c.expect.target,brand:'星巴克'}},c).length);
  const d=cases.find(c=>c.id==='095');
  assert.ok(judge({...d.expect,scope:{...d.expect.scope,city:'南京'}},d).length);
});
