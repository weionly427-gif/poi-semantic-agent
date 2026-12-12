# POI 语义 Agent · MVP v0.6

输入完整中文地点需求，由硅基流动中转的 DeepSeek 模型生成结构化语义 JSON，再调用高德 Web 服务查询地点。Node.js 22+，无第三方运行依赖。

当前为**单轮演示**：每轮独立，不继承上一轮；支持 search / clarify。澄清后需重新输入完整需求。“第二家”、导航、沿途搜索和多轮修改尚未接入本版。旧版实现可通过 Git 历史查看；历史实践日志描述当时版本，不作为本版规格。

## 本地运行

复制 `.env.example` 为 `.env`，在本机填写 `SILICONFLOW_API_KEY`、`AMAP_WEB_KEY`。

```sh
node --env-file=.env web.mjs
# 浏览器打开 http://127.0.0.1:8789
node --env-file=.env cli.mjs "静安寺500米内找咖啡店"
npm test
```

默认模型 `deepseek-ai/DeepSeek-V4.1-Flash`（硅基流动中转），请求关闭思考模式、启用 JSON 输出。密钥仅保存在本机或后端环境变量，不放入前端、Git 或测评报告。

## 部署

### Render 同站演示

仓库根目录为服务目录，启动命令 `npm start`，配置 Node.js 22+。设置后端环境变量 `SILICONFLOW_API_KEY`、`AMAP_WEB_KEY`，可选 `LLM_MODEL`（默认 `deepseek-ai/DeepSeek-V4.1-Flash`）。服务读取 Render 的 PORT，并监听 0.0.0.0。健康检查路径 `/health`。Render 同时提供网页和接口，前端 `POI_API_BASE` 留空走同站，无需修改前端配置。

### GitHub Pages 前端 + Render 后端

1. 先部署上述 Render 后端，取得真实 HTTPS 服务地址。
2. 修改 `frontend/config.js` 中的 `window.POI_API_BASE` 为该地址；根目录 `config.js` 同步使用同一个值。
3. 在 Render 设置 `ALLOWED_ORIGINS=https://weionly427-gif.github.io`，多个来源用逗号分隔。后端只为同源和配置的来源返回 CORS 头，支持 JSON POST 预检。
4. GitHub Pages 使用 main 分支根目录发布，根目录 `index.html`、`config.js` 为静态发布文件；页面与 `frontend/` 内容保持同步。也可使用其他静态发布流程，但需一并发布这两个文件。

尚未填入 Render 地址时，Pages 页面会提示后端尚未配置。上传代码不等于已经启用 Pages 或部署 Render。CORS 只约束浏览器跨域访问，不是 API 身份认证。

## 当前实现与边界

| 路径 | 用途 |
|---|---|
| `web.mjs`、`cli.mjs` | 网页服务与命令行入口 |
| `src/agent.mjs` | 导出下方同一份 MVP Agent，避免网页和评测分叉 |
| [doubao/src/agent.doubao.mjs](doubao/src/agent.doubao.mjs) | 实际解析、校验、重试实现 |
| [doubao/rules/](doubao/rules/) | 权威规格、单轮对话规则和类别字典 |
| `src/home-search.mjs` | 高德查询；读取新版 landmark/district/city 的 name |
| `frontend/` | 网页与公开 API 地址配置 |
| [doubao/benchmark/](doubao/benchmark/) | 100 条语义用例、严格评分器、回归测试与模型配置 |
| `tests/unit/` | 解析回归、检索边界和模拟外部服务的 HTTP 集成测试 |
| `docs/logs/`、`tests/codex/`、`tests/doubao/` | 旧版实践与历史评测，部分脚本不适用于当前 schema |

`rules/kinds.json` 供检索展示使用，与 `doubao/rules/kinds.doubao.json` 同步。根目录 Agent、检索文件仅转发到 src；根目录规格文档仅提供当前文档链接。

检索支持单一目标、显式城市/地标、顶层距离 lte/lt 上限，以及已有的人均价格比较过滤。默认周边半径 3 公里是检索策略，不是模型推断的用户条件。商圈/区县按查询到的中心周边搜索，未核验行政边界。多目标 any_of 尚不执行检索；评分、评价数、营业状态、停车、其他硬条件、组合条件及软偏好尚未完整核验，页面摘要会注明附加条件尚未核验。解析成功不表示检索结果满足全部条件。

## 模型实测

[2026-12-11 测评报告](doubao/benchmark/reports/20261211-225926/evaluation-summary.md)：5 个模型各 100 条，共 500 条模型×用例结果。GLM 5.3 Flash 按用户确认单独开启思考，其余 4 个关闭。该结果验证语义解析，不代表高德检索或部署链路通过率。

重新调用真实模型前，先按 [评测说明](doubao/benchmark/benchmark-mvp.doubao.md) 执行模型发现。真实评测会消耗 API 额度；`npm test` 使用模拟响应，不调用真实外部服务。
