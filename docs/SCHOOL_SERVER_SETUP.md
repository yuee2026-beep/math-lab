# 交给学校 IT 的部署资料清单

项目：兰州大学 AI-Assisted Engineering Modeling and Optimization Design，iLAB 项目 ID14447。实验网站为中文，实验一已实现，实验二至四占位。iLAB 以整页/新标签页传入 ticket。

## 学校需确认

1. 操作系统、Node.js24+ 或 Docker 是否可用；部署账户/由 IT 安装的软件包流程、VPN/堡垒机要求。
2. 正式 HTTPS 域名与证书、反向代理；学生可访问，服务器可出站访问 www.ilab-x.com；平台是否登记固定出口 IP。
3. 持久数据目录与权限、空间、备份位置、保留期限、预计每日与同时在线人数。
4. 教师账号负责人及私密凭据配置渠道。APPID/SECRET、token 加密密钥、教师密码均不发到公开仓库。
5. iLAB 项目管理入口、允许的测试学生、生产启动 URL、报告大小/类型的项目额外规则。

## 部署组成

单个 Node24 进程 + SQLite WAL 持久数据库 + HTTPS 网关。学校可同时托管前端与教师工作台；GitHub Pages 可继续作为静态原型或前端。无运行依赖安装，无自建 MATLAB 执行服务，无额外商业数据库服务订阅。

数据库保存登录、交互、最终代码、教师评分/反馈、回传状态与审计。教师在本站评阅后回传 iLAB，不发送待评阅占位零分。若平台 token 在评阅前过期且刷新用尽，学生需从 iLAB 重新进入；已保存的成绩不会丢失。

Docker、Compose、Nginx 模板在 deploy/。目前未在本机运行 Docker 构建，需由实际服务器验证。源码与测试已在 Node24 本机执行。具体配置及验收见 [后端设置](BACKEND_SETUP.md)。

学校承担现有服务器/网络/HTTPS 资源时，可以不新增云托管或付费 API 订阅。学校及 iLAB 的授权费用由项目管理员确认。
