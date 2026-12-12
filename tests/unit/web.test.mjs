import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';

test('网页→解析→高德链路与跨域预检（外部服务使用模拟响应）', async () => {
  process.env.PORT='0';
  process.env.SILICONFLOW_API_KEY='offline-test';
  process.env.AMAP_WEB_KEY='offline-test';
  process.env.ALLOWED_ORIGINS='https://weionly427-gif.github.io';
  const nativeFetch=globalThis.fetch, amapRequests=[];
  globalThis.fetch=async (input,options)=>{
    const url=new URL(input);
    if(url.hostname==='api.siliconflow.cn'){
      assert.equal(JSON.parse(options.body).enable_thinking,false);
      return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({
        intent:'search',target:{category:'coffee_shop'},scope:{type:'landmark',name:'静安寺'},
        constraints:[{field:'distance',op:'lte',value:500,unit:'m'}],dialogue:{relation:'new_task',rule_id:'T40'}
      })}}]}));
    }
    if(url.hostname==='restapi.amap.com'){
      amapRequests.push(url);
      return new Response(JSON.stringify({status:'1',pois:url.pathname.endsWith('/text')
        ? [{id:'center',name:'静安寺',location:'121.445,31.223'}]
        : [{id:'a',name:'咖啡店 A',distance:'200'},{id:'b',name:'咖啡店 B',distance:'501'}]}));
    }
    return nativeFetch(input,options);
  };
  const {server}=await import('../../web.mjs');
  try{
    if(!server.listening)await once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port;
    const origin='https://weionly427-gif.github.io';
    const preflight=await fetch(base+'/parse',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'}});
    assert.equal(preflight.status,204);
    assert.equal(preflight.headers.get('access-control-allow-origin'),origin);
    assert.equal((await fetch(base+'/parse',{method:'OPTIONS',headers:{Origin:'https://example.invalid'}})).status,403);
    const page=await (await fetch(base+'/')).text();
    assert.ok(page.includes('单轮地点推荐'));
    assert.ok(page.includes('./config.js'));
    const config=await (await fetch(base+'/config.js')).text();
    assert.ok(config.includes('POI_API_BASE'));
    const headers={'Content-Type':'application/json',Origin:origin};
    const home={city:'上海',anchor:'中山公园'};
    const response=await fetch(base+'/parse',{method:'POST',headers,body:JSON.stringify({text:'静安寺500米内找咖啡店',parseOnly:true,home})});
    assert.equal(response.status,200);
    const frame=await response.json();
    assert.equal(frame.scope.name,'静安寺');
    assert.equal(frame.ready,true);
    const result=await (await fetch(base+'/search',{method:'POST',headers,body:JSON.stringify({frame,home})})).json();
    assert.equal(amapRequests[0].searchParams.get('keywords'),'静安寺');
    assert.equal(amapRequests[1].searchParams.get('radius'),'500');
    assert.deepEqual(result.places.map(p=>p.name),['咖啡店 A']);
    const invalid=await fetch(base+'/search',{method:'POST',headers,body:JSON.stringify({frame:{...frame,scope:{type:'area',area:'静安寺'}},home})});
    assert.equal(invalid.status,400);
    assert.equal((await fetch(base+'/parse',{method:'POST',headers,body:'[]'})).status,400);
    assert.equal((await fetch(base+'/health')).status,200);
  }finally{
    globalThis.fetch=nativeFetch;
    await new Promise(resolve=>server.close(resolve));
  }
});
