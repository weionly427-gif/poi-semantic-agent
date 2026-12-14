// 语义对象按期望字段比较；所有数组递归做等长、一对一匹配，value 数组保留顺序。
export function same(actual, expected, path = '') {
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual) || actual.length !== expected.length) return false;
    if (path.split('.').at(-1) === 'value')
      return expected.every((e, i) => same(actual[i], e, path + '.' + i));
    const remaining = [...actual];
    return expected.every(e => {
      const index = remaining.findIndex(a => same(a, e, path + '[]'));
      if (index < 0) return false;
      remaining.splice(index, 1);
      return true;
    });
  }
  // Extra targeting fields can silently change a map query. Raw wording is retained.
  if (path === 'scope' || path === 'target' || path === 'target.any_of[]') {
    const keys = path === 'scope' ? ['city','name'] : ['brand','name','category'];
    if (keys.some(key => actual?.[key] !== undefined && expected?.[key] === undefined)) return false;
  }
  if (expected && typeof expected === 'object')
    return Boolean(actual && typeof actual === 'object' && !Array.isArray(actual) &&
      Object.entries(expected).every(([k, v]) => same(actual[k], v, path ? path + '.' + k : k)));
  // raw 允许模型保留比断言更完整的原话。
  if (path.endsWith('.raw') && typeof actual === 'string' && typeof expected === 'string') return actual.includes(expected);
  return Object.is(actual, expected);
}

function hasCondition(list, predicate) {
  return Array.isArray(list) && list.some(c => predicate(c) || hasCondition(c?.any_of, predicate) || hasCondition(c?.all_of, predicate));
}

const semanticFields = ['target', 'scope', 'constraints', 'preferences', 'missing', 'ambiguity'];

export function fieldMatches(actual, expected, field) {
  if (field in expected) return same(actual?.[field], expected[field], field);
  // 没有期望就不得凭空添加；空数组与省略等价。
  const value = actual?.[field];
  return value === undefined || (['constraints', 'preferences', 'missing'].includes(field) && Array.isArray(value) && value.length === 0);
}

export function judge(actual, c, { raw = false } = {}) {
  if (!actual || typeof actual !== 'object' || Array.isArray(actual)) return ['输出不是 JSON 对象'];
  const failures = [];
  for (const field of new Set([...Object.keys(c.expect), ...semanticFields])) {
    if (raw && field === 'ready') continue; // ready 仅为后处理字段，不对原始输出提出此要求。
    if (!fieldMatches(actual, c.expect, field))
      failures.push(`${field} 期望 ${JSON.stringify(c.expect[field]) ?? '省略'}；实际 ${JSON.stringify(actual[field]) ?? '省略'}`);
  }
  if (raw && 'ready' in actual) failures.push('原始输出不得包含程序字段 ready');
  if (c.expect.intent === 'clarify' && !(typeof actual.follow_up === 'string' && actual.follow_up.trim()))
    failures.push('clarify 必须给出具体 follow_up');
  if (c.expect.intent === 'search' && 'follow_up' in actual) failures.push('search 不应有 follow_up');
  if (c.intentOneOf && !c.intentOneOf.includes(actual.intent)) failures.push(`intent 应为 ${c.intentOneOf.join('/')}`);
  if (c.forbidScope && 'scope' in actual) failures.push('不应有 scope');
  for (const [property, label] of [['forbidConstraints', '硬条件'], ['forbidPreferences', '偏好']]) {
    const list = property === 'forbidConstraints' ? actual.constraints : actual.preferences;
    if (c[property] === true && list?.length) failures.push(`不应有${label}`);
    for (const field of Array.isArray(c[property]) ? c[property] : [])
      if (hasCondition(list, item => item?.field === field)) failures.push(`不应有${label} ${field}`);
  }
  for (const item of c.forbidConstraintValues || [])
    if (hasCondition(actual.constraints, c => c?.field === item.field && c.value === item.value)) failures.push(`不应有硬条件 ${item.field}=${item.value}`);
  if (c.forbidTargetCategory && actual.target?.category === c.forbidTargetCategory) failures.push(`不应有目标类别 ${c.forbidTargetCategory}`);
  return failures;
}
