# iLAB 对接预留

本原型包含前端适配层，尚未实现或部署 iLAB 后端。原型不进行真实平台认证、上传或教师评分。

## 前端配置

在 `config.json` 中配置公共项：

```json
{
  "mode": "connected",
  "ilab": {
    "enabled": true,
    "backendBaseUrl": "https://api.your-domain.example",
    "authPath": "/api/ilab/auth",
    "submitPath": "/api/ilab/submissions",
    "portalUrl": "https://www.ilab-x.com/"
  }
}
```

后端未部署并通过测试之前保持 `prototype`。这里不能放 SECRET。

## 后端配置

APPID、SECRET、本站短期会话密钥、允许的前端来源、确认后的 iLAB 接口地址。`.env.backend.example` 仅描述所需变量。

还需确认注册的实验入口/回调 URL、测试环境与测试账号、实际 API 合同、源码与报告承载格式、未批阅状态写法、重复提交和回执查询规则。APPID 和 SECRET 本身不足以验证整个教学与回传流程。

## 本站 API 约定

以下是我们前端期望的自建适配层合同，不是 iLAB 原始字段声明。

### POST /api/ilab/auth

请求：`{ "ticket": "平台传入的凭据" }`。

后端按官方规范签名、核验学生身份、交换 token，建立受保护的短期会话。

成功响应：

```json
{ "ok": true, "student": { "id": "verified-student-id", "displayName": "学生姓名" } }
```

不向前端返回 SECRET。平台 token 的交换、刷新和使用留在后端。当前前端请求使用 `credentials: include`；部署时必须核对 Cookie、跨源、CSRF 和 iLAB 是否通过 iframe 打开站点等行为。无状态会话需使用成熟库，不能依赖托管函数内存在请求间保留。

前端从 URL 读取 ticket 后清理参数。没有有效平台会话的直接访问仅提供本地体验。

### POST /api/ilab/submissions

请求：`{ "snapshot": { ... } }`。快照包含四题已保存代码、观察、尝试标识和步骤摘要；这是内部格式，不能直接视为 iLAB 可接受的 JSON。

后端应以会话核验身份、核对输入、映射当前官方接口字段，并按实际规范上传代码/报告附件。不能信任请求中的 student 字段作为身份依据，不能将客户端自填分数当作官方教师评分。

成功响应必须在平台业务接口确认接收后返回：

```json
{ "ok": true, "accepted": true, "receiptId": "actual-platform-receipt", "receivedAt": 0 }
```

`receivedAt` 使用实际接收时间戳。失败时返回非成功状态或 `{ "ok": false, "message": "可展示的错误信息" }`，不要打印 ticket、SECRET、token 或完整学生代码到普通日志。

网络超时可能表示状态不明。应按平台支持的唯一标识与查询机制处理重试，不能承诺无数据库条件下天然保证一次且仅一次提交。

## 教学数据约束

- 官方旧版示例包含成绩字段；教师后批阅时的值、完成状态与后续修改流程需由项目管理员确认，不能自行提交 0 分冒充未评分。
- 官方 2026 说明提到完成记录的步骤数量要求。四个编程题可对应已有的理解、编程、比较等真实学习环节，不编造点击或时长。
- 如项目登记为适用的 AI+ 类别，按真实使用情况填报规定字段。
- 原型参考图是教学提示，不能当作学生运行输出上传。
- 导出的 HTML 报告和内部快照是否可直接作为附件，必须在平台测试环境确认。

参考：[iLAB v2 文档](https://www.ilab-x.com/wiki/v2)、[官方对接说明](https://shenbao.ilab-x.com/declare/wiki/v2)。
