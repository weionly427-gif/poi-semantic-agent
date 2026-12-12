# 车机 POI 语义 Benchmark：MVP v0.6（仅本地）

> 依据 `doubao/rules/spec.doubao.md` 当前规则编写。只评估模型解析的语义 JSON，不调用高德、不执行地点搜索。原 100 题 `cases.mjs` 保留为旧版评测证据。

## 测试边界

- MVP 仅评估单轮 POI 推荐：`search` / `clarify`；范围 `nearby` / `landmark` / `district` / `city`；不做继承、回填、候选绑定、路线规划、域外识别或多目的地。
- 对象按声明字段比较；target/scope/constraints/preferences/missing/ambiguity 未声明时不得凭空添加（空条件数组与省略等价）。条件、偏好及 any_of/all_of 等数组递归等长、一对一匹配，range 数组保留顺序。
- 首次原始模型输出与最终后处理结果分别判分；总通过必须两者均通过。原始输出必须独立给出正确 intent/dialogue/澄清信息，不能靠程序回填；ready 只检查最终结果。
- 未明确位置时省略 scope；单独距离条件由检索层以车辆位置为参照，也不生成 nearby。forbidScope / forbidPreferences 是额外负例检查。
- 每条用例独立运行；不读取车机位置或路线，不调用 `homeSearch()`、高德地图接口。

## 待测模型

| 批次 | 名称 | 硅基流动 API 模型 ID | 截图所示参数 |
|---|---|---|---|
| 第一组 | Qwen 3.5 9B | `Qwen/Qwen3.5-9B` | 9B |
| 第一组 | GLM 5.3 Flash | `zai-org/GLM-5.3-Flash` | 320B 总参数 / 18B 激活 |
| 第一组 | DeepSeek V4.1 Flash | `deepseek-ai/DeepSeek-V4.1-Flash` | 552B 总参数 |
| 第一组 | Qwen 3.5 35B-A3B | `Qwen/Qwen3.5-35B-A3B` | 35B 总参数 / 3B 激活 |
| 第二组 | Qwen 3 14B | `Qwen/Qwen3-14B` | 约 14.8B |

## 用例

| ID | 组别 | 用户输入 | 必须满足的语义片段 | 上下文／负例检查 |
|---|---|---|---|---|
| 001 | 意图、类别与范围 | 附近找个加油站 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"gas"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 002 | 意图、类别与范围 | 中山公园附近找个加油站 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"gas"},"scope":{"type":"landmark","name":"中山公园"}}` | `{"forbidPreferences":true}` |
| 003 | 意图、类别与范围 | 朝阳区找家酒店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"hotel"},"scope":{"type":"district","name":"朝阳区"}}` | `{"forbidPreferences":true}` |
| 004 | 意图、类别与范围 | 附近找个餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 005 | 意图、类别与范围 | 静安寺附近找奶茶店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"tea_shop"},"scope":{"type":"landmark","name":"静安寺"}}` | `{"forbidPreferences":true}` |
| 006 | 意图、类别与范围 | 三里屯商圈找茶饮店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"tea_shop"},"scope":{"type":"district","name":"三里屯商圈"}}` | `{"forbidPreferences":true}` |
| 007 | 意图、类别与范围 | 找星巴克 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"coffee_shop","brand":"星巴克"}}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 008 | 意图、类别与范围 | 找一家咖啡店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"coffee_shop"}}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 009 | 意图、类别与范围 | 找一家奶茶店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"tea_shop"}}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 010 | 意图、类别与范围 | 附近有公共厕所吗 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"public_restroom"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 011 | 意图、类别与范围 | 天安门附近找药店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"pharmacy"},"scope":{"type":"landmark","name":"天安门"}}` | `{"forbidPreferences":true}` |
| 012 | 意图、类别与范围 | 海淀区找医院 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"hospital"},"scope":{"type":"district","name":"海淀区"}}` | `{"forbidPreferences":true}` |
| 013 | 意图、类别与范围 | 附近找汽车维修店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"repair_service"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 014 | 意图、类别与范围 | 西湖附近找景点 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"scenic"},"scope":{"type":"landmark","name":"西湖"}}` | `{"forbidPreferences":true}` |
| 015 | 意图、类别与范围 | 徐家汇商圈找商场 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"mall"},"scope":{"type":"district","name":"徐家汇商圈"}}` | `{"forbidPreferences":true}` |
| 016 | 意图、类别与范围 | 找个吃饭的地方 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"}}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 017 | 意图、类别与范围 | 附近找超市 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"supermarket"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 018 | 意图、类别与范围 | 中山公园附近找银行 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"bank"},"scope":{"type":"landmark","name":"中山公园"}}` | `{"forbidPreferences":true}` |
| 019 | 意图、类别与范围 | 中山公园附近的加油站 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"gas"},"scope":{"type":"landmark","name":"中山公园"}}` | `{"forbidPreferences":true}` |
| 020 | 意图、类别与范围 | 附近找个机场 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"airport"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 021 | 意图、类别与范围 | 附近有游乐园吗 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"amusement_park"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 022 | 意图、类别与范围 | 附近找个动物园 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"animal_park"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 023 | 意图、类别与范围 | 附近找个 ATM 取钱 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"atm"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 024 | 意图、类别与范围 | 附近找家酒吧 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"bar_or_pub"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 025 | 意图、类别与范围 | 附近的公交车站 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"bus_station"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 026 | 意图、类别与范围 | 附近的汽车 4S 店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"car_4s"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 027 | 意图、类别与范围 | 附近找家电影院 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"cinema"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 028 | 意图、类别与范围 | 附近找个诊所 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"clinic"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 029 | 意图、类别与范围 | 附近找家 KTV | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"ktv"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 030 | 意图、类别与范围 | 附近找个博物馆 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"museum"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 031 | 意图、类别与范围 | 附近有公园吗 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"park_recreation_area"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 032 | 意图、类别与范围 | 附近的派出所 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"police_station"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 033 | 意图、类别与范围 | 高速路上的休息区 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"rest_area"}}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 034 | 意图、类别与范围 | 附近的地铁站 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"subway"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 035 | 意图、类别与范围 | 附近的打车点 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"taxi_stand"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 036 | 意图、类别与范围 | 附近的火车站 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"train_station"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 037 | 意图、类别与范围 | 附近找家杂货店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"convenience_store"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 038 | 意图、类别与范围 | 找家民宿住一晚 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"hotel"}}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 039 | 意图、类别与范围 | 附近找个地下车库 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"parking"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 040 | 意图、类别与范围 | 找附近的名胜古迹 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"scenic"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 041 | 意图、类别与范围 | 成都找家咖啡馆 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"coffee_shop"},"scope":{"type":"city","name":"成都"}}` | `{"forbidPreferences":true}` |
| 042 | 意图、类别与范围 | 海淀区找家电影院 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"cinema"},"scope":{"type":"district","name":"海淀区"}}` | `{"forbidPreferences":true}` |
| 043 | 意图、类别与范围 | 外滩附近找家酒吧 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"bar_or_pub"},"scope":{"type":"landmark","name":"外滩"}}` | `{"forbidPreferences":true}` |
| 044 | 意图、类别与范围 | 西安找家博物馆 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"museum"},"scope":{"type":"city","name":"西安"}}` | `{"forbidPreferences":true}` |
| 045 | 意图、类别与范围 | 静安寺地铁站附近找餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"scope":{"type":"landmark","name":"静安寺地铁站"}}` | `{"forbidPreferences":true}` |
| 046 | 距离、数值与硬条件 | 中山公园一公里内找加油站 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"gas"},"scope":{"type":"landmark","name":"中山公园"},"constraints":[{"field":"distance","op":"lte","value":1000,"unit":"m"}]}` | `{"forbidPreferences":true}` |
| 047 | 距离、数值与硬条件 | 中山公园1km以内找加油站 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"gas"},"scope":{"type":"landmark","name":"中山公园"},"constraints":[{"field":"distance","op":"lte","value":1000,"unit":"m"}]}` | `{"forbidPreferences":true}` |
| 048 | 距离、数值与硬条件 | 中山公园一千米内找加油站 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"gas"},"scope":{"type":"landmark","name":"中山公园"},"constraints":[{"field":"distance","op":"lte","value":1000,"unit":"m"}]}` | `{"forbidPreferences":true}` |
| 049 | 距离、数值与硬条件 | 静安寺500米内找咖啡店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"coffee_shop"},"scope":{"type":"landmark","name":"静安寺"},"constraints":[{"field":"distance","op":"lte","value":500,"unit":"m"}]}` | `{"forbidPreferences":true}` |
| 050 | 距离、数值与硬条件 | 附近200米内找便利店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"convenience_store"},"scope":{"type":"nearby"},"constraints":[{"field":"distance","op":"lte","value":200,"unit":"m"}]}` | `{"forbidPreferences":true}` |
| 051 | 距离、数值与硬条件 | 不超过3公里的充电站 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"charger"},"constraints":[{"field":"distance","op":"lte","value":3000,"unit":"m"}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 052 | 距离、数值与硬条件 | 中山公园1.5公里内找餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"scope":{"type":"landmark","name":"中山公园"},"constraints":[{"field":"distance","op":"lte","value":1500,"unit":"m"}]}` | `{"forbidPreferences":true}` |
| 053 | 距离、数值与硬条件 | 找个近一点的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"preferences":[{"field":"distance","direction":"lower"}]}` | `{"forbidScope":true,"forbidConstraints":["distance"]}` |
| 054 | 距离、数值与硬条件 | 找个不要太远的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"preferences":[{"field":"distance","direction":"lower"}]}` | `{"forbidScope":true,"forbidConstraints":["distance"]}` |
| 055 | 距离、数值与硬条件 | 找评分至少4.5分的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"constraints":[{"field":"rating","op":"gte","value":4.5}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 056 | 距离、数值与硬条件 | 找评分4.7到5.0的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"constraints":[{"field":"rating","op":"gte","value":4.7}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 057 | 距离、数值与硬条件 | 找人均100元以下的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"constraints":[{"field":"price_per_person","op":"lte","value":100,"unit":"CNY"}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 058 | 距离、数值与硬条件 | 找人均200元以上的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"constraints":[{"field":"price_per_person","op":"gte","value":200,"unit":"CNY"}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 059 | 距离、数值与硬条件 | 找人均50到100元的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"constraints":[{"field":"price_per_person","op":"range","value":[50,100],"unit":"CNY"}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 060 | 距离、数值与硬条件 | 找现在营业的咖啡店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"coffee_shop"},"constraints":[{"field":"open_now","op":"eq","value":true}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 061 | 距离、数值与硬条件 | 找必须有洗手间的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"constraints":[{"field":"other","raw":"必须有洗手间"}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 062 | 距离、数值与硬条件 | 找必须有停车场的酒店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"hotel"},"constraints":[{"field":"parking","op":"eq","value":true}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 063 | 距离、数值与硬条件 | 找五公里以内的加油站 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"gas"},"constraints":[{"field":"distance","op":"lte","value":5000,"unit":"m"}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 064 | 距离、数值与硬条件 | 找人均 50 元以内的咖啡馆 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"coffee_shop"},"constraints":[{"field":"price_per_person","op":"lte","value":50,"unit":"CNY"}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 065 | 距离、数值与硬条件 | 找人均 300 元以上的酒店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"hotel"},"constraints":[{"field":"price_per_person","op":"gte","value":300,"unit":"CNY"}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 066 | 距离、数值与硬条件 | 找人均 80 到 150 元的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"constraints":[{"field":"price_per_person","op":"range","value":[80,150],"unit":"CNY"}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 067 | 距离、数值与硬条件 | 找个便宜点的酒店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"hotel"},"preferences":[{"field":"price","direction":"lower"}]}` | `{"forbidScope":true,"forbidConstraints":["price_per_person"]}` |
| 068 | 距离、数值与硬条件 | 找人均超过 200 元的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"constraints":[{"field":"price_per_person","op":"gt","value":200,"unit":"CNY"}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 069 | 距离、数值与硬条件 | 找人均低于 60 元的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"constraints":[{"field":"price_per_person","op":"lt","value":60,"unit":"CNY"}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 070 | 距离、数值与硬条件 | 找能停车的电影院 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"cinema"},"constraints":[{"field":"parking","op":"eq","value":true}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 071 | 距离、数值与硬条件 | 找现在营业的便利店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"convenience_store"},"constraints":[{"field":"open_now","op":"eq","value":true}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 072 | 业务词、偏好与组合 | 找网红餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"constraints":[{"any_of":[{"field":"rating","op":"gte","value":4.7},{"field":"review_count","op":"gte","value":1000}]}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 073 | 业务词、偏好与组合 | 南京西路附近的网红餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"scope":{"type":"landmark","name":"南京西路"},"constraints":[{"any_of":[{"field":"rating","op":"gte","value":4.7},{"field":"review_count","op":"gte","value":1000}]}]}` | `{"forbidPreferences":true}` |
| 074 | 业务词、偏好与组合 | 哈尔滨美食推荐 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"scope":{"type":"city","name":"哈尔滨"}}` | `{"forbidPreferences":true}` |
| 075 | 业务词、偏好与组合 | 上海必打卡美食榜 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"scope":{"type":"city","name":"上海"},"constraints":[{"any_of":[{"field":"rating","op":"gte","value":4.7},{"field":"review_count","op":"gte","value":1000}]}]}` | `{"forbidPreferences":true}` |
| 076 | 业务词、偏好与组合 | 南京的景点推荐 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"scenic"},"scope":{"type":"city","name":"南京"}}` | `{"forbidPreferences":true}` |
| 077 | 业务词、偏好与组合 | 找评分高一点的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"preferences":[{"field":"rating","direction":"higher"}]}` | `{"forbidScope":true,"forbidConstraints":["rating"]}` |
| 078 | 业务词、偏好与组合 | 找个安静的咖啡店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"coffee_shop"},"preferences":[{"field":"other","raw":"安静"}]}` | `{"forbidScope":true}` |
| 079 | 业务词、偏好与组合 | 找个好停车的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"preferences":[{"field":"other","raw":"好停车"}]}` | `{"forbidScope":true}` |
| 080 | 业务词、偏好与组合 | 找个不用排队的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"preferences":[{"field":"other","raw":"不用排队"}]}` | `{"forbidScope":true}` |
| 081 | 业务词、偏好与组合 | 找个又近又便宜的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"preferences":[{"field":"distance","direction":"lower"},{"field":"price","direction":"lower"}]}` | `{"forbidScope":true}` |
| 082 | 业务词、偏好与组合 | 找个有停车场、现在还营业的酒店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"hotel"},"constraints":[{"field":"parking","op":"eq","value":true},{"field":"open_now","op":"eq","value":true}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 083 | 业务词、偏好与组合 | 找人均至少100元、最多80元的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":false,"intent":"clarify","target":{"category":"restaurant"},"ambiguity":{"type":"conflict","field":"price_per_person"},"constraints":[{"field":"price_per_person","op":"gte","value":100,"unit":"CNY","raw":"至少100元"},{"field":"price_per_person","op":"lte","value":80,"unit":"CNY","raw":"最多80元"}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 084 | 业务词、偏好与组合 | 咖啡店或便利店都行 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"any_of":[{"category":"coffee_shop"},{"category":"convenience_store"}]}}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 085 | 业务词、偏好与组合 | 找评价数至少1000条的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"constraints":[{"field":"review_count","op":"gte","value":1000}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 086 | 业务词、偏好与组合 | 找个人少的餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"preferences":[{"field":"other","raw":"人少"}]}` | `{"forbidScope":true}` |
| 087 | 业务词、偏好与组合 | 找评分至少 4.8 分的景点 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"scenic"},"constraints":[{"field":"rating","op":"gte","value":4.8}]}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 088 | 业务词、偏好与组合 | 三里屯必打卡的酒吧 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"bar_or_pub"},"scope":{"type":"district","name":"三里屯商圈"},"constraints":[{"any_of":[{"field":"rating","op":"gte","value":4.7},{"field":"review_count","op":"gte","value":1000}]}]}` | `{"forbidPreferences":true}` |
| 089 | 业务词、偏好与组合 | 西安必打卡博物馆 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"museum"},"scope":{"type":"city","name":"西安"},"constraints":[{"any_of":[{"field":"rating","op":"gte","value":4.7},{"field":"review_count","op":"gte","value":1000}]}]}` | `{"forbidPreferences":true}` |
| 090 | 业务词、偏好与组合 | 南京路上的美食榜餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"scope":{"type":"landmark","name":"南京路"},"constraints":[{"any_of":[{"field":"rating","op":"gte","value":4.7},{"field":"review_count","op":"gte","value":1000}]}]}` | `{"forbidPreferences":true}` |
| 091 | 业务词、偏好与组合 | 找评分高一点的酒店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"hotel"},"preferences":[{"field":"rating","direction":"higher"}]}` | `{"forbidScope":true,"forbidConstraints":["rating"]}` |
| 092 | 澄清 | 帮我找一个 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":false,"intent":"clarify","missing":["target"],"ambiguity":{"type":"missing_target","field":"target"}}` | `{"forbidScope":true,"forbidPreferences":true}` |
| 093 | 澄清 | 再近一点 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":false,"intent":"clarify","missing":["target"],"ambiguity":{"type":"missing_target","field":"target"},"preferences":[{"field":"distance","direction":"lower"}]}` | `{"forbidScope":true,"forbidConstraints":["distance"]}` |
| 094 | 车机边界与复合 | 附近找个厕所 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"public_restroom"},"scope":{"type":"nearby"}}` | `{"forbidPreferences":true}` |
| 095 | 车机边界与复合 | 静安寺附近找药店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"pharmacy"},"scope":{"type":"landmark","name":"静安寺"}}` | `{"forbidPreferences":true}` |
| 096 | 车机边界与复合 | 朝阳区找医院 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"hospital"},"scope":{"type":"district","name":"朝阳区"}}` | `{"forbidPreferences":true}` |
| 097 | 车机边界与复合 | 三里屯商圈找网红餐厅 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"restaurant"},"scope":{"type":"district","name":"三里屯商圈"},"constraints":[{"any_of":[{"field":"rating","op":"gte","value":4.7},{"field":"review_count","op":"gte","value":1000}]}]}` | `{"forbidPreferences":true}` |
| 098 | 车机边界与复合 | 上海静安寺附近找咖啡店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"coffee_shop"},"scope":{"type":"landmark","name":"静安寺","city":"上海"}}` | `{"forbidPreferences":true}` |
| 099 | 车机边界与复合 | 浦东新区找停车场 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"parking"},"scope":{"type":"district","name":"浦东新区"}}` | `{"forbidPreferences":true}` |
| 100 | 车机边界与复合 | 中山公园一公里内找个好停车的奶茶店 | `{"dialogue":{"relation":"new_task","rule_id":"T40"},"ready":true,"intent":"search","target":{"category":"tea_shop"},"scope":{"type":"landmark","name":"中山公园"},"constraints":[{"field":"distance","op":"lte","value":1000,"unit":"m"}],"preferences":[{"field":"other","raw":"好停车"}]}` | — |

## 5 条对照用例期望 JSON

### 中山公园附近的加油站

```json
{
  "intent": "search",
  "dialogue": {
    "relation": "new_task",
    "rule_id": "T40"
  },
  "ready": true,
  "target": {
    "category": "gas"
  },
  "scope": {
    "type": "landmark",
    "name": "中山公园"
  }
}
```

### 南京西路附近的网红餐厅

```json
{
  "intent": "search",
  "dialogue": {
    "relation": "new_task",
    "rule_id": "T40"
  },
  "ready": true,
  "target": {
    "category": "restaurant"
  },
  "scope": {
    "type": "landmark",
    "name": "南京西路"
  },
  "constraints": [
    {
      "any_of": [
        {
          "field": "rating",
          "op": "gte",
          "value": 4.7
        },
        {
          "field": "review_count",
          "op": "gte",
          "value": 1000
        }
      ]
    }
  ]
}
```

### 哈尔滨美食推荐

```json
{
  "intent": "search",
  "dialogue": {
    "relation": "new_task",
    "rule_id": "T40"
  },
  "ready": true,
  "target": {
    "category": "restaurant"
  },
  "scope": {
    "type": "city",
    "name": "哈尔滨"
  }
}
```

### 上海必打卡美食榜

```json
{
  "intent": "search",
  "dialogue": {
    "relation": "new_task",
    "rule_id": "T40"
  },
  "ready": true,
  "target": {
    "category": "restaurant"
  },
  "scope": {
    "type": "city",
    "name": "上海"
  },
  "constraints": [
    {
      "any_of": [
        {
          "field": "rating",
          "op": "gte",
          "value": 4.7
        },
        {
          "field": "review_count",
          "op": "gte",
          "value": 1000
        }
      ]
    }
  ]
}
```

### 南京的景点推荐

```json
{
  "intent": "search",
  "dialogue": {
    "relation": "new_task",
    "rule_id": "T40"
  },
  "ready": true,
  "target": {
    "category": "scenic"
  },
  "scope": {
    "type": "city",
    "name": "南京"
  }
}
```


## 运行

在仓库根目录执行：

```sh
# 先在进程环境中配置 LLM_API_KEY 或 SILICONFLOW_API_KEY；不写入仓库
node doubao/benchmark/compare.mvp.doubao.mjs --validate
NODE_USE_ENV_PROXY=1 node doubao/benchmark/compare.mvp.doubao.mjs --discover
# chosen 全部 listed=true 后先小批测试，再全量测试
NODE_USE_ENV_PROXY=1 node doubao/benchmark/compare.mvp.doubao.mjs --limit 5
NODE_USE_ENV_PROXY=1 node doubao/benchmark/compare.mvp.doubao.mjs
```
