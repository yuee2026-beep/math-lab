# 学校后端设置与验收

## 当前状态

Node.js24 + SQLite 后端、教师工作台、学生提交/成绩视图已实现。本地 20 项自动测试和模拟浏览器流程通过。官方公共沙箱 API 连通；完整的正常票据认证、真实结果及报告回传尚未验收，生产保持关闭。Docker 模板已提供，本机没有 Docker，未声称构建通过。

## 1. 本机模拟体验

运行 `npm run build` 和 `npm run backend`，打开 `http://127.0.0.1:4192/`。默认 mock 模式仅允许回环地址，通过页面按钮登录合成学生。模拟回执不表示 iLAB 已接收。

教师账号默认不存在。在私密环境文件中设置 `TEACHER_BOOTSTRAP_USERNAME` 和至少 16 字符的 `TEACHER_BOOTSTRAP_PASSWORD`，再启动服务器；仅在账号不存在时创建。文件不能提交到 Git。首次创建后从运行环境移除初始密码。

修改教师密码/增加账号：设置上述私密变量，并运行 `node --env-file=.env.backend backend/admin.mjs set-teacher`。该命令使该教师以前的会话失效。所有实际教师账号应由学校管理员管理，不使用测试密码。

## 2. 官方公共沙箱

从 [官方测试对接文档](https://www.ilab-x.com/wiki/v2#2-1) 获取公用测试 SECRET 与测试账号密码。沙箱 APPID 为 **10000**，测试主机为 **http://39.105.173.29**，课程入口为 `http://39.105.173.29/details/page?id=0`。公开测试环境与生产平台不互通；不能使用生产学生、生产 SECRET 或真实学生作品。

复制 `.env.backend.example` 为私密 `.env.backend`，填入测试凭据、教师初始账号/密码与独立 token 加密密钥。生成密钥：

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

学校 HTTPS 测试服务：设置 `ILAB_ENV=sandbox`、实际 `PUBLIC_ORIGIN=https://...`、独立的 `DATABASE_PATH` 和 `ILAB_ALLOW_INSECURE_SANDBOX=true`。该显式选项仅是对官方公共 HTTP 沙箱的测试许可。

本机测试时可使用以下非秘密配置：

```dotenv
ILAB_ENV=sandbox
HOST=127.0.0.1
PORT=4193
PUBLIC_ORIGIN=http://127.0.0.1:4193
DATABASE_PATH=backend/data/sandbox.sqlite
ILAB_APPID=10000
ILAB_ALLOW_INSECURE_SANDBOX=true
ALLOW_LOOPBACK_TEST_HTTP=true
```

同一私密文件仍需填写测试 SECRET、token 加密密钥、教师初始账户/密码。运行：

```sh
npm run build
node --env-file=.env.backend backend/server.mjs
```

在普通浏览器登录官方测试课程，点击“我要做实验”，填写上述本机实验地址。平台应以 ticket 跳转本站。不要手写票据，也不要使用仅适用于客户端模式的旧密码认证 API。当前 in-app 浏览器阻止打开该 HTTP/IP 测试课程，需人工正常启动这一步；API 可从服务器访问。

学生随后在本站完成十步以上真实操作、保存四题合成测试代码、声明实际 AI 使用并提交。教师从同一服务的 `/teacher/` 登录，核对代码与步骤、评分并发布。最后通过官方查询核对以下证据：

| 检查 | 需记录的证据 |
| --- | --- |
| 票据认证 | 环境、核验出的测试学生账号、成功时间；不记录票据/token |
| 本站接收 | 固定提交编号、四题代码、至少十个有真实用时的步骤 |
| 教师评阅 | 最终总分、各步骤成绩、反馈、发布记录 |
| 结果上传 | 官方结果回执、originId，查询得到的账号/分数/步骤一致 |
| 报告上传 | 独立附件回执，查询得到 attachment；下载核对实际代码/反馈 |
| 恢复 | 报告失败重试、结果超时查询、token 过期、重启保留记录 |

不能仅凭 HTTP200、本站回执、模拟测试或缺少 ticket 的拒绝响应判定官方验收通过。

## 3. 学校正式部署

学校提供 HTTPS 域名、Node24+ 或 Docker、持久数据目录及部署方式。生产密钥在服务器私密文件或学校的秘密管理服务配置。数据库和 token 加密密钥须同时备份，密钥不得放在数据库同一公开目录。

Docker（先测试 sandbox 配置）：

```sh
docker compose -f deploy/compose.yml up -d --build
```

私密环境文件在仓库根 `.env.backend`。Compose 仅将端口发布到主机回环地址，由学校 HTTPS 网关转发。`deploy/nginx.conf.example` 需由 IT 填写实际域名和证书；网关日志格式排除 query，避免记录登录 ticket。监控、上层网关和错误报告也应隐藏票据/token/完整代码。

生产模式仅在官方沙箱验收后设置：`ILAB_ENV=production`、生产 APPID/SECRET、独立数据库和加密密钥，以及 `ILAB_PRODUCTION_APPROVED=true`。生产 API 主机由代码固定，不从学生请求读取。

同域部署可直接注册学校首页为实验入口。保留 GitHub Pages 前端时，根 `config.json` 配置 connected、enabled=true、backendBaseUrl 为学校 HTTPS 来源，并在学校设置 `ALLOWED_FRONTEND_ORIGINS=https://yuee2026-beep.github.io`。APPID/SECRET 仍只在后端。注册 URL 使用站点入口，不把 hash 路由当作 ticket 回调参数。

## 4. 数据与运行

- 使用一个 Node 进程和一个 SQLite 持久数据库，不配置多个副本共享文件；需要扩容时先迁移数据库及队列协调方案。
- 服务器每15秒处理 queued 回传。未知状态、失败、冲突在工作台明确显示，人工核对后可重试；每次重试先查询平台。
- token 通常24小时、原始 token 最多刷新两次。若教师延迟评阅，学生可能需要从 iLAB 重新进入，本站成绩与代码始终保留。
- 最终评阅发布即锁定。更正已发布成绩需走项目管理员流程，不能覆盖 iLAB 完成记录。
- 未提交草稿在浏览器；正式快照、AI 声明、教师反馈、登录/交互/审计及独立回执在学校数据库。保留期限由学校确定。
- 节点退出后必须保留数据库与密钥。正常使用 SIGTERM 停止，并为进行中的网络请求保留足够退出时间。

一致性备份（输出文件必须是新的文件名）：

```sh
node --env-file=.env.backend backend/admin.mjs backup /private-backups/math-lab-unique.sqlite
docker compose -f deploy/compose.yml exec math-lab node backend/admin.mjs backup /data/backups/math-lab-unique.sqlite
```

恢复时先停服务并保留原库，复制备份到新的受限目录，修改 DATABASE_PATH 指向恢复副本再启动；核对提交/成绩/回执与解密能力后再开放服务。

## 5. 发布身份与检查

运行 `npm test`、`npm run build`，再检查 mock、sandbox、production 的配置边界。GitHub Pages 只发布 dist，不上传后端数据库或私密环境文件。

后续提交与推送必须通过 **sharkymoo007-cell**。连接器曾返回集成权限403；未恢复写入能力前不改用所有者浏览器发布。生产切换是独立的学校部署步骤，代码入库本身不等于已经连接生产。
