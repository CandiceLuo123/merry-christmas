# 雪落平安夜 · 圣诞快乐

一份有雪、有音乐、有一封信的圣诞心意。纯静态、零依赖、零外部请求的互动贺卡网站：拆开信封 → 读一封信 → 玩四份小礼物 → 环球看六种圣诞 → 挂一颗心愿星 → 做一张专属明信片寄给想起的人。

- **在线访问**：<https://candiceluo123.github.io/merry-christmas/>
- **源码仓库**：<https://github.com/CandiceLuo123/merry-christmas>
- **专属链接**：`https://candiceluo123.github.io/merry-christmas/?to=妈妈&from=你的名字`

---

## 这里有什么

| 段落 | 内容 |
| --- | --- |
| 信封开场 | 输入称呼、一键拆信；也可「先不拆，直接进去」。拆开后原创音乐《雪落平安夜》自动响起；同一会话只看一次开场（用 `?intro` 可强制再看）。 |
| 见字如面 | 一封慢慢写给你的信，带手写体与逐段浮现的阅读节奏。 |
| 今晚的四份小礼物 | **会发光的圣诞树**（点挂装饰、点亮树顶星）；**水晶球**（摇一摇切换雪景）；**今日圣诞签**（抽一支属于今天的签）；**手摇八音盒**（用 Web Audio 现场摇出 12 秒旋律，背景音乐会自动压低再恢复）。 |
| 同一片夜色，六种圣诞 | 芬兰、冰岛、日本、墨西哥、澳大利亚、中国——六幅手绘 SVG 雪景。支持按钮、圆点、键盘方向键和手机左右滑动切换。 |
| 心愿星墙 | 把心愿写成一颗星挂上夜空，也可以摘一颗「陌生人的心愿」；自己的星星与心愿保存在本机浏览器里。 |
| 专属明信片工坊 | 填写收件人、署名与祝福语，选松枝 / 烛光 / 雪夜三套插画主题与四种预设文案，实时预览；一键导出 1440×960 的 PNG 明信片，或复制带参数的分享链接。草稿自动保存，长文会自动缩小字号。 |
| 夜色彩蛋 | 月亮、藏在夜景里的秘密星星（多点几下有惊喜）、音乐浮标、雪花与星空画布。 |
| 页脚 | 再听一会儿这首歌、再做一张明信片，或从头再来一遍。 |

### 页面会「记住」的事

- 开场是否已看过（`sessionStorage`），进入后标题、音乐状态与日期年份自动同步。
- 圣诞树、心愿星、明信片草稿与背景音乐开关偏好（`localStorage`）。
- 心愿墙没有后端：你的星星只存在当前设备；「摘一颗心愿」来自内置的温暖句子，按天轮换。

---

## 个性化链接参数

把下面的参数拼在网址后面，就能生成一张「专属贺卡」：

| 参数 | 示例 | 效果 |
| --- | --- | --- |
| `to` | `?to=妈妈` | 开场直接称呼对方，跳过输入框，标题与信件同步更新 |
| `from` | `?from=小罗` | 开场与落款显示署名 |
| `msg` | `?msg=今晚记得吃苹果` | 预填明信片祝福语（最长 160 字），开场自动呈现收件人 |
| `theme` | `?theme=candle` / `snow` / `pine` | 预选明信片主题；`candle`、`snow` 还会改变开场与首屏的烛光 / 雪夜配色 |
| `intro` | `?intro=1` | 强制播放开场（即使本次会话已看过） |
| `#postcard` 等 | `#postcard` | 带锚点打开时跳过开场，直接定位到对应段落 |

> 直接使用明信片工坊里的「复制分享链接」会自动生成 `?to=&from=&msg=&theme=` 组合好的地址；收件人打开后也会自动预填成一张明信片。

---

## 本地预览

任选其一：

```powershell
# 方式一：本地静态服务器（推荐，音频与剪贴板行为最接近线上）
python -m http.server 4173 --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:4173/

# 方式二：直接双击 index.html
```

站点没有构建步骤，改完 HTML / CSS / JS 刷新即可看到效果。

---

## 目录结构

```text
.
├─ index.html                 页面结构与全部文案
├─ css/style.css              全部样式（含响应式、主题、减弱动效与无 JS 降级）
├─ js/
│  ├─ main.js                 工具函数、音频、雪与星空画布、开场、导航、彩蛋、全局 API
│  ├─ scenes.js               圣诞树、水晶球、圣诞签、八音盒、环球雪景、心愿墙
│  └─ postcard.js             明信片实时预览、PNG 导出、分享链接、草稿保存
├─ assets/
│  ├─ audio/snowfall-christmas.mp3   原创背景音乐（约 101 秒，首尾无缝循环）
│  ├─ art/*.svg               手绘雪景、世界六景与明信片插画
│  ├─ fonts/*.woff2           自托管子集字体（Noto Serif SC、Ma Shan Zheng、Cormorant Garamond）
│  ├─ og-image.png            1200×630 社交分享封面
│  ├─ favicon.svg / icon-192.png / icon-512.png / apple-touch-icon.png
├─ site.webmanifest           PWA 清单（可「添加到主屏幕」）
├─ robots.txt / sitemap.xml / .nojekyll
└─ scripts/
   ├─ generate_music.py       合成原创背景音乐并导出 MP3
   ├─ build_fonts.py          扫描页面用字、重新生成字体子集
   └─ og-source.html          分享封面图的排版源文件
```

> `assets/audio/*.wav`（17 MB 的合成中间文件）与 `scripts/` 不参与 GitHub Pages 部署（已在 `.gitignore` 中排除 WAV）。

---

## 部署与更新

当前线上版本部署在 **GitHub Pages**（仓库 `CandiceLuo123/merry-christmas`，`main` 分支根目录，已启用 `.nojekyll`）。

### 更新线上内容

```powershell
cd E:\圣诞节快乐
git add -A
git commit -m "更新圣诞贺卡"
git push
```

推送后约半分钟到两分钟生效，地址不变。注意：本机 Git 全局配置了 `http.proxy=http://127.0.0.1:7897`，如果代理软件没开，推送时可以临时绕过：

```powershell
git -c http.proxy= -c https.proxy= push
```

### 如果改了仓库名或换域名

`index.html` 的 `canonical`、`og:url`、`og:image`、`twitter:image`，以及 `robots.txt`、`sitemap.xml` 里写的是绝对地址 `https://candiceluo123.github.io/merry-christmas/`，需要一并替换。

页面内所有资源都使用**相对路径**，因此放到任何子路径或其它静态托管（Netlify、Cloudflare Pages、Vercel、对象存储）都能直接运行，无需改代码。

### 其它托管方式

- **Netlify / Cloudflare Pages / Vercel**：把仓库连过去，构建命令留空，发布目录填 `/`。
- **拖拽上传**：把仓库里除 `scripts/`、`assets/audio/*.wav`、`README.md` 外的文件打包成 ZIP，拖进 Netlify Drop 等静态托管即可。

---

## 重新生成素材

以下脚本只在需要改素材时使用，日常改文案 / 样式不需要跑。

```powershell
pip install numpy imageio-ffmpeg fonttools brotli pillow

# 重新合成背景音乐（约 1 分钟，输出 assets/audio/snowfall-christmas.wav 与 .mp3）
python scripts/generate_music.py

# 增改了页面文案后，重新生成字体子集（需要联网访问 Google Fonts）
python scripts/build_fonts.py
```

- 字体子集脚本会扫描 `index.html`、`css/style.css`、全部 `js/*.js` 中出现的每一个字，只下载用到的字形。**如果新增了文案，请重新运行 `build_fonts.py`**，否则新出现的字会回退到系统字体。
- 三款字体均来自 Google Fonts，遵循 SIL Open Font License 1.1，已自托管在 `assets/fonts/`，运行时不会请求任何外部域名。
- 分享封面由 `scripts/og-source.html` 在 1200×630 视口中渲染得到。

---

## 体验与兼容

- **移动端优先**：320–1920px 全宽度无横向溢出；手机端明信片预览、心愿墙、世界雪景滑动都已逐一校验。
- **无障碍**：语义化地标、跳转主内容链接、开场焦点陷阱与 `Esc` 退出、键盘可操作的世界雪景与弹层、`aria-pressed` / 实时播报区域；axe-core 在桌面与手机的开场、正文、明信片状态下均为 0 违规。
- **减弱动效**：`prefers-reduced-motion` 下自动关闭大范围位移、雪景画布动画与循环动效，开场流程缩短。
- **无 JS 降级**：禁用脚本时仍可阅读信件、正文与页脚，装饰性交互自动隐藏。
- **隐私**：没有统计、没有第三方脚本、没有网络字体；心愿与明信片只保存在本机。

---

## 技术小记

- 纯 HTML + CSS + 原生 JS，无框架、无构建步骤。
- 背景音乐《雪落平安夜》为原创程序化合成：F 大调、4/4 拍、76 BPM、32 小节，F 大调八音盒摇篮曲；尾音混响折回开头，实现无缝循环；约 −17.3 LUFS。
- 八音盒小礼物用 Web Audio 实时合成，不加载额外音频文件；演奏时背景音乐压低到 16%，结束后平滑恢复。
- 明信片导出为 1440×960 PNG：先按设备像素比栅格化 SVG 插画，再裁剪缩放，最后叠加文字与装饰；长祝福语会自动缩放并截断，保证版面不溢出。
