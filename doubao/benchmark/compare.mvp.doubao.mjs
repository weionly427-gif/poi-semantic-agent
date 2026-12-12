import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse, validate } from '../src/agent.doubao.mjs';
import { cases, contexts } from './cases.mvp.doubao.mjs';
import { judge, fieldMatches } from './judge.mvp.doubao.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const selectedModels = JSON.parse(readFileSync(new URL('./models.doubao.json', import.meta.url), 'utf8'));
const args = process.argv.slice(2);
const arg = name => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const key = process.env.DEEPSEEK_API_KEY || process.env.LLM_API_KEY || process.env.SILICONFLOW_API_KEY;
const percentile = (values, p) => values.length ? values.slice().sort((a, b) => a - b)[Math.ceil(values.length * p) - 1] : null;
const percent = (count, total) => total ? Number((100 * count / total).toFixed(1)) : null;
const family = id => /qwen/i.test(id) ? 'Qwen' : /deepseek/i.test(id) ? 'DeepSeek' : /glm|zai-org|thudm/i.test(id) ? 'GLM' : '其他';
const size = id => {
  const match = id.match(/(?:^|[-_/])(\d+(?:\.\d+)?)B(?:[-_/]|$)/i);
  const active = id.match(/(?:^|[-_/])A(\d+(?:\.\d+)?)(?:B)?(?:[-_/]|$)/i);
  return { totalB: match ? Number(match[1]) : null, activeB: active ? Number(active[1]) : null };
};

function validateCases() {
  if (new Set(cases.map(c => c.id)).size !== cases.length) throw Error('Duplicate case IDs');
  for (const c of cases) {
    if (!c.text || !c.group || !c.expect || Object.keys(c.expect).length === 0) throw Error(`Incomplete case ${c.id}`);
    if (c.previous && !contexts[c.previous]) throw Error(`Missing previous fixture ${c.id}`);
    if (c.candidates && !contexts[c.candidates]) throw Error(`Missing candidate fixture ${c.id}`);
    if (!('intent' in c.expect) && !c.intentOneOf) throw Error(`Missing intent expectation ${c.id}`);
    if (c.previous) validate(contexts[c.previous]);
    validate(c.expect);
    if (!c.expect.dialogue) throw Error(`Missing dialogue expectation ${c.id}`);
    if (c.expect.intent === 'search' && !c.expect.target) throw Error(`Missing target expectation ${c.id}`);
    if (c.expect.target?.brand === '星巴克' && c.expect.target.category !== 'coffee_shop') throw Error(`Missing brand category ${c.id}`);
    if (c.forbidScope && c.expect.scope) throw Error(`Contradictory scope assertion ${c.id}`);
  }
}
function writeDoc() {
  const lines = [
    '# 车机 POI 语义 Benchmark：MVP v0.6（仅本地）', '',
    '> 依据 `doubao/rules/spec.doubao.md` 当前规则编写。只评估模型解析的语义 JSON，不调用高德、不执行地点搜索。原 100 题 `cases.mjs` 保留为旧版评测证据。', '',
    '## 测试边界', '',
    '- MVP 仅评估单轮 POI 推荐：`search` / `clarify`；范围 `nearby` / `landmark` / `district` / `city`；不做继承、回填、候选绑定、路线规划、域外识别或多目的地。',
    '- 对象按声明字段比较；target/scope/constraints/preferences/missing/ambiguity 未声明时不得凭空添加（空条件数组与省略等价）。条件、偏好及 any_of/all_of 等数组递归等长、一对一匹配，range 数组保留顺序。',
    '- 首次原始模型输出与最终后处理结果分别判分；总通过必须两者均通过。原始输出必须独立给出正确 intent/dialogue/澄清信息，不能靠程序回填；ready 只检查最终结果。',
    '- 未明确位置时省略 scope；单独距离条件由检索层以车辆位置为参照，也不生成 nearby。forbidScope / forbidPreferences 是额外负例检查。',
    '- 每条用例独立运行；不读取车机位置或路线，不调用 `homeSearch()`、高德地图接口。', '',
    '## 待测模型', '',
    '| 批次 | 名称 | 硅基流动 API 模型 ID | 截图所示参数 |',
    '|---|---|---|---|',
    ...selectedModels.map(m => `| ${m.batch} | ${m.name} | \`${m.id}\` | ${m.parameters} |`),
    '',
    '## 用例', '',
    '| ID | 组别 | 用户输入 | 必须满足的语义片段 | 上下文／负例检查 |',
    '|---|---|---|---|---|'
  ];
  const cell = value => String(value).replaceAll('|', '\\|').replaceAll('\n', ' ');
  for (const c of cases) {
    const meta = {};
    for (const k of ['previous', 'candidates', 'intentOneOf', 'forbidScope', 'forbidConstraints', 'forbidPreferences', 'forbidConstraintValues', 'forbidTargetCategory']) if (c[k]) meta[k] = c[k];
    lines.push(`| ${c.id} | ${cell(c.group)} | ${cell(c.text)} | \`${cell(JSON.stringify(c.expect))}\` | ${Object.keys(meta).length ? `\`${cell(JSON.stringify(meta))}\`` : '—'} |`);
  }
  const showcaseTexts = ['中山公园附近的加油站', '南京西路附近的网红餐厅', '哈尔滨美食推荐', '上海必打卡美食榜', '南京的景点推荐'];
  lines.push('', '## 5 条对照用例期望 JSON', '');
  for (const text of showcaseTexts) {
    const c = cases.find(x => x.text === text);
    if (!c) continue;
    const frame = { intent: c.expect.intent || 'search', dialogue: { relation: 'new_task', rule_id: 'T40' }, ...c.expect };
    lines.push(`### ${text}`, '', '```json', JSON.stringify(frame, null, 2), '```', '');
  }
  lines.push('', '## 运行', '',
    '在仓库根目录执行：', '',
    '```sh',
    '# 先在进程环境中配置 LLM_API_KEY 或 SILICONFLOW_API_KEY；不写入仓库',
    'node doubao/benchmark/compare.mvp.doubao.mjs --validate',
    'NODE_USE_ENV_PROXY=1 node doubao/benchmark/compare.mvp.doubao.mjs --discover',
    '# chosen 全部 listed=true 后先小批测试，再全量测试',
    'NODE_USE_ENV_PROXY=1 node doubao/benchmark/compare.mvp.doubao.mjs --limit 5',
    'NODE_USE_ENV_PROXY=1 node doubao/benchmark/compare.mvp.doubao.mjs',
    '```', '');
  const path = here + 'benchmark-mvp.doubao.md';
  writeFileSync(path, lines.join('\n'), 'utf8');
  return path;
}
function summary(results) {
  const byModel = {};
  const caseById = new Map(cases.map(c => [c.id, c]));
  for (const model of new Set(results.map(r => r.model))) {
    const rows = results.filter(r => r.model === model);
    const valid = rows.filter(r => r.actual);
    const times = rows.filter(r => r.llmCalls > 0).map(r => r.ms);
    const passed = rows.filter(r => r.pass).length;
    const parseErrors = rows.filter(r => r.error).length;
    const invalidOutput = rows.filter(r => r.error?.includes('模型输出无效')).length;
    const apiErrors = rows.filter(r => r.error && (/fetch failed|硅基流动请求失败|timeout|terminated|abort/i.test(r.error))).length;
    const called = rows.filter(r => r.llmCalls > 0);
    const groups = {};
    for (const group of new Set(rows.map(r => r.group))) {
      const subset = rows.filter(r => r.group === group);
      const groupPassed = subset.filter(r => r.pass).length;
      groups[group] = { passed: groupPassed, total: subset.length, accuracyPct: percent(groupPassed, subset.length) };
    }
    const fields = {};
    for (const field of ['target', 'scope', 'constraints', 'preferences', 'dialogue', 'missing']) {
      const subset = rows;
      const fieldPassed = subset.filter(r => r.actual && fieldMatches(r.actual, caseById.get(r.id).expect, field)).length;
      fields[field] = { correct: fieldPassed, total: subset.length, accuracyPct: percent(fieldPassed, subset.length) };
    }
    const intentPassed = rows.filter(r => r.intentCorrect).length;
    const retryCount = called.filter(r => r.llmCalls - (r.throttleEvents || 0) > 1).length;
    byModel[model] = { family: family(model), batch: selectedModels.find(m => m.id === model)?.batch || '自定义', size: size(model),
      total: rows.length, passed, accuracyPct: percent(passed, rows.length), failureCount: rows.length - passed,
      failureRatePct: percent(rows.length - passed, rows.length), intentCorrect: intentPassed, intentAccuracyPct: percent(intentPassed, rows.length),
      rawFirstJson: rows.filter(r => r.rawFirst).length, rawFirstJsonRatePct: percent(rows.filter(r => r.rawFirst).length, rows.length),
      rawFirstPassed: rows.filter(r => r.rawPass).length, rawFirstAccuracyPct: percent(rows.filter(r => r.rawPass).length, rows.length),
      finalPassed: rows.filter(r => r.finalPass).length, finalAccuracyPct: percent(rows.filter(r => r.finalPass).length, rows.length),
      finalValidFrames: valid.length, finalValidFrameRatePct: percent(valid.length, rows.length), parseErrors, invalidOutput, apiErrors,
      semanticFailures: valid.filter(r => !r.pass).length,
      meanMs: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
      p50Ms: percentile(times, .5), p95Ms: percentile(times, .95), maxMs: times.length ? Math.max(...times) : null,
      over5sRatePct: percent(times.filter(ms => ms > 5000).length, times.length),
      over10sRatePct: percent(times.filter(ms => ms > 10000).length, times.length),
      llmCalls: rows.reduce((n, r) => n + r.llmCalls, 0), retriedCases: retryCount, retryRatePct: percent(retryCount, called.length),
      rateLimitedAttempts: rows.reduce((n, r) => n + (r.throttleEvents || 0), 0),
      throttleWaitMs: rows.reduce((n, r) => n + (r.throttleWaitMs || 0), 0),
      promptTokens: rows.reduce((n, r) => n + (r.usage?.prompt_tokens || 0), 0),
      completionTokens: rows.reduce((n, r) => n + (r.usage?.completion_tokens || 0), 0),
      usageReportedCases: rows.filter(r => r.usage).length, groups, fields };
  }
  return byModel;
}
function writeReport(results, path) {
  const data = { updatedAt: new Date().toISOString(), phase: 'semantic_parse_only_mvp', spec: 'doubao/rules/spec.doubao.md',
    plannedCasesPerModel: cases.length, models: summary(results), results };
  writeFileSync(path, JSON.stringify(data, null, 2), 'utf8');
  const lines = ['# 语义 JSON 模型对比结果（MVP v0.6）', '', `更新时间：${data.updatedAt}`, '',
    '未调用高德或地点搜索。总通过要求首次原始模型输出与最终结果均通过；字段正确率统计最终结果，包含不得凭空出现的检查。最终帧有效率不等同于原始 JSON 有效率。', '',
    '| 批次 | 模型 ID | 通过 | 正确率 | 失败率 | 意图正确率 | 最终帧有效率 | P50 | P95 | 平均 | >5秒 | >10秒 | 解析异常 | 重试率 |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|'];
  for (const [model, s] of Object.entries(data.models)) lines.push(`| ${s.batch} | ${model} | ${s.passed}/${s.total} | ${s.accuracyPct}% | ${s.failureRatePct}% | ${s.intentAccuracyPct}% | ${s.finalValidFrameRatePct}% | ${s.p50Ms ?? '—'} ms | ${s.p95Ms ?? '—'} ms | ${s.meanMs ?? '—'} ms | ${s.over5sRatePct ?? '—'}% | ${s.over10sRatePct ?? '—'}% | ${s.parseErrors} | ${s.retryRatePct ?? '—'}% |`);
  lines.push('', '## 原始输出与后处理', '', '| 模型 | 首次 JSON 对象率 | 首次语义通过率 | 最终语义通过率 |', '|---|---:|---:|---:|');
  for (const [model, s] of Object.entries(data.models)) lines.push(`| ${model} | ${s.rawFirstJsonRatePct}% | ${s.rawFirstAccuracyPct}% | ${s.finalAccuracyPct}% |`);
  lines.push('', '## 失败拆分与 token', '', '| 模型 | 语义断言失败 | 无效模型输出 | API/网络错误 | 限流重试 | 限流等待秒 | 调用次数 | 输入 token | 输出 token | 有 usage 的题数 |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const [model, s] of Object.entries(data.models)) lines.push(`| ${model} | ${s.semanticFailures} | ${s.invalidOutput} | ${s.apiErrors} | ${s.rateLimitedAttempts} | ${Math.round(s.throttleWaitMs / 1000)} | ${s.llmCalls} | ${s.promptTokens} | ${s.completionTokens} | ${s.usageReportedCases}/${s.total} |`);
  lines.push('', '## 字段正确率', '', '| 模型 | 字段 | 命中 | 正确率 |', '|---|---|---:|---:|');
  for (const [model, s] of Object.entries(data.models)) for (const [field, v] of Object.entries(s.fields)) if (v.total) lines.push(`| ${model} | ${field} | ${v.correct}/${v.total} | ${v.accuracyPct}% |`);
  lines.push('', '## 分组通过情况', '', '| 模型 | 组别 | 通过 | 正确率 |', '|---|---|---:|---:|');
  for (const [model, s] of Object.entries(data.models)) for (const [group, g] of Object.entries(s.groups)) lines.push(`| ${model} | ${group} | ${g.passed}/${g.total} | ${g.accuracyPct}% |`);
  lines.push('', '## 失败用例', '');
  for (const r of results.filter(r => !r.pass)) lines.push(`- ${r.model} · ${r.id} · ${r.text}：${r.failures.join('；') || r.error}`);
  writeFileSync(path.replace(/\.json$/, '.md'), lines.join('\n') + '\n', 'utf8');
}

validateCases();
if (args.includes('--validate') || args.includes('--write-doc')) {
  const path = writeDoc();
  console.log(`Validated ${cases.length} cases; wrote ${path}`);
  process.exit(0);
}
if (args.includes('--discover')) {
  if (!key) throw Error('查询硅基流动模型列表需要本机 LLM_API_KEY 或 SILICONFLOW_API_KEY');
  const response = await fetch('https://api.siliconflow.cn/v1/models', { headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw Error(`查询硅基流动模型列表失败 HTTP ${response.status}`);
  const body = await response.json();
  const items = Array.isArray(body.data) ? body.data : Array.isArray(body.models) ? body.models : [];
  if (!items.length) throw Error('模型列表为空或返回结构不符合预期，请检查硅基流动 API 文档');
  const selected = items.map(item => typeof item === 'string' ? item : item.id).filter(id => typeof id === 'string' &&
    ['Qwen', 'GLM', 'DeepSeek'].includes(family(id)) && !/embedding|rerank|vision|audio|tts|asr/i.test(id));
  const available = selected.map(id => ({ family: family(id), id, ...size(id) }));
  const requested = (arg('--models') || selectedModels.map(m => m.id).join(',')).split(',').map(s => s.trim()).filter(Boolean);
  const chosen = requested.map(id => ({ name: selectedModels.find(m => m.id === id)?.name || id, id, listed: available.some(item => item.id === id) }));
  console.log(JSON.stringify({ chosen, available }, null, 2));
  process.exit(chosen.every(m => m.listed) ? 0 : 1);
}
const models = (arg('--models') || selectedModels.map(m => m.id).join(',')).split(',').map(s => s.trim()).filter(Boolean);
if (!key) throw Error('请在本机配置 DEEPSEEK_API_KEY 或 LLM_API_KEY；未发起模型请求');
const ids = arg('--ids')?.split(',').map(s => s.trim());
const limit = Number(arg('--limit') || cases.length);
const delayMs = Number(arg('--delay-ms') ?? 1000);
if (!Number.isInteger(limit) || limit < 1 || limit > cases.length || !Number.isFinite(delayMs) || delayMs < 0) throw Error('无效的 --limit 或 --delay-ms');
const selected = cases.filter(c => !ids || ids.includes(c.id)).slice(0, limit);
if (!selected.length) throw Error('没有匹配的用例 ID');
const resume = arg('--resume');
const path = resume || here + `semantic-report-mvp-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
const results = resume ? JSON.parse(readFileSync(resume, 'utf8')).results.filter(r => r.httpStatus !== 429) : [];
if (!Array.isArray(results) || results.some(r => !models.includes(r.model) || !selected.some(c => c.id === r.id)))
  throw Error('续跑报告与当前模型或题目不匹配');
if (resume && results.some(r => !Array.isArray(r.rawFailures) || !Array.isArray(r.finalFailures))) throw Error('旧报告缺少原始输出断言，不能续跑；请重新评测');
if (resume) writeReport(results, path);
const completed = new Set(results.map(r => r.model + '\0' + r.id));
for (const model of models) {
  process.env.LLM_MODEL = model;
  for (const c of selected) {
    if (completed.has(model + '\0' + c.id)) continue;
    let actual = null, error = null, usage = null, httpStatus = null, rateLimitDetail = null, llmCalls = 0, throttleEvents = 0, throttleWaitMs = 0;
    const rawAnswers = [];
    const start = performance.now();
    try {
      const fetcher = async (url, options) => {
        let response;
        for (let attempt = 0; attempt < 5; attempt++) {
          llmCalls++;
          response = await fetch(url, { ...options, signal: AbortSignal.timeout(30000) });
          if (response.status !== 429 || attempt === 4) break;
          throttleEvents++;
          const waitMs = 60000;
          throttleWaitMs += waitMs;
          await sleep(waitMs);
        }
        httpStatus = response.status;
        if (response.status === 429) rateLimitDetail = (await response.clone().text()).slice(0, 500);
        if (response.ok) {
          const body = await response.clone().json();
          if (typeof body.choices?.[0]?.message?.content === 'string') rawAnswers.push(body.choices[0].message.content);
          if (body.usage) {
            usage ||= { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };
            for (const field of ['prompt_tokens', 'completion_tokens', 'total_tokens']) usage[field] += Number(body.usage[field]) || 0;
          }
        }
        return response;
      };
      actual = await parse(c.text, { previous: null, candidates: [], fetcher, key });
    } catch (e) { error = e.message; }
    const wallMs = Math.round(performance.now() - start);
    const ms = wallMs - throttleWaitMs;
    const finalFailures = error ? [`解析异常：${error}`] : judge(actual, c);
    let rawFirst = null;
    const rawFailures = [];
    try {
      const value = JSON.parse(rawAnswers[0]);
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('首次输出不是 JSON 对象');
      rawFirst = value;
      try { validate(rawFirst); } catch (e) { rawFailures.push(e.message); }
      rawFailures.push(...judge(rawFirst, c, { raw: true }));
    } catch (e) { rawFailures.push('首次输出无效：' + e.message); }
    const failures = [...rawFailures.map(x => '原始输出：' + x), ...finalFailures.map(x => '最终结果：' + x)];
    const intentCorrect = Boolean(actual && (c.expect.intent ? actual.intent === c.expect.intent : c.intentOneOf.includes(actual.intent)));
    if (httpStatus === 429) throw Error(`硅基流动 HTTP 429 限流；未把 ${model} [${c.id}] 计入评测。详情：${rateLimitDetail}。已完成结果：${path}`);
    const record = { model, id: c.id, group: c.group, text: c.text, pass: failures.length === 0, intentCorrect,
      failures, rawFirst, rawFailures, rawPass: rawFailures.length === 0, finalFailures, finalPass: finalFailures.length === 0, ms, wallMs, throttleEvents, throttleWaitMs, llmCalls, httpStatus, usage, actual, rawAnswers, error };
    results.push(record);
    writeReport(results, path);
    console.log(`${record.pass ? 'PASS' : 'FAIL'} ${model} [${c.id}] ${c.text} (${ms} ms)${failures.length ? ' — ' + failures.join('；') : ''}`);
    if (error && (/fetch failed|HTTP (?:400|401|403|404|407)/.test(error) || httpStatus === 401 || httpStatus === 403 || httpStatus === 407)) {
      throw Error(`网络或鉴权失败，已停止剩余评测；当前报告：${path}`);
    }
    if (delayMs) await sleep(delayMs);
  }
}
console.log(JSON.stringify(summary(results), null, 2));
console.log(`结果：${path}`);
