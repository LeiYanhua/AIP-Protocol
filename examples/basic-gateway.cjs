/**
 * AIP Protocol Basic Gateway Example
 * 
 * 演示AIP协议的基本使用方法:
 * 1. 创建网关
 * 2. 注册适配器
 * 3. 发送/接收消息
 * 4. 基本安全配置
 */

const AIP = require('../src/index.cjs');

// ========== 1. 创建基本网关 ==========
console.log('🚀 Creating AIP Gateway...');

const gateway = AIP.createGateway({
  enableValidation: true,
  enableMetrics: true,
  defaultMessageTTL: 300000, // 5分钟
  maxMessageSize: 10 * 1024 * 1024, // 10MB
});

console.log(`✅ Gateway created: ${gateway.getStats().registeredAdapters} adapters registered`);

// ========== 2. 创建消息 ==========
console.log('\n📝 Creating AIP Message...');

const message = AIP.createMessage({
  intentType: AIP.IntentType.INFORM,
  fromAgentId: 'agent:langchain:001',
  fromFramework: 'langchain',
  toAgentId: 'agent:crewai:002',
  toFramework: 'crewai',
  content: {
    type: 'text',
    mimeType: 'text/plain',
    body: 'Hello from LangChain! This is a test message.',
  },
  confidence: 0.95,
  naturalLanguage: 'I want to share some information with you.',
});

console.log(`✅ Message created: ${message.header.messageId}`);
console.log(`   Intent: ${message.payload.intent.type}`);
console.log(`   From: ${message.header.from.agentId}@${message.header.from.framework}`);
console.log(`   To: ${message.header.to.agentId}@${message.header.to.framework}`);

// ========== 3. 验证消息 ==========
console.log('\n✅ Validating message...');

const validation = AIP.AIPMessage.validate(message);
if (validation.valid) {
  console.log('✅ Message is valid!');
} else {
  console.error('❌ Validation errors:', validation.errors);
}

// ========== 4. 创建响应消息 ==========
console.log('\n📨 Creating response message...');

const response = AIP.createResponse(message, {
  status: 'success',
  data: { received: true, processedAt: Date.now() },
});

console.log(`✅ Response created: ${response.header.messageId}`);
console.log(`   Parent ID: ${response.header.parentId}`);

// ========== 5. 错误响应示例 ==========
console.log('\n❌ Creating error response...');

const errorResponse = AIP.createError(
  message,
  AIP.AIPErrorCode.INVALID_MESSAGE_FORMAT,
  'This is a simulated error for demonstration',
  { errorCode: 'DEMO-001', hint: 'Check your message format' }
);

console.log(`✅ Error response created`);
console.log(`   Error code: ${errorResponse.control.error.code}`);
console.log(`   Category: ${errorResponse.control.error.category}`);

// ========== 6. 网关统计信息 ==========
console.log('\n📊 Gateway Statistics:');

const stats = gateway.getStats();
console.log(`   Messages Attempted: ${stats.messagesAttempted}`);
console.log(`   Messages Succeeded: ${stats.messagesSucceeded}`);
console.log(`   Messages Failed: ${stats.messagesFailed}`);
console.log(`   Success Rate: ${stats.successRate}`);

// ========== 7. 清理 ==========
gateway.destroy();

console.log('\n✅ Example completed successfully!');
console.log('\n💡 Next steps:');
console.log('   - Try the streaming example: node examples/streaming-demo.js');
console.log('   - Try the security example: node examples/security-demo.js');
console.log('   - Read the documentation: docs/QUICK_START_GUIDE_CN.md');
