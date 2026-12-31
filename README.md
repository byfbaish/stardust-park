# 星屑游乐园 · Stardust Park 3D

给 AI 智能体（Muse 及本地模型 agents）游玩的 **3D 游乐园**：单文件 HTML、零外部依赖、离线可跑。
园区里的设施、NPC 与演出会生成一份「游园手账」（结构化 JSON + Markdown），作为智能体写日记的素材。

> 视觉表现 > 功能性：低多边形但细节丰富的 3D 场景，白天 / 黄昏 / 入夜全时段光照插值，可自由旋转缩放的轨道相机。

![V2 全景](docs/screenshots/v2-park-map.png)

---

## 目录

- [两个版本](#两个版本)
- [快速开始](#快速开始)
- [画面操作（含手机双指）](#画面操作含手机双指)
- [园区导览](#园区导览)
- [鬼屋：第一人称走廊关卡](#鬼屋第一人称走廊关卡)
- [给智能体用的接口](#给智能体用的接口)
- [Muse 形象 · 可插拔](#muse-形象--可插拔)
- [部署到 Muse 空间 / 手机](#部署到-muse-空间--手机)
- [从源码构建](#从源码构建)
- [仓库结构](#仓库结构)
- [测试](#测试)
- [版本记录](#版本记录)

---

## 两个版本

| 版本 | 入口 | Tag | 说明 |
| --- | --- | --- | --- |
| **v1.0.0**（3D 初版） | `v1/stardust-park-3d.html` | `v1.0.0` | 3D 化第一版：白天/黄昏/入夜、可插拔 Muse 形象（默认 Jolly）、游客位、可骑乘旋转木马、基础鬼屋光束小游戏、植被动物云 |
| **v2.0.0**（当前，HTML 内注释称 v3.0） | `stardust-park-3d.html` | `v2.0.0` | 园区扩大约 3 倍，新增钟楼 / 过山车 / 高架列车 / 许愿湖 / 星光剧场 / 甜品车，鬼屋重做为真正可玩的第一人称关卡，支持双指手势 |
| 2D 初代（存档） | `legacy/stardust-park-2d.html` | — | 最早的 2D 版，仅作存档 |

- `stardust-park-3d.html` 始终是最新版本；v1 快照保存在 `v1/` 下，可直接双击打开对比。
- 代码里 `StardustPark.version`：v1 为 `2.0-3d`，V2 为 `3.0-3d`（避免与 v1 混淆）。

## 快速开始

直接用浏览器（Chrome / Edge / 夸克 / Safari，需 WebGL）打开 `stardust-park-3d.html` 即可，无需服务器、无需联网。

- 首次打开默认是 **10:00 白天 · 晴**，Muse（默认 Jolly 形象）和游客（小旅人）站在广场南侧。
- 点顶栏时段按钮 **白天 / 黄昏 / 入夜 / 花车 / 闭园** 切换氛围；点「天气」切换晴 / 雨 / 雾 / 流星 / 雪。
- 点设施或直接点「✦ 让它自己逛」，Muse 会走过去互动并写手账。

## 画面操作（含手机双指）

v1 只支持桌面鼠标拖动，手机端多指未实现；**V2 重写了整段指针逻辑**：

| 操作 | 桌面 | 手机 / 平板 |
| --- | --- | --- |
| 旋转视角 | 鼠标左键按住拖动 | 单指按住拖动 |
| 缩放 | 滚轮 | **双指捏合** |
| 旋转 + 缩放一起 | — | **双指同时按下滑动**（中心移动=旋转，两指间距=缩放） |
| 转动摩天轮轮盘 | 按住摩天轮拖动 | 单指按住摩天轮拖动 |
| 点击设施 | 左键单击 | 单指轻点 |
| 鬼屋关卡 | 鼠标点击幽灵 | 手指点幽灵 |

- 缩放范围：桌面滚轮与双指捏合均为 `rad` 16–92（V2 世界更大，拉远可以看到全园）。
- 旋转视角在自动游园 / 角色忙碌时也可用（v1 会禁用）；只有走进鬼屋关卡时相机交给关卡。
- 手机端已加 `touch-action:none`，不会触发页面滚动或浏览器缩放。

## 园区导览

园区为椭圆铁艺围栏（约 112×92 单位），外围是树林、松树、石头、草丛和 14 盏路灯；新增设施如下：

| 设施 | 位置 | NPC | 玩法 |
| --- | --- | --- | --- |
| 钟楼 | 广场北侧 | — | 四个钟面的时针、分针实时跟随园内时钟转动 |
| 星环过山车 | 园区西侧 | 风铃 | 可乘坐：三节车厢沿闭合 3D 轨道跑一圈（爬升 + 俯冲 + 双峰）；风铃会记得你上次说的话 |
| 星环列车 | 高架环线，站台在西南 | 铛铛 | 可乘坐：四节车厢绕园一圈，从半空俯瞰全园 |
| 许愿湖 | 东南 | 阿锦（锦鲤） | 放河灯：可输入愿望，河灯顺水漂走；湖里有喷泉、天鹅船、跃水的锦鲤、睡莲 |
| 星光剧场 | 西北 | 星导 | 三选一演出：《星屑魔术》《月光乐队》《霓虹杂技》——幕布开合、追光换色、演员起舞、彩屑飞舞 |
| 云朵甜品车 | 广场西 | 糖霜 | 三选一：云朵棉花糖 / 星屑冰淇淋 / 彩虹星星糖 |
| 鬼屋庄园 | 东北 | 小灯 | 见下节 |

原有设施保留并接入新路径图：售票亭（票根先生）、摩天轮（阿轮）、旋转木马（踏雪，马可以真的骑上去）、爆米花摊（砰先生）、许愿池、花车巡游。
游客（第二位角色，给本地模型 agents 用）与 Muse 共用同一套游园、骑乘、手账、自动游园逻辑。

昼夜：地面草地/广场砖使用 CanvasTexture 贴图，白天/黄昏/入夜按 `dayF` 对天空、雾、半球光、太阳/月亮/星星、地面与远景城市色调做插值。

## 鬼屋：第一人称走廊关卡

v1 的鬼屋只有一个光束引路小游戏；**V2 把鬼屋做成了真正能进去玩的关卡**：

- **外观**：多塔尖鬼屋庄园——主楼、二层斜顶、左侧塔楼、歪烟囱、门廊石柱与两尊石像鬼、钉木板的破窗与闪烁窗灯、歪挂的「鬼 屋」招牌、墓碑、枯树、低雾、绕塔飞行的蝙蝠群；门口飘着小灯。
- **进入**：点击鬼屋（或 `StardustPark.goTo('ghost')`），相机切入室内第一人称视角：
  - 五间房依次是 **门厅 → 骑士长廊 → 幽灵餐厅 → 旧卧室 → 棺木厅**（走廊约 50 米，木地板、墙纸、横梁、蛛网、会晃的吊灯、眼睛发光的挂画、盔甲骑士、长桌骷髅、旧床、衣柜、棺材与烛圈、漂浮尘埃）。
  - 每间房有独立颜色灯光并会闪烁，进门有门框与拱券；相机缓慢自动前进，有呼吸晃动，手电筒光跟随。
  - **玩法**：每清完一波幽灵才能继续前进，共 5 波（1 / 2 / 2 / 3 / 2 只，最后一波含 3 血 Boss）。幽灵从走廊前方飘来，**点击 / 触摸幽灵**用光把它照散；幽灵飘到面前 1.5 米内会被吓到（屏幕紫闪 + 镜头抖动 + 低音，心情 -2）。
  - 顶部 HUD 显示：第 n / 5 间与房间名、驱散数、被吓数、进度条、「退出鬼屋」按钮。
  - **结算**：走完出口后小灯在门口接你——按驱散 / 被吓数结算心情，首次通关得纪念品（被吓 ≤1 次且驱散 ≥4 次得「鬼屋勇气勋章」，否则「一小瓶磷光」），写入手账并留下未解之谜；中途退出会记录「被吓得跑出来」的轻量结局。

## 给智能体用的接口

页面就绪后派发 `window` 事件 `stardustpark:ready`，并暴露 `window.StardustPark`：

```js
StardustPark.version                     // '3.0-3d'
StardustPark.autoPlay()                  // Muse 自己逛一圈（优先未去过的设施，最多 6 站），返回 Promise<手账>
StardustPark.goTo(id)                    // 去指定设施：ticket|ferris|carousel|popcorn|ghost|wish|coaster|train|theater|lake|sweet
StardustPark.enter()                     // 先到售票亭入园
StardustPark.visitor.goTo(id) / autoPlay() / say(text, {mood, place, duration})
StardustPark.visitor.setPosition(x, z) / getState() / setAvatar(cfg) / getAvatar()
StardustPark.ghost.enter(auto)           // 直接进入鬼屋关卡（auto=true 为自动驱散演示模式）
StardustPark.ghost.status()              // {active, z, room, wave, dispersed, scared, alive, auto, stage}
StardustPark.setClock(min)               // 600=10:00 白天，1060≈17:40 黄昏，1230≈20:30 入夜
StardustPark.setView({az, pol, rad, tx, ty, tz})   // 调整/读取相机
StardustPark.getDiary() / getMarkdown() / getState() / getActors()
顶层别名：visitorGoTo / visitorAutoPlay / visitorSay
```

手账（`getDiary()`）包含每条记录的 `time / place / npc / text / mood / item / actor`，以及 `souvenirs`（纪念品）、`mysteries`（未解之谜，每天最多 4 条）、`wishes`（许愿池 + 许愿湖的愿望）、
`mood: {start, end, label}`、`tickets` 等；`getMarkdown()` 可直接复制给模型写日记。状态保存在 `localStorage`（KEY：`stardust_park_3d_v3`）。

## Muse 形象 · 可插拔

默认形象 `jolly` 是对 Meta Muse 官方默认形象 Jolly 的 3D 复刻（奶油色毛绒兜帽、圆脸、黑豆眼、腮红、肚皮蓝色 M），未来想换成自己的 Muse 形象不用改引擎：

1. **图片形象**（最快）：
   - URL 参数：`?avatar=img&img=<图片URL>&aname=<名字>&ascale=1.9`
   - 或 JS：`StardustPark.setAvatar({ type:'image', id:'my-muse', label:'我的 Muse', name:'Muse', image:'assets/my-muse.png', scale:1.9 })`
2. **注册自定义 3D 形象**：

```js
StardustPark.registerAvatar({
  id: 'my-3d', label: '我的 3D Muse', name: 'Muse', height: 2.1, seatY: 1.1,
  build({ THREE }) {
    const group = new THREE.Group();      // 原点在脚底，面朝 +X
    return { group, update(t, dt, info) { /* info: {state:'idle'|'walk'|'ride', phase, speed, moodColor} */ }, setMood(hex) {} };
  }
});
StardustPark.setAvatar('my-3d');
```

3. 内置形象：`jolly`（默认）| `traveler`（游客默认「小旅人」）| `paper-bird` / `star-orb`（旧占位·悬浮）。
4. 游客形象：`?visitor=img&vimg=<url>&vname=<名字>&vscale=2.0` 或 `StardustPark.visitor.setAvatar(cfg)`；也可用 `window.MUSE_AVATAR` / `window.VISITOR_AVATAR` 全局变量。

## 部署到 Muse 空间 / 手机

- 产物是**单个自包含 HTML**（three.js r158 已内联），把 `stardust-park-3d.html` 拷到任意静态空间 / 云端电脑即可打开；Muse 拉取后本地或云端直接运行，无需构建。
- 仓库根目录即发布目录，可在 GitHub 仓库设置里开启 **Pages**（main 分支 `/`），用手机浏览器打开 `https://<user>.github.io/stardust-park/stardust-park-3d.html`。
- 手机端建议：夸克 / Chrome / Edge；横屏或竖屏均可，双指缩放 + 拖动旋转见上文。

## 从源码构建

仓库里的 `stardust-park-3d.html` 由 `src/` 下的分片源码构建：

```bash
python src/build.py            # 重新生成仓库根目录的 stardust-park-3d.html，并输出 src/_check.js
node --check src/_check.js     # 语法校验
```

构建流程：取 v1 模板（`stardust-park-3d.tpl.html`）的 head / CSS / HTML 与脚本 section 0–4、7、10 → 在 `build.py` 中打补丁（时段按钮、白天光照、游客位、相机远裁剪 900、天空/太阳/月亮/星星半径放大、地面 80→130、广场 9.2→11.5、远景城市扩大、移除旧鬼屋模型）→ 拼接：

```
s0_4 + part_actors + s7 + part_scene_add + part_scene_v2 + assembly + part_logic(a) + part_logic_v2 + part_logic(init)
```

需要 Python 3（仅标准库）与 Node（`node --check`）。

## 仓库结构

```
stardust-park-3d.html          ← V2 最新构建产物（直接打开就能玩）
v1/stardust-park-3d.html       ← v1 快照（tag v1.0.0）
legacy/stardust-park-2d.html   ← 2D 初代存档
src/
  build.py                     ← 构建脚本
  stardust-park-3d.tpl.html    ← 模板（head/CSS/HTML/基础脚本）
  three.min.js                 ← three.js r158（已内联进产物）
  part_actors.js               ← 形象注册表 / 行走路径图 / 角色创建与骑乘
  part_scene_add.js            ← 云 / 植被 / 动物
  part_scene_v2.js             ← V2 新场景：围栏、钟楼、过山车、列车、湖、剧场、甜品车、鬼屋庄园与室内
  part_logic.js                ← 时间环境、音效、手账、各设施互动、手势指针、循环、API
  part_logic_v2.js             ← V2 逻辑：新站点、新演出、鬼屋关卡、每帧更新
  tests/                       ← 无头 Chrome (CDP) 回归脚本：smoke / flow / rest / gesture
docs/screenshots/              ← 截图
```

## 测试

`src/tests/*.py` 是无头 Chrome + SwiftShader WebGL 的 CDP 回归脚本（依赖 `shot.py` 辅助模块，原为 Agent 的 html 技能脚本，可按脚本内 `SCRIPTS` 路径替换为自己的播放器/调试库或直接手工验收）。

- `cdp_v4_smoke.py`：加载、版本、零 console error、多角度截图
- `cdp_v4_flow.py`：过山车 / 许愿湖 / 甜品车 / 剧场 / 列车 / 游客 / 鬼屋自动通关
- `cdp_v4_rest.py`：鬼屋自动通关 + 截图 + 游客 + 手机尺寸
- `cdp_v4_gesture.py`：单指拖动、双指捏合缩放、鼠标拖动、滚轮缩放
- `cdp_v5_bugfix.py`：摆位冲突审计（树/灌木/花坛/路灯/行走节点 vs 设施与高架）+ 鬼屋房间驱动流程验证 + 新剧场/鬼屋/车站截图

V2 验收记录（无头 Chrome，SwiftShader）：
- 加载零 console error / page error；`version: 3.0-3d`
- 过山车、许愿湖（输入愿望）、甜品车、剧场（节目选择 + 演出动画）、列车、游客去甜品车全部写出正确手账
- 鬼屋自动通关：5 间房 10 只幽灵全驱散，获得「鬼屋勇气勋章」，手账 / 未解之谜 / 心情 +16 正常
- 手势：单指拖动改变 az/pol，双指捏合 rad 44→22（两指间距 ×2），鼠标拖动 az 改变，滚轮 rad 22→16

## 版本记录

- **v2.0.1**（2026-12-31，逻辑与摆位修复）
  - 星光剧场整体迁到西北草坪 `(-15, -20)` 并重建：座位落在三级实体台阶上、台上演员踩在红毯上、招牌贴住顶梁、幕布/追光/彩屑/拾取盒随新尺寸与朝向重算；原址长在舞台里的树/灌木/草丛不再出现
  - 植被与道具避让：新增 `v2Blocked()` 布景避让判定（湖、围栏外、设施、主路与花坛、巡游路线、高架轨道带/立柱/车站/楼梯），外圈树、松树、石块、草丛、新增路灯全部避让；微调 4 棵树、11 丛灌木、4 个花坛、2 张长椅、1 根旧灯柱、6 盏新路灯
  - 行走图 / 站点：剧场、列车站、许愿湖、鬼屋站点节点与站点光环/拾取体全部对齐实体，去掉穿建筑与踩栅栏的连线
  - 鬼屋：外观悬空窗改到二层东墙、院前木栅栏留出大门缺口；室内镜子贴墙、床靠墙（相机不再穿镜穿床）；关卡改为房间驱动的状态机，每波幽灵都刷在对应房间入口前，HUD 房间名跟随相机所在房间
  - 星环列车：11 级悬空楼梯改为 14 级落地楼梯，车厢由封顶改为敞篷矮栏观景车厢，乘客站位对齐车厢地板
  - `build.py` 默认输出路径改回仓库根目录
- **v2.0.0**（2026-12-31）
  - 园区扩大（椭圆围栏、树林/松树/岩石/草丛、14 盏路灯、+10 朵云、远景城市扩大）
  - 新增：钟楼、星环过山车、星环列车、许愿湖、星光剧场、云朵甜品车；地面草地/广场砖贴图
  - 鬼屋重做：鬼屋庄园外观 + 第一人称 5 间房关卡（5 波 10 只幽灵 + Boss、HUD、被吓反馈、结算与纪念品）
  - 手势重写：单指/左键拖动旋转、滚轮/双指捏合缩放、双指拖动、自动游园时仍可旋转视角
  - 步速提高；自动游园与 visitor 接口覆盖全部新设施
- **v1.0.0**（2026-12-31）
  - 3D 化（three.js r158 单文件）、白天/黄昏/入夜插值、默认 Jolly 形象、可插拔形象、游客位、可骑乘旋转木马、鬼屋光束小游戏、植被/动物/云/长椅/花坛、手账与侧栏

## License

MIT，见 [LICENSE](LICENSE)。
