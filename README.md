# todo-nodejs-api

基于 **Node.js + Express + MySQL** 的后端服务，面向心理咨询与社区场景：用户与咨询师、预约咨询、社区帖子与评论、情绪日记与分析、内容分类与个性化推荐、管理员内容审核等。同进程提供 **HTTP REST** 与 **WebSocket**（共鸣房间等实时能力）。

---

## 技术栈

| 类别 | 说明 |
|------|------|
| 运行时 | Node.js |
| Web 框架 | Express 4 |
| 数据库 | MySQL（`mysql` 驱动连接池） |
| 认证 | JSON Web Token（`jsonwebtoken` / `express-jwt`，密钥见 `utils/constant.js`） |
| 校验 | `express-validator` |
| 文件上传 | `multer`（资质证书等，见 `utils/uploadConfig.js`） |
| 实时通信 | `ws`（与 HTTP 共用端口） |
| 其他 | `cors`、`body-parser`、敏感词 Trie（`utils/trie.js`）、情绪/情感相关（`natural`、`sentiment`、`nodejieba` 等）、定时任务 `node-schedule` |

---

## 功能概览

- **用户与咨询师**：注册/登录、微信登录、资质上传与认证状态、可预约时间段维护。
- **咨询预约**：咨询师列表/筛选/搜索、详情、创建/修改/取消预约、咨询师资料与头像等维护接口。
- **社区**：小组与帖子、评论、匿名临时身份、敏感词检测、相似用户匹配、共鸣房间与消息会话等。
- **情绪**：情绪记录增删查、分析、建议、日记统计等。
- **分类与内容**：分类列表、搜索、详情。
- **推荐**：个性化与热门文章、用户行为上报、文章详情（配合迁移表中的推荐相关结构）。
- **管理**：待审/已审内容、帖子通过/驳回、审核记录等（路由在 `routes/admin.js`）。
- **全局**：启动时加载敏感词库；定时清理过期匿名身份（`utils/identity.js`）。

---

## 目录结构（简要）

```
├── app.js                 # 应用入口：中间件、路由挂载、HTTP+WS 服务启动
├── ecosystem.config.js    # PM2 进程配置示例
├── db/
│   ├── dbConfig.js        # MySQL 连接配置
│   └── migrations/        # SQL 迁移示例（如推荐相关表）
├── routes/                # 路由模块（均挂在 `/api` 下）
├── services/              # 业务逻辑与数据库访问
├── utils/                 # JWT、上传、WebSocket、分词/情感、常量等
└── uploads/               # 上传文件存储目录（证书等）
```

---

## 安装与运行

```bash
npm install
npm start
```

- 默认脚本使用 **nodemon** 监听 `app.js` 变更并自动重启。
- 默认 HTTP 端口：**8080**（可通过环境变量 `PORT` 覆盖）。

服务启动后控制台会输出 HTTP 与 WebSocket 地址；WebSocket 与 HTTP **同一端口**。

---










