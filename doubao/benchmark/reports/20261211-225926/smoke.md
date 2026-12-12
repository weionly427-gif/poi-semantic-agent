# 语义 JSON 模型对比结果（MVP v0.6）

更新时间：2026-12-11T15:02:27.880Z

未调用高德或地点搜索。总通过要求首次原始模型输出与最终结果均通过；字段正确率统计最终结果，包含不得凭空出现的检查。最终帧有效率不等同于原始 JSON 有效率。

| 批次 | 模型 ID | 通过 | 正确率 | 失败率 | 意图正确率 | 最终帧有效率 | P50 | P95 | 平均 | >5秒 | >10秒 | 解析异常 | 重试率 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 第一组 | Qwen/Qwen3.5-9B | 5/5 | 100% | 0% | 100% | 100% | 3807 ms | 5287 ms | 3860 ms | 20% | 0% | 0 | 0% |
| 第一组 | zai-org/GLM-5.3-Flash | 5/5 | 100% | 0% | 100% | 100% | 3772 ms | 5020 ms | 3894 ms | 20% | 0% | 0 | 0% |
| 第一组 | deepseek-ai/DeepSeek-V4.1-Flash | 5/5 | 100% | 0% | 100% | 100% | 1156 ms | 1366 ms | 1154 ms | 0% | 0% | 0 | 0% |
| 第一组 | Qwen/Qwen3.5-35B-A3B | 5/5 | 100% | 0% | 100% | 100% | 3400 ms | 4323 ms | 3189 ms | 0% | 0% | 0 | 0% |
| 第二组 | Qwen/Qwen3-14B | 5/5 | 100% | 0% | 100% | 100% | 2210 ms | 3733 ms | 2523 ms | 0% | 0% | 0 | 0% |

## 原始输出与后处理

| 模型 | 首次 JSON 对象率 | 首次语义通过率 | 最终语义通过率 |
|---|---:|---:|---:|
| Qwen/Qwen3.5-9B | 100% | 100% | 100% |
| zai-org/GLM-5.3-Flash | 100% | 100% | 100% |
| deepseek-ai/DeepSeek-V4.1-Flash | 100% | 100% | 100% |
| Qwen/Qwen3.5-35B-A3B | 100% | 100% | 100% |
| Qwen/Qwen3-14B | 100% | 100% | 100% |

## 失败拆分与 token

| 模型 | 语义断言失败 | 无效模型输出 | API/网络错误 | 限流重试 | 限流等待秒 | 调用次数 | 输入 token | 输出 token | 有 usage 的题数 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Qwen/Qwen3.5-9B | 0 | 0 | 0 | 0 | 0 | 5 | 34182 | 407 | 5/5 |
| zai-org/GLM-5.3-Flash | 0 | 0 | 0 | 0 | 0 | 5 | 33677 | 755 | 5/5 |
| deepseek-ai/DeepSeek-V4.1-Flash | 0 | 0 | 0 | 0 | 0 | 5 | 33623 | 199 | 5/5 |
| Qwen/Qwen3.5-35B-A3B | 0 | 0 | 0 | 0 | 0 | 5 | 34182 | 407 | 5/5 |
| Qwen/Qwen3-14B | 0 | 0 | 0 | 0 | 0 | 5 | 34923 | 314 | 5/5 |

## 字段正确率

| 模型 | 字段 | 命中 | 正确率 |
|---|---|---:|---:|
| Qwen/Qwen3.5-9B | target | 5/5 | 100% |
| Qwen/Qwen3.5-9B | scope | 5/5 | 100% |
| Qwen/Qwen3.5-9B | constraints | 5/5 | 100% |
| Qwen/Qwen3.5-9B | preferences | 5/5 | 100% |
| Qwen/Qwen3.5-9B | dialogue | 5/5 | 100% |
| Qwen/Qwen3.5-9B | missing | 5/5 | 100% |
| zai-org/GLM-5.3-Flash | target | 5/5 | 100% |
| zai-org/GLM-5.3-Flash | scope | 5/5 | 100% |
| zai-org/GLM-5.3-Flash | constraints | 5/5 | 100% |
| zai-org/GLM-5.3-Flash | preferences | 5/5 | 100% |
| zai-org/GLM-5.3-Flash | dialogue | 5/5 | 100% |
| zai-org/GLM-5.3-Flash | missing | 5/5 | 100% |
| deepseek-ai/DeepSeek-V4.1-Flash | target | 5/5 | 100% |
| deepseek-ai/DeepSeek-V4.1-Flash | scope | 5/5 | 100% |
| deepseek-ai/DeepSeek-V4.1-Flash | constraints | 5/5 | 100% |
| deepseek-ai/DeepSeek-V4.1-Flash | preferences | 5/5 | 100% |
| deepseek-ai/DeepSeek-V4.1-Flash | dialogue | 5/5 | 100% |
| deepseek-ai/DeepSeek-V4.1-Flash | missing | 5/5 | 100% |
| Qwen/Qwen3.5-35B-A3B | target | 5/5 | 100% |
| Qwen/Qwen3.5-35B-A3B | scope | 5/5 | 100% |
| Qwen/Qwen3.5-35B-A3B | constraints | 5/5 | 100% |
| Qwen/Qwen3.5-35B-A3B | preferences | 5/5 | 100% |
| Qwen/Qwen3.5-35B-A3B | dialogue | 5/5 | 100% |
| Qwen/Qwen3.5-35B-A3B | missing | 5/5 | 100% |
| Qwen/Qwen3-14B | target | 5/5 | 100% |
| Qwen/Qwen3-14B | scope | 5/5 | 100% |
| Qwen/Qwen3-14B | constraints | 5/5 | 100% |
| Qwen/Qwen3-14B | preferences | 5/5 | 100% |
| Qwen/Qwen3-14B | dialogue | 5/5 | 100% |
| Qwen/Qwen3-14B | missing | 5/5 | 100% |

## 分组通过情况

| 模型 | 组别 | 通过 | 正确率 |
|---|---|---:|---:|
| Qwen/Qwen3.5-9B | 意图、类别与范围 | 5/5 | 100% |
| zai-org/GLM-5.3-Flash | 意图、类别与范围 | 5/5 | 100% |
| deepseek-ai/DeepSeek-V4.1-Flash | 意图、类别与范围 | 5/5 | 100% |
| Qwen/Qwen3.5-35B-A3B | 意图、类别与范围 | 5/5 | 100% |
| Qwen/Qwen3-14B | 意图、类别与范围 | 5/5 | 100% |

## 失败用例

