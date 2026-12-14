# 觅点 · POI 语义 Agent v0.7.0

[打开 GitHub Pages 演示](https://weionly427-gif.github.io/poi-semantic-agent/) · [本版说明](RELEASE-v0.7.0.md)

用一句中文查找地点。支持按条件核验、偏好排序、多类别检索和有限追问。Node.js 22+，无第三方运行依赖。

## 直接体验

GitHub Pages 默认使用本地规则和上海静安寺周边的 22 个虚构地点。示意图只显示相对分布，距离为样例字段。浏览器演示不调用在线模型或高德，不适合导航。可输入咖啡、餐厅、茶饮、停车、住宿、便利店、充电和加油需求。规则解析仅覆盖常见表达，请对照条件标签和解析详情核实。

- 先搜索“1公里内找咖啡馆”，然后说“再近一点”“改成500米内”“第二家”。
- 搜索“500米内评分至少4.8分、人均50元以下的餐厅”，比较去掉单个限制后能匹配几家。点击建议才会改变查询。
- 搜索“咖啡馆或便利店”，切换排序，点地点查看详情。收藏仅保存在当前浏览器内。

## 运行本地服务

```sh
npm test
npm start
# 打开 http://127.0.0.1:8789
```

无密钥时网页默认进入示例模式。在线模式需复制 `.env.example` 为 `.env`，填写 `SILICONFLOW_API_KEY`、`AMAP_WEB_KEY` 后执行以下命令。

```sh
node --env-file=.env web.mjs
node --env-file=.env cli.mjs "静安寺500米内找咖啡店"
```

默认模型 `deepseek-ai/DeepSeek-V4.1-Flash`，可用 `LLM_MODEL` 覆盖。在线模式把搜索文本发给硅基流动，使用高德 Web 服务检索。真实调用会消耗额度。CLI 和解析接口仍按单轮处理，有限追问由网页对上次查询或当前列表进行操作。完整新查询替换原任务。暂不支持路线规划、通用对话记忆和导航。

## 部署与数据边界

- Pages 使用 `gh-pages` 分支根目录，将 `frontend/` 内的静态文件直接复制至发布根目录，保留空的 `.nojekyll`。更新 main 后须同步静态发布分支。
- Render 等 Node 服务设置上述密钥，启动命令 `npm start`，读取 `PORT`，健康检查为 `/health`。服务端通过 `/config.js` 自动切换模式。
- 如需 Pages 对接自有在线服务，在后端设置 `ALLOWED_ORIGINS=https://weionly427-gif.github.io`，在发布的 `config.js` 中仅设置 `window.POI_API_BASE` 为后端 HTTPS 地址。密钥只能位于后端。CORS 与进程内限流不能替代账号认证、网关限流和配额控制。代理后可能共享同一限额。
- 高德检索默认周边 3 公里，单次最多 4 种目标，每种最多 3 页，每页 25 个候选。商圈按中心附近检索，未核验行政边界。显式距离上限最多 50 公里。放宽建议数量基于已召回的候选，重查结果可能不同。
- 有证据满足全部硬条件才进入推荐。缺失信息单列，明确不符合则排除。评分、价格和距离支持数值比较及区间，组合条件使用三值逻辑。营业时间按北京时间估算，无法可靠解析时保留未知。停车仅接受明确字段，评价数等缺失信息不会推断。安静、人少等主观偏好只做提示。
- 排序仅作用于本次召回的候选。单一数值偏好直接排序，多偏好按距离、价格、评分和原顺序以 4、3、2、1 加权。UI 手动排序只调整当前列表。

## 代码与验证

| 路径 | 作用 |
|---|---|
| [frontend/engine.mjs](frontend/engine.mjs) | 浏览器和后端共用的条件核验、排序及放宽建议 |
| [frontend/demo.mjs](frontend/demo.mjs) | 示例数据、本地解析和短指令 |
| [frontend/app.mjs](frontend/app.mjs) | 手机和桌面界面、详情、收藏与调试 |
| [src/home-search.mjs](src/home-search.mjs) | 地标检索、候选合并与高德字段转换 |
| [doubao/src/agent.doubao.mjs](doubao/src/agent.doubao.mjs) | 在线模型请求、字段校验与输出重试 |
| [tests/unit/](tests/unit/) | 使用模拟外部服务的离线回归测试 |
| [doubao/benchmark/](doubao/benchmark/) | 语义用例、评分器与历史评测 |

[2026-12-11 测评](doubao/benchmark/reports/20261211-225926/evaluation-summary.md) 来自 v0.6 的语义解析快照。本版更新了提示词和评分器，未重新跑付费模型评测。历史日志与旧版脚本可供参考。
