# 项目文档导航

## 文档职责

项目文档按“规划—执行—控制”划分：

- `01-planning/`：说明准备做什么、怎么做、为什么这样做。
- `02-execution/`：记录当前做到哪里、发生了哪些决定、变化和问题。
- `03-control/`：记录结果是否满足任务与里程碑验收标准。

规划文件是实现依据，`02-execution/project-status.md` 是中断后继续工作的第一入口。

## 阅读顺序

### 新参与者或新对话

1. [项目状态与接续说明](02-execution/project-status.md)
2. [需求与范围](01-planning/requirements.md)
3. [技术规划](01-planning/technical-plan.md)
4. [项目结构](01-planning/project-structure.md)
5. [数据模型](01-planning/data-model.md)
6. [里程碑](01-planning/milestones.md)

### 开始实现任务

1. 核对[项目状态](02-execution/project-status.md)与实际文件。
2. 查找任务对应的需求编号和里程碑验收标准。
3. 阅读相关的集成、风险、复用和规范文档。
4. 检查[问题记录](02-execution/problem-log.md)与[决策记录](02-execution/decision-log.md)。

### 执行控制检查

1. [验收标准汇总](03-control/acceptance-criteria.md)
2. [测试记录](03-control/test-records.md)
3. [评审记录](03-control/review-records.md)
4. [验收记录](03-control/acceptance-records.md)

## 文档清单

### 规划

- `requirements.md`：用户、场景、功能、非功能要求和边界。
- `technical-plan.md`：技术路线、系统架构、数据流和错误处理。
- `project-structure.md`：目录和模块职责。
- `data-model.md`：核心实体、字段、约束、格式版本和迁移策略。
- `integrations.md`：当前依赖、未来外部能力优先级和安全边界。
- `reuse-evaluation.md`：开源组件选择、许可证和不复用范围。
- `risks.md`：风险、触发信号和应对方式。
- `milestones.md`：里程碑、任务和分层验收标准。
- `standards.md`：代码、文档、测试、安全和 AI 协作规范。

### 执行

- `project-status.md`：当前阶段、中断点、实际文件状态和下一步。
- `decision-log.md`：已经通过的重要产品或技术决定。
- `change-log.md`：需求、技术和计划变化。
- `problem-log.md`：实际问题、阻塞和处理结论。

### 控制

- `acceptance-criteria.md`：需求与测试的对应关系。
- `test-records.md`：自动化与人工测试结果。
- `review-records.md`：代码、文档、安全和工作区检查结果。
- `acceptance-records.md`：任务和里程碑是否通过。

## 状态标记

规划文档顶部使用以下状态之一：

- `草案`：仍在收集信息，不能作为稳定约束。
- `待确认`：内容已经成形，等待项目所有者确认。
- `已确认`：可以作为实现与验收依据。
- `已废弃`：已被其他文档或决策替代，并注明替代项。

本轮 M0 规划文档均以项目所有者批准的 MVP 计划为依据，状态为“已确认”。

## 更新规则

- 需求变化：更新 `requirements.md` 和 `change-log.md`。
- 技术选择变化：更新 `technical-plan.md`、`decision-log.md` 和相关风险。
- 数据结构变化：更新 `data-model.md`、格式版本、迁移说明和测试。
- 任务开始、中断或完成：更新 `project-status.md`。
- 发现实际问题：追加到 `problem-log.md`。
- 完成测试或人工检查：追加控制记录，不覆盖历史结果。
- 里程碑验收：在 `acceptance-records.md` 给出通过、返工或调整规划结论。

当前仍未启用 Git、Issue、PR 或 CI。MVP 通过不会自动初始化这些设施；如需启用，应作为下一阶段单独规划和确认。
