# AIP Protocol Security Advisory Template

> **模板版本**: 1.0  
> **适用范围**: 所有安全漏洞报告  
> **响应时间目标**: 
> - Critical: 24小时内发布补丁
> - High: 7天内发布补丁
> - Medium: 30天内发布补丁
> - Low: 下个版本周期

---

## 🔒 Security Policy Overview (安全策略概览)

### 安全承诺

AIP Protocol团队承诺:

1. **及时响应**: 收到漏洞报告后48小时内确认
2. **透明公开**: 所有修复后的漏洞将公开披露
3. **协调披露**: 严重漏洞将与发现者协调发布时间
4. **持续监控**: 主动监控安全社区和CVE数据库

### 已知安全状态

| 类别 | 状态 | 最后评估日期 |
|------|------|-------------|
| 加密算法 | ✅ 使用行业推荐算法 | 2026-04-14 |
| 密钥管理 | ✅ E2EE + 前向保密 | 2026-04-14 |
| 输入验证 | ✅ 全面的类型检查 | 2026-04-14 |
| 注入防护 | ✅ 参数化查询/白名单 | 2026-04-14 |
| 审计日志 | ✅ 链式哈希防篡改 | 2026-04-14 |
| 认证机制 | ✅ MFA + 双人规则 | 2026-04-14 |

---

## 🐛 漏洞报告流程

### Step 1: 发现漏洞

**如果您发现安全漏洞，请通过以下方式报告**:

- **Email**: 381288868@qq.com
- **PGP Key**: [从官网获取]
- **Bug Bounty**: [链接到HackerOne/Immunefi]

**请包含以下信息**:
1. 漏洞描述和复现步骤
2. 影响范围（哪些用户/部署受影响）
3. 建议的修复方案（如有）
4. 您的联系信息（用于致谢）

### Step 2: 确认与分类

收到报告后，我们将在 **48小时内**:

1. ✅ 确认收到
2. 📊 分类评级 (Critical/High/Medium/Low)
3. 🔍 开始内部复现和验证
4. 📅 给出初步修复时间表

### Step 3: 修复与发布

#### Critical / High 漏洞

```
Day 0:   收到漏洞报告
Day 1:   确认 + 分类 + 开始修复
Day 3:   内部测试完成
Day 5:   发布安全补丁 (patch/minor version)
Day 7:   公开披露 (与报告者协调后)
```

#### Medium / Low 漏洞

```
Week 1:  收到 + 确认
Week 2-3: 排入开发计划
Week 4:  发布修复 (随下一个minor/patch版本)
```

### Step 4: 公开披露

所有修复的漏洞将通过以下渠道公开:

1. **GitHub Security Advisories** (GHSA)
2. **CVE编号分配** (如适用)
3. **版本记录**: 在版本发布时同步更新
4. **本文件更新**

---

## 📋 Security Advisory 模板

当需要发布安全公告时，使用以下格式：

```markdown
# [SECURITY-YYYY-NNNN] [Title]

## Summary
[简要描述漏洞及其影响]

## Severity
- **CVSS Score**: x.x ([Calculator](https://www.first.org/cvss/calculator/3.0))
- **Impact**: [Confidentiality/Integrity/Availability]
- **Affected Versions**: x.x.x - y.y.z
- **Patched Versions**: y.y.(z+1)+

## Description
[详细技术描述]

## Proof of Concept
[复现步骤（脱敏处理）]

## Mitigation
[临时缓解措施]

## Resolution
[永久修复方案]

## Workarounds
[升级前的临时解决方案]

## Credits
- Discovered by: [Name/Organization]
- Reported on: [Date]
- Coordinated by: [Team member]

## References
- CVE-ID: CVE-YYYY-NNNNN
- GHSA ID: GHSA-xxxx-xxxx-xxxx
- Related Issues: [#issue-number]

## Timeline
- YYYY-MM-DD: Vulnerability reported
- YYYY-MM-DD: Vulnerability confirmed
- YYYY-MM-DD: Fix developed
- YYYY-MM-DD: Patch released
- YYYY-MM-DD: Public disclosure
```

---

## 📊 当前已知漏洞列表

> **状态**: 无已知未修复漏洞  
> **最后检查**: 2026-04-14  

### Historical Vulnerabilities (历史漏洞)

| ID | 标题 | 严重性 | 影响版本 | 修复版本 | 状态 |
|-----|------|--------|----------|----------|------|
| - | (暂无) | - | - | - | - |

---

## 🔧 Security Best Practices Checklist (安全最佳实践清单)

### 部署前必检

- [ ] 使用最新稳定版 (当前: v1.0.0)
- [ ] 启用审计日志 (`auditLogEnabled: true`)
- [ ] 配置MFA认证 (`mfaRequired: true`)
- [ ] 启用双人规则 (`twoPersonRuleForAdmin: true`)
- [ ] 设置合理的会话超时 (`sessionTimeout: 3600000`)
- [ ] 定期轮换密钥 (建议90天)
- [ ] 最小权限原则配置RBAC
- [ ] 启用传输层加密 (TLS 1.3)

### 运行时监控

- [ ] 监控认证失败率 (>10%触发告警)
- [ ] 监控MAC违规事件
- [ ] 监控隐蔽信道检测告警
- [ ] 定期验证审计日志完整性
- [ ] 监控内存/CPU使用异常

---

## 📞 Emergency Contacts (紧急联系方式)

### 安全事件响应

- **紧急安全事件**: 381288868@qq.com
- **一般安全问题**: 381288868@qq.com
- **PGP Fingerprint**: [待添加]

### 安全团队

| 角色 | 姓名 | 联系方式 |
|------|------|----------|
| Security Lead | [待指定] | [待添加] |
| Incident Response | [待指定] | [待添加] |
| Community Liaison | [待指定] | [待添加] |

---

## 🔗 相关资源

- **OWASP Top 10**: https://owasp.org/www-project-top-ten/
- **CVE Database**: https://cve.mitre.org/
- **NIST Cybersecurity Framework**: https://www.nist.gov/cyberframework
- **First.org CVSS**: https://www.first.org/cvss/

---

*本文档是AIP Protocol安全承诺的一部分。我们致力于维护最高安全标准。*
*如有任何安全问题，请立即与我们联系。*
