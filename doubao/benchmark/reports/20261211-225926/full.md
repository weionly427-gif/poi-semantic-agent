# 语义 JSON 模型对比结果（MVP v0.6）

更新时间：2026-12-11T15:16:13.493Z

未调用高德或地点搜索。总通过要求首次原始模型输出与最终结果均通过；字段正确率统计最终结果，包含不得凭空出现的检查。最终帧有效率不等同于原始 JSON 有效率。

| 批次 | 模型 ID | 通过 | 正确率 | 失败率 | 意图正确率 | 最终帧有效率 | P50 | P95 | 平均 | >5秒 | >10秒 | 解析异常 | 重试率 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 第一组 | Qwen/Qwen3.5-9B | 89/100 | 89% | 11% | 97% | 97% | 3381 ms | 7048 ms | 4093 ms | 29% | 1% | 3 | 4% |
| 第一组 | zai-org/GLM-5.3-Flash | 98/100 | 98% | 2% | 100% | 100% | 4677 ms | 14955 ms | 5942 ms | 40% | 8% | 0 | 0% |
| 第一组 | deepseek-ai/DeepSeek-V4.1-Flash | 97/100 | 97% | 3% | 99% | 99% | 1042 ms | 1640 ms | 1095 ms | 0% | 0% | 1 | 0% |
| 第一组 | Qwen/Qwen3.5-35B-A3B | 97/100 | 97% | 3% | 99% | 99% | 2838 ms | 5161 ms | 3036 ms | 6% | 0% | 1 | 0% |
| 第二组 | Qwen/Qwen3-14B | 92/100 | 92% | 8% | 99% | 100% | 2710 ms | 6391 ms | 3225 ms | 8% | 2% | 0 | 1% |

## 原始输出与后处理

| 模型 | 首次 JSON 对象率 | 首次语义通过率 | 最终语义通过率 |
|---|---:|---:|---:|
| Qwen/Qwen3.5-9B | 100% | 89% | 90% |
| zai-org/GLM-5.3-Flash | 100% | 98% | 98% |
| deepseek-ai/DeepSeek-V4.1-Flash | 99% | 97% | 97% |
| Qwen/Qwen3.5-35B-A3B | 99% | 97% | 97% |
| Qwen/Qwen3-14B | 100% | 92% | 93% |

## 失败拆分与 token

| 模型 | 语义断言失败 | 无效模型输出 | API/网络错误 | 限流重试 | 限流等待秒 | 调用次数 | 输入 token | 输出 token | 有 usage 的题数 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Qwen/Qwen3.5-9B | 8 | 3 | 0 | 0 | 0 | 104 | 711663 | 10368 | 100/100 |
| zai-org/GLM-5.3-Flash | 2 | 0 | 0 | 0 | 0 | 100 | 673625 | 22675 | 100/100 |
| deepseek-ai/DeepSeek-V4.1-Flash | 2 | 0 | 1 | 0 | 0 | 100 | 665804 | 4717 | 99/100 |
| Qwen/Qwen3.5-35B-A3B | 2 | 0 | 1 | 7 | 420 | 107 | 676892 | 9695 | 99/100 |
| Qwen/Qwen3-14B | 8 | 0 | 0 | 7 | 420 | 108 | 705705 | 7734 | 100/100 |

## 字段正确率

| 模型 | 字段 | 命中 | 正确率 |
|---|---|---:|---:|
| Qwen/Qwen3.5-9B | target | 97/100 | 97% |
| Qwen/Qwen3.5-9B | scope | 93/100 | 93% |
| Qwen/Qwen3.5-9B | constraints | 95/100 | 95% |
| Qwen/Qwen3.5-9B | preferences | 96/100 | 96% |
| Qwen/Qwen3.5-9B | dialogue | 97/100 | 97% |
| Qwen/Qwen3.5-9B | missing | 97/100 | 97% |
| zai-org/GLM-5.3-Flash | target | 98/100 | 98% |
| zai-org/GLM-5.3-Flash | scope | 100/100 | 100% |
| zai-org/GLM-5.3-Flash | constraints | 100/100 | 100% |
| zai-org/GLM-5.3-Flash | preferences | 100/100 | 100% |
| zai-org/GLM-5.3-Flash | dialogue | 100/100 | 100% |
| zai-org/GLM-5.3-Flash | missing | 100/100 | 100% |
| deepseek-ai/DeepSeek-V4.1-Flash | target | 98/100 | 98% |
| deepseek-ai/DeepSeek-V4.1-Flash | scope | 99/100 | 99% |
| deepseek-ai/DeepSeek-V4.1-Flash | constraints | 99/100 | 99% |
| deepseek-ai/DeepSeek-V4.1-Flash | preferences | 98/100 | 98% |
| deepseek-ai/DeepSeek-V4.1-Flash | dialogue | 99/100 | 99% |
| deepseek-ai/DeepSeek-V4.1-Flash | missing | 99/100 | 99% |
| Qwen/Qwen3.5-35B-A3B | target | 99/100 | 99% |
| Qwen/Qwen3.5-35B-A3B | scope | 99/100 | 99% |
| Qwen/Qwen3.5-35B-A3B | constraints | 98/100 | 98% |
| Qwen/Qwen3.5-35B-A3B | preferences | 97/100 | 97% |
| Qwen/Qwen3.5-35B-A3B | dialogue | 99/100 | 99% |
| Qwen/Qwen3.5-35B-A3B | missing | 99/100 | 99% |
| Qwen/Qwen3-14B | target | 98/100 | 98% |
| Qwen/Qwen3-14B | scope | 98/100 | 98% |
| Qwen/Qwen3-14B | constraints | 97/100 | 97% |
| Qwen/Qwen3-14B | preferences | 98/100 | 98% |
| Qwen/Qwen3-14B | dialogue | 100/100 | 100% |
| Qwen/Qwen3-14B | missing | 99/100 | 99% |

## 分组通过情况

| 模型 | 组别 | 通过 | 正确率 |
|---|---|---:|---:|
| Qwen/Qwen3.5-9B | 意图、类别与范围 | 43/45 | 95.6% |
| Qwen/Qwen3.5-9B | 距离、数值与硬条件 | 20/26 | 76.9% |
| Qwen/Qwen3.5-9B | 业务词、偏好与组合 | 19/20 | 95% |
| Qwen/Qwen3.5-9B | 澄清 | 0/2 | 0% |
| Qwen/Qwen3.5-9B | 车机边界与复合 | 7/7 | 100% |
| zai-org/GLM-5.3-Flash | 意图、类别与范围 | 43/45 | 95.6% |
| zai-org/GLM-5.3-Flash | 距离、数值与硬条件 | 26/26 | 100% |
| zai-org/GLM-5.3-Flash | 业务词、偏好与组合 | 20/20 | 100% |
| zai-org/GLM-5.3-Flash | 澄清 | 2/2 | 100% |
| zai-org/GLM-5.3-Flash | 车机边界与复合 | 7/7 | 100% |
| deepseek-ai/DeepSeek-V4.1-Flash | 意图、类别与范围 | 43/45 | 95.6% |
| deepseek-ai/DeepSeek-V4.1-Flash | 距离、数值与硬条件 | 26/26 | 100% |
| deepseek-ai/DeepSeek-V4.1-Flash | 业务词、偏好与组合 | 20/20 | 100% |
| deepseek-ai/DeepSeek-V4.1-Flash | 澄清 | 1/2 | 50% |
| deepseek-ai/DeepSeek-V4.1-Flash | 车机边界与复合 | 7/7 | 100% |
| Qwen/Qwen3.5-35B-A3B | 意图、类别与范围 | 44/45 | 97.8% |
| Qwen/Qwen3.5-35B-A3B | 距离、数值与硬条件 | 26/26 | 100% |
| Qwen/Qwen3.5-35B-A3B | 业务词、偏好与组合 | 20/20 | 100% |
| Qwen/Qwen3.5-35B-A3B | 澄清 | 1/2 | 50% |
| Qwen/Qwen3.5-35B-A3B | 车机边界与复合 | 6/7 | 85.7% |
| Qwen/Qwen3-14B | 意图、类别与范围 | 43/45 | 95.6% |
| Qwen/Qwen3-14B | 距离、数值与硬条件 | 23/26 | 88.5% |
| Qwen/Qwen3-14B | 业务词、偏好与组合 | 19/20 | 95% |
| Qwen/Qwen3-14B | 澄清 | 1/2 | 50% |
| Qwen/Qwen3-14B | 车机边界与复合 | 6/7 | 85.7% |

## 失败用例

- Qwen/Qwen3.5-9B · 033 · 高速路上的休息区：原始输出：语义 JSON 未通过字段校验；原始输出：scope 期望 省略；实际 {}；原始输出：不应有 scope；最终结果：解析异常：模型输出无效：语义 JSON 未通过字段校验
- Qwen/Qwen3.5-9B · 038 · 找家民宿住一晚：原始输出：scope 期望 省略；实际 {"type":"nearby"}；原始输出：constraints 期望 省略；实际 [{"field":"other","raw":"住一晚"}]；原始输出：不应有 scope；最终结果：scope 期望 省略；实际 {"type":"nearby"}；最终结果：constraints 期望 省略；实际 [{"field":"other","raw":"住一晚"}]；最终结果：不应有 scope
- Qwen/Qwen3.5-9B · 051 · 不超过3公里的充电站：原始输出：scope 期望 省略；实际 {"type":"nearby"}；原始输出：不应有 scope；最终结果：scope 期望 省略；实际 {"type":"nearby"}；最终结果：不应有 scope
- Qwen/Qwen3.5-9B · 057 · 找人均100元以下的餐厅：原始输出：constraints 期望 [{"field":"price_per_person","op":"lte","value":100,"unit":"CNY"}]；实际 [{"field":"price_per_person","op":"lt","value":100,"unit":"CNY"}]；最终结果：constraints 期望 [{"field":"price_per_person","op":"lte","value":100,"unit":"CNY"}]；实际 [{"field":"price_per_person","op":"lt","value":100,"unit":"CNY"}]
- Qwen/Qwen3.5-9B · 063 · 找五公里以内的加油站：原始输出：scope 期望 省略；实际 {"type":"nearby"}；原始输出：不应有 scope；最终结果：scope 期望 省略；实际 {"type":"nearby"}；最终结果：不应有 scope
- Qwen/Qwen3.5-9B · 064 · 找人均 50 元以内的咖啡馆：原始输出：语义 JSON 未通过字段校验；原始输出：scope 期望 省略；实际 {}；原始输出：不应有 scope；最终结果：解析异常：模型输出无效：语义 JSON 未通过字段校验
- Qwen/Qwen3.5-9B · 065 · 找人均 300 元以上的酒店：原始输出：语义 JSON 未通过字段校验；原始输出：constraints 期望 [{"field":"price_per_person","op":"gte","value":300,"unit":"CNY"}]；实际 []；原始输出：scope 期望 省略；实际 {}；原始输出：不应有 scope；最终结果：解析异常：模型输出无效：语义 JSON 未通过字段校验
- Qwen/Qwen3.5-9B · 071 · 找现在营业的便利店：原始输出：语义 JSON 未通过字段校验；原始输出：constraints 期望 [{"field":"open_now","op":"eq","value":true}]；实际 省略
- Qwen/Qwen3.5-9B · 081 · 找个又近又便宜的餐厅：原始输出：scope 期望 省略；实际 {"type":"nearby"}；原始输出：不应有 scope；最终结果：scope 期望 省略；实际 {"type":"nearby"}；最终结果：不应有 scope
- Qwen/Qwen3.5-9B · 092 · 帮我找一个：原始输出：ambiguity 期望 {"type":"missing_target","field":"target"}；实际 {"type":"missing_target"}；最终结果：ambiguity 期望 {"type":"missing_target","field":"target"}；实际 {"type":"missing_target"}
- Qwen/Qwen3.5-9B · 093 · 再近一点：原始输出：ambiguity 期望 {"type":"missing_target","field":"target"}；实际 {"type":"missing_target"}；原始输出：preferences 期望 [{"field":"distance","direction":"lower"}]；实际 省略；最终结果：ambiguity 期望 {"type":"missing_target","field":"target"}；实际 {"type":"missing_target"}；最终结果：preferences 期望 [{"field":"distance","direction":"lower"}]；实际 省略
- zai-org/GLM-5.3-Flash · 037 · 附近找家杂货店：原始输出：target 期望 {"category":"convenience_store"}；实际 {"category":"other","raw":"杂货店"}；最终结果：target 期望 {"category":"convenience_store"}；实际 {"category":"other","raw":"杂货店"}
- zai-org/GLM-5.3-Flash · 038 · 找家民宿住一晚：原始输出：target 期望 {"category":"hotel"}；实际 {"category":"other","raw":"民宿"}；最终结果：target 期望 {"category":"hotel"}；实际 {"category":"other","raw":"民宿"}
- deepseek-ai/DeepSeek-V4.1-Flash · 011 · 天安门附近找药店：原始输出：首次输出无效："undefined" is not valid JSON；最终结果：解析异常：硅基流动请求失败 HTTP 451
- deepseek-ai/DeepSeek-V4.1-Flash · 037 · 附近找家杂货店：原始输出：target 期望 {"category":"convenience_store"}；实际 {"category":"other","raw":"杂货店"}；最终结果：target 期望 {"category":"convenience_store"}；实际 {"category":"other","raw":"杂货店"}
- deepseek-ai/DeepSeek-V4.1-Flash · 093 · 再近一点：原始输出：preferences 期望 [{"field":"distance","direction":"lower"}]；实际 省略；最终结果：preferences 期望 [{"field":"distance","direction":"lower"}]；实际 省略
- Qwen/Qwen3.5-35B-A3B · 044 · 西安找家博物馆：原始输出：首次输出无效："undefined" is not valid JSON；最终结果：解析异常：硅基流动请求失败 HTTP 503
- Qwen/Qwen3.5-35B-A3B · 093 · 再近一点：原始输出：preferences 期望 [{"field":"distance","direction":"lower"}]；实际 省略；最终结果：preferences 期望 [{"field":"distance","direction":"lower"}]；实际 省略
- Qwen/Qwen3.5-35B-A3B · 100 · 中山公园一公里内找个好停车的奶茶店：原始输出：constraints 期望 [{"field":"distance","op":"lte","value":1000,"unit":"m"}]；实际 [{"field":"distance","op":"lte","value":1000,"unit":"m"},{"field":"other","raw":"好停车"}]；原始输出：preferences 期望 [{"field":"other","raw":"好停车"}]；实际 省略；最终结果：constraints 期望 [{"field":"distance","op":"lte","value":1000,"unit":"m"}]；实际 [{"field":"distance","op":"lte","value":1000,"unit":"m"},{"field":"other","raw":"好停车"}]；最终结果：preferences 期望 [{"field":"other","raw":"好停车"}]；实际 省略
- Qwen/Qwen3-14B · 008 · 找一家咖啡店：原始输出：intent 期望 "search"；实际 "clarify"；原始输出：target 期望 {"category":"coffee_shop"}；实际 省略；原始输出：missing 期望 省略；实际 ["target"]；原始输出：ambiguity 期望 省略；实际 {"type":"missing_target","field":"target"}；原始输出：search 不应有 follow_up；最终结果：ready 期望 true；实际 false；最终结果：intent 期望 "search"；实际 "clarify"；最终结果：target 期望 {"category":"coffee_shop"}；实际 省略；最终结果：missing 期望 省略；实际 ["target"]；最终结果：ambiguity 期望 省略；实际 {"type":"missing_target","field":"target"}；最终结果：search 不应有 follow_up
- Qwen/Qwen3-14B · 037 · 附近找家杂货店：原始输出：target 期望 {"category":"convenience_store"}；实际 {"category":"other","raw":"杂货店"}；最终结果：target 期望 {"category":"convenience_store"}；实际 {"category":"other","raw":"杂货店"}
- Qwen/Qwen3-14B · 051 · 不超过3公里的充电站：原始输出：scope 期望 省略；实际 {"type":"nearby"}；原始输出：不应有 scope；最终结果：scope 期望 省略；实际 {"type":"nearby"}；最终结果：不应有 scope
- Qwen/Qwen3-14B · 056 · 找评分4.7到5.0的餐厅：原始输出：语义 JSON 未通过字段校验；原始输出：constraints 期望 [{"field":"rating","op":"gte","value":4.7}]；实际 [{"field":"rating","op":"range","value":[4.7,5],"unit":"score"}]；最终结果：constraints 期望 [{"field":"rating","op":"gte","value":4.7}]；实际 [{"field":"rating","op":"range","value":[4.7,5]}]
- Qwen/Qwen3-14B · 063 · 找五公里以内的加油站：原始输出：scope 期望 省略；实际 {"type":"nearby"}；原始输出：不应有 scope；最终结果：scope 期望 省略；实际 {"type":"nearby"}；最终结果：不应有 scope
- Qwen/Qwen3-14B · 079 · 找个好停车的餐厅：原始输出：preferences 期望 [{"field":"other","raw":"好停车"}]；实际 省略；原始输出：constraints 期望 省略；实际 [{"field":"other","raw":"好停车"}]；最终结果：preferences 期望 [{"field":"other","raw":"好停车"}]；实际 省略；最终结果：constraints 期望 省略；实际 [{"field":"other","raw":"好停车"}]
- Qwen/Qwen3-14B · 093 · 再近一点：原始输出：search 必须包含有效 target；原始输出：intent 期望 "clarify"；实际 "search"；原始输出：missing 期望 ["target"]；实际 省略；原始输出：ambiguity 期望 {"type":"missing_target","field":"target"}；实际 省略；原始输出：clarify 必须给出具体 follow_up
- Qwen/Qwen3-14B · 100 · 中山公园一公里内找个好停车的奶茶店：原始输出：constraints 期望 [{"field":"distance","op":"lte","value":1000,"unit":"m"}]；实际 [{"field":"distance","op":"lte","value":1000,"unit":"m"},{"field":"parking","op":"eq","value":true}]；原始输出：preferences 期望 [{"field":"other","raw":"好停车"}]；实际 省略；最终结果：constraints 期望 [{"field":"distance","op":"lte","value":1000,"unit":"m"}]；实际 [{"field":"distance","op":"lte","value":1000,"unit":"m"},{"field":"parking","op":"eq","value":true}]；最终结果：preferences 期望 [{"field":"other","raw":"好停车"}]；实际 省略
