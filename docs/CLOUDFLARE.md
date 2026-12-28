# Cloudflare 部署说明

项目 14447 的五项实验共用 math-lab-14447 Worker 和 LAB 绑定。主对象保存 SQLite 数据，平台请求通过独立的转发对象发送。教师工作台与学生端均由 GitHub Pages 发布。

- 运行 wrangler deploy --keep-vars 部署，保留现有机密。禁止把 .dev.vars、令牌或数据库提交到仓库。
- TOKEN_ENCRYPTION_KEY 是持久保存的 32 字节随机密钥的 Base64 编码。更换会导致已有平台令牌无法解密。
- 教师账号沿用现有数据库标识。首次使用需通过管理员电脑生成的 10 分钟签名链接设置新密码。设置成功后链接失效，修改密码会注销全部教师会话。更换 TEACHER_KEY_HASH 会重置账号并要求重新设置密码。TEACHER_KEY_HASH 是随机生成的 32 字节凭证经 Base64 编码后再计算的 SHA-256 小写十六进制摘要。不得使用人工选择的低熵密码。
- 在 Cloudflare Worker 的 Secrets 配置 ILAB_APPID、ILAB_SECRET。确认生产授权、数据存放要求和校园网络访问后设置 ILAB_PRODUCTION_APPROVED=true。不要填沙箱 APPID 10000。
- 使用 /api/health 核对环境与项目编号。前端连接地址见 [config.json](../config.json)，日常发布保持现有服务地址。
- 评分和学生重新登录会触发 Durable Object alarm 处理队列。通过教师工作台核对结果和附件回执。定期检查存储容量、请求量和错误率。

## 访问统计与系统资源监控

- 学生页按每次加载计一次访问。每日随机浏览器标识用于当日去重，统计与学校身份分表。支持 GPC 和 DNT，未启用统计的访问不计入。来源由票据存在与否和来源类别推断，不保存网址或票据。统计为客户端上报，不能用作成绩依据。
- 每五分钟、隐藏页面与提交时更新单条访问摘要。保留 UTC 当天及前 29 天，按日汇总后清除原始摘要。汇总不含浏览器标识。登录、教学活动和评阅不受此清理影响。
- 使用现有 SQLite Durable Object。每日最多接受 5000 次访问摘要写入，接近免费限制自动暂停统计。请求、读写估算不含其他应用和全部平台开销，不是计费数据。实际额度以 Cloudflare 为准，超出免费限额可能导致服务拒绝请求。
- 学习计时每 90 秒更新，切换环节由服务器结束前一步。提示和保存操作最多合并 8 项或等待 5 秒，页面隐藏或切换时立即发送。服务端仍限制单次累计时长为 120 秒。

## 存储与免费额度

单次请求上限为 3 MB。超过 32 KiB 的报告压缩后拆分写入 submission_parts，评阅列表仅读取摘要。预计写入后超过 950 MB 时，服务会拒绝新报告，已有成绩和报告保留。接近阈值时请提前安排归档并核实备份。

免费计划的单个 SQLite 对象上限为 1 GB。Worker 请求和 Durable Object 请求各有每日额度，还需监测执行时长和数据库读写。以 [Workers 限制](https://developers.cloudflare.com/workers/platform/limits/)、[Durable Objects 计量](https://developers.cloudflare.com/durable-objects/platform/pricing/)和[单对象限制](https://developers.cloudflare.com/durable-objects/platform/limits/)为准。

## 学生并发控制

共用的 SQLite 表 student_access 按学生标识去重，通过事务限制五项实验最多同时接纳 50 名学生。按入队顺序预留空位，前五位每 15 秒检查一次，其他位置每 30 秒检查一次。停止轮询 90 秒后，等候记录失效。已入场学生的操作续期与计时心跳分开，连续 10 分钟无操作即失效。提交入库和席位释放在同一事务内完成。过期记录在后续申请时清理。

排队检查和操作续期消耗现有请求额度。限制并发人数无法保证每天的总请求量，请结合控制台的实际使用量安排班次。
