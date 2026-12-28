# personal-homepage · 个人介绍站

> 叶宥宏的个人主页 —— 科技风单文件静态页 + Node 零依赖服务器。
> A tech-styled personal homepage: single-file static page served by a zero-dependency Node server.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-about.zzurvanaes.info-00c8ff)](https://about.zzurvanaes.info)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![Node](https://img.shields.io/badge/Node.js-%E9%9B%B6%E4%BE%9D%E8%B5%96-339933)

## 🌐 在线演示

**https://about.zzurvanaes.info** （公开访问，无需登录）

## ✨ 功能特性

- **科技风视觉**：粒子网络 Canvas 背景 + 网格、滚动 reveal 动画、打字机角色轮播
- **深色 / 浅色主题**：CSS 变量驱动，localStorage 记忆
- **五语 i18n**：简体 / 繁體 / English / 日本語 / 한국어，105 键全量覆盖，即时切换
- **21 项作品展示**：本人自建网站生态全览（公网直连 / 访问码网关 / 本机服务三类徽章，含中央回馈中心、网站安全体检中心与移动告警 App）
- **作品筛选 + 状态灯**：全部 / 公网 / 本机 / AI / 游戏工具五标签筛选（带计数）；长描述三行折叠 + 展开；公网站卡片实时状态灯（`/api/status` 服务端探测 16 站健康端点，5 分钟缓存）
- **SEO / 分享卡**：OG + Twitter Card（`/og.png` 1200×630 分享卡）+ JSON-LD Person + canonical；五语 meta description 随语言即时切换
- **履历导出**：联系区一键生成 Word（.doc）履历 —— 技能六类 + 21 项作品含链接，依当前语言生成，纯客户端 Blob 下载
- **无障碍 / 性能**：`prefers-reduced-motion` 全站动画降级（粒子静态帧 + 打字机停用 + CSS 过渡关闭）；头像 WebP 交付
- **游戏 · 影视区**：游戏 ID 一键复制 + 电影收藏 + 6 条抖音收藏直链
- **AI 生成头像**：Qwen-Image 生成的六边形能量核心徽章，WebP 交付（较 PNG 减 90% 体积，PNG 路由保留），加载失败自动回退 SVG 字母头像
- **技能雷达图**：零依赖手绘 SVG 六维雷达，随语言重绘、深浅色自适应
- **社交账号区**：7 平台卡片（链接 / 一键复制 / mailto 三态）

## 🛠 技术栈

| 层 | 技术 |
|---|---|
| 前端 | 单文件 `index.html`（原生 HTML/CSS/JS，无框架、无构建） |
| 后端 | Node 原生 `http` 模块，零外部依赖 |
| 部署 | 仅绑 127.0.0.1 + Cloudflare 命名隧道公网 HTTPS |

服务器特性：每请求直读页面（mtime+size 缓存键，改动即时生效）、ETag 304、gzip、CSP 安全头、http→308 + HSTS、`/api/status` 状态聚合（16 站健康探测 + 5 分钟缓存）、`/avatar.webp` `/og.png` 图片路由（同 mtime+size 缓存 + ETag 304）。

## 🚀 本地运行

```bash
node server.cjs
# 打开 http://127.0.0.1:8802
```

环境变量：`PROFILE_PORT`（默认 8802）、`PROFILE_PUBLIC_ORIGIN`（公网源，用于 308/HSTS）。

## 📁 目录结构

```
index.html      # 页面本体（样式 + 脚本 + 五语文案全部内联）
server.cjs      # Node 零依赖静态服务器
avatar.png      # AI 生成头像（512px 原图）
avatar.webp     # 头像 WebP 交付版（页面实际引用）
og.png          # OG 分享卡（1200×630）
site-stats.json # 各项目测试数唯一事实来源
sync-stats.cjs  # 测试数 → 页面文案同步器
```

## 🔄 数据同步（site-stats.json）

各站点测试数会随版本升级变化。为避免页面徽章 / hero 统计 / SEO 文案数字漂移：

```bash
# 1. 某站升级后，改 site-stats.json 里对应项目的 tests（徽章数与总数不同时另填 badge）
# 2. 运行同步器
node sync-stats.cjs
```

同步器自动更新：WORK_META「N tests」徽章、hero 四项统计（项目数 / 公网站 / 语种 / 累计测试千位桶）、head SEO 与五语 `seo.desc` 的机械数字；五语作品描述 / about 段落 / 时间线等**散文数字只报告漂移**（exit 1），手工改文案后重跑至 `PROSE CHECK OK`。

## 🧪 测试

- 五语 i18n 键一致性 + 作品 / 游戏 / 影视 / 社交数据完整性断言
- 雷达图与社交区逐语言渲染冒烟
- 公网回归：页面 / 健康端点 / favicon / avatar（WebP+PNG）/ og.png / SEO 标记 / 404 / 308 / 五语检测
- `sync-stats.cjs` 内建覆盖校验 + 漂移检查（徽章与 stats 一一对应，散文数字缺失即 exit 1）

## 🔒 安全说明

纯静态展示站，无后端数据库、无登录、不收集访客数据；仓库不含任何密钥。

## 📄 License

[MIT](LICENSE) © 2026 叶宥宏 (yeyh0424)