# 8-Bit 芯片音乐 / Chiptune

纯前端、零依赖的 8-bit 芯片音乐播放器与谱曲器。所有声音由浏览器 **Web Audio API** 实时合成，不加载任何音频文件；曲目、封面与音色全部由代码生成。

## 功能

- **4 个系列 · 40 首原创曲目**：经典（Classic）、深空（Deep Space）、街机（Arcade）、夜城（Neon City），每系列 10 首
- **程序生成像素封面**：低分辨率 Canvas + 确定性随机，按系列种子绘制不同构图
- **播放器**：实时频谱波形、小节格指示、自动连播（当前系列内循环）、音量与连播设置记忆
- **谱曲器**：
  - 三轨网格编辑：主旋律（8 步/小节）、贝斯（4 步/小节）、鼓（4 条 16 步轨）
  - 音阶网格与自由半音卷帘双模式，切换时自动吸附到音阶
  - 曲风维度：BPM、Swing、根音/音阶、主音八度、主音/贝斯波形、低通亮度、Echo、Reverb、三声部音量、音符长度
  - 试听播放头高亮、撤销/重做、小节增删/复制、随机灵感生成、鼓模板快捷键
- **作品**：保存到浏览器本地（localStorage），草稿自动保存与恢复；首页/系列页「我的作品」可直接播放
- **发布**：带署名生成只读成品链接（`publish.html`）与二维码；接收者可试听、**加入自己的收藏**或开启随机旅程，不能编辑
- **收藏集**：他人发布的作品保存在独立收藏集（`series.html?s=favorites`，带作者署名），与「我的作品」互不混合
- **随机旅程**：从任意曲目出发的保守随机连续播放，参数缓慢漂移、速度稳定、切歌无缝；入口在播放器、首页与发布页
- **导出与导入**：导出 JSON / WAV 文件；导入 JSON 为独立入口
- **中英双语**、**PWA 可安装**、离线可用（http(s) 下）

## 运行与构建

开发（Vite dev server，带热更新）：

```bash
npm install
npm run dev        # http://localhost:5173
```

> 源码通过 ES module 入口加载，不能直接双击 HTML；需要离线单文件时使用下方构建产物。

构建两种成品：

```bash
npm run build         # 多文件：dist/
npm run build:single  # 单文件：dist-single/
npm run build:all     # 两者都生成
```

- `dist/index.html`：多文件成品，用于线上部署——**一个入口 HTML** + `assets/` 内分块 JS/CSS（hash 命名），以及 manifest、构建时自动生成的 `sw.js`；页面同样通过 hash 路由（`#/series?s=classic`、`#/custom`、`#/publish?...`），PWA 需要 http(s)
- `dist-single/index.html`：**真正的单文件成品**——一个 HTML 内含全部 6 个页面（hash 路由切换），JS/CSS/图标全部内联，可直接 `file://` 双击或单独分发；不含 PWA / Service Worker

> 线上访问使用目录地址 `https://…/`（打开 `/index.html` 会被自动清理），页面通过 `#/...` 路由；部署在子目录（如 `/8bit/`）同样适用。

> 两种产物都不再生成 `series.html`、`custom.html` 等独立页面，线上地址形如 `/#/series?s=classic`。

> 浏览器要求用户手势后才能启动音频，点击「播放/试听」即可。
>
> file:// 下 localStorage 行为因浏览器而异，完整功能建议通过 http(s) 访问。

## 持续集成

推送 `main`、发起 PR 或手动触发时，GitHub Actions（`.github/workflows/build.yml`）会自动：

1. `npm ci`
2. `npm run build` → 多文件产物
3. `npm run build:single` → 单文件产物
4. 把 `dist` 与 `dist-single` 上传为 Actions Artifacts

在仓库 **Actions → 最近一次运行 → Artifacts** 下载 `dist-multi` / `dist-single`，解压后上传到服务器即可。

## 目录结构

```
8-bit/
├── package.json               # 构建脚本（dev / build / build:single）
├── app.html                   # SPA 壳（模板占位 + 单入口脚本），构建为 index.html
├── vite.config.js             # SPA 构建配置（--mode single 为单文件模式）
├── index.html                 # 首页：系列卡片 + 我的作品
├── series.html                # 系列页：?s=<seriesId> / s=mine / s=favorites
├── custom.html                # 谱曲器
├── journey.html               # 随机旅程
├── publish.html               # 发布作品（只读成品页）
├── about.html                 # 关于页
├── public/                    # 静态资源（构建时复制到产物根）
│   ├── manifest.webmanifest   # PWA 清单
│   └── assets/                # favicon 与 PWA 图标
├── scripts/
│   ├── plugin-templates.js    # 把 6 个页面片段注入 SPA 壳（dev/build）
│   ├── plugin-inline.js       # 单文件内联插件
│   ├── plugin-sw.js           # 构建时按产物生成 sw.js
│   ├── build-multi.mjs        # 多文件构建（输出 dist/index.html + assets）
│   └── build-single.mjs       # 单文件构建（输出 dist-single/index.html）
├── css/
│   ├── base.css               # 变量、重置、导航、按钮、页脚
│   ├── playlist.css           # 首页卡片、系列页、播放器、像素可视化容器
│   ├── composer.css           # 谱曲器、模态、toast
│   ├── journey.css            # 随机旅程
│   ├── publish.css            # 发布作品页
│   └── about.css              # 关于页
├── js/
│   ├── env.js                 # 构建环境标记（Vite DEV）
│   ├── entries/               # 各页面 ES module 入口
│   ├── config.js              # 音高表、音阶、波形、鼓预设、曲风默认值
│   ├── storage.js             # localStorage 封装 + 我的作品 CRUD
│   ├── i18n.js                # 双语资源、语言持久化、曲目描述
│   ├── series.js              # 系列定义
│   ├── tracks/                # 各系列曲目数据
│   ├── tracks.js              # 曲目聚合 + 系列筛选
│   ├── covers.js              # 像素封面生成器
│   ├── engine.js              # 音频引擎：合成/调度/效果链/离线渲染
│   ├── pixel-viz.js           # 随音乐变化的像素可视化
│   ├── grid.js                # 音序网格编辑器
│   ├── generate.js            # 随机灵感 / 全随机生成
│   ├── codec.js               # 曲目校验 + URL 位压缩编解码
│   ├── wav.js                 # WAV（PCM16）编码与峰值归一化
│   ├── share.js               # 发布/分享链接、二维码、JSON/WAV 导出
│   ├── ui.js                  # 页面初始化、语言切换
│   ├── pwa.js                 # Service Worker 注册
│   ├── home.js                # 首页逻辑
│   ├── playlist.js            # 系列页逻辑
│   ├── journey.js             # 随机旅程逻辑
│   ├── publish.js             # 发布作品页逻辑
│   └── composer.js            # 谱曲器逻辑
├── vendor/qrcodegen.js        # 二维码生成（qrcode-generator, MIT）
└── assets/                    # favicon 与 PWA 图标
```

## 曲目数据格式

内置曲目位于 `js/tracks/tracks-<series>.js`，每首为：

```js
{
  id: 'neon-circuit',
  series: 'classic',
  name: { zh: '霓虹电路', en: 'Neon Circuit' },
  bpm: 140,
  key: { root: 'A', mode: 'minor' },   // major/minor/dorian/pentatonic/minorPentatonic
  drum: 'basic',                        // 内置预设：basic/half/rush/none
  drums: { kick: [...], snare: [...], hat: [...], crash: [...] }, // 可选，自定义时优先
  leadVol: 0.085, bassVol: 0.22, drumVol: 1, noteLen: 0.92,
  octave: 0, swing: 0,                  // 主音移调八度、Swing 比例（0–0.5）
  leadWave: 'square', bassWave: 'triangle',
  cutoff: 1, echo: 0, reverb: 0,        // 0–1；默认全开/关闭
  melody: [ [/* 每小节 8 个八分音符 */] ],
  bass:   [ [/* 每小节 4 个四分音符 */] ]
}
```

- 音名必须存在于 `config.js` 的频率表（`C2`–`E6`，降号写作 `Bb`）；`null` 或空字符串表示休止
- 自定义鼓：`kick/snare/hat/crash` 各为字符串数组，每小节 16 字符，`x` 为击打
- 内置预设会自动加花（每 8 小节）与末小节镲片；自定义鼓完全按数据播放
- 添加曲目：在对应 `tracks-*.js` 追加对象，并确保页面已引用该数据文件

## 谱曲器

- 三轨切换：主旋律 / 贝斯 / 鼓
- **时间轴自上而下**：每一行是一个时间步（步号显示为「小节.步」），列为音高或鼓的四个声部；表头与行号固定，播放时当前行高亮并自动纵向跟随
- **音阶网格**：只显示当前调式的音（2 个八度），保证不跑调
- **自由卷帘**：全部半音（2 个八度）；切换回音阶模式会自动吸附
- 交互：鼠标点击/拖动绘制、右键删除；触摸设备轻点放置/删除
- 撤销/重做：`Ctrl+Z` / `Ctrl+Shift+Z`（`Ctrl+Y`）；试听：`Space`
- 工具栏：保存 / 导出 / 导入 / 发布 / 我的作品
  - **导出**：JSON 与 WAV 文件
  - **导入**：直接选择 JSON 文件载入
  - **发布**：填写署名后生成只读成品链接（`publish.html#s=...&n=曲名&a=署名`）与二维码；接收者可试听、加入收藏或开启随机旅程，不能编辑
- 作品保存在 localStorage；发布链接包含曲名，典型 8 小节曲目约 300–500 字符

## 随机旅程

- 入口：首页「随机旅程」按钮、系列页/收藏页播放器的「◈ 随机旅程」、发布页的「◈ 随机旅程」
- 保守随机：4 个风格模板内漂移；BPM 约 75% 的曲目保持不变，偶尔小幅 ±4；调性、波形、效果小步变化
- 从曲目出发时继承该曲的小节数与参数起点，漂移范围包含种子值
- 每首播完自动生成下一首，并通过预调度精确对齐交接时刻，切歌无缝

## 收藏集

- 别人发布的成品只能加入「我的收藏」（`series.html?s=favorites`），不会混入「我的作品」
- 收藏条目保留作者署名，列表显示「作者：X · 调性 · BPM · 小节数」
- 收藏页同样支持播放、自动连播与从当前曲目开启随机旅程

## 分享数据格式

JSON 导出：

```json
{ "format": "8bit-chiptune", "version": 1, "track": { /* 同曲目数据 */ } }
```

导入时会校验格式、音名、数组长度与数值范围，非法数据会提示且不破坏当前编辑内容。

WAV 导出：44.1 kHz / 16-bit / 立体声，离线渲染一整遍循环并补 2.5s 尾音，峰值归一化到 0.95 避免削波。

## 开发约定

- **运行时零依赖**：页面代码只使用原生 API；唯一的构建依赖是 Vite
- **构建方式**：源码为 ES module 入口（`js/entries/`），各模块仍通过 `window.Chip` 共享；不要恢复成裸 `<script>` 顺序引用
- 新增页面：在 `scripts/plugin-templates.js` 的 `PAGES` 中登记页面 HTML、在 `js/entries/entry-single.js` 导入对应页面模块、新增 `Chip.Pages.<name>` 初始化函数，并在 `entry-single` 的 `PAGE_FN` 中登记路由名；源码中的 `.html` 页面同时保留为模板来源
- 修改 `css/`、`js/` 后重新构建；多文件构建的 `sw.js` 会按 `Chip.VERSION` 自动生成缓存版本，发布前记得提升版本号
- 新增 UI 文案需同时补充中文与英文（`i18n.js` 或 `.zh`/`.en` 双 span）
- 音频引擎的实时与离线路径共用 `scheduleBar`，新增音色/效果时两条路径都要验证

## 浏览器支持

支持 Web Audio API 的现代浏览器：Chrome / Edge / Firefox / Safari（桌面与移动端）。
iOS 设备请关闭静音开关，否则网页音频会被系统静音。

## 许可证

Copyright (C) 2026 8-Bit 项目贡献者

本项目以 [GNU Affero 通用公共许可证 v3.0](LICENSE)（AGPL-3.0-only）发布。分发修改版本或以网络服务形式提供时，必须以同一许可证开放完整源代码。详见 [LICENSE](LICENSE)。

`vendor/qrcodegen.js` 为 Kazuhiko Arase 的 qrcode-generator，MIT 许可，版权头保留在文件内。
