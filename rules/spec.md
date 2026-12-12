# 当前语义规格

本项目现使用 [MVP v0.6 单轮规格](../doubao/rules/spec.doubao.md)。
Agent 实际加载该文件、同目录的 dialogue-policy.doubao.json 和 kinds.doubao.json。
每轮独立解析，仅支持 search / clarify；不继承上一轮，不执行导航和候选指代。
旧版上下文继承与路线规则见 Git 历史，不作为本版验收标准。
