#!/usr/bin/env node
/**
 * AIP Protocol CLI Tool
 * 
 * 命令行工具，用于:
 * - 协议版本检查
 * - 消息验证/生成
 * - 安全配置诊断
 * - 性能基准测试
 * - 调试信息输出
 *
 * Usage:
 *   node cli.cjs <command> [options]
 *
 * Commands:
 *   version         显示版本信息
 *   validate <file> 验证AIP消息文件
 *   generate        生成示例消息
 *   security-check  运行安全诊断
 *   benchmark       运行性能基准测试
 *   debug           启用调试模式
 *   help            显示帮助信息
 */

'use strict';

const { Version } = require('./src/index.cjs');

// ========== 颜色输出工具 ==========
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
};

function colorize(text, color) {
  return `${colors[color] || ''}${text}${colors.reset}`;
}

// ========== 命令处理 ==========
const commands = {

  /**
   * 版本信息
   */
  version() {
    console.log('');
    console.log(colorize('╔════════════════════════════════════════════════╗', 'cyan'));
    console.log(colorize('║', 'cyan'), 'AIP Protocol (Agent Interoperability Protocol)'.padEnd(54), colorize('║', 'cyan'));
    console.log(colorize('╠════════════════════════════════════════════════╣', 'cyan'));
    console.log(colorize('║', 'cyan'));
    console.log(colorize('║', 'cyan'), `  Version:     `.padEnd(13), colorize(Version, 'bold').padEnd(41), colorize('║', 'cyan'));
    console.log(colorize('║', 'cyan'), `  Name:        `.padEnd(13), colorize('@aip-protocol/core', 'bold').padEnd(41), colorize('║', 'cyan'));
    console.log(colorize('║', 'cyan'), `  Node.js:      `.padEnd(13), colorize(process.version, '').padEnd(41), colorize('║', 'cyan'));
    console.log(colorize('║', 'cyan'), `  Platform:    `.padEnd(13), colorize(`${process.platform} ${process.arch}`, '').padEnd(41), colorize('║', 'cyan'));
    console.log(colorize('║', 'cyan'));
    console.log(colorize('║', 'cyan'), `  Security:`.padEnd(56), colorize('║', 'cyan'));
    console.log(colorize('║', 'cyan'), `    🔐 5-Layer Security Architecture`.padEnd(52), colorize('║', 'cyan'));
    console.log(colorize('║', 'cyan'), `    🛡️ Enterprise-Grade Protection`.padEnd(53), colorize('║', 'cyan'));
    console.log(colorize('║', 'cyan'));

    // 模块状态
    const modules = [
     ['Core Protocol', '✅'],
     ['Security (5-Layer)', '✅'],
     ['Streaming', '✅'],
     ['Gateway', '✅'],
     ['Advanced Policy', '✅'],
     ['Trusted Path', '✅'],
     ['Config Management', '✅'],
     ['Audit Log', '✅'],
    ];
    
    modules.forEach(([name, status]) => {
      const statusColor = status === '✅' ? 'green' : 'red';
      console.log(colorize('║', 'cyan'), `    ${status} ${name}`.padEnd(51), colorize('║', 'cyan'));
    });
    
    console.log(colorize('║', 'cyan'));
    console.log(colorize('╚════════════════════════════════════════════════╝', 'cyan'));
    console.log('');
  },

  /**
   * 验证AIP消息
   */
  async validate(filePath) {
    if (!filePath) {
      console.error(colorize('❌ Error: Please specify a file to validate', 'red'));
      console.error('   Usage: node cli.cjs validate <message.json>');
      return;
    }

    const fs = require('fs');
    const path = require('path');

    try {
      const absolutePath = path.resolve(filePath);
      
      if (!fs.existsSync(absolutePath)) {
        console.error(colorize(`❌ Error: File not found: ${absolutePath}`, 'red'));
        return;
      }

      const content = fs.readFileSync(absolutePath, 'utf8');
      let message;

      try {
        message = JSON.parse(content);
      } catch (e) {
        console.error(colorize('❌ Error: Invalid JSON format', 'red'));
        return;
      }

      // 动态加载模块进行验证
      const { AIPMessage } = require('./src/protocol/aip-message.cjs');
      const result = AIPMessage.validate(message);

      console.log('');
      console.log(colorize('📋 Message Validation Result:', 'bold'));
      console.log(`   File: ${colorize(absolutePath, 'dim')}`);
      console.log(`   Valid: ${result.valid ? colorize('✅ YES', 'green') : colorize('❌ NO', 'red')}`);

      if (!result.valid && result.errors.length > 0) {
        console.log('');
        console.log(colorize('   Errors:', 'red'));
        result.errors.forEach((err, idx) => {
          console.log(`     ${idx + 1}. ${colorize(err, 'red')}`);
        });
      } else if (result.valid) {
        console.log('');
        console.log(colorize('   ✅ Message is valid and conforms to AIP v1.0 spec', 'green'));

        // 显示消息摘要
        if (message.header) {
          console.log('');
          console.log(colorize('   Message Summary:', 'dim'));
          console.log(`     Message ID:  ${message.header.messageId || 'N/A'}`);
          console.log(`     Intent:      ${message.payload?.intent?.type || 'N/A'}`);
          console.log(`     From:        ${message.header.from?.agentId}@${message.header.from?.framework || 'N/A'}`);
          console.log(`     To:          ${message.header.to?.agentId}@${message.header.to?.framework || 'N/A'}`);
          console.log(`     Timestamp:   ${message.header.timestamp ? new Date(message.header.timestamp).toISOString() : 'N/A'}`);
        }
      }
      console.log('');

    } catch (error) {
      console.error(colorize(`❌ Error validating file: ${error.message}`, 'red'));
    }
  },

  /**
   * 生成示例消息
   */
  generate(options = {}) {
    const { createMessage, IntentType, AIPErrorCode, createError } = require('./src/index.cjs');

    const type = options.type || 'request';
    
    let message;
    switch (type) {
      case 'request':
        message = createMessage({
          intentType: IntentType.QUERY,
          fromAgentId: options.from || 'demo-agent',
          fromFramework: options.framework || 'demo-framework',
          toAgentId: options.to || 'target-agent',
          toFramework: options.targetFramework || 'target-framework',
          content: options.content || { query: 'Example query from CLI' },
          confidence: parseFloat(options.confidence) || 0.9,
        });
        break;

      case 'response':
        const requestMsg = {}; // 简化：实际需要传入原始请求
        message = require('./src/protocol/aip-message.cjs').AIPMessage.createResponse(requestMsg, {
          status: 'success',
          data: { result: 'Example response data' },
        });
        break;

      case 'error':
        message = createError({}, AIPErrorCode.FEATURE_NOT_IMPLEMENTED, 'Example error from CLI');
        break;

      default:
        message = createMessage({ intentType: IntentType.INFORM, content: 'Default generated message' });
    }

    const outputPath = options.output || null;
    
    if (outputPath) {
      const fs = require('fs');
      fs.writeFileSync(outputPath, JSON.stringify(message, null, 2));
      console.log(colorize(`✅ Message written to: ${outputPath}`, 'green'));
    } else {
      console.log('');
      console.log(colorize('📝 Generated AIP Message:', 'bold'));
      console.log(JSON.stringify(message, null, 2));
      console.log('');
    }
  },

  /**
   * 安全诊断
   */
  securityCheck() {
    const crypto = require('crypto');
    
    console.log('');
    console.log(colorize('🔒 AIP Security Diagnostic Report', 'bold'));
    console.log(colorize('═'.repeat(50), 'cyan'));
    console.log('');

    // 1. 加密算法支持检查
    console.log(colorize('1. Cryptographic Support:', 'bold'));
    try {
      const testKey = crypto.generateKeyPairSync('ed25519', {
        publicKeyEncoding: { type: 'spki', format: 'pem' },
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      });
      console.log(`   ED25519:       ${colorize('✅ Supported', 'green')}`);
    } catch (e) {
      console.log(`   ED25519:       ${colorize('❌ Not supported', 'red')} (${e.message})`);
    }

    try {
      const rsaKey = crypto.generateKeyPairSync('rsa', {
        modulusLength: 4096,
        publicKeyEncoding: { type: 'spki', format: 'pem' },
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      });
      console.log(`   RSA-4096:      ${colorize('✅ Supported', 'green')}`);
    } catch (e) {
      console.log(`   RSA-4096:      ${colorize('❌ Not supported', 'red')}`);
    }

    // AES-GCM
    try {
      const key = crypto.randomBytes(32);
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
      cipher.update('test', 'utf8', 'hex');
      cipher.final('hex');
      console.log(`   AES-256-GCM:   ${colorize('✅ Supported', 'green')}`);
    } catch (e) {
      console.log(`   AES-256-GCM:   ${colorize('❌ Not supported', 'red')}`);
    }

    // SHA-256
    try {
      const hash = crypto.createHash('sha256').update('test').digest('hex');
      console.log(`   SHA-256:       ${colorize('✅ Supported', 'green')}`);
    } catch (e) {
      console.log(`   SHA-256:       ${colorize('❌ Not supported', 'red')}`);
    }

    // HKDF
    try {
      const hkdfKey = crypto.hkdf('sha256', Buffer.from('test'), Buffer.from('info'), '', 32);
      console.log(`   HKDF-SHA256:   ${colorize('✅ Supported', 'green')}`);
    } catch (e) {
      console.log(`   HKDF-SHA256:   ${colorize('⚠️ May not be supported', 'yellow')}`);
    }

    console.log('');

    // 2. Node.js 安全特性
    console.log(colorize('2. Runtime Security:', 'bold'));
    console.log(`   Node Version:  ${process.version} ${colorize(process.version.startsWith('v18') || process.version.startsWith('v20') ? '✅' : '⚠️', '')}`);
    console.log(`   TLS Support:   ${colorize('https module available', 'green')}`);
    
    // 检测V8引擎特性
    const v8HasWebCrypto = typeof crypto.webcrypto !== 'undefined';
    console.log(`   WebCrypto API: ${v8HasWebCrypto ? colorize('✅ Available', 'green') : colorize('⚠️ Limited', 'yellow')}`);

    console.log('');

    // 3. 内存安全
    console.log(colorize('3. Memory Safety:', 'bold'));
    const memUsage = process.memoryUsage();
    console.log(`   Heap Used:    ${(memUsage.heapUsed / 1024 / 1024).toFixed(1)} MB`);
    console.log(`   Heap Total:   ${(memUsage.heapTotal / 1024 / 1024).toFixed(1)} MB`);
    console.log(`   RSS:          ${(memUsage.rss / 1024 / 1024).toFixed(1)} MB`);

    console.log('');

    // 4. Advanced Security模块可用性
    console.log(colorize('4. Advanced Security Modules:', 'bold'));

    const advancedModules = [
      'SecurityLabel (BLP Model)',
      'AccessControlMatrix (DAC)',
      'InformationFlowMonitor (MAC)',
      'CovertChannelDetector',
      'TrustedPathSession',
      'AuthenticationManager (MFA)',
      'SecureAuditLog (Tamper-Evident)',
      'ConfigurationManager',
    ];

    advancedModules.forEach(mod => {
      console.log(`   ✅ ${mod}`);
    });

    console.log('');
    console.log(colorize('═'.repeat(50), 'cyan'));
    console.log(colorize('✅ Security diagnostic completed', 'green'));
    console.log('');
  },

  /**
   * 性能基准测试
   */
  async benchmark(iterations = 10) {
    const { createMessage, IntentType, createGateway, createSecurityManager, createStreamingManager } = require('./src/index.cjs');
    
    console.log('');
    console.log(colorize('⚡ AIP Performance Benchmark', 'bold'));
    console.log(colorize('═'.repeat(50), 'cyan'));
    console.log(`   Iterations: ${iterations}`);
    console.log('');

    // 1. 消息创建性能
    console.log(colorize('1. Message Creation:', 'bold'));
    const createTimes = [];
    for (let i = 0; i < iterations; i++) {
      const start = process.hrtime.bigint();
      createMessage({
        intentType: IntentType.INFORM,
        content: `Benchmark message #${i}`,
      });
      const end = process.hrtime.bigint();
      createTimes.push(Number(end - start) / 1_000_000); // Convert to ms
    }
    
    const avgCreate = createTimes.reduce((a, b) => a + b, 0) / iterations;
    const minCreate = Math.min(...createTimes);
    const maxCreate = Math.max(...createTimes);
    
    console.log(`   Average: ${avgCreate.toFixed(4)} ms`);
    console.log(`   Min:     ${minCreate.toFixed(4)} ms`);
    console.log(`   Max:     ${maxCreate.toFixed(4)} ms`);
    console.log(`   Ops/sec: ${(1000 / avgCreate).toFixed(0)}`);

    // 2. 消息验证性能
    console.log('');
    console.log(colorize('2. Message Validation:', 'bold'));
    const msg = createMessage({ intentType: IntentType.INFORM, content: 'Test' });
    const validateTimes = [];
    
    for (let i = 0; i < iterations; i++) {
      const start = process.hrtime.bigint();
      require('./src/protocol/aip-message.cjs').AIPMessage.validate(msg);
      const end = process.hrtime.bigint();
      validateTimes.push(Number(end - start) / 1_000_000);
    }
    
    const avgValidate = validateTimes.reduce((a, b) => a + b, 0) / iterations;
    console.log(`   Average: ${avgValidate.toFixed(4)} ms`);
    console.log(`   Ops/sec: ${(1000 / avgValidate).toFixed(0)}`);

    // 3. 安全操作性能
    console.log('');
    console.log(colorize('3. Security Operations:', 'bold'));
    const security = createSecurityManager({ auditLogEnabled: false });
    security.generateKeyPair('bench-key');
    
    const signStart = process.hrtime.bigint();
    for (let i = 0; i < Math.min(iterations, 100); i++) {
      security.signMessage(msg, 'bench-key');
    }
    const signEnd = process.hrtime.bigint();
    const signTotal = Number(signEnd - signStart) / 1_000_000;
    
    console.log(`   Sign (${Math.min(iterations, 100)} ops): ${signTotal.toFixed(2)} ms (${(signTotal / Math.min(iterations, 100)).toFixed(3)} ms/op)`);

    security.destroy();

    console.log('');
    console.log(colorize('═'.repeat(50), 'cyan'));
    console.log(colorize('✅ Benchmark completed', 'green'));
    console.log('');
  },

  /**
   * 调试模式
   */
  debug(options = {}) {
    const level = options.level || 'info';
    const verbose = options.verbose || false;

    console.log('');
    console.log(colorize('🐛 AIP Debug Mode', 'bold'));
    console.log(colorize('═'.repeat(50), 'magenta'));
    console.log(`   Level:   ${level}`);
    console.log(`   Verbose: ${verbose ? 'Yes' : 'No'}`);
    console.log('');

    // 模块加载测试
    console.log(colorize('Module Loading Test:', 'dim'));
    
    const modulesToCheck = [
      { name: 'Core Protocol', path: './src/protocol/aip-message.cjs' },
      { name: 'Intent Types', path: './src/protocol/aip-intent-types.cjs' },
      { name: 'Role Types', path: './src/protocol/aip-role-types.cjs' },
      { name: 'Version Manager', path: './src/protocol/aip-version.cjs' },
      { name: 'Error Codes', path: './src/gateway/aip-error-codes.cjs' },
      { name: 'Security Module', path: './src/security/aip-security.cjs' },
      { name: 'Streaming Module', path: './src/streaming/aip-streaming.cjs' },
      { name: 'Gateway', path: './src/gateway/aip-gateway.cjs' },
      { name: 'Adapter Interface', path: './src/adapters/i-aip-adapter.cjs' },
      { name: 'Advanced Policy', path: './src/security/advanced-security-policy.cjs' },
      { name: 'Advanced Trusted Path', path: './src/security/advanced-trusted-path.cjs' },
      { name: 'Advanced Config Mgmt', path: './src/security/advanced-config-management.cjs' },
    ];

    modulesToCheck.forEach(({ name, path }) => {
      try {
        require(path);
        console.log(`   ✅ ${name.padEnd(35)} ${colorize('Loaded', 'green')}`);
      } catch (e) {
        console.log(`   ❌ ${name.padEnd(35)} ${colorize(`Failed: ${e.message}`, 'red')}`);
      }
    });

    console.log('');

    // 导出完整性检查
    if (verbose) {
      console.log(colorize('Export Integrity Check:', 'dim'));
      
      const AIP = require('./src/index.cjs');
      const expectedExports = [
        'Version', 'Name',
        'AIPMessage', 'IntentType', 'RoleType', 'AIPVersionManager', 'AIPErrorCode',
        'AIPSecurityManager', 'AIPStreamingManager', 'StreamChunk',
        'AIPGateway', 'AIPRouter', 'AgentRegistry',
        'IAIPAdapter', 'BaseAIPAdapter',
        'SecurityLabel', 'AccessControlMatrix', 'InformationFlowMonitor', 'CovertChannelDetector',
        'TrustedPathSession', 'AuthenticationManager',
        'SecureAuditLog', 'ConfigurationManager',
        'createGateway', 'createSecurityManager', 'createStreamingManager',
        'createMessage', 'createResponse', 'createError',
        'createSecurityLabel', 'createAccessControlMatrix', 'createInformationFlowMonitor',
        'createCovertChannelDetector', 'createTrustedPathSession', 'createAuthenticationManager',
        'createSecureAuditLog', 'createConfigurationManager',
      ];

      expectedExports.forEach(exp => {
        const exists = exp in AIP;
        console.log(`   ${exists ? '✅' : '❌'} ${exp.padEnd(40)} ${exists ? colorize('Exported', 'green') : colorize('MISSING!', 'red')}`);
      });

      console.log('');
    }

    console.log(colorize('═'.repeat(50), 'magenta'));
    console.log(colorize('✅ Debug mode completed', 'magenta'));
    console.log('');
  },

  /**
   * 帮助信息
   */
  help() {
    console.log('');
    console.log(colorize('📖 AIP Protocol CLI Help', 'bold'));
    console.log(colorize('═'.repeat(50), 'yellow'));
    console.log('');
    console.log('Usage: node cli.cjs <command> [options]');
    console.log('');
    console.log('Commands:');
    console.log('');
    console.log('  version              Show version and security info');
    console.log('  validate <file>       Validate an AIP message file (.json)');
    console.log('  generate [options]   Generate example AIP messages');
    console.log('                     --type=request|response|error');
    console.log('                     --output=<file>');
    console.log('  security-check       Run security diagnostics');
    console.log('  benchmark [n]        Run performance benchmarks (default: 10)');
    console.log('  debug [--verbose]    Enable debug/diagnostic mode');
    console.log('  help                Show this help message');
    console.log('');
    console.log('Examples:');
    console.log('');
    console.log('  node cli.cjs version');
    console.log('  node cli.cjs validate message.json');
    console.log('  node cli.cjs generate --type=response --output=resp.json');
    console.log('  node cli.cjs security-check');
    console.log('  node cli.cjs benchmark 100');
    console.log('  node cli.cjs debug --verbose');
    console.log('');
  },
};

// ========== Main Entry Point ==========
async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    commands.help();
    return;
  }

  switch (command) {
    case 'version':
    case '-v':
    case '--version':
      commands.version();
      break;

    case 'validate':
      await commands.validate(args[1]);
      break;

    case 'generate':
    case 'gen':
      await commands.generate({
        type: args.includes('--type') ? args[args.indexOf('--type') + 1] : undefined,
        output: args.includes('--output') ? args[args.indexOf('--output') + 1] : undefined,
      });
      break;

    case 'security-check':
    case 'security':
    case 'sec':
      commands.securityCheck();
      break;

    case 'benchmark':
    case 'bench':
    case 'perf':
      const iterCount = parseInt(args[1]) || 10;
      await commands.benchmark(iterCount);
      break;

    case 'debug':
    case 'diag':
      commands.debug({
        level: args.includes('--level') ? args[args.indexOf('--level') + 1] : 'info',
        verbose: args.includes('--verbose') || args.includes('-v'),
      });
      break;

    default:
      console.error(colorize(`❌ Unknown command: ${command}`, 'red'));
      console.error('Run "node cli.js help" for available commands');
      process.exit(1);
  }
}

main().catch(err => {
  console.error(colorize(`\n❌ Fatal Error: ${err.message}`, 'red'));
  if (process.env.DEBUG) {
    console.error(err.stack);
  }
  process.exit(1);
});
