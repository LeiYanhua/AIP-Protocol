'use strict';

const { v4: uuidv4 } = require('uuid');

/**
 * IAIPAdapter - AIP 适配器接口
 *
 * 所有框架适配器都必须实现此接口
 *
 * 设计原则:
 * 1. 双向转换: toAIP (出站) + fromAIP (入站)
 * 2. 能力映射: 框架原生能力 → AIP标准能力
 * 3. Handoff支持: 控制权移交机制
 * 4. 元信息: 提供适配器自身的信息和限制
 *
 * @module IAIPAdapter
 * @version 1.0.0
 */

class IAIPAdapter {
  /**
   * 获取适配器信息
   *
   * @returns {Object} 适配器元信息
   * @property {string} frameworkName - 框架名称 (如 'langchain', 'crewai')
   * @property {string} frameworkVersion - 支持的框架版本范围 (如 '>=0.1.0')
   * @property {string} adapterVersion - 适配器自身版本
   * @property {Array<string>} supportedFeatures - 支持的特性列表
   * @property {Array<string>} limitations - 已知的限制
   */
  getInfo() {
    throw new Error('getInfo() must be implemented by subclass');
  }

  /**
   * 将框架原生格式转换为AIP消息 (出站)
   *
   * 将Agent框架的原生消息/任务/事件转换为标准AIP格式
   *
   * @param {*} nativeMessage - 框架原生消息格式
   *   - LangChain: HumanMessage | AIMessage | SystemMessage
   *   - CrewAI: Task 对象
   *   - AutoGen: Conversation 或 chat() 返回值
   * @param {Object} context - 转换上下文
   * @property {string} [context.messageId] - 自定义消息ID
   * @property {string} [context.conversationId] - 会话ID
   * @property {string} [context.agentId] - 发送方Agent ID
   * @property {string} [context.orgId] - 组织ID
   * @property {Object} [context.to] - 接收方信息
   * @property {Object} [context.sharedState] - 共享状态
   * @property {Array} [context.references] - 引用的外部资源
   * @returns {Promise<AIPMessage>} 标准化的AIP消息
   *
   * @example
   * // LangChain → AIP
   * const aipMsg = await langchainAdapter.toAIP(
   *   new HumanMessage({ content: '分析这份合同' }),
   *   { agentId: 'agent:my-langchain-agent', conversationId: 'conv-123' }
   * );
   */
  async toAIP(nativeMessage, context = {}) {
    throw new Error('toAIP() must be implemented by subclass');
  }

  /**
   * 将AIP消息转换为框架原生格式 (入站)
   *
   * 将标准AIP消息转换为当前框架可处理的格式
   *
   * @param {AIPMessage} aipMessage - AIP标准消息
   * @param {Object} context - 转换上下文
   * @property {Object} [context.negotiation] - 能力协商结果
   * @property {string} [context.targetAgent] - 目标Agent实例（可选）
   * @returns {Promise<*>} 框架原生格式的消息
   *
   * @example
   * // AIP → LangChain
   * const langChainMsg = await langchainAdapter.fromAIP(aipMessage);
   * // 返回 AIMessage 或 HumanMessage 实例
   */
  async fromAIP(aipMessage, context = {}) {
    throw new Error('fromAIP() must be implemented by subclass');
  }

  /**
   * 将框架的能力声明转换为AIP能力格式
   *
   * @param {Array<Object>} nativeCapabilities - 框架原生能力列表
   *   - LangChain: Tool[] 数组
   *   - CrewAI: tools 配置数组
   *   - AutoGen: code_execution_config 等
   * @returns {Array<AIPCapability>} AIP能力列表
   *
   * @example
   * const aipCapabilities = adapter.mapCapabilities([
   *   { name: 'web_search', description: '搜索网络' },
   *   { name: 'code_interpreter', description: '执行代码' }
   * ]);
   * // 返回:
   * // [
   * //   { id: 'cap:web_search', name: 'Web Search', ... },
   * //   { id: 'cap:code_interpreter', name: 'Code Interpreter', ... }
   * // ]
   */
  mapCapabilities(nativeCapabilities) {
    throw new Error('mapCapabilities() must be implemented by subclass');
  }

  /**
   * 处理AIP Handoff (控制权移交)
   *
   * 当收到HANDOFF类型的消息时调用此方法
   * 用于将对话控制权转交给另一个Agent或处理流程
   *
   * @param {AIPMessage} handoffMessage - Handoff消息
   * @returns {Promise<Object>} Handoff结果
   * @property {boolean} success - 是否成功
   * @property {string} method - 使用的方法名
   * @property {*} [transferredContext] - 转移的上下文
   * @property {string} [newConversationId] - 新会话ID（如创建了新会话）
   *
   * @example
   * const result = await adapter.handleHandoff(handoffMessage);
   * if (result.success) {
   *   console.log('控制权已移交至:', result.transferredContext.targetAgent);
   * }
   */
  async handleHandoff(handoffMessage) {
    throw new Error('handleHandoff() must be implemented by subclass');
  }

  /**
   * 验证是否支持某个AIP特性
   *
   * @param {string} featureName - 特性名
   * @returns {boolean} 是否支持
   *
   * @example
   * if (adapter.supportsFeature('streaming')) {
   *   // 启用流式传输...
   * }
   */
  supportsFeature(featureName) {
    const info = this.getInfo();
    return info.supportedFeatures?.includes(featureName) || false;
  }

  /**
   * 健康检查
   *
   * @returns {Promise<Object>} 健康状态
   * @property {string} status - 'healthy' | 'degraded' | 'unhealthy'
   * @property {number} latency - 响应延迟(ms)
   * @property {Object} details - 详细信息
   */
  async healthCheck() {
    return {
      status: 'healthy',
      latency: 0,
      details: {
        adapterVersion: this.getInfo().adapterVersion,
        frameworkVersion: this.getInfo().frameworkVersion,
        uptime: process.uptime(),
      },
    };
  }
}

/**
 * BaseAIPAdapter - 适配器基类（提供通用功能）
 *
 * 子类可以继承此类以减少重复代码
 */
class BaseAIPAdapter extends IAIPAdapter {
  constructor(options = {}) {
    super();
    this.options = options;
    this._info = null;
  }

  /**
   * 创建标准的AIP消息头
   */
  _buildHeader(nativeMessage, context) {
    const safeContext = context || {};
    const safeTo = safeContext.to && typeof safeContext.to === 'object' 
      ? { agentId: safeContext.to.agentId || '*', framework: safeContext.to.framework || '*' }
      : { agentId: '*', framework: '*' };

    return {
      messageId: safeContext.messageId || uuidv4(),
      conversationId: safeContext.conversationId || uuidv4(),
      parentId: safeContext.parentId || null,
      timestamp: Date.now(),
      expiresAt: null,

      from: {
        agentId: safeContext.agentId || `agent:${this._info?.frameworkName || 'unknown'}:${Date.now()}`,
        framework: this._info?.frameworkName || 'unknown',
        orgId: typeof safeContext.orgId === 'string' ? safeContext.orgId : '',
        instanceId: typeof safeContext.instanceId === 'string' ? safeContext.instanceId : '',
      },

      to: safeTo,

      protocolVersion: '1.0.0',
      messageType: 'request',

      security: safeContext.security && typeof safeContext.security === 'object'
        ? { signed: !!safeContext.security.signed, encrypted: !!safeContext.security.encrypted }
        : { signed: false, encrypted: false },

      metadata: {
        priority: ['low', 'normal', 'high', 'critical'].includes(safeContext.priority) ? safeContext.priority : 'normal',
        requiresAck: true,
        correlationId: safeContext.correlationId || uuidv4(),
        traceId: safeContext.traceId || uuidv4(),
      },
    };
  }

  /**
   * 创建标准的内容项
   */
  _buildContentItem(data, options = {}) {
    if (typeof data === 'string') {
      return {
        type: 'text',
        mimeType: 'text/plain',
        body: data,
        format: options.format || 'plain',
      };
    }

    if (data && typeof data === 'object') {
      return {
        type: options.type || 'structured_data',
        mimeType: options.mimeType || 'application/json',
        body: JSON.stringify(data),
        schema: options.schema,
        format: 'json',
      };
    }

    return {
      type: 'text',
      mimeType: 'text/plain',
      body: String(data),
      format: 'plain',
    };
  }

  /**
   * 简单的意图分类器（可被子类重写）
   */
  _classifyIntent(nativeMessage) {
    return {
      type: 'inform',
      confidence: 0.7,
      naturalLanguage: '',
      structured: {},
    };
  }
}

module.exports = {
  IAIPAdapter,
  BaseAIPAdapter,
};
