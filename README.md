# 模境实验室

中文数学建模实验网站。实验一为人口预测的微分方程模型；实验二至四为占位入口。GitHub Pages 保持无需登录的静态原型；学校后端提供 iLAB 身份登录、数据库、教师评阅和最终成绩/报告回传。

## 本地运行

需要 Node.js 24 或更高版本，无需安装运行依赖。

```sh
npm run dev
npm test
npm run build
npm run preview
```

前端为原生 ES 模块、MathML、SVG、IndexedDB，静态构建位于 dist/，支持 GitHub Pages 仓库子目录。教师入口为 teacher/。

本机模拟后端（只绑定回环地址；不会请求真实 iLAB）：

```sh
npm run build
npm run backend
```

打开 http://127.0.0.1:4192/。页面提供两个合成学生身份；默认不创建教师账户。教师创建、私密配置、沙箱验收与服务器部署见 [后端设置](docs/BACKEND_SETUP.md)。

## 已实现

- 教学：首页、23 个原始观测点、交互图表、四个模型/编程任务、渐进提示、自查、定性参考图、自主拓展。
- 草稿：IndexedDB 自动保存、JSON 导入/导出、MATLAB 文件导入/下载、HTML 本地报告。
- 正式提交：iLAB ticket 身份核验、短期本站会话、服务器计时学习步骤、AI 使用声明、最终代码快照。
- 数据库：身份、登录、交互、提交、教师最终评分/反馈、审计、平台回传队列与独立回执。
- 教师工作台：登录、分页查询、代码/观察/AI 声明/过程查看、总分与逐步评分、最终发布与锁定、回传重试、报告下载、登录/操作记录。
- 学生结果：按核验身份读取正式提交、分数与教师反馈；本地草稿按学生隔离。
- 平台：结果后报告、超时先查询、冲突停止、原始 token 有限刷新、过期时等待学生重新进入。
- 外部练习：可选 JDoodle Octave 代码副本跳转；不执行学生代码、不自动评分。

## 接入状态与发布

已完成本机模拟端到端验证及自动化测试；官方公共沙箱 API 连通，但正常 portal ticket → 结果 → 附件的真实验收仍待完成。学校服务器与生产密钥尚未配置。不得将模拟测试当作官方验收。

config.json 默认 prototype 且 ilab.enabled=false。APPID、SECRET、token 加密密钥、教师密码只在后端私密环境中设置。数据库和备份不进入 dist/ 或 Git 仓库。

已部署原型：https://yuee2026-beep.github.io/math-lab/ 。仓库：https://github.com/yuee2026-beep/math-lab 。main 推送触发测试、构建和 Pages 发布。**后续推送必须使用 sharkymoo007-cell**。

浏览器未提交草稿不保证跨设备恢复；正式提交及教师反馈保存在学校数据库。导入文件不能导入身份或制造服务器步骤、平台回执。教学参考图不是代码执行结果。

运行检查：npm test；后端测试：npm run test:backend。Docker / Nginx 模板位于 deploy/，本机尚未运行 Docker 构建。学校上线前需实际部署与沙箱验收。
