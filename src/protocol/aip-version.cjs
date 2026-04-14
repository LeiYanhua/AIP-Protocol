'use strict';

const semver = require('semver');

/**
 * AIPVersionManager - AIP 版本管理器
 *
 * 功能:
 * 1. 版本协商（选择双方都支持的最高版本）
 * 2. 消息级版本适配（自动转换消息格式）
 * 3. 兼容性矩阵管理
 * 4. 废弃功能警告
 *
 * @module AIPVersion
 * @version 1.0.0
 */

class AIPVersionManager {
  constructor() {
    this.SUPPORTED_VERSIONS = ['1.0.0', '1.1.0'];

    const v100Features = ['basic_messaging', 'intent_system', 'role_system'];

    this.COMPATIBILITY_MATRIX = {
      '1.0.0': {
        canCommunicateWith: ['1.0.0', '1.1.0'],
        autoUpgradeTo: '1.1.0',
        deprecatedFeatures: [],
        breakingChanges: [],
        newFeatures: v100Features,
      },
      '1.1.0': {
        canCommunicateWith: ['1.0.0', '1.1.0'],
        autoUpgradeTo: null,
        deprecatedFeatures: ['legacy_capability_format'],
        breakingChanges: [],
        newFeatures: [
          ...v100Features,
          'streaming_support',
          'security_v2',
          'error_handling_v2',
        ],
      },
    };

    this.ADAPTERS = {
      '1.0.0→1.1.0': [
        this._adaptStreamingSupport.bind(this),
        this._adaptSecurityV2.bind(this),
        this._migrateLegacyCapabilities.bind(this),
      ],
    };
  }

  /**
   * 协商双方使用的最高兼容版本
   *
   * @param {Array<string>} clientVersions - 客户端支持的版本列表
   * @param {Array<string>} serverVersions - 服务端支持的版本列表
   * @returns {Object} 协商结果
   */
  negotiate(clientVersions, serverVersions) {
    const intersection = clientVersions.filter(v =>
      serverVersions.includes(v) && this.SUPPORTED_VERSIONS.includes(v)
    );

    if (intersection.length === 0) {
      return {
        success: false,
        error: 'VERSION_INCOMPATIBLE',
        message: `No compatible version found. Client: [${clientVersions}], Server: [${serverVersions}]`,
        suggestion: 'Upgrade client or server to support a common version',
      };
    }

    const selectedVersion = this._selectHighestCompatible(intersection);
    const capabilities = this.COMPATIBILITY_MATRIX[selectedVersion];

    return {
      success: true,
      version: selectedVersion,
      capabilities,
      negotiationMetadata: {
        clientVersions,
        serverVersions,
        allCompatible: intersection,
        selectedAt: Date.now(),
        autoUpgradeTarget: capabilities.autoUpgradeTo,
      },
    };
  }

  /**
   * 将消息从源版本转换为目标版本
   *
   * @param {Object} message - AIP消息
   * @param {string} fromVersion - 源版本
   * @param {string} toVersion - 目标版本
   * @returns {Object} 转换后的消息
   */
  adaptMessage(message, fromVersion, toVersion) {
    if (fromVersion === toVersion) return message;

    const adapterKey = `${fromVersion}→${toVersion}`;
    const adapters = this.ADAPTERS[adapterKey];

    if (!adapters || adapters.length === 0) {
      console.warn(`[AIPVersion] No adapter found for ${adapterKey}, returning original message`);
      return message;
    }

    let adaptedMessage = JSON.parse(JSON.stringify(message));

    for (const adapter of adapters) {
      adaptedMessage = adapter(adaptedMessage);
    }

    adaptedMessage.header.versionAdaptation = {
      originalVersion: fromVersion,
      targetVersion: toVersion,
      adaptationPath: adapters.map(a => a.name || 'anonymous'),
      adaptedAt: Date.now(),
    };

    return adaptedMessage;
  }

  /**
   * 检查版本是否被废弃
   *
   * @param {string} version - 版本号
   * @returns {Object|null} 废弃信息（如果已废弃）
   */
  checkDeprecation(version) {
    const latestVersion = this.getLatestVersion();

    if (semver.lt(version, latestVersion)) {
      return {
        deprecated: true,
        currentVersion: version,
        recommendedUpgrade: latestVersion,
        supportEndDate: this._calculateSupportEndDate(version),
        warning: `Version ${version} is outdated. Consider upgrading to ${latestVersion}`,
      };
    }

    return null;
  }

  /**
   * 获取最新稳定版本
   *
   * @returns {string}
   */
  getLatestVersion() {
    return this.SUPPORTED_VERSIONS.sort(semver.rcompare)[0];
  }

  /**
   * 获取版本的功能列表
   *
   * @param {string} version - 版本号
   * @returns {Array<string>}
   */
  getVersionFeatures(version) {
    const info = this.COMPATIBILITY_MATRIX[version];
    return info ? info.newFeatures : [];
  }

  // ========== 私有方法 ==========

  _selectHighestCompatible(versions) {
    return versions.sort(semver.rcompare)[0];
  }

  _calculateSupportEndDate(version) {
    const versionInfo = this.COMPATIBILITY_MATRIX[version];
    if (!versionInfo) return null;

    const now = new Date();
    const supportDuration = semver.minor(version) === 0 ? 365 : 180; // 主版本支持1年，次版本6个月
    const endDate = new Date(now.getTime() + supportDuration * 24 * 60 * 60 * 1000);

    return endDate.toISOString().split('T')[0];
  }

  _adaptStreamingSupport(message) {
    if (!message.control?.streaming) {
      message.control = message.control || {};
      message.control.streaming = {
        enabled: false,
        chunkCount: 0,
        totalChunks: null,
      };
    }
    return message;
  }

  _adaptSecurityV2(message) {
    if (!message.header.security?.integrity) {
      message.header.security = message.header.security || {};
      message.header.security.integrity = {
        algorithm: null,
        signature: null,
        signedFields: [],
      };
    }
    return message;
  }

  _migrateLegacyCapabilities(message) {
    if (message.payload.capabilities?.offered) {
      message.payload.capabilities.offered = message.payload.capabilities.offered.map(cap => ({
        ...cap,
        version: cap.version || '1.0',
        deprecation: null,
        experimental: false,
        since: cap.since || '1.0.0',
      }));
    }
    return message;
  }
}

module.exports = AIPVersionManager;
