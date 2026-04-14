/**
 * AIP Protocol - Production Configuration Example
 * 
 * This file demonstrates recommended production settings for the AIP Gateway.
 * Copy this file to your project and customize as needed.
 * 
 * @example
 * // config/production.js
 * module.exports = require('@aip-protocol/core/config/production');
 */

'use strict';

const path = require('path');

module.exports = {
  // ========================================
  // GATEWAY CONFIGURATION
  // ========================================
  
  gateway: {
    enableValidation: true,
    enableMetrics: true,
    enableTracing: process.env.AIP_TRACING === 'true',
    
    defaultMessageTTL: parseInt(process.env.AIP_MESSAGE_TTL) || 3600000, // 1 hour
    
    maxMessageSize: parseInt(process.env.AIP_MAX_MESSAGE_SIZE) || 10 * 1024 * 1024, // 10MB
    
    retryPolicy: {
      maxRetries: 3,
      backoffBase: 1000,    // 1 second
      maxBackoff: 30000,     // 30 seconds
    },
  },

  // ========================================
  // SECURITY CONFIGURATION (CRITICAL)
  // ========================================
  
  security: {
    algorithm: 'ED25519',           // Recommended: Fast + Secure
    hashAlgorithm: 'sha256',
    encryptionAlgorithm: 'aes-256-gcm',
    keyExchangeAlgorithm: 'x25519',
    
    JWT Configuration
    jwtAlgorithm: 'EdDSA',          // Must match algorithm above!
    jwtExpiry: 3600000,              // 1 hour (recommended max)
    tokenRefreshBuffer: 300000,      // Refresh 5 min before expiry
    
    Audit Logging (REQUIRED for compliance)
    auditLogEnabled: true,
    maxAuditLogEntries: 10000,        // Prevent memory leaks
    auditRetentionDays: 180,          // 6 months (GDPR/SOC2 compliant)
    auditCleanupInterval: 3600000,    // 1 hour cleanup cycle
    
    Session Management
    maxSessionAge: 3600000,            // 1 hour session lifetime
    
    Authorization Policies (RBAC)
    authorizationPolicies: [
      {
        name: 'admin_full_access',
        roles: ['ARBITRATOR'],
        resources: ['*'],
        actions: ['*'],
      },
      {
        name: 'coordinator_policy',
        roles: ['COORDINATOR'],
        resources: ['agent:*', 'task:*'],
        actions: ['create_task', 'route_message', 'coordinate_workflow', 'access_global_state'],
      },
      {
        name: 'worker_readonly',
        roles: ['WORKER'],
        resources: ['document:*', 'result:*'],
        actions: ['read', 'execute_task', 'report_progress', 'submit_result'],
      },
      ],
  },

  // ========================================
  // STREAMING CONFIGURATION
  // ========================================
  
  streaming: {
    maxStreams: 500,                  // Max concurrent streams per instance
    maxStreamDuration: 600000,         // 10 minutes max stream duration
    maxChunkSize: 64 * 1024,           // 64KB max chunk size
    heartbeatInterval: 30000,          // 30s heartbeat keep-alive
    defaultWindowSize: 10,             // Backpressure window size
    idleTimeout: 60000,               // 60s idle timeout
    compressionEnabled: true,          // Enable gzip compression for large chunks
  },

  // ========================================
  // TRANSPORT CONFIGURATION
  // ========================================
  
  transport: {
    http: {
      port: parseInt(process.env.AIP_PORT) || 3456,
      host: process.env.AIP_HOST || '0.0.0.0',
      
      TLS Configuration (REQUIRED in production)
      tls: {
        enabled: process.env.AIP_TLS_ENABLED === 'true',
        certPath: process.env.AIP_TLS_CERT_PATH || '/etc/ssl/certs/aip-cert.pem',
        keyPath: process.env.AIP_TLS_KEY_PATH || '/etc/ssl/private/aip-key.pem',
        caPath: process.env.AIP_TLS_CA_PATH || '/etc/ssl/certs/ca-bundle.crt',
        
        Security Settings
        minVersion: 'TLSv1.3',           // Require TLS 1.3
        cipherSuites: [
          'TLS_AES_256_GCM_SHA384',
          'TLS_CHACHA20_POLY1305_SHA256',
        ],
        honorCipherOrder: false,
        rejectUnauthorized: true,
      },
      
      Rate Limiting (Recommended)
      rateLimiting: {
        enabled: true,
        windowMs: 60000,                // 1 minute window
        maxRequests: 1000,             // Per client per minute
        burstAllowance: 2000,          // Allow initial burst
      },
      
      CORS Policy (if serving web clients)
      cors: {
        enabled: process.env.AIP_CORS_ENABLED === 'true',
        origins: (process.env.AIP_CORS_ORIGINS || '').split(','),
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-AIP-Version'],
        credentials: true,
        maxAge: 86400,                // 24 hours preflight cache
      },
    },
    
    websocket: {
      enabled: true,
      path: '/aip/ws',
      pingInterval: 30000,
      pongTimeout: 10000,
      maxPayload: 10 * 1024 * 1024,   // 10MB
      compression: true,
    },
  },

  // ========================================
  // LOGGING & MONITORING
  // ========================================
  
  logging: {
    level: process.env.AIP_LOG_LEVEL || 'info', // trace | debug | info | warn | error
    format: 'json',                        // json | text (use json in production!)
    
    Sensitive Data Filtering (IMPORTANT!)
    filterSensitiveData: true,
    sensitiveFields: [
      'password',
      'token',
      'secret',
      'apiKey',
      'privateKey',
      'creditCard',
      'ssn',
    ],
    
    Output Targets
    console: {
      enabled: true,
      colorize: false,                    // Disable colors in production logs
      timestamp: true,
    },
    
    file: {
      enabled: process.env.AIP_LOG_FILE === 'true',
      path: process.env.AIP_LOG_PATH || './logs/aip.log',
      maxSize: 50 * 1024 * 1024,           // 50MB per file
      maxFiles: 5,                         // Keep 5 rotated files
    },
    
    External Services (Optional)
    external: {
      elasticsearch: {
        enabled: process.env.AIP_ES_ENABLED === 'true',
        host: process.env.AIP_ES_HOST || 'localhost:9200',
        index: 'aip-logs',
      },
      
      datadog: {
        enabled: process.env.AIP_DD_ENABLED === 'true',
        apiKey: process.env.AIP_DD_API_KEY || '',
        service: 'aip-gateway',
      },
      
      splunk: {
        enabled: process.env.AIP_SPLUNK_ENABLED === 'true',
        url: process.env.AIP_SPLUNK_URL || '',
        token: process.env.AIP_SPLUNK_TOKEN || '',
        index: 'main',
      },
    },
  },

  // ========================================
  // HEALTH CHECKS & READINESS
  // ========================================
  
  healthCheck: {
    enabled: true,
    endpoint: '/health',
    
    checks: {
      memory: {
        enabled: true,
        thresholdBytes: 512 * 1024 * 1024,  // Alert if > 512MB used
      },
      
      eventLoopLag: {
        enabled: true,
        thresholdMs: 1000,                 // Alert if lag > 1s
      },
      
      activeStreams: {
        enabled: true,
        warningThreshold: 400,             // Warning at 80% capacity
        criticalThreshold: 480,            // Critical at 96% capacity
      },
      
      errorRate: {
        enabled: true,
        windowMs: 60000,                   // Check last 1 minute
        warningThreshold: 0.05,            // 5% errors = warning
        criticalThreshold: 0.15,           // 15% errors = critical
      },
    },
  },

  // ========================================
  // GRACEFUL SHUTDOWN
  // ========================================
  
  shutdown: {
    timeout: 30000,                       // 30s grace period
    forceTimeout: 60000,                  // 60s before force exit
    
    Cleanup Tasks (order matters!)
    tasks: [
      { name: 'stop accepting new connections', delay: 0 },
      { name: 'drain active streams', delay: 5000 },       // Wait 5s for streams to finish
      { name: 'flush metrics', delay: 10000 },              // Flush after 10s
      { name: 'close database connections', delay: 15000 },
      { name: 'cleanup temporary files', delay: 20000 },
      { name: 'write final metrics', delay: 25000 },
    ],
  },

  // ========================================
  // DEVELOPMENT / DEBUGGING (DISABLE IN PRODUCTION!)
  // ========================================
  
  development: {
    enabled: process.env.NODE_ENV !== 'production',
    
    Debug Mode (exposes sensitive info!)
    debugMode: process.env.AIP_DEBUG === 'true',
    
    Verbose Logging
    verboseLogging: process.env.AIP_VERBOSE === 'true',
    
    Test Endpoints (NEVER enable in production!)
    testEndpoints: {
      echo: process.env.AIP_TEST_ECHO === 'true',
      status: process.env.AIP_TEST_STATUS === 'true',
    },
  },
};

// ========================================
// VALIDATION HELPER
// ========================================

function validateConfig(config) {
  const warnings = [];
  const errors = [];

  if (!config.security.auditLogEnabled) {
    warnings.push('⚠️  Audit logging is disabled (required for compliance)');
  }

  if (config.security.jwtExpiry > 86400000) {
    warnings.push('⚠️  JWT expiry > 24 hours (security risk)');
  }

  if (config.streaming.maxStreams > 1000) {
    warnings.push('⚠️  High maxStreams may cause memory pressure');
  }

  if (!config.transport.http.tls.enabled && process.env.NODE_ENV === 'production') {
    errors.push('❌ TLS must be enabled in production!');
  }

  if (config.development.debugMode && process.env.NODE_ENV === 'production') {
    errors.push('❌ Debug mode must be disabled in production!');
  }

  if (errors.length > 0) {
    console.error('\n🚨 CONFIGURATION ERRORS:');
    errors.forEach(err => console.error(`   ${err}`));
    throw new Error('Invalid configuration. Fix errors above.');
  }

  if (warnings.length > 0) {
    console.warn('\n⚠️  Configuration Warnings:');
    warnings.forEach(warn => console.warn(`   ${warn}`));
  }

  return config;
}

// Export validated config
module.exports = validateConfig(module.exports);
