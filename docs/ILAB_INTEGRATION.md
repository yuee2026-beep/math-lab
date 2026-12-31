# iLAB 与本站数据库接入

兰州大学人工智能辅助工程建模与优化设计虚拟仿真实验系统使用 iLAB 项目 14447。项目编号与应用 APPID 独立。五项实验共用平台登记的英文项目名称，childProjectTitle 标识实验名称，originId 唯一标识每份提交。

## 工作流

1. iLAB 整页/新标签页启动实验并传入 ticket。
2. 前端清除地址中的票据，将其发往服务端。后端按官方签名规则核验身份、保管平台 token，并签发短期本站 Bearer 会话。
3. 登录后的真实学习事件由服务器计时。每项实验至少需要十个有用时的步骤和已确认的 AI 使用声明。实验一检查四份代码，实验二至五分别检查任务、报告及相应计算数据。学生身份与步骤以服务端记录为准。
4. 提交固定快照保存到SQLite 数据库，产生“本站提交回执”，进入待教师评阅队列。此时不产生 iLAB 完成成绩，也不提交占位零分。
5. 教师在本站工作台填写总分、各步骤成绩和反馈，明确确认发布。最终评阅锁定，进入持久回传队列。
6. 后端先发送结果，再上传包含代码、观察、AI 声明和教师反馈的 UTF-8 文本报告；分别记录真实回执。学生在本站查看反馈与回传状态。

## 本站 API

- POST /api/ilab/auth：请求 ticket；返回核验后的 student、本站 sessionToken 与有效期，不返回平台 token。
- GET /api/session、POST /api/logout：恢复及撤销本站会话。
- POST /api/student/access 仅供已认证学生使用。join 申请席位或查询排队位置，touch 根据实际操作续期，cancel 撤销等候。返回 active、waiting、inactive 或 cancelled。等待状态包含 position、limit 和 retryMs。
- POST /api/activity：attemptId、kind（start/heartbeat/stop/save/hint）、stepId。用服务端时钟计算；单次心跳空档最多计入 120 秒。
- POST /api/ilab/submissions：请求 snapshot；成功回执的 destination 为 review-database，不能视作 iLAB 接收。
- GET /api/submissions、GET /api/submissions/:id：仅能读取当前学生自己的记录。
- POST /api/submissions/:id/sync：已评阅记录可核对并重试回传。
- POST /api/teacher/login：独立教师凭据，短期会话。学生平台身份不能提升为教师。
- GET /api/teacher/submissions：分页、姓名/账号及状态过滤。
- POST /api/teacher/submissions/:id/grade：最终总分、逐步分数、反馈和 confirmFinal；只允许一次发布。
- POST /api/teacher/submissions/:id/sync、GET .../report：回传和报告下载。
- GET /api/teacher/seats 返回五项实验的实时占用人数、等候人数、席位上限和服务器统计时间，仅教师可查。
- GET /api/teacher/audit：分页查看登录、交互与发布/回传审计。

本站 Bearer 会话保存在当前标签页 sessionStorage；数据库仅保存其摘要。平台 token 使用 Node.js AES-256-GCM 加密保存，密钥在私密环境中配置。跨源前端使用明确 CORS 来源列表，不依赖第三方 Cookie。

## 平台接口与数据约束

- token、token/refresh、data_upload、data_get、attachment_upload 均在 /open/api/v2/ 下。仅服务端调用。
- 签名为官方规定的大写 MD5；使用原始票据/token 拼接，出站查询参数再编码。URLSearchParams 已解码前端 ticket，后端不再次解码。
- status=1 完成记录不能修改。因此必须先由教师确定成绩再回传。更正已发布成绩需项目管理员另行处理，不自动制造另一次实验或覆盖已完成记录。
- 平台 token 通常有效 24 小时，只能使用原始 token 刷新，最多两次。延迟评阅可能需要学生从 iLAB 重新进入；本站成绩已保存且仍可查看。
- 每份完成记录至少十步；步骤使用真实服务器事件，不能为满足数量编造步骤和时长。
- 教师发布成绩时选择学生声明（默认）或系统估算。系统仅统计本站请求打开工具的次数，排除仅复制操作，不能核实实际发送次数或站外使用。未采集记录的旧报告仅支持学生声明。
- `ai_data` 包含次数、模型、版本、部署方式、提供方、使用场景和估算说明。零次时模型和场景为空数组。原始操作记录不回传。模型预填值在 `scripts/ai-common.js` 中维护，依据公开发布的 [豆包 Seed 2.0 Pro](https://developer.volcengine.com/articles/7610285824933445675)、[DeepSeek V4-Flash](https://api-docs.deepseek.com/updates/)、[Kimi K3](https://www.moonshot.cn/) 和 [Qwen 3.6-Plus](https://www.alibabacloud.com/en/press-room/alibaba-unveils-qwen3-6-plus-to-accelerate-agentic?_p_lc=1)。这些型号未经会话验证。学生可在提交前更正，两个来源均采用对应工具的更正值。提交时保存两份数据，后续默认值变动不会覆盖已有记录。
- 结果、报告为两个接口；报告上限按官方文档 5 MB，本站生成内容限制 4.5 MB。结果编号只用字母、数字、下划线。
- 每次重试先通过 data_get 查询 originId；相同结果只补缺失报告，不同结果停止。无法确认的网络错误不会显示同步成功。
- 生产由 SQLite Durable Object 处理。同一学生的回传串行执行。校内独立部署使用单个 Node.js 进程和持久化 SQLite 数据库。不要直接配置多个副本共享该 SQLite 文件。

## 环境隔离

mock 只允许回环访问，使用独立数据库和模拟适配器。sandbox 只请求官方公共测试 IP，使用公开测试凭据，且要求明确确认 HTTP 测试。production 固定请求 https://www.ilab-x.com ，必须显式批准上线。三个模式的学生命名空间与数据库路径分别隔离。

操作步骤见 [后端设置](BACKEND_SETUP.md)。

来源：[官方 v2 文档](https://www.ilab-x.com/wiki/v2)、[测试对接](https://www.ilab-x.com/wiki/v2#2-1)、[结果回传](https://www.ilab-x.com/wiki/v2#6)、[报告](https://www.ilab-x.com/wiki/v2#7)、[结果查询](https://www.ilab-x.com/wiki/v2#8)、[AI 说明](https://www.ilab-x.com/wiki/v2#1-3)。
