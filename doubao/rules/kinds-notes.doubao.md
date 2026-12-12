# kinds 类别字典 v0.6 说明

配套字典：`kinds.doubao.json`（157 条全量，同目录）。
配套规则：`spec.doubao.md`（语义规格）、`dialogue-policy.doubao.json`（对话策略，同目录）。

## 1. 两层口径（先分清，别混用）

字典分两层，**不要把同一批 key 同时当成"模型能输出的"和"内部匹配用的"**：

- **输出层（对外枚举）**：`prompt_kinds`。模型解析用户原话后，`target.category` 只能从这个列表里选 key；归一条目（`canonical` 非 null）一律不在此列表。
- **归一层（内部匹配）**：`items[].aliases` + `canonical_map`。把用户说的口语、错字、近义词匹配到标准 key；历史 key / 长尾条目 / 归一条目在这里被归一，但不直接对外输出。

一句话：**长尾条目可以被匹配到，却不能被模型写进结果里。**

## 2. 顶层字段

| 字段 | 含义 |
| --- | --- |
| `version` | 字典版本号 |
| `total` | `items` 总条数 |
| `recommendable_count` | 可作为对外类别输出的条数（`recommendable=true`） |
| `high_freq_count` | 高频类别条数（`high_freq=true`） |
| `prompt_kinds` | 模型允许输出的类别 key 列表，**仅此层进入 prompt** |
| `canonical_map` | 历史/别名 key → 标准 key 的归一映射 |
| `other_fallback` | 匹配不上时的兜底顺序：先全量 aliases 二次匹配 → 再走 canonical → 最后按大类兜底；原始说法留在 `poi.raw_text` / `ambiguities.raw`，可追溯 |
| `items` | 全量类别表（含可输出类与长尾类） |

## 3. item 字段

| 字段 | 含义 |
| --- | --- |
| `key` | 标准标识，snake_case |
| `label` | 中文展示名 |
| `canonical` | 本 key 应归一到的目标 key；`null` 表示本身就是标准 key |
| `aliases` | 口语 / 错字 / 近义词，用于把原话匹配到本 key |
| `recommendable` | 是否允许作为模型对外输出；`false` 为行政、地理、机构长尾，只做内部匹配 |
| `high_freq` | 是否高频类别 |

## 4. 本次 v0.6 修复清单

### 4.1 维修类口径统一（对外 = `repair_service`）

- 模型对外输出 key 定为 `repair_service`，别名并入：维修服务、汽车维修保养、修车、保养、车坏了、补胎、洗车、汽车维修、维修店、修车店。
- 历史 key `auto_service_maintenance` 归一到 `repair_service`：`canonical="repair_service"`、别名清空、移出 `prompt_kinds`；`canonical_map` 同步为 `auto_service_maintenance → repair_service`。
- benchmark 015 期望 `category=repair_service`，与本口径一致。

### 4.2 九组撞车别名归并

同一别名挂在两个 key 上会造成误判，已归并到归一目标：

| 撞车别名 | 归并到 | 从该条目移除 |
| --- | --- | --- |
| 便利店 | `convenience_store` | `grocery_store` |
| 停车场 / 停车库 | `parking` | `parking_garage_house` |
| 码头 | `harbor` | `dock` |
| 市政府 | `municipal_admin` | `municipal_capital` |
| 宗教场所 | `place_of_worship` | `temple` |
| 旅游景点 | `tourist_attraction` | `tourist` |
| 省 | 删除（泛地理词，不做类别别名） | `provincial` / `province` |
| 特殊 / 特色 | 删除（泛词，归一 `other`） | `specialty` / `special` |

### 4.3 高频类别补别名

为高频类补上车机场景常见的口语、错字、近义词（去重后入字典），例：

- `subway`：地铁、地铁口、轻轨站
- `train_station`：高铁站、火车、列车站
- `car_4s`：4S店、4s店
- `bus_station`：公交站、汽车站、公交
- `hospital`：三甲医院；`clinic`：门诊、医疗站
- `museum`：展览馆、展馆；`mall`：购物、商圈
- `pharmacy`：大药房；`police_station`：警局
- `restaurant`：馆子；`scenic`：风景；`tea_shop`：果茶
- 其余见字典 `items` 各条 `aliases`。

### 4.4 兜底复核

- `other_fallback.default`：由 `restaurant` 改为 `other`；`by_category.other` 同步改为 `other`。匹配不上时不再默认猜成餐厅，原始说法进 `raw_text`。
- 65 条 `recommendable=false` 长尾（行政/地理/机构）维持不进 `prompt_kinds`。
- `by_category` 大类兜底（dining→restaurant、shopping→mall 等）暂保留，二期再定。

### 4.5 一致性校验结果（脚本实跑）

- `prompt_kinds` 33 个，全部存在于 `items`；
- `prompt_kinds` 内无 `canonical` 非 null 的归一条目，也无 `recommendable=false` 长尾；
- 无 `canonical` 目标缺失；
- 无残留别名冲突（同一别名只挂一个 key）；
- `items` 总数 157，未丢条目。

### 4.6 归一条目移出对外枚举

以下 4 个 key 在 `canonical_map` 中归一到目标 key，不再出现在 `prompt_kinds`，模型对外只能写归一目标：

| 归一条目 | 对外输出 |
| --- | --- |
| `grocery_store` | `convenience_store` |
| `other_accommodation` | `hotel` |
| `parking_garage_house` | `parking` |
| `tourist_attraction` | `scenic` |

## 5. 与其他规则的衔接

- `spec.doubao.md` 中 `target.category` 的取值集合 = 本字典 `prompt_kinds`。
- 用户原话落不到任何类别时，走 `other_fallback`；`other` 偏好只保留 `{field:"other", raw:"原话"}`，不自造字段（见 spec 第 5、7 节）。

## 6. 待复核 / 二期事项

1. 补的别名是否符合真实车机语料，需用新 benchmark 回归验证后再增删。
2. `by_category` 大类兜底映射是否保留，二期结合检索效果定。
3. 65 条长尾后续是否需要提升为可输出类别。
