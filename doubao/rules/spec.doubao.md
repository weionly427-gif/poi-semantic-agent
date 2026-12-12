# POI 推荐 · 语义理解 Spec（MVP）

> 版本：v0.6（极简 MVP） 日期：2026-12-11
> **范围**：单轮推荐 POI。输入一句中文需求，输出一个语义 JSON，交高德检索返回 POI 列表。
> **不含**：导航、电话、收藏、途经点、候选选择、翻页、详情、多轮对话、路线规划、多目的地。输入只处理 POI 查询，不识别 POI 以外的指令。
> 约定：每条规则 = 一句判定 + 一个可直接抄的 JSON 样例；✅ 正确写法，❌ 常见错误。

---

## 1. 输出骨架

每轮只输出一个 JSON 对象，没有的字段省略，不输出解释、路线或搜索结果。全帧必填 intent/dialogue；下文的字段示例为局部片段，实际模型输出必须补齐全帧。search 必须有有效 target 且不带 missing/ambiguity/follow_up；clarify 必须给 follow_up；若有硬条件冲突，必须注明 ambiguity.type=conflict 和 field。

```json
{
  "intent": "search",
  "target": { "category": "restaurant" },
  "scope": { "type": "landmark", "name": "中山公园" },
  "constraints": [
    { "field": "distance", "op": "lte", "value": 1000, "unit": "m" }
  ],
  "preferences": [
    { "field": "price", "direction": "lower" }
  ],
  "dialogue": { "relation": "new_task", "rule_id": "T40" }
}
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `intent` | string | 是 | `search` 推荐 POI；`clarify` 信息不足需反问，见第 2、6 节 |
| `target` | object | 否 | 找什么类别 / 品牌 / 任一类别，见第 3 节 |
| `scope` | object | 否 | 在哪找，四类范围，见第 4 节 |
| `constraints` | array | 否 | 硬条件，必须全部满足，见第 5 节 |
| `preferences` | array | 否 | 软偏好，仅表达倾向、不做过滤，见第 5 节 |
| `ambiguity` | object | 否 | 歧义类型，见第 6 节 |
| `follow_up` | string | 条件必填 | `clarify` 时的一句具体问题；`search` 不得带此字段 |
| `dialogue` | object | 是 | 模型每轮输出 `{relation:"new_task",rule_id:"T40"}` |
| `missing` | array | 条件必填 | 缺目标时为 `["target"]` |
| `ready` | boolean | 程序填写 | 原始模型输出不得带；最终结果中 `search=true`、`clarify=false` |

---

## 2. 意图 `intent`

| intent | 含义 | 触发示例 |
|---|---|---|
| `search` | 推荐 / 找 POI | 附近找个加油站；中山公园附近的餐厅 |
| `clarify` | 目标缺失、硬条件冲突或多种解释，需要反问 | 帮我找一个；人均至少100元但最多80元 |

- 一句话里只有偏好、数量、地点，没说找什么类别 → `clarify`，不算独立推荐。

✅ 输入：附近找个加油站
```json
{ "intent": "search", "target": { "category": "gas" },
  "scope": { "type": "nearby" } }
```

---

## 3. 目标 `target`

### 3.1 类别 `category`

优先使用 `kinds.doubao.json` 的 `prompt_kinds` key。常见：加油站 `gas`、餐厅 `restaurant`、咖啡店 `coffee_shop`、奶茶茶饮 `tea_shop`、酒店 `hotel`、停车场 `parking`、充电站 `charger`、药店 `pharmacy`、医院 `hospital`、景点 `scenic`、超市 `supermarket`、便利店 `convenience_store`、公共厕所 `public_restroom`。

表外类别输出 `"category":"other"`，原话写入 `raw`。

✅ 输入：附近找个加油站
```json
{ "target": { "category": "gas" } }
```

target 必须是单目标或 `any_of` 二选一，禁止同时填写；`any_of` 至少两项，每项为单目标，禁止嵌套。单目标至少有 category、brand 或 name，不能只有 raw。明确为品牌且能确定类别时同时给出 category（星巴克 → coffee_shop）。

### 3.2 品牌 `brand` 与店名 `name`

品牌写入 `brand`，具体店名写入 `name`，都不写进类别；品牌可同时带类别。

✅ 输入：找星巴克
```json
{ "target": { "brand": "星巴克", "category": "coffee_shop" } }
```

### 3.3 任一类别 `any_of`

两类或多类均可接受时，用 `any_of` 数组，长度 ≥ 2。

✅ 输入：咖啡店或便利店都行
```json
{ "target": { "any_of": [
  { "category": "coffee_shop" },
  { "category": "convenience_store" }
] } }
```

### 3.4 口语类别

口语映射到字典中最接近的宽泛类别："吃饭的地方 / 吃点东西 / 美食" → `restaurant`；"买点东西 / 逛商场" → `mall`。

✅ 输入：找个吃饭的地方
```json
{ "target": { "category": "restaurant" } }
```

---

## 4. 范围 `scope`

MVP 支持四类范围：

| type | 含义 | 附带字段 | 示例 |
|---|---|---|---|
| `nearby` | 当前位置附近 | 无 | 附近找个餐厅 |
| `landmark` | 以某个单点地点为中心 | `name` | 静安寺附近找奶茶店 |
| `district` | 行政区或商圈 | `name` | 朝阳区找家酒店；三里屯商圈找茶饮店 |
| `city` | 纯城市（无地标、无行政区） | `name` | 哈尔滨美食推荐；南京的景点 |

- 能定位成点的地点用 `landmark`；行政区 / 商圈用 `district`；只给城市名、没有地标或区县时用 `city`，不把当前位置当成用户指定的地点。
- 城市 + 地标组合时用 `landmark`，城市名写入 `scope.city`（如"上海静安寺"）；纯城市才用 `type:"city"`。
- 未指定城市不推测城市名、不反问城市；默认城市由检索层提供，模型不输出 `city_ref` 或 `current_city`。
- 没有明确地点或“附近”词时省略 scope；仅距离条件也不自动生成 nearby，其参照位置由检索层提供。
- 高速路上等路线范围不在 MVP 内，只保留目标，不生成 scope。
- 三里屯及三里屯商圈统一 `{type:"district",name:"三里屯商圈"}`；具体站名可作 landmark，泛称“地铁站”不是唯一单点地标。
- nearby 只能有 type；city 只用 name 表示城市，不再附带 city 字段；landmark/district 可用 city 附带明确指定的城市。
- MVP 不读取车辆定位，`nearby` 只标类型，真实位置由检索层获取。

✅ 输入：上海静安寺附近找咖啡店
```json
{ "scope": { "type": "landmark", "name": "静安寺", "city": "上海" } }
```

✅ 输入：哈尔滨美食推荐
```json
{ "scope": { "type": "city", "name": "哈尔滨" } }
```

`scope` 内禁止出现 `distance`、`radius`、`unit` 等距离字段；距离一律写入 `constraints` / `preferences`。

❌ 错误：`"scope": {"type":"nearby","distance":500}`
✅ 正确：
```json
{ "scope": { "type": "nearby" },
  "constraints": [ { "field": "distance", "op": "lte", "value": 500, "unit": "m" } ] }
```

---

## 5. 条件 `constraints` 与偏好 `preferences`

### 5.1 分界线

| 表达 | 归属 | 说明 |
|---|---|---|
| 必须、一定要、有、带、现在营业、在……以内 / 以上 | `constraints` | 硬条件，不满足就过滤 |
| 最好、尽量、近一点、便宜点、高一点、安静、人少 | `preferences` | 软偏好，只表达倾向，不编阈值、不做过滤 |

每一项必须带 `field`。比较类带 `op`，方向类偏好带 `direction`、不带 `op`。

`op` 枚举：`eq` `lte` `gte` `lt` `gt` `range`。
`direction` 枚举：`lower`（更近 / 更便宜 / 更低）、`higher`（评分更高）。

**字段白名单与取值约束**（代码逐项校验，越界即判无效）：

| 归属 | 字段 | 形式与取值 |
|---|---|---|
| 硬条件 `constraints` | `distance` | `op` + `value`（非负数，单位 `m`）；禁 `direction` |
| 硬条件 | `price_per_person` | `op` + `value`（非负数，单位 `CNY`）；禁 `direction` |
| 硬条件 | `rating` | `op` + `value`，取值 `0~5`；`range` 为有序二元数组 |
| 硬条件 | `review_count` | `op` + `value`，非负整数；`range` 为有序二元数组 |
| 硬条件 | `parking` / `open_now` | `op:"eq"` + `value` 布尔 |
| 硬条件 | `other` | 无标准字段的强制要求，只带 `{field:"other",raw:"原话"}`；不带 op/value/unit/direction，不能降为软偏好 |
| 软偏好 `preferences` | `distance` / `price` / `rating` | `direction`（`lower`/`higher`）；不带 `op`/`value`/`unit` |
| 软偏好 | `other` | `{field:"other",raw:"原话"}`；不带 `direction`/`op`/`value`/`unit` |

标准硬条件必须有 op/value；`distance` 必须有 unit:"m"，`price_per_person` 必须有 unit:"CNY"。range 两端分别满足字段的数值、非负和整数限制；other 硬条件例外，只保留 field/raw。硬条件不得带 `direction`；软偏好不得带 `op`/`value`；硬条件价格字段是 `price_per_person`，软偏好价格字段是 `price`，二者不得混用。

✅ 输入：找必须有洗手间的餐厅
```json
{ "target": { "category": "restaurant" },
  "constraints": [ { "field": "other", "raw": "必须有洗手间" } ] }
```

other 硬条件保留强制语义，检索层应确认能否满足；未核实满足时不得当作已满足返回。

### 5.2 距离

- 单位统一为**米**：一公里 / 1km / 一千米 → `1000`。
- 明确距离上限写 `constraints`；"近一点 / 不要太远"只写偏好方向，不编半径数值。

✅ 输入：中山公园一公里内找加油站
```json
{ "scope": { "type": "landmark", "name": "中山公园" },
  "constraints": [ { "field": "distance", "op": "lte", "value": 1000, "unit": "m" } ] }
```

✅ 输入：找个近一点的餐厅
```json
{ "preferences": [ { "field": "distance", "direction": "lower" } ] }
```

### 5.3 价格

- 硬条件字段名 `price_per_person`；软偏好字段名 `price`。
- "以上 / 以下"含本数，分别用 `gte` / `lte`；"超过 / 低于"分别用 `gt` / `lt`。

✅ 输入：人均 100 元以下的餐厅
```json
{ "constraints": [ { "field": "price_per_person", "op": "lte", "value": 100, "unit": "CNY" } ] }
```

✅ 输入：又近又便宜的餐厅
```json
{ "preferences": [
  { "field": "distance", "direction": "lower" },
  { "field": "price", "direction": "lower" }
] }
```

### 5.4 评分

- 评分满分 5.0；"4.7 到 5.0" 等同 `rating gte 4.7`，不另写上界。
- "评分高一点"是偏好方向，不编门槛。

✅ 输入：找评分至少 4.5 分的餐厅
```json
{ "constraints": [ { "field": "rating", "op": "gte", "value": 4.5 } ] }
```

✅ 输入：找评分高一点的餐厅
```json
{ "preferences": [ { "field": "rating", "direction": "higher" } ] }
```

### 5.5 基础布尔条件

✅ 输入：有停车场、现在还营业的酒店
```json
{ "constraints": [
  { "field": "parking", "op": "eq", "value": true },
  { "field": "open_now", "op": "eq", "value": true }
] }
```

### 5.6 固定话术规则

**口碑门槛（网红 / 必打卡 / 榜单类）**：目标为可评分品类（餐饮、饮品、酒店、商场、景点、乐园等带评分与评价数的 POI），且出现口碑话术——`网红`、`必打卡`、`打卡`、`榜单`、`美食榜`、`榜`——时，约束为 OR：评分 ≥ 4.7 或 评价数 ≥ 1000 条（含本数，`gte 1000`）。不由模型自行推测，也不反问评分或人气。

- `推荐`、`美食` 均不是口碑触发词，即使与可评分品类共现也不添加门槛；“哈尔滨美食推荐”“南京的景点推荐”只输出目标与城市，不输出 constraints。
- 加油站、充电站、停车场、厕所、药店、医院、银行、超市等品类即使出现口碑话术，也不自动添加评分/评价条件；用户明确给出的评分或评价数条件仍保留。

✅ 输入：三里屯商圈找网红餐厅
```json
{ "target": { "category": "restaurant" },
  "scope": { "type": "district", "name": "三里屯商圈" },
  "constraints": [ { "any_of": [
    { "field": "rating", "op": "gte", "value": 4.7 },
    { "field": "review_count", "op": "gte", "value": 1000 }
  ] } ] }
```

✅ 输入：南京西路附近的网红餐厅
```json
{ "target": { "category": "restaurant" },
  "scope": { "type": "landmark", "name": "南京西路" },
  "constraints": [ { "any_of": [
    { "field": "rating", "op": "gte", "value": 4.7 },
    { "field": "review_count", "op": "gte", "value": 1000 }
  ] } ] }
```

**近一点**：距离软偏好，`distance` 方向 `lower`，不编具体半径（见 5.2）。

### 5.7 无法核实的偏好

"安静、人少、好停车、不用排队"等不做固定定义，识别为偏好并保留原话，字段统一 `other`，**不带 `direction`**，不自造 `noise_level` / `crowd_level` 等字段；不得丢弃原话，也不得改写成评分或距离。

✅ 输入：找个安静的咖啡店
```json
{ "preferences": [ { "field": "other", "raw": "安静" } ] }
```

---

## 6. 歧义拆解 `ambiguity`

一次只问最阻碍执行的一项；保留本轮已理解的目标、范围、条件、偏好。

| 歧义类型 | 触发 | 输出要点 |
|---|---|---|
| `missing_target` | 仅从本轮拿不到找什么目标（类别、品牌或店名） | `intent:"clarify"`，`missing:["target"]`，给 `follow_up` |
| `conflict` | 同一属性的硬条件无法同时成立 | `intent:"clarify"`，保留两项条件与原话，`ambiguity.field` 标冲突属性 |
| `multiple_interpretations` | 一句话有两种合理解释 | `ambiguity.alternatives` 列两种解释，不强行二选一 |

✅ 输入：帮我找一个
```json
{ "intent": "clarify", "missing": ["target"],
  "ambiguity": { "type": "missing_target", "field": "target" },
  "follow_up": "你想找什么地方？" }
```

✅ 输入：人均至少 100 元、最多 80 元的餐厅
```json
{ "intent": "clarify", "target": { "category": "restaurant" },
  "constraints": [
    { "field": "price_per_person", "op": "gte", "value": 100, "unit": "CNY", "raw": "至少100元" },
    { "field": "price_per_person", "op": "lte", "value": 80, "unit": "CNY", "raw": "最多80元" }
  ],
  "ambiguity": { "type": "conflict", "field": "price_per_person" },
  "follow_up": "人均预算是100元以上，还是80元以内？" }
```

✅ 输入：找个加油站，顺便买杯咖啡
```json
{ "ambiguity": { "type": "multiple_interpretations",
  "alternatives": ["同一加油站可买咖啡", "加油站和咖啡店两个目标"] } }
```

---

## 7. 字段白名单（校验基准）

| 对象 | 允许字段 |
|---|---|
| 模型 frame | `intent` `target` `scope` `constraints` `preferences` `missing` `ambiguity` `follow_up` `dialogue` |
| 程序最终 frame | 模型 frame 的字段 + `ready`（程序填写） |
| scope | `type` `name` `city`；nearby 只带 type，禁止 city_ref |
| target | `category` `brand` `name` `raw` `any_of` |
| condition | 标准硬条件 `field` `op` `value` `unit` `raw`，other 硬条件仅 `field` `raw`；软偏好 `field` `direction` 或 `raw`；分组 `any_of` / `all_of`；字段白名单与取值见 5.1 |
| ambiguity | `type` `field` `raw` `alternatives` |

`scope.type` 仅用 `nearby` `landmark` `district` `city`；`intent` 仅用 `search` `clarify`。

---

## 8. 本版已移除（待二期再加回）

- 域外识别：`out_of_domain` 及音乐、空调等非 POI 指令处理。
- 多轮对话：条件继承 / 改口 / 替换 / 追加 / 删除条件 / 澄清应答回填。
- 候选相关：选择、详情、翻页、相对参照（"比第一家好一点"）、候选 ID 绑定。
- 路线相关：沿途 `along_route`、终点附近 `destination`、路线事件、绕行 / 等待时间。
- 其他意图：取消搜索、重置会话、导航、电话、收藏、途经点、多目的地规划。
- 其他固定话术：高档餐厅、好一点的店（评分门槛口径）。
- 数量表达（"几家"）、偏好先后顺序 `preference_order`。

## 9. 口径对齐

`other` 偏好不输出 `direction`；评价数门槛按 `review_count gte 1000`；口碑门槛评分 `rating gte 4.7`；代码 `../src/agent.doubao.mjs` 枚举与本规格一致。
