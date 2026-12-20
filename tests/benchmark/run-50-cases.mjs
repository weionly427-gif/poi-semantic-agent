import assert from 'node:assert/strict';
import { homeSearch } from '../../src/home-search.mjs';

const HOME = { city: '上海', anchor: '', nowMinutes: 15 * 60 };

function makeMockFetcher(options = {}) {
  const requests = [];
  const fetcher = async (url) => {
    const u = new URL(url);
    requests.push(u);
    if (options.failStatus) {
      return new Response(JSON.stringify({ status: '0', infocode: options.failStatus, pois: [] }));
    }
    if (u.pathname.endsWith('/text')) {
      const kw = u.searchParams.get('keywords') || '';
      if (kw === '不存在的地标') {
        return new Response(JSON.stringify({ status: '1', pois: [] }));
      }
      if (kw === '万达广场') {
        return new Response(JSON.stringify({
          status: '1',
          pois: [
            { id: 'A1', name: '五角场万达广场', cityname: '上海市', adname: '杨浦区', address: '邯郸路600号', location: '121.514,31.300' },
            { id: 'A2', name: '周浦万达广场', cityname: '上海市', adname: '浦东新区', address: '年家浜路518号', location: '121.573,31.116' }
          ]
        }));
      }
      return new Response(JSON.stringify({
        status: '1',
        pois: [{ id: 'L1', name: kw || '静安寺', cityname: '上海市', adname: '静安区', address: '南京西路', location: '121.445,31.223' }]
      }));
    }
    const pois = options.pois ?? [
      { id: '1', name: '实惠营业中', type: '餐饮服务;中餐厅;中餐厅', distance: '120', business: { rating: '4.7', cost: '65.00', opentime_today: '09:00-22:00', parking_type: '地下停车场' }, children: [{ name: '地下停车场' }] },
      { id: '2', name: '高端餐厅', type: '餐饮服务;中餐厅;中餐厅', distance: '220', business: { rating: '4.8', cost: '260.00', opentime_today: '11:00-22:00' } },
      { id: '3', name: '午休小馆', type: '餐饮服务;中餐厅;中餐厅', distance: '90', business: { rating: '4.6', cost: '45.00', opentime_today: '10:30-14:00 16:30-21:00' } },
      { id: '4', name: '缺价格店', type: '餐饮服务;中餐厅;中餐厅', distance: '350', business: { rating: '4.6', cost: '', opentime_today: '09:00-22:00' } },
      { id: '5', name: '缺评分店', type: '餐饮服务;中餐厅;中餐厅', distance: '600', business: { rating: '', cost: '70.00', opentime_today: '09:00-22:00' } },
      { id: '6', name: '跨夜宵夜店', type: '餐饮服务;中餐厅;中餐厅', distance: '800', business: { rating: '4.6', cost: '75.00', opentime_today: '11:00-02:00' } },
      { id: '7', name: '24小时店', type: '餐饮服务;中餐厅;中餐厅', distance: '1500', business: { rating: '4.5', cost: '55.00', opentime_today: '24小时营业' } },
      { id: '8', name: '时间异常店', type: '餐饮服务;中餐厅;中餐厅', distance: '1800', business: { rating: '4.6', cost: '60.00', opentime_today: '节假日详询' } },
      { id: '9', name: '异常高评分', type: '餐饮服务;中餐厅;中餐厅', distance: '2500', business: { rating: '6.0', cost: '60.00', opentime_today: '09:00-22:00' } }
    ];
    return new Response(JSON.stringify({ status: '1', pois }));
  };
  return { fetcher, requests };
}

const baseFrame = (overrides = {}) => ({
  intent: 'search',
  ready: true,
  target: { category: 'restaurant' },
  scope: { type: 'area', area: '静安寺' },
  result_count: { type: 'exact', value: 10 },
  constraints: [],
  ...overrides
});

const cases = [
  // Group 1: Distance & Radius (1-8)
  { id: 1, group: '距离与半径', name: '200米内过滤', frame: baseFrame({ constraints: [{ field: 'distance', op: 'lte', value: 200, unit: 'm' }] }), check: (r, req) => { assert.equal(req[1].searchParams.get('radius'), '200'); assert.ok(r.places.every(p => p.distance <= 200)); } },
  { id: 2, group: '距离与半径', name: '500米内过滤', frame: baseFrame({ constraints: [{ field: 'distance', op: 'lte', value: 500, unit: 'm' }] }), check: (r, req) => { assert.equal(req[1].searchParams.get('radius'), '500'); assert.ok(r.places.every(p => p.distance <= 500)); } },
  { id: 3, group: '距离与半径', name: '1公里内过滤', frame: baseFrame({ constraints: [{ field: 'distance', op: 'lte', value: 1, unit: 'km' }] }), check: (r, req) => { assert.equal(req[1].searchParams.get('radius'), '1000'); assert.ok(r.places.every(p => p.distance <= 1000)); } },
  { id: 4, group: '距离与半径', name: '2公里内过滤', frame: baseFrame({ constraints: [{ field: 'distance', op: 'lte', value: 2, unit: 'km' }] }), check: (r, req) => { assert.equal(req[1].searchParams.get('radius'), '2000'); assert.ok(r.places.every(p => p.distance <= 2000)); } },
  { id: 5, group: '距离与半径', name: '严格小于120米', frame: baseFrame({ constraints: [{ field: 'distance', op: 'lt', value: 120, unit: 'm' }] }), check: (r) => { assert.ok(r.places.every(p => p.distance < 120)); } },
  { id: 6, group: '距离与半径', name: '多上限取最小值', frame: baseFrame({ constraints: [{ field: 'distance', op: 'lte', value: 1, unit: 'km' }, { field: 'distance', op: 'lte', value: 300, unit: 'm' }] }), check: (r, req) => { assert.equal(req[1].searchParams.get('radius'), '300'); } },
  { id: 7, group: '距离与半径', name: '无中心地标拒绝硬距离', frame: baseFrame({ scope: { type: 'area', area: '' }, constraints: [{ field: 'distance', op: 'lte', value: 500, unit: 'm' }] }), check: (r, req) => { assert.equal(req.length, 0); assert.equal(r.places.length, 0); } },
  { id: 8, group: '距离与半径', name: '超50公里拒绝请求', frame: baseFrame({ constraints: [{ field: 'distance', op: 'lte', value: 60, unit: 'km' }] }), check: (r, req) => { assert.equal(req.length, 0); assert.ok(r.message.includes('50公里')); } },

  // Group 2: Sortrule & Landmarks (9-14)
  { id: 9, group: '排序与地标', name: '默认综合权重排序', frame: baseFrame(), check: (r, req) => { assert.equal(req[1].searchParams.get('sortrule'), 'weight'); } },
  { id: 10, group: '排序与地标', name: '偏好最近切 distance', frame: baseFrame({ preferences: [{ field: 'distance', direction: 'lower' }] }), check: (r, req) => { assert.equal(req[1].searchParams.get('sortrule'), 'distance'); } },
  { id: 11, group: '排序与地标', name: 'preference_order 优先 distance', frame: baseFrame({ preference_order: ['distance', 'price'] }), check: (r, req) => { assert.equal(req[1].searchParams.get('sortrule'), 'distance'); } },
  { id: 12, group: '排序与地标', name: '同名地标返回多候选', frame: baseFrame({ scope: { type: 'area', area: '万达广场' } }), check: (r, req) => { assert.equal(req[0].searchParams.get('page_size'), '5'); assert.equal(r.anchor_candidates.length, 2); } },
  { id: 13, group: '排序与地标', name: '唯一地标不带多候选数组', frame: baseFrame(), check: (r) => { assert.equal(r.anchor_candidates, undefined); } },
  { id: 14, group: '排序与地标', name: '地标不存在给出提示', frame: baseFrame({ scope: { type: 'area', area: '不存在的地标' } }), check: (r) => { assert.equal(r.places.length, 0); assert.ok(r.message.includes('未找到地标')); } },

  // Group 3: Amap types & fallback (15-26)
  ...([
    ['restaurant', '050000'],
    ['coffee_shop', '050500'],
    ['gas', '010100'],
    ['charger', '011100'],
    ['parking', '150900'],
    ['mall', '060100'],
    ['convenience_store', '060200'],
    ['supermarket', '060400'],
    ['hotel', '100100'],
    ['public_restroom', '200300']
  ].map(([cat, code], idx) => ({
    id: 15 + idx,
    group: '分类码映射',
    name: `${cat} -> ${code}`,
    frame: baseFrame({ target: { category: cat } }),
    check: (r, req) => { assert.equal(req[1].searchParams.get('types'), code); assert.equal(r.category_mode, 'amap_types'); }
  }))),
  { id: 25, group: '分类码映射', name: '带品牌时保留 types+keywords', frame: baseFrame({ target: { category: 'coffee_shop', brand: '星巴克' } }), check: (r, req) => { assert.equal(req[1].searchParams.get('types'), '050500'); assert.equal(req[1].searchParams.get('keywords'), '星巴克'); } },
  { id: 26, group: '分类码映射', name: '未映射品类 clinic 降级关键词', frame: baseFrame({ target: { category: 'clinic' } }), check: (r, req) => { assert.equal(req[1].searchParams.get('types'), null); assert.equal(r.category_mode, 'keywords_fallback'); } },

  // Group 4: Three-valued filtering (27-34)
  { id: 27, group: '三值过滤', name: '人均<=80过滤掉高端店', frame: baseFrame({ constraints: [{ field: 'price_per_person', op: 'lte', value: 80, unit: 'CNY' }] }), check: (r) => { assert.ok(!r.places.some(p => p.name === '高端餐厅')); assert.ok(r.unverified.some(p => p.name === '缺价格店')); } },
  { id: 28, group: '三值过滤', name: '人均>=200仅保留高端店', frame: baseFrame({ constraints: [{ field: 'price_per_person', op: 'gte', value: 200, unit: 'CNY' }] }), check: (r) => { assert.deepEqual(r.places.map(p => p.name), ['高端餐厅']); } },
  { id: 29, group: '三值过滤', name: '人均<50剔除>=50的店', frame: baseFrame({ constraints: [{ field: 'price_per_person', op: 'lt', value: 50, unit: 'CNY' }] }), check: (r) => { assert.ok(!r.places.some(p => p.name === '实惠营业中')); } },
  { id: 30, group: '三值过滤', name: '缺价格标签为价格未知', frame: baseFrame({ constraints: [{ field: 'price_per_person', op: 'lte', value: 80, unit: 'CNY' }] }), check: (r) => { const x = r.unverified.find(p => p.name === '缺价格店'); assert.deepEqual(x.unverified_reasons, ['价格未知']); } },
  { id: 31, group: '三值过滤', name: '评分>=4.7剔除低分', frame: baseFrame({ constraints: [{ field: 'rating', op: 'gte', value: 4.7 }] }), check: (r) => { assert.ok(r.places.every(p => Number(p.rating) >= 4.7)); } },
  { id: 32, group: '三值过滤', name: '缺评分进待确认', frame: baseFrame({ constraints: [{ field: 'rating', op: 'gte', value: 4.5 }] }), check: (r) => { assert.ok(r.unverified.some(p => p.name === '缺评分店')); } },
  { id: 33, group: '三值过滤', name: '异常评分6.0进待确认', frame: baseFrame({ constraints: [{ field: 'rating', op: 'gte', value: 4.5 }] }), check: (r) => { assert.ok(r.unverified.some(p => p.name === '异常高评分')); } },
  { id: 34, group: '三值过滤', name: '价格+评分组合条件', frame: baseFrame({ constraints: [{ field: 'price_per_person', op: 'lte', value: 80, unit: 'CNY' }, { field: 'rating', op: 'gte', value: 4.7 }] }), check: (r) => { assert.deepEqual(r.places.map(p => p.name), ['实惠营业中']); } },

  // Group 5: Hours & open-first (35-40)
  { id: 35, group: '营业时间与默认优先', name: '下午15点默认剔除午休店', frame: baseFrame(), home: { ...HOME, nowMinutes: 15 * 60 }, check: (r) => { assert.ok(!r.places.some(p => p.name === '午休小馆')); assert.equal(r.places[0].open_now, true); } },
  { id: 36, group: '营业时间与默认优先', name: '中午12点保留午休小馆', frame: baseFrame(), home: { ...HOME, nowMinutes: 12 * 60 }, check: (r) => { assert.ok(r.places.some(p => p.name === '午休小馆')); } },
  { id: 37, group: '营业时间与默认优先', name: '凌晨1点跨夜店仍在营业', frame: baseFrame({ constraints: [{ field: 'open_now', op: 'eq', value: true }] }), home: { ...HOME, nowMinutes: 1 * 60 }, check: (r) => { assert.ok(r.places.some(p => p.name === '跨夜宵夜店')); assert.ok(r.places.some(p => p.name === '24小时店')); } },
  { id: 38, group: '营业时间与默认优先', name: '时间异常文案进待确认', frame: baseFrame({ constraints: [{ field: 'open_now', op: 'eq', value: true }] }), home: { ...HOME, nowMinutes: 15 * 60 }, check: (r) => { assert.ok(r.unverified.some(p => p.name === '时间异常店')); } },
  { id: 39, group: '营业时间与默认优先', name: '极端全打烊触发降级', frame: baseFrame(), home: { ...HOME, nowMinutes: 4 * 60 }, mock: { pois: [{ id: 'X1', name: '打烊店', distance: '50', business: { opentime_today: '09:00-22:00' } }] }, check: (r) => { assert.equal(r.closed_fallback, true); assert.equal(r.places.length, 1); } },
  { id: 40, group: '营业时间与默认优先', name: '显式要求营业中时不降级打烊店', frame: baseFrame({ constraints: [{ field: 'open_now', op: 'eq', value: true }] }), home: { ...HOME, nowMinutes: 4 * 60 }, mock: { pois: [{ id: 'X1', name: '打烊店', distance: '50', business: { opentime_today: '09:00-22:00' } }] }, check: (r) => { assert.equal(r.places.length, 0); } },

  // Group 6: L1 / L2 / L3 Fallbacks (41-48)
  { id: 41, group: '三级降级', name: 'L1 网红代理高分+权重排序', frame: baseFrame({ preferences: [{ field: 'distance', direction: 'lower' }], constraints: [{ field: 'trendy', op: 'eq', value: true }] }), check: (r, req) => { assert.equal(req[1].searchParams.get('sortrule'), 'weight'); assert.equal(r.fallbacks[0].level, 'L1'); } },
  { id: 42, group: '三级降级', name: 'L1 热门代理高分+权重排序', frame: baseFrame({ constraints: [{ field: 'popular', op: 'eq', value: true }] }), check: (r) => { assert.equal(r.fallbacks[0].level, 'L1'); } },
  { id: 43, group: '三级降级', name: 'L2 免费停车提示待核实', frame: baseFrame({ constraints: [{ field: 'free_parking', op: 'eq', value: true }] }), check: (r) => { assert.equal(r.fallbacks[0].level, 'L2'); assert.ok(r.places.some(p => p.name === '实惠营业中')); } },
  { id: 44, group: '三级降级', name: 'L3 米其林明确不支持', frame: baseFrame({ constraints: [{ field: 'michelin', op: 'eq', value: true }] }), check: (r) => { assert.equal(r.fallbacks[0].level, 'L3'); } },
  { id: 45, group: '三级降级', name: 'L3 黑珍珠明确不支持', frame: baseFrame({ constraints: [{ field: 'black_pearl', op: 'eq', value: true }] }), check: (r) => { assert.equal(r.fallbacks[0].level, 'L3'); } },
  { id: 46, group: '三级降级', name: 'L3 评论数明确不支持', frame: baseFrame({ constraints: [{ field: 'review_count', op: 'gte', value: 1000 }] }), check: (r) => { assert.equal(r.fallbacks[0].level, 'L3'); } },
  { id: 47, group: '三级降级', name: 'L3 实时等位时间明确不支持', frame: baseFrame({ constraints: [{ field: 'wait_time', op: 'lte', value: 15, unit: 'min' }] }), check: (r) => { assert.equal(r.fallbacks[0].level, 'L3'); } },
  { id: 48, group: '三级降级', name: 'L3 包间/安静/约会/亲子批量提示', frame: baseFrame({ constraints: [{ field: 'private_room', op: 'eq', value: true }, { field: 'quiet', op: 'eq', value: true }, { field: 'romantic', op: 'eq', value: true }, { field: 'kid_friendly', op: 'eq', value: true }] }), check: (r) => { assert.equal(r.fallbacks.length, 4); } },

  // Group 7: Trace & Error Handling (49-50)
  { id: 49, group: '日志与容错', name: 'trace 自动隐藏 API Key', frame: baseFrame(), check: (r) => { assert.ok(r.trace.length >= 2); assert.ok(r.trace.every(t => t.url.includes('key=***') && !t.url.includes('secret'))); } },
  { id: 50, group: '日志与容错', name: '高德 status=0 返回错误码', frame: baseFrame(), mock: { failStatus: '10001' }, check: (r) => { assert.equal(r.places.length, 0); assert.ok(r.message.includes('10001')); } }
];

let pass = 0;
const failures = [];
const byGroup = new Map();
const t0 = performance.now();

for (const c of cases) {
  const { fetcher, requests } = makeMockFetcher(c.mock);
  const g = byGroup.get(c.group) || { pass: 0, total: 0 };
  g.total++;
  try {
    const res = await homeSearch(c.frame, c.home || HOME, fetcher, 'super-secret-test-key');
    c.check(res, requests);
    pass++;
    g.pass++;
  } catch (err) {
    failures.push({ id: c.id, group: c.group, name: c.name, error: err.message });
  }
  byGroup.set(c.group, g);
}

const ms = (performance.now() - t0).toFixed(1);
console.log(`\n=== POI 语义检索 50 组离线契约 Benchmark（模拟高德 POI 2.0 响应）===`);
console.log(`总计：${pass} / ${cases.length} 通过（${((pass / cases.length) * 100).toFixed(1)}%），耗时 ${ms} ms\n`);
for (const [group, stat] of byGroup.entries()) {
  console.log(`  [${stat.pass === stat.total ? 'PASS' : 'FAIL'}] ${group}：${stat.pass} / ${stat.total}`);
}
if (failures.length) {
  console.log('\n失败用例：');
  for (const f of failures) console.log(`  #${f.id} [${f.group}] ${f.name}: ${f.error}`);
  process.exitCode = 1;
}
