import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';

const kindsData = JSON.parse(readFileSync(new URL('../rules/kinds.json', import.meta.url)));
const labels = new Map(kindsData.items.map(item => [item.key, item.label.split('/')[0]]));
const amapTypesMap = new Map(Object.entries(kindsData.amap_types_map || {}));
const distanceValue = value => (typeof value === 'number' || (typeof value === 'string' && value.trim())) && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
const numericTests = {
  gte: (val, bound) => val >= bound,
  gt: (val, bound) => val > bound,
  lte: (val, bound) => val <= bound,
  lt: (val, bound) => val < bound,
  eq: (val, bound) => val === bound
};
function parseMinutes(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (h === 24 && min === 0) return 1440;
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}
// Returns true (open), false (closed), or null (unknown/unparseable format)
export function isOpenAt(hours, nowMinutes) {
  if (typeof hours !== 'string' || !hours.trim()) return null;
  const text = hours.trim();
  if (/^(24小时(营业)?|全天(营业)?)$/.test(text)) return true;
  if (!Number.isFinite(nowMinutes) || nowMinutes < 0 || nowMinutes >= 1440) return null;
  const segments = text.split(/[,\s;；、]+/).filter(Boolean);
  let matchedAny = false;
  for (const seg of segments) {
    const m = /^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/.exec(seg);
    if (!m) return null;
    const start = parseMinutes(m[1]);
    const end = parseMinutes(m[2]);
    if (start === null || end === null || start === end) return null;
    matchedAny = true;
    if (start < end) {
      if (nowMinutes >= start && nowMinutes < end) return true;
    } else {
      // Overnight span, e.g. 11:00-02:00
      if (nowMinutes >= start || nowMinutes < end) return true;
    }
  }
  return matchedAny ? false : null;
}
function beijingNowMinutes() {
  const now = new Date();
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  return (utcMinutes + 8 * 60) % 1440;
}
function makeEvaluator(condition, nowMinutes) {
  if (condition.field === 'price_per_person' && Object.hasOwn(numericTests, condition.op) &&
      Number.isFinite(condition.value) && (!condition.unit || condition.unit === 'CNY')) {
    return {
      label: '价格未知',
      eval: poi => {
        const cost = distanceValue(poi.business?.cost);
        return cost === null ? 'unknown' : (numericTests[condition.op](cost, condition.value) ? 'pass' : 'fail');
      }
    };
  }
  if (condition.field === 'rating' && Object.hasOwn(numericTests, condition.op) && Number.isFinite(condition.value)) {
    return {
      label: '评分未知',
      eval: poi => {
        const rating = distanceValue(poi.business?.rating);
        return rating === null || rating > 5 ? 'unknown' : (numericTests[condition.op](rating, condition.value) ? 'pass' : 'fail');
      }
    };
  }
  if ((condition.field === 'open_now' || condition.field === 'open') && condition.op === 'eq' && condition.value === true) {
    return {
      label: '营业时间待确认',
      eval: poi => {
        const open = isOpenAt(poi.business?.opentime_today, nowMinutes);
        return open === null ? 'unknown' : (open ? 'pass' : 'fail');
      }
    };
  }
  if ((condition.field === 'parking' || condition.field === 'free_parking') && condition.op === 'eq' && condition.value === true) {
    return {
      label: '停车信息待核实',
      eval: poi => {
        const hasType = typeof poi.business?.parking_type === 'string' && poi.business.parking_type.trim().length > 0;
        const hasChild = Array.isArray(poi.children) && poi.children.some(c => typeof c.name === 'string' && /停车/.test(c.name + ' ' + (c.subtype || '')));
        return (hasType || hasChild) ? 'pass' : 'unknown';
      }
    };
  }
  return null;
}
const unsupportedLabels = {
  michelin: '米其林',
  black_pearl: '黑珍珠',
  review_count: '评论数',
  wait_time: '实时等位时间',
  quiet: '安静环境',
  private_room: '包间',
  romantic: '约会氛围',
  kid_friendly: '亲子设施'
};
export async function homeSearch(frame, home, fetcher = fetch, key = process.env.AMAP_WEB_KEY) {
  const trace = [];
  const empty = message => ({message, places: [], trace});
  if (!frame.ready || !['search', 'modify_search','list'].includes(frame.intent)) return empty('');
  if (['along_route','route_event','destination'].includes(frame.scope?.type)) return empty('首页处于非导航态，请指定附近的地点。');
  if (!key) return empty('尚未配置高德 Web 服务密钥 AMAP_WEB_KEY。');
  const city = frame.scope?.city || home.city.trim();
  if (!city) return empty('请填写测试城市，再提交指令。');
  const target = frame.target || {};
  const specificKeywords = [target.brand, target.name].filter(Boolean).join(' ');
  const amapTypes = amapTypesMap.get(target.category) || null;
  const keywords = specificKeywords || labels.get(target.category) || target.raw || '';
  if ((!keywords && !amapTypes) || target.any_of) return empty('请指定一种地点再搜索。');
  const queryKeywords = amapTypes ? specificKeywords : keywords;
  const categoryMode = amapTypes ? 'amap_types' : 'keywords_fallback';
  const anchor = frame.scope?.area || (frame.scope?.city && frame.scope.city !== home.city.trim() ? '' : home.anchor.trim());
  if (!anchor && frame.scope?.type === 'nearby') return empty('请在首页填写当前位置附近的地标，再提交指令。');
  const distanceLimits = (frame.constraints || []).filter(c => c.field === 'distance' && ['lte','lt'].includes(c.op));
  if (distanceLimits.some(c => typeof c.value !== 'number' || !Number.isFinite(c.value) || c.value <= 0 || !['m','km'].includes(c.unit))) return empty('距离上限需要使用有效的米或公里数值。');
  const maxDistance = distanceLimits.length ? Math.min(...distanceLimits.map(c => c.value * (c.unit === 'km' ? 1000 : 1))) : null;
  if (maxDistance !== null && !anchor) return empty('请指定搜索中心地标，才能按距离范围查找。');
  if (maxDistance > 50000) return empty('周边查询暂支持50公里以内的距离上限，请缩小范围。');
  const radius = maxDistance === null ? 3000 : Math.ceil(maxDistance);
  const filters = [];
  const remainingConstraints = [];
  const fallbacks = [];
  let forceWeightSort = false;
  let requiresMichelinEvidence = false;
  const nowMinutes = Number.isFinite(home?.nowMinutes) ? home.nowMinutes : beijingNowMinutes();
  for (const condition of frame.constraints || []) {
    if (distanceLimits.includes(condition)) continue;
    if ((condition.field === 'trendy' || condition.field === 'popular') && condition.op === 'eq' && condition.value === true) {
      filters.push(makeEvaluator({field: 'rating', op: 'gte', value: 4.6}, nowMinutes));
      forceWeightSort = true;
      fallbacks.push({level: 'L1', field: condition.field, message: '高德无网红/评论数数据，已按高分热门筛选'});
      continue;
    }
    let evaluator = makeEvaluator(condition, nowMinutes);
    if (condition.field === 'free_parking' && condition.op === 'eq' && condition.value === true) {
      fallbacks.push({level: 'L2', field: 'free_parking', message: '无法确认是否免费停车，建议提前确认'});
    }
    const alternatives = condition.any_of;
    if (alternatives?.length === 2 && alternatives.some(c => c.field === 'michelin' && c.op === 'eq' && c.value === true)) {
      const price = alternatives.find(c => c.field === 'price_per_person');
      if (price) evaluator = makeEvaluator(price, nowMinutes);
      // The current map response supplies no verified Michelin membership.
      if (evaluator) requiresMichelinEvidence = true;
    }
    if (evaluator) {
      filters.push(evaluator);
    } else if (Object.hasOwn(unsupportedLabels, condition.field)) {
      fallbacks.push({level: 'L3', field: condition.field, message: '当前地图数据暂不支持“' + unsupportedLabels[condition.field] + '”，已忽略该项筛选'});
    } else {
      remainingConstraints.push(condition);
    }
  }
  async function query(path, params) {
    const url = new URL('https://restapi.amap.com/v5/place/' + path);
    const allParams = {...(path === 'text' ? {region:city, city_limit:'true'} : {}), ...params};
    url.search = new URLSearchParams({key, ...allParams});
    const safeUrl = new URL(url);
    safeUrl.searchParams.set('key', '***');
    const response = await fetcher(url, {signal:AbortSignal.timeout(7000)});
    if (!response.ok) {
      trace.push({endpoint: path, url: safeUrl.toString(), params: allParams, http_status: response.status, status: 'http_error'});
      throw Error();
    }
    const body = await response.json();
    const pois = Array.isArray(body.pois) ? body.pois : [];
    trace.push({
      endpoint: path,
      url: safeUrl.toString(),
      params: allParams,
      http_status: response.status,
      status: body.status,
      infocode: body.infocode || null,
      count: pois.length,
      sample_pois: pois.slice(0, 3)
    });
    if (body.status !== '1') return {error:'高德查询失败（' + String(body.infocode || '未知错误') + '）'};
    return {pois};
  }
  try {
    let center;
    let anchorCandidates = [];
    if (anchor) {
      const landmark = await query('text', {keywords:anchor, page_size:'5'});
      if (landmark.error) return empty(landmark.error);
      center = landmark.pois[0];
      if (!center?.location) return empty('在' + city + '未找到地标“' + anchor + '”。');
      anchorCandidates = landmark.pois
        .filter(p => p?.location)
        .map(p => ({id:p.id || '', name:p.name || '', address:[p.cityname,p.adname,p.address].filter(s=>typeof s==='string').join(''), location:p.location}));
    }
    const prefersDistance = !forceWeightSort && (frame.preference_order?.[0] === 'distance' ||
      (frame.preferences || []).some(p => p.field === 'distance' && p.direction !== 'higher'));
    const sortrule = prefersDistance ? 'distance' : 'weight';
    const limit = Math.min(10, frame.result_count?.value || 5);
    const version = randomUUID();
    const inRange = p => {
      if (!center) return true;
      const distance = distanceValue(p.distance);
      if (distance === null) return maxDistance === null;
      return distance <= radius && distanceLimits.every(c => c.op === 'lt' ? distance < c.value * (c.unit === 'km' ? 1000 : 1) : distance <= c.value * (c.unit === 'km' ? 1000 : 1));
    };
    const candidates = new Map();
    const unverifiedMap = new Map();
    const pageSize = filters.length ? 25 : limit;
    for (let page = 1; page <= (filters.length ? 3 : 1); page++) {
      const searchParams = {
        ...(queryKeywords ? {keywords:queryKeywords} : {}),
        ...(amapTypes ? {types:amapTypes} : {}),
        show_fields:'business,children',
        page_size:String(pageSize),
        page_num:String(page),
        ...(center ? {location:center.location, radius:String(radius), sortrule} : {})
      };
      const result = await query(center ? 'around' : 'text', searchParams);
      if (result.error) return empty(result.error);
      for (const poi of result.pois) {
        if (!poi.id || !poi.name || !inRange(poi)) continue;
        if (!filters.length) { candidates.set(poi.id, poi); continue; }
        let failed = false;
        const unknownReasons = [];
        for (const f of filters) {
          const verdict = f.eval(poi);
          if (verdict === 'fail') { failed = true; break; }
          if (verdict === 'unknown') unknownReasons.push(f.label);
        }
        if (failed) continue;
        if (unknownReasons.length) {
          unverifiedMap.set(poi.id, {poi, reasons: unknownReasons});
        } else {
          candidates.set(poi.id, poi);
        }
      }
      if (candidates.size >= limit || result.pois.length < pageSize) break;
    }
    const hasExplicitOpenConstraint = (frame.constraints || []).some(c => c.field === 'open_now' || c.field === 'open');
    const formatPoi = (p, i, extra = {}) => ({
      candidate_id:p.id, list_version:version, ordinal:i+1, name:p.name,
      address:[p.cityname,p.adname,p.address].filter(s=>typeof s==='string').join(''),
      category:typeof p.type==='string' ? p.type.split(';').pop() : '',
      rating:typeof p.business?.rating==='string' ? p.business.rating : '',
      hours:p.business?.opentime_today,
      open_now:isOpenAt(p.business?.opentime_today, nowMinutes),
      cost:p.business?.cost,
      phone:p.business?.tel,
      parking:p.business?.parking_type,
      facilities:(Array.isArray(p.children) ? p.children : []).filter(c=>typeof c.name==='string' && /停车|卫生间|洗手间|充电|无障碍/.test(c.name+' '+(c.subtype||''))).map(c=>c.name).slice(0,8),
      distance:distanceValue(p.distance),
      ...extra
    });
    let orderedCandidates = [...candidates.values()];
    let closedFallback = false;
    if (!hasExplicitOpenConstraint && orderedCandidates.length) {
      const openList = [];
      const unknownList = [];
      const closedList = [];
      for (const poi of orderedCandidates) {
        const state = isOpenAt(poi.business?.opentime_today, nowMinutes);
        if (state === true) openList.push(poi);
        else if (state === null) unknownList.push(poi);
        else closedList.push(poi);
      }
      if (openList.length || unknownList.length) {
        orderedCandidates = [...openList, ...unknownList];
      } else {
        orderedCandidates = closedList;
        closedFallback = true;
      }
    }
    const places = orderedCandidates.slice(0,limit).map((p,i) => formatPoi(p, i));
    const unverified = [...unverifiedMap.values()].slice(0,limit).map((entry,i) => formatPoi(entry.poi, i, {unverified_reasons: entry.reasons}));
    const rangeLabel = radius >= 1000 ? radius / 1000 + ' 公里' : radius + ' 米';
    const area = center ? city + ' · ' + center.name + '周边 ' + rangeLabel : city;
    const sortLabel = sortrule === 'distance' ? ' · 高德距离排序' : ' · 高德综合排序';
    const remainingPrefs = (frame.preferences || []).filter(p => !(sortrule === 'distance' && p.field === 'distance'));
    const anchorNote = anchorCandidates.length > 1 ? '；发现 ' + anchorCandidates.length + ' 个同名/相近地标，当前默认第一个' : '';
    const categoryNote = !amapTypes ? '；该品类暂无高德 types 映射，已降级为关键词检索' : '';
    const unverifiedNote = unverified.length ? '；另有 ' + unverified.length + ' 家待确认（' + [...new Set(unverified.flatMap(u => u.unverified_reasons))].join('、') + '）' : '';
    const closedNote = closedFallback ? '；当前暂无营业中地点，已降级展示已打烊地点' : '';
    const fallbackNote = fallbacks.length ? '；' + [...new Set(fallbacks.map(f => f.message))].join('；') : '';
    return {places, unverified, trace, category_mode: categoryMode, ...(fallbacks.length ? {fallbacks} : {}), ...(closedFallback ? {closed_fallback: true} : {}), ...(anchorCandidates.length > 1 ? {anchor_candidates: anchorCandidates} : {}), message:area + (places.length ? sortLabel : (filters.length ? ' · 本次候选中没有可确认符合条件的地点' : ' · 未找到匹配地点')) + closedNote + unverifiedNote + anchorNote + categoryNote + fallbackNote + (requiresMichelinEvidence ? '；无米其林身份数据，仅按人均价格核验' : '') + (places.length && (remainingConstraints.length || remainingPrefs.length) ? '；附加条件尚未核验' : '')};
  } catch { return empty('暂时无法连接高德，请稍后重试。'); }
}
