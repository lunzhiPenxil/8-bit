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
- **分享与导出**：URL 分享链接（位压缩编码）、二维码与分享图、JSON 导入导出、WAV 音频导出
- **中英双语**、**PWA 可安装**、离线可用（http(s) 下）

## 运行

直接双击 `index.html` 即可使用（经典 `<script>` 加载，file:// 下可用）。或启动本地静态服务器：

```bash
python -m http.server 8000
# 打开 http://localhost:8000
```

> 浏览器要求用户手势后才能启动音频，点击「播放/试听」即可。
>
> PWA 安装与离线缓存需要 http(s) 环境；file:// 下 localStorage 行为因浏览器而异，完整功能（作品保存、分享）建议通过本地服务器访问。

## 目录结构

```
8-bit/
├── index.html                 # 首页：系列卡片 + 我的作品
├── series.html                # 系列页：?s=<seriesId> 或 s=mine
├── custom.html                # 谱曲器
├── about.html                 # 关于页
├── manifest.webmanifest       # PWA 清单
├── sw.js                      # Service Worker（离线缓存，修改资源后需 bump CACHE_VERSION）
├── css/
│   ├── base.css               # 变量、重置、导航、按钮、页脚
│   ├── playlist.css           # 首页卡片、系列页、播放器
│   ├── composer.css           # 谱曲器、模态、toast
│   └── about.css              # 关于页
├── js/
│   ├── config.js              # 音高表、音阶、波形、鼓预设、曲风默认值
│   ├── storage.js             # localStorage 封装 + 我的作品 CRUD
│   ├── i18n.js                # 双语资源、语言持久化、曲目描述
│   ├── series.js              # 系列定义
│   ├── tracks/                # 各系列曲目数据
│   ├── tracks.js              # 曲目聚合 + 系列筛选
│   ├── covers.js              # 像素封面生成器
│   ├── engine.js              # 音频引擎：合成/调度/效果链/离线渲染
│   ├── grid.js                # 音序网格编辑器
│   ├── generate.js            # 随机灵感生成
│   ├── codec.js               # 曲目校验 + URL 位压缩编解码
│   ├── wav.js                 # WAV（PCM16）编码与峰值归一化
│   ├── share.js               # 分享链接、二维码、JSON/WAV 导出
│   ├── ui.js                  # 页面初始化、语言切换
│   ├── pwa.js                 # Service Worker 注册
│   ├── home.js                # 首页逻辑
│   ├── playlist.js            # 系列页逻辑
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
- 作品保存在 localStorage；「分享 / 导出」内提供链接、二维码、JSON、WAV
- URL 分享只包含音乐参数与设置（不含曲名），典型 8 小节曲目约 230–400 字符

## 分享数据格式

JSON 导出：

```json
{ "format": "8bit-chiptune", "version": 1, "track": { /* 同曲目数据 */ } }
```

导入时会校验格式、音名、数组长度与数值范围，非法数据会提示且不破坏当前编辑内容。

WAV 导出：44.1 kHz / 16-bit / 立体声，离线渲染一整遍循环并补 2.5s 尾音，峰值归一化到 0.95 避免削波。

## 开发约定

- **零依赖、零构建**：只使用原生 API；除二维码外不引入第三方库
- **经典脚本**：按顺序加载并通过 `window.Chip` 命名空间共享，保证 file:// 可用（不要改用 ES modules）
- 新增 UI 文案需同时补充中文与英文（`i18n.js` 或 `.zh`/`.en` 双 span）
- 修改 `css/`、`js/` 或页面资源后，需同步更新 `sw.js` 的 `CACHE_VERSION`，否则已安装的 PWA 会继续使用旧缓存
- 音频引擎的实时与离线路径共用 `scheduleBar`，新增音色/效果时两条路径都要验证

## 浏览器支持

支持 Web Audio API 的现代浏览器：Chrome / Edge / Firefox / Safari（桌面与移动端）。
iOS 设备请关闭静音开关，否则网页音频会被系统静音。

## 许可证

Copyright (C) 2026 8-Bit 项目贡献者

本项目以 [GNU Affero 通用公共许可证 v3.0](LICENSE)（AGPL-3.0-only）发布。分发修改版本或以网络服务形式提供时，必须以同一许可证开放完整源代码。详见 [LICENSE](LICENSE)。

`vendor/qrcodegen.js` 为 Kazuhiko Arase 的 qrcode-generator，MIT 许可，版权头保留在文件内。
