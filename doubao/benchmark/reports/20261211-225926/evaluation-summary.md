# 硅基流动车机 POI 模型实测

小批五模型各 5 条，均 5/5；全量五模型各 100 条，复用小批结果，总计 500 条独立模型×用例结果。

GLM 5.3 Flash 按用户确认开启思考单独标注；其他四个模型请求 enable_thinking=false，审计返回未出现推理内容或正数推理 token。

| 模型 | 思考 | 小批 | 严格通过 | 首次语义通过 | 最终语义通过 | 请求错误 | 语义/输出失败 | P50 | P95 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Qwen 3.5 9B | 关闭 | 5/5 | 89/100 | 89/100 | 90/100 | 0 | 11 | 3.38s | 7.05s |
| GLM 5.3 Flash | 开启 | 5/5 | 98/100 | 98/100 | 98/100 | 0 | 2 | 4.68s | 14.96s |
| DeepSeek V4.1 Flash | 关闭 | 5/5 | 97/100 | 97/100 | 97/100 | 1 | 2 | 1.04s | 1.64s |
| Qwen 3.5 35B-A3B | 关闭 | 5/5 | 97/100 | 97/100 | 97/100 | 1 | 2 | 2.84s | 5.16s |
| Qwen 3 14B | 关闭 | 5/5 | 92/100 | 92/100 | 93/100 | 0 | 8 | 2.71s | 6.39s |

严格通过要求首次原始输出及最终结果都满足断言。耗时是 parse 的端到端耗时，包含输出重试，扣除限流等待；五模型分进程并发运行，每个模型内部串行。API 错误计入严格通过的分母，同时单独列出，不能当作语义解析能力错误。

一次 GLM 关闭思考的探测返回 95 个推理 token，因不符合原约束被排除于评测结果；之后经用户确认开启思考重测。

本次按固定规则/用例快照运行，未在评测中调整提示词。源文件 SHA256 和参数见 run-metadata.json；每次请求的模式、模型版本、usage、finish_reason 和 trace ID 见 request-audit.jsonl。

## 失败明细

### Qwen 3.5 9B

- 033 高速路上的休息区：API/解析错误 模型输出无效：语义 JSON 未通过字段校验
- 038 找家民宿住一晚：scope 期望 省略；实际 {"type":"nearby"}；constraints 期望 省略；实际 [{"field":"other","raw":"住一晚"}]；不应有 scope；scope 期望 省略；实际 {"type":"nearby"}；constraints 期望 省略；实际 [{"field":"other","raw":"住一晚"}]；不应有 scope
- 051 不超过3公里的充电站：scope 期望 省略；实际 {"type":"nearby"}；不应有 scope；scope 期望 省略；实际 {"type":"nearby"}；不应有 scope
- 057 找人均100元以下的餐厅：constraints 期望 [{"field":"price_per_person","op":"lte","value":100,"unit":"CNY"}]；实际 [{"field":"price_per_person","op":"lt","value":100,"unit":"CNY"}]；constraints 期望 [{"field":"price_per_person","op":"lte","value":100,"unit":"CNY"}]；实际 [{"field":"price_per_person","op":"lt","value":100,"unit":"CNY"}]
- 063 找五公里以内的加油站：scope 期望 省略；实际 {"type":"nearby"}；不应有 scope；scope 期望 省略；实际 {"type":"nearby"}；不应有 scope
- 064 找人均 50 元以内的咖啡馆：API/解析错误 模型输出无效：语义 JSON 未通过字段校验
- 065 找人均 300 元以上的酒店：API/解析错误 模型输出无效：语义 JSON 未通过字段校验
- 071 找现在营业的便利店：语义 JSON 未通过字段校验；constraints 期望 [{"field":"open_now","op":"eq","value":true}]；实际 省略
- 081 找个又近又便宜的餐厅：scope 期望 省略；实际 {"type":"nearby"}；不应有 scope；scope 期望 省略；实际 {"type":"nearby"}；不应有 scope
- 092 帮我找一个：ambiguity 期望 {"type":"missing_target","field":"target"}；实际 {"type":"missing_target"}；ambiguity 期望 {"type":"missing_target","field":"target"}；实际 {"type":"missing_target"}
- 093 再近一点：ambiguity 期望 {"type":"missing_target","field":"target"}；实际 {"type":"missing_target"}；preferences 期望 [{"field":"distance","direction":"lower"}]；实际 省略；ambiguity 期望 {"type":"missing_target","field":"target"}；实际 {"type":"missing_target"}；preferences 期望 [{"field":"distance","direction":"lower"}]；实际 省略

### GLM 5.3 Flash

- 037 附近找家杂货店：target 期望 {"category":"convenience_store"}；实际 {"category":"other","raw":"杂货店"}；target 期望 {"category":"convenience_store"}；实际 {"category":"other","raw":"杂货店"}
- 038 找家民宿住一晚：target 期望 {"category":"hotel"}；实际 {"category":"other","raw":"民宿"}；target 期望 {"category":"hotel"}；实际 {"category":"other","raw":"民宿"}

### DeepSeek V4.1 Flash

- 011 天安门附近找药店：API/解析错误 硅基流动请求失败 HTTP 451
- 037 附近找家杂货店：target 期望 {"category":"convenience_store"}；实际 {"category":"other","raw":"杂货店"}；target 期望 {"category":"convenience_store"}；实际 {"category":"other","raw":"杂货店"}
- 093 再近一点：preferences 期望 [{"field":"distance","direction":"lower"}]；实际 省略；preferences 期望 [{"field":"distance","direction":"lower"}]；实际 省略

### Qwen 3.5 35B-A3B

- 044 西安找家博物馆：API/解析错误 硅基流动请求失败 HTTP 503
- 093 再近一点：preferences 期望 [{"field":"distance","direction":"lower"}]；实际 省略；preferences 期望 [{"field":"distance","direction":"lower"}]；实际 省略
- 100 中山公园一公里内找个好停车的奶茶店：constraints 期望 [{"field":"distance","op":"lte","value":1000,"unit":"m"}]；实际 [{"field":"distance","op":"lte","value":1000,"unit":"m"},{"field":"other","raw":"好停车"}]；preferences 期望 [{"field":"other","raw":"好停车"}]；实际 省略；constraints 期望 [{"field":"distance","op":"lte","value":1000,"unit":"m"}]；实际 [{"field":"distance","op":"lte","value":1000,"unit":"m"},{"field":"other","raw":"好停车"}]；preferences 期望 [{"field":"other","raw":"好停车"}]；实际 省略

### Qwen 3 14B

- 008 找一家咖啡店：intent 期望 "search"；实际 "clarify"；target 期望 {"category":"coffee_shop"}；实际 省略；missing 期望 省略；实际 ["target"]；ambiguity 期望 省略；实际 {"type":"missing_target","field":"target"}；search 不应有 follow_up；ready 期望 true；实际 false；intent 期望 "search"；实际 "clarify"；target 期望 {"category":"coffee_shop"}；实际 省略；missing 期望 省略；实际 ["target"]；ambiguity 期望 省略；实际 {"type":"missing_target","field":"target"}；search 不应有 follow_up
- 037 附近找家杂货店：target 期望 {"category":"convenience_store"}；实际 {"category":"other","raw":"杂货店"}；target 期望 {"category":"convenience_store"}；实际 {"category":"other","raw":"杂货店"}
- 051 不超过3公里的充电站：scope 期望 省略；实际 {"type":"nearby"}；不应有 scope；scope 期望 省略；实际 {"type":"nearby"}；不应有 scope
- 056 找评分4.7到5.0的餐厅：语义 JSON 未通过字段校验；constraints 期望 [{"field":"rating","op":"gte","value":4.7}]；实际 [{"field":"rating","op":"range","value":[4.7,5],"unit":"score"}]；constraints 期望 [{"field":"rating","op":"gte","value":4.7}]；实际 [{"field":"rating","op":"range","value":[4.7,5]}]
- 063 找五公里以内的加油站：scope 期望 省略；实际 {"type":"nearby"}；不应有 scope；scope 期望 省略；实际 {"type":"nearby"}；不应有 scope
- 079 找个好停车的餐厅：preferences 期望 [{"field":"other","raw":"好停车"}]；实际 省略；constraints 期望 省略；实际 [{"field":"other","raw":"好停车"}]；preferences 期望 [{"field":"other","raw":"好停车"}]；实际 省略；constraints 期望 省略；实际 [{"field":"other","raw":"好停车"}]
- 093 再近一点：search 必须包含有效 target；intent 期望 "clarify"；实际 "search"；missing 期望 ["target"]；实际 省略；ambiguity 期望 {"type":"missing_target","field":"target"}；实际 省略；clarify 必须给出具体 follow_up
- 100 中山公园一公里内找个好停车的奶茶店：constraints 期望 [{"field":"distance","op":"lte","value":1000,"unit":"m"}]；实际 [{"field":"distance","op":"lte","value":1000,"unit":"m"},{"field":"parking","op":"eq","value":true}]；preferences 期望 [{"field":"other","raw":"好停车"}]；实际 省略；constraints 期望 [{"field":"distance","op":"lte","value":1000,"unit":"m"}]；实际 [{"field":"distance","op":"lte","value":1000,"unit":"m"},{"field":"parking","op":"eq","value":true}]；preferences 期望 [{"field":"other","raw":"好停车"}]；实际 省略

