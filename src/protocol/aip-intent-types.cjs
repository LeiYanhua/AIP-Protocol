'use strict';

/**
 * AIP Intent Types - 意图类型枚举
 *
 * 这是对所有Agent交互模式的最高层抽象
 * 不管什么框架, Agent之间无非就是这些交互模式
 *
 * 设计原则:
 * 1. 最小公共语义 - 只定义所有框架都有的概念
 * 2. 可扩展性 - 预留自定义意图的空间
 * 3. 语义清晰 - 每个意图都有明确的含义和使用场景
 *
 * @module IntentType
 * @version 1.0.0
 */

const IntentType = {
  // ===== 基础通信 (所有框架都有) =====

  /**
   * 发送信息/陈述
   *
   * 使用场景:
   * - Agent向其他Agent陈述事实或信息
   * - 分享知识、数据、结果
   * - 状态更新通知
   *
   * 示例: "我已完成文档分析，发现3个风险点"
   */
  INFORM: 'INFORM',

  /**
   * 提出问题
   *
   * 使用场景:
   * - Agent需要从其他Agent获取信息
   * - 知识查询、事实核查
   * - 能力询问
   *
   * 示例: "你能帮我查询合同法第123条的内容吗？"
   */
  QUERY: 'QUERY',

  /**
   * 发送指令/请求执行
   *
   * 使用场景:
   * - 协调者Agent向工作者Agent分配任务
   * - 请求执行特定操作
   * - 工具调用请求
   *
   * 示例: "请分析这份PDF文档并提取关键信息"
   */
  COMMAND: 'COMMAND',

  /**
   * 表达承诺/同意
   *
   * 使用场景:
   * - 接受任务委托
   * - 同意某个提议
   * - 确认收到消息
   *
   * 示例: "好的，我会立即开始处理这个任务"
   */
  COMMIT: 'COMMIT',

  /**
   * 拒绝/不同意
   *
   * 使用场景:
   * - 无法完成任务时拒绝
   * - 不同意某个观点或提议
   * - 资源不足无法处理
   *
   * 示例: "抱歉，我现在负载已满，无法接受新任务"
   */
  REJECT: 'REJECT',

  /**
   * 请求澄清
   *
   * 使用场景:
   * - 指令不明确时请求更多细节
   * - 信息不完整时要求补充
   * - 歧义消除
   *
   * 示例: "你说的'分析'具体是指什么？需要提取哪些字段？"
   */
  CLARIFY: 'CLARIFY',

  // ===== 任务协作 (多Agent场景) =====

  /**
   * 分配任务
   *
   * 使用场景:
   * - 协调者将任务委派给工作者
   * - 任务分解后的子任务分配
   * - 跨框架任务分发
   *
   * 示例: CrewAI的Task → LangChain Agent
   */
  DELEGATE: 'DELEGATE',

  /**
   * 接受任务
   *
   * 使用场景:
   * - 确认接收委托的任务
   *   - 开始执行前的确认
   *
   * 示例: "任务已接收，预计5分钟内完成"
   */
  ACCEPT_TASK: 'ACCEPT_TASK',

  /**
   * 报告进度
   *
   * 使用场景:
   * - 长时间任务的中间状态报告
   * - 百分比完成度更新
   * - 里程碑达成通知
   *
   * 示例: "任务进度：已完成60%，正在处理第3个章节"
   */
  PROGRESS: 'PROGRESS',

  /**
   * 提交结果
   *
   * 使用场景:
   * - 任务完成后提交最终结果
   * - 包含完整的输出数据和元数据
   *
   * 示例: "文档分析完成，共提取15个实体，28个关系"
   */
  SUBMIT_RESULT: 'SUBMIT_RESULT',

  /**
   * 请求帮助/协助
   *
   * 使用场景:
   * - 遇到困难时求助其他Agent
   * - 需要专业知识支持
   * - 协作解决问题
   *
   * 示例: "我在处理法律条文时遇到困难，请专家Agent协助"
   */
  REQUEST_HELP: 'REQUEST_HELP',

  /**
   * 提供帮助
   *
   * 使用场景:
   * - 响应REQUEST_HELP请求
   * - 主动提供协助
   * - 专家知识共享
   *
   * 示例: "我可以帮你解释这条法律条文的含义..."
   */
  PROVIDE_HELP: 'PROVIDE_HELP',

  // ===== 认知协作 (高级AI交互) =====

  /**
   * 提出论点/观点
   *
   * 使用场景:
   * - 辩论式推理中的立场表达
   * - 多角度分析
   * - 观点阐述
   *
   * 示例: "我认为应该采用方案A，因为它的风险更低"
   */
  ARGUE: 'ARGUE',

  /**
   * 反驳/质疑
   *
   * 使用场景:
   * - 对论点提出异议
   * - 指出逻辑漏洞
   * - 提供反例
   *
   * 示例: "方案A虽然风险低，但实施成本是方案B的3倍"
   */
  CHALLENGE: 'CHALLENGE',

  /**
   * 同意对方的论点
   *
   * 使用场景:
   * - 认可对方的观点
   * - 达成共识
   * - 合并意见
   *
   * 示例: "你说得对，成本确实是一个重要因素"
   */
  AGREE: 'AGREE',

  /**
   * 综合多方意见
   *
   * 使用场景:
   * - 整合不同Agent的观点
   * - 达成折中方案
   * - 生成综合结论
   *
   * 示例: "综合各方意见，建议采用混合方案：核心用A，细节用B"
   */
  SYNTHESIZE: 'SYNTHESIZE',

  /**
   * 投票/表决
   *
   * 使用场景:
   * - 多Agent决策
   * - 方案选择
   * - 优先级排序
   *
   * 示例: "我对三个方案的投票：A(8分), B(6分), C(9分)"
   */
  VOTE: 'VOTE',

  // ===== 控制流 =====

  /**
   * 移交控制权 (Handoff)
   *
   * 使用场景:
   * - 将对话控制权转交给另一个Agent
   * - 多Agent系统的原生Handoff机制
   * - 场景切换（如从技术讨论转到商务谈判）
   *
   * 示例: "关于技术实现的问题我已经解答完毕，现在移交给商务Agent"
   */
  HANDOFF: 'HANDOFF',

  /**
   * 请求接管
   *
   * 使用场景:
   * - Agent主动请求获得控制权
   * - 发现更适合处理的场景
   * - 紧急情况接管
   *
   * 示例: "我发现这个问题涉及安全漏洞，请允许我接管处理"
   */
  REQUEST_TAKEOVER: 'REQUEST_TAKEOVER',

  /**
   * 中止操作
   *
   * 使用场景:
   * - 取消正在进行的任务
   * - 紧急停止
   * - 用户取消请求
   *
   * 示例: "用户取消了当前操作，请立即停止"
   */
  ABORT: 'ABORT',

  /**
   * 暂停
   *
   * 使用场景:
   * - 临时挂起任务
   * - 等待外部输入
   * - 资源释放
   *
   * 示例: "任务暂停，等待用户确认后继续"
   */
  SUSPEND: 'SUSPEND',

  /**
   * 恢复
   *
   * 使用场景:
   * - 从暂停状态恢复
   * - 继续被中断的任务
   *
   * 示例: "用户已确认，恢复任务执行"
   */
  RESUME: 'RESUME',

  // ===== 系统级 =====

  /**
   * 心跳/存活检测
   *
   * 使用场景:
   * - 保持连接活跃
   * - 健康检查
   * - 存活证明
   */
  HEARTBEAT: 'HEARTBEAT',

  /**
   * 发现服务/能力
   *
   * 使用场景:
   * - 查询可用的Agent列表
   * - 能力发现
   * - 服务注册中心查询
   *
   * 示例: "有哪些Agent可以处理文档分析任务？"
   */
  DISCOVER: 'DISCOVER',

  /**
   * 注册服务/能力
   *
   * 使用场景:
   * - 向注册中心注册Agent
   *   - 声明能力
   *
   * 示例: "我是文档分析Agent，支持PDF/Word/TXT格式"
   */
  REGISTER: 'REGISTER',

  /**
   * 错误/异常
   *
   * 使用场景:
   * - 报告错误状态
   * - 异常通知
   * - 失败报告
   *
   * 示例: "处理过程中发生错误：内存不足"
   */
  ERROR: 'ERROR',
};

/**
 * 意图分类（用于路由和策略决策）
 */
IntentType.Categories = {
  COMMUNICATION: [IntentType.INFORM, IntentType.QUERY, IntentType.COMMAND, IntentType.COMMIT, IntentType.REJECT, IntentType.CLARIFY],
  COLLABORATION: [IntentType.DELEGATE, IntentType.ACCEPT_TASK, IntentType.PROGRESS, IntentType.SUBMIT_RESULT, IntentType.REQUEST_HELP, IntentType.PROVIDE_HELP],
  COGNITIVE: [IntentType.ARGUE, IntentType.CHALLENGE, IntentType.AGREE, IntentType.SYNTHESIZE, IntentType.VOTE],
  CONTROL_FLOW: [IntentType.HANDOFF, IntentType.REQUEST_TAKEOVER, IntentType.ABORT, IntentType.SUSPEND, IntentType.RESUME],
  SYSTEM: [IntentType.HEARTBEAT, IntentType.DISCOVER, IntentType.REGISTER, IntentType.ERROR],
};

/**
 * 获取意图所属分类
 * @param {string} intentType - 意图类型
 * @returns {string|null} 分类名称
 */
IntentType.getCategory = function(intentType) {
  for (const [category, types] of Object.entries(this.Categories)) {
    if (types.includes(intentType)) {
      return category;
    }
  }
  return null;
};

/**
 * 检查是否为有效意图类型
 * @param {string} intentType - 待检查的类型
 * @returns {boolean} 是否有效
 */
IntentType.isValid = function(intentType) {
  return Object.values(this).filter(v => typeof v === 'string').includes(intentType);
};

/**
 * 获取所有意图类型列表
 * @returns {Array<string>} 意图类型数组
 */
IntentType.getAll = function() {
  return Object.values(this).filter(v => typeof v === 'string');
};

module.exports = IntentType;
