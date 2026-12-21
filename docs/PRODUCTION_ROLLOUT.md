# 原型部署与生产接入

## GitHub Pages 原型

- 仓库：`yuee2026-beep/math-lab`。
- 默认分支：`main`。
- Pages 预期地址：`https://yuee2026-beep.github.io/math-lab/`。
- 只发布 `dist/`。前端保持 `mode: prototype` 和 `ilab.enabled: false`。
- 推送触发测试、构建和发布；仓库所有者需将 Pages 来源设置为 GitHub Actions。
- 发布前确认页面没有真实学生记录、平台令牌或服务端密钥。

## 正式版本的组成

前端继续由 GitHub Pages 托管。新增轻量托管后端负责平台认证、会话和上传，不建设学生成绩数据库，也不增加自建 MATLAB 执行服务器。

1. 学生从 iLAB 的已注册入口进入，前端将 ticket 交给后端。
2. 后端按项目适用的官方规范，使用 APPID 和 SECRET 完成签名并交换学生身份及平台 token。
3. 后端建立短期受保护会话；前端增加会话恢复，刷新后重新获取已核验身份，并关联该学生的本地草稿。
4. 学生确认四题最终代码后，前端冻结提交快照并发送后端。
5. 后端以真实会话身份映射 iLAB 字段、上传完整代码/报告及学习步骤，再返回真实接收回执。
6. 教师在 iLAB 评分；成绩回读需要额外接口支持，不能仅凭上传地址实现。

## 接入前需要确认

- 获配的 APPID 和 SECRET。SECRET 只通过托管平台的秘密设置配置。
- 注册的实验启动 URL，以及平台是顶层打开、新标签页打开还是 iframe 嵌入。
- 测试账号/测试环境、实际 token 和上传接口合同、token 有效期与刷新方式。
- 四题源码如何作为报告正文或附件传送，允许的文件类型和大小。
- 教师后批阅时，必填成绩、完成状态和后续修改的正确规则。
- 步骤字段、用时、唯一尝试标识、重复回传和接收状态查询规则。
- 后端托管账号、对外 API 地址、允许的前端来源和会话策略。GitHub Pages 自身不执行后端认证代码。

GitHub Pages 默认域名和独立托管后端可能跨站点，不能未经验证就依赖第三方 Cookie。优先核对学校域名与平台打开方式，再确定同站点 Cookie 或其他经过验证的会话方案。

## 启用前验证

- 正常 ticket、无效/过期 ticket、会话恢复、token 过期后的重新进入。
- 学生 A、B 共用设备时草稿与正式身份保持隔离；学生不能通过修改前端身份字段代交他人结果。
- 源码、观察和实际步骤正确到达平台；不将教学参考图作为学生运行输出。
- 网络超时、明确失败和重复提交分别处理；仅在平台确认接收后显示成功。
- 最后配置前端 backendBaseUrl 和路径，测试通过后才切换为 connected。

当前状态：原型前端与适配接口已存在；正式后端、平台测试和线上发布需分别验证。

参考：[GitHub Pages 发布来源](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)、[iLAB 接入文档](https://www.ilab-x.com/wiki/v2)。
