# PixelWar 像素攻城

基于 **Three.js** 与原生 **ES Modules** 构建的 3D 方块世界中世纪城堡攻防对战游戏。零构建依赖，纯静态部署，支持 PWA 安装与离线缓存运行。

## 核心特性

- **五大兵种与队列系统**：盾兵（Shield）、骑兵（Cavalry）、弓手（Bow）、法师（Mage）、龙骑（DragonRider），配合人口池回复与训练队列（`RECRUIT_QUEUE_SIZE = 6`）。
- **丰富战场与动态天气**：
  - 18 种地形配置：起伏原野、夹谷、中央丘陵、断阶、长斜坡、岩石梯田、双洼盆地、风蚀沙脊、雪原鞍部、裂谷、双峰、高地台原、护城河谷、锯齿山脊、拱桥坡、陨石坑、单向阶梯、孤岛高台。
  - 6 种天气：晴朗、阵雨、雷暴、陨石雨、大雪、龙卷风。雷暴会随机落雷，击中的单位短暂麻痹，电弧还会波及附近单位。
- **策略与元素体系**：18 种战场策略、4 种战术流派（重装 / 箭雨 / 制空 / 快攻）。属性箭和魔法共享六种效果：火系高伤害、冰系冻结 3 秒后减速、雷系连锁伤害、土系降低攻速、毒系持续伤害、风系击退。艾莎、维克、霍克、特斯拉、铁木分别带来开局雪地、毒沼泽、土围墙、雷击区和旋风带。
- **镜头与体验**：4 档难度（休闲 / 普通 / 困难 / 地狱）、`1x` / `2x` / `4x` 倍速、6 种相机预设（全景 / 蓝方 / 红方 / 电影 / 智能运镜 / 计分屏）、画质自适应（自动 / 高 / 中 / 低）、本地存档与最佳成绩记录（`localStorage`）。
- **音效与离线支持**：Web Audio API 多变体音效引擎 + 7 首独立循环 BGM；内置 `manifest.webmanifest` 与 `sw.js`（Service Worker），支持断网缓存与音频字节范围（Range）请求。

## 快捷键速查

| 按键 | 功能 |
| --- | --- |
| `A` / `S` / `D` / `F` / `G` | 招募兵种（盾 / 骑 / 弓 / 法 / 龙） |
| `1`–`9`、`Q` / `W` / `E` / `R` / `T` / `Y` / `U` / `I` / `O` | 释放对应战术策略 |
| `Alt+1` – `Alt+5` | 切换镜头预设（全景 / 蓝方 / 红方 / 电影 / 智能运镜） |
| `Shift+T` | 切换天气 |

## 目录结构

```text
.
├── index.html              # 入口页面、Import Map 与模块预加载
├── manifest.webmanifest    # PWA 应用清单
├── sw.js                   # Service Worker 离线缓存与音频 Range 处理
├── src/
│   ├── main.js             # 游戏主循环、存档、设置与输入调度
│   ├── simulation.js       # 战斗模拟、单位 AI、弹道与天气逻辑
│   ├── scene3d.js          # Three.js 场景、光照、地形与相机控制
│   ├── models3d.js         # 兵种与建筑 3D 体素模型构建
│   ├── vfx3d.js            # 爆炸、箭雨、雷电、龙卷风等视觉特效
│   ├── ui.js               # HUD 界面、招募/策略栏、设置面板
│   ├── audio.js            # Web Audio SFX 音效池与独立循环 BGM
│   ├── constants.js        # 游戏数值、兵种、策略、天气与地形常量
│   ├── icons.js            # 内联 SVG 图标定义
│   └── styles.css          # 界面样式
└── assets/
    ├── fonts/              # 像素与中文字体（woff2）
    ├── icons/              # PWA 图标（192x192 / 512x512）
    ├── sfx/                # 音效与 7 首 BGM（mp3）
    └── vendor/three/       # Three.js 运行时与 OrbitControls
```

## 本地运行与部署

本项目为纯静态站点，**无需安装依赖或打包构建**。由于使用了 ES Modules 与 Service Worker，请通过 HTTP 服务访问（不要直接双击以 `file://` 打开）：

```bash
# 方式一：Python 内置服务器
python3 -m http.server 8080

# 方式二：Node.js serve
npx serve .
```

访问 `http://localhost:8080` 即可运行。

生产环境推荐使用 Nginx 托管静态目录，并建议为 `sw.js` 禁用强缓存（例如 `Cache-Control: no-cache`），以便及时更新 Service Worker；同时确保 `.js` / `.mjs` 的 MIME 类型为 `application/javascript`。

## 版本发布与缓存更新

- **修改前端代码或样式后**：需同步更新 `index.html` 中所有 `?v=<version>` 参数与 `sw.js` 中的 `APP_VERSION`（当前：`202612231350`）。
- **修改音频资源后**：需同步更新 `sw.js` 中的 `AUDIO_VERSION` 与 `src/audio.js` 中的 `SFX_VER`（当前：`202612221811`）。

## Git 使用与协作规范

### 仓库地址

- HTTPS：`https://github.com/lenstudio/PixelWar.git`
- SSH：`git@github.com:lenstudio/PixelWar.git`

### 常用流程

```bash
# 克隆仓库
git clone git@github.com:lenstudio/PixelWar.git
cd PixelWar

# 创建功能分支
git checkout -b feat/your-feature

# 查看状态并提交
git status
git add -A
git commit -m "feat: describe your change"

# 拉取并推送
git pull --rebase origin main
git push -u origin feat/your-feature
```

### 提交信息规范

推荐遵循 Conventional Commits 风格：

- `feat:` 新功能
- `fix:` Bug 修复
- `docs:` 文档或注释更新
- `perf:` 性能优化
- `chore:` 构建、配置或杂项维护
