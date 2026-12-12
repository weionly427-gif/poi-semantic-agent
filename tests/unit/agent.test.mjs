import '../../doubao/benchmark/regression.mvp.doubao.test.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {parse} from '../../src/agent.mjs';

test('网页入口与评测使用同一实现；每轮不传历史，默认关闭思考', async () => {
  const previous = {intent:'search', target:{category:'hotel'}};
  const frame = await parse('静安寺500米内找咖啡店', {previous, key:'offline-test', fetcher:async (_,options) => {
    const request = JSON.parse(options.body);
    assert.equal(request.thinking.type, 'disabled');
    assert.deepEqual(JSON.parse(request.messages[1].content), {text:'静安寺500米内找咖啡店'});
    return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({
      intent:'search', target:{category:'coffee_shop'}, scope:{type:'landmark',name:'静安寺'},
      constraints:[{field:'distance',op:'lte',value:500,unit:'m'}],
      dialogue:{relation:'new_task',rule_id:'T40'}
    })}}]}));
  }});
  assert.equal(frame.ready,true);
  assert.equal(previous.target.category,'hotel');
});
