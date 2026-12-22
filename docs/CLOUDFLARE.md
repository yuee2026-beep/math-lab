# Cloudflare 部署说明

项目 14447 的 Worker 通过 LAB 绑定使用单个 SQLite Durable Object。教师工作台和学生端共用 GitHub Pages 来源。生产凭据配置完成前，仅教师登录、空队列和审计功能开放。学生端继续使用本地体验模式。

- 运行 wrangler deploy --keep-vars 部署，保留现有机密。禁止把 .dev.vars、令牌或数据库提交到仓库。
- TOKEN_ENCRYPTION_KEY 是持久保存的 32 字节随机密钥的 Base64 编码。更换会导致已有平台令牌无法解密。
- 教师账号为 yuee，内部记录保留原始用户 ID。首次使用需通过管理员电脑生成的 10 分钟签名链接设置新密码。设置成功后链接失效，修改密码会注销全部教师会话。更换 TEACHER_KEY_HASH 会重置账号并要求重新设置密码。TEACHER_KEY_HASH 是随机生成的 32 字节凭证经 Base64 编码后再计算的 SHA-256 小写十六进制摘要。不得使用人工选择的低熵密码。
- 在 Cloudflare Worker 的 Secrets 配置 ILAB_APPID、ILAB_SECRET。确认生产授权、数据存放要求和校园网络访问后设置 ILAB_PRODUCTION_APPROVED=true。不要填沙箱 APPID 10000。
- 当 /api/health 返回 production 和项目 14447 后，在仓库执行 node scripts/connect-pages.mjs https://math-lab-14447.mojing-math-lab.workers.dev production 并发布更新后的 config.json。用授权账号完成一次正式登录和回传核验。
- 评分和学生重新登录会触发 Durable Object alarm 处理队列。通过教师工作台核对结果和附件回执。定期检查存储容量、请求量和错误率。

## 访问统计与系统资源监控

- 学生页按每次加载计一次访问。每日随机浏览器标识用于当日去重，统计与学校身份分表。支持 GPC 和 DNT，未启用统计的访问不计入。来源由票据存在与否和来源类别推断，不保存网址或票据。统计为客户端上报，不能用作成绩依据。
- 每五分钟、隐藏页面与提交时更新单条访问摘要。保留 UTC 当天及前 29 天，按日汇总后清除原始摘要。汇总不含浏览器标识。登录、教学活动和评阅不受此清理影响。
- 使用现有 SQLite Durable Object。每日最多接受 5000 次访问摘要写入，接近免费限制自动暂停统计。请求、读写估算不含其他应用和全部平台开销，不是计费数据。实际额度以 Cloudflare 为准，超出免费限额可能导致服务拒绝请求。
- 学习计时每 90 秒更新，切换环节由服务器结束前一步。提示和保存操作最多合并 8 项或等待 5 秒，页面隐藏或切换时立即发送。服务端仍限制单次累计时长为 120 秒。
