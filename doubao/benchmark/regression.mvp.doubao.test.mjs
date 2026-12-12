import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cases } from './cases.mvp.doubao.mjs';
import { judge, same, fieldMatches } from './judge.mvp.doubao.mjs';
import { validate, parse } from '../src/agent.doubao.mjs';

const clone = value => structuredClone(value);
const find = text => cases.find(c => c.text === text);
const output = c => ({ ...clone(c.expect), ...(c.expect.intent === 'clarify' ? { follow_up: '请确认你的搜索要求？' } : {}) });
const rawOutput = c => { const value = output(c); delete value.ready; return value; };
const base = () => rawOutput(find('附近找个加油站'));
const mock = value => async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(value) } }] }), { status: 200 });

test('100 个期望完整且与校验器、评分器一致，明确类别不再漏断言', () => {
  assert.equal(cases.length, 100);
  assert.equal(cases.filter(c => c.expect.target).length, 98);
  for (const c of cases) {
    validate(output(c));
    assert.deepEqual(judge(output(c), c), [], c.id);
    assert.deepEqual(judge(rawOutput(c), c, { raw: true }), [], c.id);
  }
});

test('推荐不触发口碑，必须有洗手间保留硬语义，范围口径一致', () => {
  for (const text of ['哈尔滨美食推荐', '南京的景点推荐']) assert.equal(find(text).expect.constraints, undefined);
  assert.deepEqual(find('找必须有洗手间的餐厅').expect.constraints, [{ field: 'other', raw: '必须有洗手间' }]);
  for (const text of ['高速路上的休息区', '找家民宿住一晚']) {
    assert.equal(find(text).expect.scope, undefined);
    assert.equal(find(text).forbidScope, true);
  }
  assert.equal(find('静安寺地铁站附近找餐厅').expect.scope.name, '静安寺地铁站');
  assert.deepEqual(find('三里屯必打卡的酒吧').expect.scope, find('三里屯商圈找茶饮店').expect.scope);
});

test('错类别、凭空范围/条件/偏好都判失败，字段正确率使用相同断言', () => {
  for (const [text, mutation, field] of [
    ['中山公园一公里内找加油站', v => { v.target.category = 'coffee_shop'; }, 'target'],
    ['找一家咖啡店', v => { v.scope = { type: 'nearby' }; }, 'scope'],
    ['附近找个加油站', v => { v.constraints = [{ field: 'distance', op: 'lte', value: 1, unit: 'm' }]; }, 'constraints'],
    ['附近找个加油站', v => { v.preferences = [{ field: 'price', direction: 'lower' }]; }, 'preferences']
  ]) {
    const c = find(text), value = output(c); mutation(value);
    assert.ok(judge(value, c).length, text);
    assert.equal(fieldMatches(value, c.expect, field), false, text);
  }
});

test('any_of/all_of 递归限制数量、忽略顺序且不能用重复项冒充不同项', () => {
  const c = find('找网红餐厅'), value = output(c);
  value.constraints[0].any_of.reverse();
  assert.deepEqual(judge(value, c), []);
  value.constraints[0].any_of.push({ field: 'parking', op: 'eq', value: true });
  assert.ok(judge(value, c).length);
  assert.equal(same([{ any_of: [1, 2, 3] }], [{ any_of: [1, 2] }]), false);
  assert.equal(same([{ all_of: [1, 2, 3] }], [{ all_of: [1, 2] }]), false);
  assert.equal(same([1, 1], [1, 2]), false);
  assert.equal(same([50, 100], [100, 50], 'value'), false);
});

test('forbidPreferences 单字段检查和空数组兼容', () => {
  const c = find('找个近一点的餐厅'), value = output(c);
  assert.ok(judge(value, { ...c, forbidPreferences: ['distance'] }).some(s => s.includes('不应有偏好')));
  const simple = find('附近找个加油站');
  assert.deepEqual(judge({ ...output(simple), constraints: [], preferences: [] }, simple), []);
});

test('nearby、city_ref、target 混写和嵌套等无效结构被拒绝', () => {
  const mutations = [
    v => { v.scope.name = '北京'; },
    v => { v.scope.city = '北京'; },
    v => { v.scope = { type: 'landmark', name: '中山公园', city_ref: 'current_city' }; },
    v => { v.target = { raw: '附近' }; },
    v => { v.target.any_of = [{ category: 'gas' }, { category: 'hotel' }]; },
    v => { v.target = { any_of: [{ category: 'gas' }, { any_of: [{ category: 'gas' }, { category: 'hotel' }] }] }; }
  ];
  for (const mutation of mutations) { const v = base(); mutation(v); assert.throws(() => validate(v)); }
});

test('所有 range 两端和单位强制检查，other 硬条件仅 field/raw', () => {
  for (const c of [
    { field: 'rating', op: 'range', value: [6, 7] },
    { field: 'review_count', op: 'range', value: [0, 1.5] },
    { field: 'review_count', op: 'range', value: [-1, 2] },
    { field: 'distance', op: 'range', value: [-1, 2], unit: 'm' },
    { field: 'price_per_person', op: 'range', value: [-1, 2], unit: 'CNY' },
    { field: 'distance', op: 'lte', value: 500 },
    { field: 'price_per_person', op: 'gte', value: 100 },
    { field: 'other', raw: '必须有洗手间', op: 'eq', value: true }
  ]) assert.throws(() => validate({ ...base(), constraints: [c] }), JSON.stringify(c));
  validate({ ...base(), constraints: [{ field: 'review_count', op: 'range', value: [0, 100] }] });
  validate({ ...base(), constraints: [{ field: 'other', raw: '必须有洗手间' }] });
});

test('冲突条件必须澄清并标 ambiguity，OR 分支不能误判为冲突', () => {
  const c = find('找人均至少100元、最多80元的餐厅'), value = output(c);
  validate(value);
  delete value.ambiguity;
  assert.throws(() => validate(value), /冲突/);
  value.intent = 'search'; delete value.ready; delete value.follow_up;
  assert.throws(() => validate(value), /冲突/);
  validate({ ...base(), constraints: [{ any_of: clone(c.expect.constraints) }] });
});

test('后处理能补成 clarify，但首次原始输出仍判错', async () => {
  const c = find('帮我找一个');
  const raw = { intent: 'search', dialogue: clone(c.expect.dialogue) };
  const actual = await parse(c.text, { key: 'offline-dummy', fetcher: mock(raw) });
  assert.deepEqual(judge(actual, c), []);
  assert.ok(judge(raw, c, { raw: true }).some(s => s.includes('intent')));
});

test('原始 ready 字段、缺反问句、缺失 dialogue 都不能通过评分', () => {
  const c = find('帮我找一个');
  assert.ok(judge(output(c), c, { raw: true }).some(s => s.includes('ready')));
  const raw = rawOutput(c); delete raw.follow_up;
  assert.ok(judge(raw, c, { raw: true }).some(s => s.includes('follow_up')));
  const value = rawOutput(find('附近找个加油站')); delete value.dialogue;
  assert.ok(judge(value, find('附近找个加油站'), { raw: true }).length);
});

test('真实 CLI 离线运行 100 个模拟响应，报告原始/最终指标齐全', () => {
  const dir = mkdtempSync(join(tmpdir(), 'doubao-regression-'));
  try {
    const caseURL = new URL('./cases.mvp.doubao.mjs', import.meta.url).href;
    const preload = join(dir, 'mock.mjs'), report = join(dir, 'report.json');
    writeFileSync(preload, `import { cases } from ${JSON.stringify(caseURL)};
      globalThis.fetch = async (url, options) => {
        const body = JSON.parse(options.body);
        const text = JSON.parse(body.messages[1].content).text;
        const c = cases.find(c => c.text === text);
        const value = structuredClone(c.expect); delete value.ready;
        if (value.intent === 'clarify') value.follow_up = '请确认你的搜索要求？';
        if (process.env.DOUBAO_MOCK_FIXUP && c.id === '092') {
          delete value.missing; delete value.ambiguity; delete value.follow_up; value.intent = 'search';
        }
        return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(value)}}], usage:{prompt_tokens:1,completion_tokens:1,total_tokens:2}}), {status:200});
      };`);
    // 续跑入口需要一个与当前断言格式相容的空报告。
    writeFileSync(report, JSON.stringify({ results: [] }));
    const command = fileURLToPath(new URL('./compare.mvp.doubao.mjs', import.meta.url));
    const run = (extra = {}) => spawnSync(process.execPath, ['--import', preload, command, '--models', 'offline/test', '--delay-ms', '0', '--resume', report], {
      env: { ...process.env, LLM_API_KEY: 'offline-dummy', ...extra }, encoding: 'utf8'
    });
    const result = run(); assert.equal(result.status, 0, result.stderr);
    const data = JSON.parse(readFileSync(report, 'utf8')), stats = data.models['offline/test'];
    assert.equal(stats.passed, 100);
    assert.equal(stats.rawFirstPassed, 100);
    assert.equal(stats.finalPassed, 100);
    assert.equal(stats.fields.constraints.accuracyPct, 100);
    writeFileSync(report, JSON.stringify({ results: [] }));
    const corrected = run({ DOUBAO_MOCK_FIXUP: '1' }); assert.equal(corrected.status, 0, corrected.stderr);
    const second = JSON.parse(readFileSync(report, 'utf8'));
    assert.equal(second.models['offline/test'].passed, 99);
    const row = second.results.find(r => r.id === '092');
    assert.equal(row.rawPass, false);
    assert.equal(row.finalPass, true);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
