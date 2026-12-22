# Cloudflare 部署说明

项目 14447 的 Worker 通过 LAB 绑定使用单个 SQLite Durable Object。教师工作台和学生端共用 GitHub Pages 来源。生产凭据配置完成前，仅教师登录、空队列和审计功能开放。学生端继续使用本地体验模式。

- 运行 wrangler deploy --keep-vars 部署，保留现有机密。禁止把 .dev.vars、令牌或数据库提交到仓库。
- TOKEN_ENCRYPTION_KEY 是持久保存的 32 字节随机密钥的 Base64 编码。更换会导致已有平台令牌无法解密。
- 教师账号为 yuee，内部记录保留原始用户 ID。首次使用需通过管理员电脑生成的 10 分钟签名链接设置新密码。设置成功后链接失效，修改密码会注销全部教师会话。更换 TEACHER_KEY_HASH 会重置账号并要求重新设置密码。TEACHER_KEY_HASH 是随机生成的 32 字节凭证经 Base64 编码后再计算的 SHA-256 小写十六进制摘要。不得使用人工选择的低熵密码。
- 在 Cloudflare Worker 的 Secrets 配置 ILAB_APPID、ILAB_SECRET。确认生产授权、数据存放要求和校园网络访问后设置 ILAB_PRODUCTION_APPROVED=true。不要填沙箱 APPID 10000。
- 当 /api/health 返回 production 和项目 14447 后，在仓库执行 node scripts/connect-pages.mjs https://math-lab-14447.mojing-math-lab.workers.dev production 并发布更新后的 config.json。用授权账号完成一次正式登录和回传核验。
- 评分和学生重新登录会触发 Durable Object alarm 处理队列。通过教师工作台核对结果和附件回执。定期检查存储容量、请求量和错误率。
