---
title: 区块
description: 二十一种卡片区块、数据绑定，以及图层如何组成卡片。
---
每张卡片都是图层的堆叠。每个图层有一个区块类型、在 880 px README 网格上的矩形、可选的数据绑定和可选的动效轨道。

## 区块目录

| 区块 | 渲染内容 | 常见绑定 |
| --- | --- | --- |
| `identity` | 带实时圆点的眉题、衬线姓名、简介、用户名和网站 | `github.user.name`、`github.user.bio` |
| `text` | 标题、正文或等宽文本，支持自动换行 | 任意文本字段 |
| `avatar` | 照片框或 ASCII 肖像 | 头像资源 |
| `stat` | 大数字，可选数字滚动 | `github.contributions.currentStreak` |
| `tile` | 带标签、数值和说明的磁贴 | 任意指标 |
| `panel` | 带眉题、标题和说明的面板 | 任意文本 |
| `bar-chart` | 每月贡献柱状图 | `github.contributions.monthly` |
| `heatmap` | 带提示的贡献热力图 | `github.contributions.days` |
| `repo-card` | 带语言、星标和分叉的仓库卡片 | `github.repos.0.name` |
| `language-bar` | 堆叠语言条和图例 | `github.languages` |
| `stats-panel` | 汇总统计网格 | `github.totals` |
| `section-title` | 带斜体强调的编号章节标题 | 文本字段 |
| `badge` | 小型等宽胶囊标签 | 文本字段 |
| `group` | 将子图层分组并继承变换的容器，可选边框或面板样式 | 文本字段 |
| `shape` | 带填充和描边的矩形、椭圆、直线或箭头 | 样式字段 |
| `icon` | 带无障碍标签的白名单 Keyline 图标 | 文本字段 |
| `quote` | 带装饰引号、作者和来源的斜体引用 | 文本字段 |
| `sparkline` | 用线条、浅色面积填充和终点圆点绘制数值序列 | `values` |
| `progress` | 带标签、数值、最大值、后缀和圆角进度条 | `value`、`max`、`label` |
| `divider` | 可带居中标签的分隔线 | 文本字段 |
| `lines` | 带随机种子的纹理线条，增加编辑感 | 无 |

## 扩展区块

- `group`：容器，支持 `plain`、`frame` 或 `panel` 样式、可选标签、颜色和圆角。子图层通过 `parentId` 引用分组；移动、旋转或缩放大组会同时变换子图层。分组最多可嵌套八层。使用工具栏中的分组与取消分组，或在图层面板中把图层拖入或拖出分组。
- `shape`：矩形、椭圆、直线或箭头，可设置填充、描边、描边宽度和圆角。关闭 `filled` 可只显示轮廓。
- `icon`：白名单中的 Keyline 图标（`star`、`heart`、`code`、`globe`、`mail`、`link`、`terminal`、`sparkles`、`briefcase`、`layers`），可设置颜色、描边宽度和无障碍标签。图标列表保持精简以控制卡片体积。
- `quote`：带装饰引号、作者和来源的斜体引用，行数会根据图层高度自动调整。
- `sparkline`：用线条、浅色面积填充和终点圆点绘制数值序列。在检查器中输入以逗号分隔的数字，或把 `values` 绑定到数字数组。
- `progress`：带标签、数值、最大值、后缀、圆角轨道和动画填充的进度条。数值会被限制在 0 到最大值之间；绑定 `value` 到 `github.contributions.activeDays` 可使用实时数据。

## 图层与几何

选中图层后可在检查器中编辑 X、Y、宽度、高度、旋转、不透明度和 Z 顺序。使用图层面板每行的眼睛和锁定按钮，或选中后的操作栏及其更多菜单，可以隐藏或锁定图层。隐藏图层保留在文档中，但渲染时会被跳过。锁定的图层不能在画布上移动。

画布模板宽度为 880 px，与 GitHub README 正文对齐。磁贴和卡片使用 12 px 间距，因此三张 293.33 px 磁贴或两张较宽的磁贴都能整齐排列。

## 数据绑定

每个区块都可以把属性绑定到 GitHub 快照中的路径，例如 `github.repos.0.stars` 或 `github.user.location`。字面量值作为回退保留，并在有快照时被替换。在检查器中解除绑定即可永久保留字面量值。

## 动效轨道

任何图层都可以带有 opacity、x、y、scale、rotate、fill 和 countUp 轨道。新图层默认静止。点击轨道泳道添加关键帧，使用预设菜单插入可编辑的起点，或在关键帧栏中输入精确数值。每个关键帧都有一个缓动值；可以选择预设，或在曲线编辑器中编辑四个 cubic-bezier 数值。

还可以在检查器的运动部分为图层添加空间运动路径。路径由 2 到 60 个带时间、x 和 y 偏移以及逐点缓动的点组成。导出时会把路径编译成采样的 translate 关键帧，使 Chromium、Firefox 和 WebKit 中的播放与编辑器一致，静态孪生则停在路径终点。

即使卡片时间线循环关闭，环境效果也会自行循环：实心卡片的扫光、identity 的实时圆点和姓名扫光，以及漂移的五线谱线条。`ring` 和 `marquee` 预设会把轨道标记为 `loop: true`，这是任意动效轨道都可以设置的可选布尔值，因此这些轨道会持续重复；而 `rise`、`fade`、`grow`、`pop`、`tilein`、`slidein`、`arrowin`、`roll` 和 `sheen` 等一次性预设除非开启卡片时间线循环，否则只播放一次。

## 相关指南

- [编辑器](editor/)
- [主题与字体](themes/)
- [数据与 GitHub](data/)
