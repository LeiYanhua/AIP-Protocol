'use strict';

const EventEmitter = require('eventemitter3');
const { v4: uuidv4 } = require('uuid');
const zlib = require('zlib');

/**
 * AIPStreamingManager - AIP 流式通信管理器
 *
 * 支持多种传输协议:
 * 1. Server-Sent Events (SSE) - HTTP/1.1
 * 2. WebSocket - 全双工
 * 3. HTTP/2 Streams
 *
 * 特性:
 * - 背压控制（Backpressure）
 * - 断点续传
 * - 心跳保活
 * - 流状态管理
 *
 * @module AIPStreaming
 * @version 1.0.0
 */

class AIPStreamingManager extends EventEmitter {
  constructor(options = {}) {
    super();
    this.options = {
      maxStreams: options.maxStreams || 1000,
      maxStreamDuration: options.maxStreamDuration || 300000,
      maxChunkSize: options.maxChunkSize || 64 * 1024,
      heartbeatInterval: options.heartbeatInterval || 30000,
      defaultWindowSize: options.defaultWindowSize || 10,
      idleTimeout: options.idleTimeout || 60000,
      compressionEnabled: options.compressionEnabled !== false,
      ...options,
    };

    this._streams = new Map();
    this._metrics = {
      activeStreams: 0,
      totalStreamsCreated: 0,
      totalChunksSent: 0,
      totalBytesTransferred: 0,
      averageStreamDuration: 0,
    };
    
    this._heartbeatTimer = null;
    this._destroyed = false;

    if (this.options.heartbeatInterval > 0) {
      this._startHeartbeatMonitor();
    }
  }

  // ========== 流生命周期管理 ==========

  /**
   * 创建新的流会话
   *
   * @param {Object} options - 流配置
   * @returns {Object} StreamSession 对象
   */
  createStream(options = {}) {
    if (this._destroyed) {
      throw new StreamingError('STREAM_CLOSED', 'Stream manager has been destroyed', { operation: 'createStream' });
    }

    if (this._streams.size >= this.options.maxStreams) {
      throw new StreamingError('STREAM_LIMIT_EXCEEDED', 'Maximum number of concurrent streams reached', {
        current: this._streams.size,
        max: this.options.maxStreams,
      });
    }

    const safeOptions = options && typeof options === 'object' ? options : {};

    let streamId;
    try {
      streamId = `stream:${Date.now()}:${uuidv4().substring(0, 8)}`;
    } catch (error) {
      streamId = `stream:${Date.now()}:${Math.random().toString(36).substring(2, 10)}`;
    }

    const session = new StreamSession({
      streamId,
      parentId: safeOptions.parentId || null,
      mode: safeOptions.mode || 'server_streaming',
      contentType: safeOptions.contentType || 'text/markdown',
      compression: safeOptions.compression !== undefined ? safeOptions.compression : this.options.compressionEnabled,

      timeouts: {
        chunkInterval: safeOptions.chunkInterval || null,
        idle: this.options.idleTimeout,
        total: this.options.maxStreamDuration,
      },

      backpressure: {
        windowSize: typeof safeOptions.windowSize === 'number' && safeOptions.windowSize > 0 
          ? safeOptions.windowSize 
          : this.options.defaultWindowSize,
        ackRequired: true,
        lastAckedSequence: 0,
        unackedChunks: [],
      },

      metadata: {
        createdBy: safeOptions.createdBy || 'unknown',
        targetAgent: safeOptions.targetAgent || '*',
        correlationId: safeOptions.correlationId || uuidv4(),
        custom: safeOptions.metadata && typeof safeOptions.metadata === 'object' ? safeOptions.metadata : {},
      },
    });

    this._streams.set(streamId, session);
    this._metrics.totalStreamsCreated++;
    this._metrics.activeStreams = this._streams.size;

    this.emit('stream:created', { streamId, session });

    console.log(`[AIPStreaming] Stream created: ${streamId} (mode: ${session.mode})`);

    return session;
  }

  /**
   * 获取流会话
   *
   * @param {string} streamId - 流ID
   * @returns {StreamSession|null}
   */
  getStream(streamId) {
    return this._streams.get(streamId) || null;
  }

  /**
   * 关闭流会话
   *
   * @param {string} streamId - 流ID
   * @param {Object} [finalMetadata] - 最终元数据
   * @returns {boolean} 是否成功关闭
   */
  closeStream(streamId, finalMetadata = {}) {
    const session = this._streams.get(streamId);
    if (!session) return false;

    session.state = 'completed';
    session.completedAt = Date.now();
    session.duration = session.completedAt - session.createdAt;
    session.finalMetadata = finalMetadata;

    this._updateMetrics(session);

    if (typeof session.destroy === 'function') {
      session.destroy();
    } else if (session.timeoutTimer) {
      clearTimeout(session.timeoutTimer);
      session.timeoutTimer = null;
    }

    this._streams.delete(streamId);
    this._metrics.activeStreams = this._streams.size;

    this.emit('stream:closed', { streamId, session });

    console.log(`[AIPStreaming] Stream closed: ${streamId} (duration: ${session.duration}ms, chunks: ${session.statistics.chunksSent})`);

    return true;
  }

  /**
   * 取消流
   *
   * @param {string} streamId - 流ID
   * @param {string} [reason] - 取消原因
   * @returns {boolean}
   */
  cancelStream(streamId, reason) {
    const session = this._streams.get(streamId);
    if (!session) return false;

    session.state = 'cancelled';
    session.cancelReason = reason;
    session.cancelledAt = Date.now();

    this._streams.delete(streamId);
    this._metrics.activeStreams = this._streams.size;

    this.emit('stream:cancelled', { streamId, reason });

    return true;
  }

  // ========== 数据发送 ==========

  /**
   * 发送数据块
   *
   * @param {string} streamId - 流ID
   * @param {*} data - 数据内容
   * @param {Object} [options] - 发送选项
   * @returns {Promise<StreamChunk>} 发送的块对象
   */
  async sendChunk(streamId, data, options = {}) {
    if (this._destroyed) {
      throw new StreamingError('STREAM_CLOSED', 'Stream manager has been destroyed', { streamId, operation: 'sendChunk' });
    }

    if (!streamId || typeof streamId !== 'string') {
      throw new StreamingError('INVALID_INPUT', 'streamId must be a non-empty string', { operation: 'sendChunk' });
    }

    const session = this._streams.get(streamId);
    if (!session) {
      throw new StreamingError('STREAM_NOT_FOUND', `Stream not found: ${streamId}`, { streamId });
    }

    if (!['active', 'initialized'].includes(session.state)) {
      throw new StreamingError('STREAM_CLOSED', `Stream is ${session.state}`, { streamId, state: session.state });
    }

    await this._enforceBackpressure(session);

    const sequenceNumber = session.sequenceNumber++;
    const timestamp = Date.now();

    let content = data;
    let contentLength = 0;
    if (typeof data === 'object' && data !== null) {
      try {
        content = JSON.stringify(data);
        contentLength = Buffer.byteLength(content);
      } catch (error) {
        throw new StreamingError('SERIALIZATION_ERROR', 'Failed to serialize object data', { 
          streamId, 
          originalError: error.message 
        });
      }
    } else if (data !== null && data !== undefined) {
      contentLength = Buffer.byteLength(String(content));
    }

    const safeOptions = options && typeof options === 'object' ? options : {};
    
    const chunk = new StreamChunk({
      streamId,
      sequenceNumber,
      timestamp,
      type: safeOptions.type || 'data',
      data: content,
      length: contentLength,
      encoding: safeOptions.encoding || 'utf8',
      isFinal: !!safeOptions.isFinal,
      isFirst: sequenceNumber === 1,
      metadata: safeOptions.metadata && typeof safeOptions.metadata === 'object' ? safeOptions.metadata : {},
    });

    if (session.compression && chunk.length > 1024) {
      chunk.compress();
    }

    session.statistics.chunksSent++;
    session.statistics.bytesSent += chunk.length;
    session.lastActivityAt = timestamp;

    if (chunk.isFinal) {
      session.state = 'completing';
    }

    this._metrics.totalChunksSent++;
    this._metrics.totalBytesTransferred += chunk.length;

    this.emit('chunk:sent', { streamId, chunk });

    return chunk;
  }

  /**
   * 批量发送多个数据块
   *
   * @param {string} streamId - 流ID
   * @param {Array} dataArray - 数据数组
   * @returns {Promise<Array<StreamChunk>>}
   */
  async sendChunks(streamId, dataArray) {
    if (!Array.isArray(dataArray) || dataArray.length === 0) {
      throw new StreamingError('INVALID_INPUT', 'dataArray must be a non-empty array', { streamId });
    }

    const chunks = [];
    for (let i = 0; i < dataArray.length; i++) {
      if (this._destroyed) {
        throw new StreamingError('STREAM_CLOSED', 'Stream manager has been destroyed', { streamId });
      }
      const isFinal = i === dataArray.length - 1;
      const chunk = await this.sendChunk(streamId, dataArray[i], { isFinal });
      chunks.push(chunk);
    }
    return chunks;
  }

  /**
   * 发送心跳包
   *
   * @param {string} streamId - 流ID
   * @returns {StreamChunk}
   */
  sendHeartbeat(streamId) {
    if (this._destroyed) return null;

    const session = this._streams.get(streamId);
    if (!session || session.state === 'destroyed') return null;

    return new StreamChunk({
      streamId,
      sequenceNumber: session.sequenceNumber++,
      timestamp: Date.now(),
      type: 'heartbeat',
      data: null,
      length: 0,
    });
  }

  // ========== 背压控制 ==========

  /**
   * 强制执行背压控制
   * @private
   */
  async _enforceBackpressure(session) {
    if (this._destroyed || session.state === 'cancelled' || session.state === 'failed') {
      return;
    }

    const unackedCount = session.sequenceNumber - session.backpressure.lastAckedSequence - 1;

    if (unackedCount >= session.backpressure.windowSize) {
      session.statistics.backpressureEvents++;

      return new Promise((resolve) => {
        const timeout = setTimeout(() => {
          resolve();
          this.emit('backpressure:timeout', { streamId: session.streamId });
        }, session.timeouts.idle || 10000);

        const cleanup = () => {
          clearTimeout(timeout);
          session.removeListener('ack', onAck);
        };

        const onAck = (ackSeq) => {
          cleanup();
          resolve();
        };

        session.once('ack', onAck);

        session._backpressureCleanup = cleanup;
      });
    }
  }

  /**
   * 处理ACK确认
   *
   * @param {string} streamId - 流ID
   * @param {number} acknowledgedSequence - 已确认的序列号
   */
  acknowledge(streamId, acknowledgedSequence) {
    const session = this._streams.get(streamId);
    if (!session) return;

    session.backpressure.lastAckedSequence = Math.max(
      session.backpressure.lastAckedSequence,
      acknowledgedSequence
    );

    this.emit('ack', acknowledgedSequence);
  }

  // ========== 查询与统计 ==========

  /**
   * 获取所有活跃的流
   *
   * @returns {Array<StreamSession>}
   */
  getActiveStreams() {
    return Array.from(this._streams.values());
  }

  /**
   * 获取统计信息
   *
   * @returns {Object}
   */
  getMetrics() {
    return {
      ...this._metrics,
      activeStreams: this._streams.size,
      uptime: process.uptime(),
    };
  }

  /**
   * 更新流结束时的指标
   * @private
   */
  _updateMetrics(session) {
    const duration = session.duration || (Date.now() - session.createdAt);
    const totalDuration = this._metrics.averageStreamDuration * (this._metrics.totalStreamsCreated - 1);
    this._metrics.averageStreamDuration = (totalDuration + duration) / this._metrics.totalStreamsCreated;
  }

  // ========== 心跳监控 ==========

  /**
   * 启动心跳监控定时器
   * @private
   */
  _startHeartbeatMonitor() {
    this._heartbeatTimer = setInterval(() => {
      if (this._destroyed) return;
      
      const now = Date.now();
      for (const [streamId, session] of this._streams.entries()) {
        if (now - session.lastActivityAt > this.options.idleTimeout) {
          this.emit('stream:idle', { streamId, idleTime: now - session.lastActivityAt });
        }

        if (this.options.heartbeatInterval > 0 && session.state === 'active') {
          this.sendHeartbeat(streamId);
        }
      }
    }, this.options.heartbeatInterval).unref();
  }

  destroy() {
    if (this._destroyed) return;

    this._destroyed = true;

    const streamsToClose = Array.from(this._streams.keys());
    let closedCount = 0;

    for (const streamId of streamsToClose) {
      try {
        if (this.closeStream(streamId, { reason: 'manager_destroyed' })) {
          closedCount++;
        }
      } catch (error) {
        console.error(`[AIPStreaming] Error closing stream ${streamId} during destroy:`, error.message);
      }
    }

    if (this._heartbeatTimer) {
      clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = null;
    }

    this.removeAllListeners();
    
    console.log(`[AIPStreaming] Manager destroyed. Closed ${closedCount}/${streamsToClose.length} streams`);
  }

  get isDestroyed() {
    return this._destroyed;
  }
}

/**
 * StreamSession - 流会话类
 */
class StreamSession extends EventEmitter {
  constructor(options) {
    super();
    Object.assign(this, options);

    this.streamId = options.streamId;
    this.parentId = options.parentId;
    this.mode = options.mode;
    this.contentType = options.contentType;
    this.compression = options.compression;

    this.timeouts = options.timeouts;
    this.backpressure = options.backpressure;
    this.metadata = options.metadata;

    this.state = 'initialized';
    this.createdAt = Date.now();
    this.sequenceNumber = 0;
    this.lastActivityAt = this.createdAt;

    this.statistics = {
      chunksSent: 0,
      bytesSent: 0,
      backpressureEvents: 0,
      retries: 0,
    };

    this.finalMetadata = {};
    this.cancelReason = null;
    this.cancelledAt = null;
    this.completedAt = null;
    this.duration = null;

    this.timeoutTimer = null;

    if (this.timeouts.total > 0) {
      this.timeoutTimer = setTimeout(() => {
        this.state = 'failed';
        this.emit('error', { code: 'STREAM_TIMEOUT', message: 'Stream exceeded maximum duration' });
      }, this.timeouts.total).unref();
    }
  }

  destroy() {
    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = null;
    }

    if (this._backpressureCleanup) {
      this._backpressureCleanup();
      this._backpressureCleanup = null;
    }

    this.removeAllListeners();
    this.state = 'destroyed';
  }
}

/**
 * StreamChunk - 流数据块类
 */
class StreamChunk {
  constructor(options) {
    this.streamId = options.streamId;
    this.sequenceNumber = options.sequenceNumber;
    this.timestamp = options.timestamp;
    this.type = options.type; // data | heartbeat | error | control
    this.data = options.data;
    this.length = options.length;
    this.encoding = options.encoding;
    this.isFinal = options.isFinal;
    this.isFirst = options.isFirst;
    this.metadata = options.metadata || {};

    this.compressed = false;
    this.originalLength = options.length;
  }

  /**
   * 压缩数据（使用gzip）
   */
  compress() {
    if (this.compressed || !this.data) return;

    try {
      const buffer = Buffer.from(this.data, this.encoding);
      this.data = zlib.gzipSync(buffer).toString('base64');
      this.originalLength = this.length;
      this.length = this.data.length;
      this.compressed = true;
      this.encoding = 'base64';
    } catch (error) {
      console.error('[AIPStream] Compression failed:', error.message);
    }
  }

  /**
   * 解压缩数据
   */
  decompress() {
    if (!this.compressed || !this.data) return;

    try {
      const buffer = Buffer.from(this.data, 'base64');
      this.data = zlib.gunzipSync(buffer).toString('utf8');
      this.length = this.originalLength;
      this.compressed = false;
      this.encoding = 'utf8';
    } catch (error) {
      console.error('[AIPStream] Decompression failed:', error.message);
    }
  }

  /**
   * 序列化为可传输格式
   *
   * @returns {Object}
   */
  toTransportFormat() {
    return {
      header: {
        streamId: this.streamId,
        sequenceNumber: this.sequenceNumber,
        timestamp: this.timestamp,
        type: this.type,
        isFinal: this.isFinal,
        isFirst: this.isFirst,
        compressed: this.compressed,
        originalLength: this.originalLength,
      },
      payload: {
        data: this.data,
        length: this.length,
        encoding: this.encoding,
      },
      metadata: this.metadata,
    };
  }
}

/**
 * StreamingError - 流式通信错误类
 */
class StreamingError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'StreamingError';
    this.code = code;
    this.details = details;
  }
}

module.exports = {
  AIPStreamingManager,
  StreamSession,
  StreamChunk,
  StreamingError,
};
