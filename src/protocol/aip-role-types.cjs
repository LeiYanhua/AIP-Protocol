'use strict';

/**
 * AIP Role Types - 标准化角色
 *
 * 不同框架对角色的命名不同, AIP统一为以下角色
 *
 * 设计原则:
 * 1. 覆盖所有主流框架的角色概念
 * 2. 清晰的职责划分
 * 3. 支持动态角色切换
 *
 * @module RoleType
 * @version 1.0.0
 */

const RoleType = {
  // ===== 通信角色 (谁在说话?) =====

  /**
   * 系统/平台
   *
   * 角色: 基础设施、平台服务
   * 特点: 提供系统级功能，不参与业务逻辑
   * 示例: AIP Gateway, 日志服务
   */
  SYSTEM: 'SYSTEM',

  /**
   * 最终用户
   *
   * 角色: 人类用户
   * 特点: 发起请求，接收最终结果
   * 示例: 使用Agent系统的终端用户
   */
  USER: 'USER',

  /**
   * AI助手 (通用)
   *
   * 角色: 通用助手
   * 特点: 可以执行多种任务，无特定领域限制
   * 示例: 通用聊天助手
   */
  ASSISTANT: 'ASSISTANT',

  /**
   * Agent实体
   *
   * 角色: 独立的AI Agent
   * 特点: 具有特定能力和目标，可自主决策
   * 示例: LangChain Agent, CrewAI Agent
   */
  AGENT: 'AGENT',

  // ===== 功能角色 (在做什么?) =====

  /**
   * 协调者 (编排其他Agent)
   *
   * 职责:
   * - 分解复杂任务为子任务
   * - 分配任务给合适的Agent
   * - 协调工作流程
   * - 汇总结果
   *
   * 框架对应:
   * - LangChain: AgentExecutor / LangGraph State Machine
   * - CrewAI: Crew (Manager)
   * - AutoGen: GroupChatManager
   *
   * 权限:
   * - 可以创建/删除子任务
   * - 可以路由消息给其他Agent
   * - 可以访问全局状态
   */
  COORDINATOR: 'COORDINATOR',

  /**
   * 执行者 (具体干活)
   *
   * 职责:
   * - 执行具体任务
   * - 返回执行结果
   * - 报告进度
   *
   * 框架对应:
   * - LangChain: Tool/Chain 执行节点
   * - CrewAI: Agent (Worker)
   * - AutoGen: AssistantAgent
   *
   * 特点:
   * - 通常只关注自己的任务
   * - 不负责协调其他Agent
   */
  WORKER: 'WORKER',

  /**
   * 审查者 (质量控制)
   *
   * 职责:
   * - 审查其他Agent的工作成果
   * - 验证结果质量
   * - 提供反馈和建议
   *
   * 框架对应:
   * - CrewAI: Reviewer Task
   * - 自定义: Quality Assurance Agent
   *
   * 特点:
   * - 有权要求重新执行
   * - 输出结构化的审查报告
   */
  REVIEWER: 'REVIEWER',

  /**
   * 专家 (领域知识)
   *
   * 职责:
   * - 提供特定领域的专业知识
   * - 回答领域相关问题
   * - 验证领域相关内容的准确性
   *
   * 框架对应:
   * - LangChain: Domain Expert Agent
   * - 自定义: Legal Expert, Medical Expert
   *
   * 特点:
   * - 深度领域知识
   * - 可被其他Agent咨询
   */
  EXPERT: 'EXPERT',

  /**
   * 委托者 (分配任务)
   *
   * 职责:
   * - 将大任务分解并分配
   * - 监控子任务进度
   * - 处理异常情况
   *
   * 与COORDINATOR的区别:
   * - DELEGATOR更偏向任务分解和管理
   * - COORDINATOR更偏向整体编排和决策
   */
  DELEGATOR: 'DELEGATOR',

  // ===== 特殊角色 =====

  /**
   * 观察者 (只读参与)
   *
   * 职责:
   * - 监听对话但不主动发言
   * - 记录和分析交互过程
   * - 用于调试、审计、学习
   *
   * 使用场景:
   * - 调试模式下的日志记录
   * - 对话历史归档
   * - 训练数据收集（需授权）
   */
  OBSERVER: 'OBSERVER',

  /**
   * 调解者 (解决冲突)
   *
   * 职责:
   * - 当多个Agent意见不一致时介入
   * - 促进共识达成
   * - 提出折中方案
   *
   * 触发条件:
   * - 检测到ARGUE/CHALLENGE循环
   * - 多次VOTE无法达成一致
   * - 显式调用调解
   */
  MEDIATOR: 'MEDIATOR',

  /**
   * 仲裁者 (最终决策)
   *
   * 职责:
   * - 在无法达成共识时做最终决定
   * - 有最高决策权
   * - 决策具有约束力
   *
   * 与MEDIATOR的区别:
   * - MEDIATOR促进协商（非强制性）
   * - ARBITRATOR强制决策（最终裁决）
   *
   * 使用场景:
   * - 关键业务决策
   * - 安全相关的最终判断
   * - 紧急情况处理
   */
  ARBITRATOR: 'ARBITRATOR',
};

/**
 * 角色层级关系
 * 用于权限控制和消息路由
 */
RoleType.Hierarchy = {
  [RoleType.SYSTEM]: 0,
  [RoleType.ARBITRATOR]: 1,
  [RoleType.COORDINATOR]: 2,
  [RoleType.DELEGATOR]: 3,
  [RoleType.EXPERT]: 4,
  [RoleType.REVIEWER]: 5,
  [RoleType.WORKER]: 6,
  [RoleType.AGENT]: 7,
  [RoleType.ASSISTANT]: 8,
  [RoleType.USER]: 9,
  [RoleType.OBSERVER]: 10,
  [RoleType.MEDIATOR]: 11,
};

/**
 * 角色能力矩阵
 * 定义每个角色可以执行的操作
 */
RoleType.Capabilities = {
  [RoleType.SYSTEM]: ['manage_infrastructure', 'audit_log', 'system_config'],
  [RoleType.COORDINATOR]: ['create_task', 'route_message', 'coordinate_workflow', 'access_global_state'],
  [RoleType.DELEGATOR]: ['delegate_task', 'monitor_progress', 'handle_exceptions'],
  [RoleType.EXPERT]: ['provide_domain_knowledge', 'validate_domain_content', 'answer_questions'],
  [RoleType.REVIEWER]: ['review_work', 'request_revision', 'quality_assurance'],
  [RoleType.WORKER]: ['execute_task', 'report_progress', 'submit_result'],
  [RoleType.AGENT]: ['autonomous_decision', 'use_tools', 'communicate'],
  [RoleType.ASSISTANT]: ['assist_user', 'execute_commands', 'provide_information'],
  [RoleType.USER]: ['initiate_request', 'provide_feedback', 'cancel_operation'],
  [RoleType.OBSERVER]: ['observe_only', 'log_events', 'analyze_patterns'],
  [RoleType.MEDIATOR]: ['mediate_dispute', 'facilitate_consensus', 'propose_compromise'],
  [RoleType.ARBITRATOR]: ['make_final_decision', 'enforce_resolution', 'override_decisions'],
};

/**
 * 检查是否为有效角色类型
 * @param {string} role - 待检查的角色
 * @returns {boolean} 是否有效
 */
RoleType.isValid = function(role) {
  return Object.values(this).filter(v => typeof v === 'string').includes(role);
};

/**
 * 获取角色的层级
 * @param {string} role - 角色类型
 * @returns {number} 层级数字（越小权限越高）
 */
RoleType.getHierarchyLevel = function(role) {
  return this.Hierarchy[role] ?? 999;
};

/**
 * 检查角色是否拥有指定能力
 * @param {string} role - 角色类型
 * @param {string} capability - 能力名称
 * @returns {boolean} 是否拥有该能力
 */
RoleType.hasCapability = function(role, capability) {
  const capabilities = this.Capabilities[role];
  return capabilities ? capabilities.includes(capability) : false;
};

/**
 * 获取角色的所有能力
 * @param {string} role - 角色类型
 * @returns {Array<string>} 能力列表
 */
RoleType.getCapabilities = function(role) {
  return this.Capabilities[role] || [];
};

module.exports = RoleType;
