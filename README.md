# Qifeng (Eli) Liang · eliliang.com

这是 eliliang.com 的 React / TypeScript / Vite 项目。主页、点阵球和全屏地图都是网站自身的组件，不依赖外部地图服务或嵌入的原型网页。此分支是 `editorial-portfolio-study`；`main` 是独立的 GitHub Pages 旧版。**本地预览不需要推送。**

## 本地查看

在包含 `package.json` 的目录下运行：

```sh
npm ci                 # 第一次安装
npm run dev            # 日常编辑
npm run lint
npm run build
npm run preview        # 查看刚构建的生产版，使用终端显示的地址
```

首访会播放约 2.75 秒的双目机器人开场。同一标签页刷新不会重播，页脚的 **Replay intro** 可再次播放。直接访问锚点或启用系统的“减少动态效果”会跳过自动播放。

## 改个人文字、照片或简历

| 修改内容 | 位置 |
| --- | --- |
| 姓名、学校、研究句、导航、页脚 | `src/config/siteContent.ts` 的 `hero`、`navigation`、`footer` |
| LinkedIn、Email、Resume、Google Scholar | 同一文件的 `socialLinks`，数组顺序就是首屏排列顺序 |
| Beyond Research 的文字与其他爱好 | `src/data/travelPreviewContent.ts` |
| 开场控件文案 | `src/config/introContent.ts` |
| 首页布局与颜色 | `src/styles/portrait-edition.css` |
| 肖像 | `src/assets/folio/eli-portrait.jpg`，建议保留 4:5 左右的竖图，如 1122 × 1402；页面等比显示，不裁剪 |
| 简历 | `public/resume.pdf`；保持文件名，所有 CV 入口都沿用 `/resume.pdf` |
| 地球和区域纹理来源 | `src/assets/journey/CREDITS.md` 与页脚的 **Image credits & sources** |

照片优先用 JPG 或 WebP；分享图通常用 1200 × 630 的 JPG/PNG。文件名建议用小写英文和连字符，如 `berlin-campus-01.webp`。普通可选媒体可放在 `public/images/`，路径从 `/images/` 开始；需随组件打包的纹理、肖像放在 `src/assets/`。不要把图片直接编码进 HTML。

## 加论文或实习

打开 `src/data/projects.ts`，按页面展示顺序修改：

- **论文**：复制 `researchEntries` 的一项，设置唯一的 `id`、完整 `title`、作者身份 `credit` 和状态 `status`。按公开署名顺序填 `authors`；本人设 `highlight: true`，共一作者用 `marker: "*"` 和 `authorNote` 说明。没有公开链接时省略 `links`。如果预印本和修订稿署名不同，明确标出链接对应的版本。
- **实习 / 科研经历**：在 `internshipEntries` 里填 `institution`、`role`、`year`（显示完整时段）和 `links`。没有链接就用空数组。
- **进行中的研究**：改 `src/config/siteContent.ts` 中的 `projects.ongoing`。它独立于正式论文列表。

## 增加旅行国家、城市或地区

**成长线**：在 `src/data/travel.ts` 的 `homeStops` 末尾追加一行 `{ place: "城市", chapter: "学校或经历", from: 起始年份 }` 即可。上一站的结束年份会自动更新，最后一站显示 Present；有间隔时可给上一站单独填 `until`。它与到访国家、航线各自独立。

1. 在 `src/data/travel.ts` 的 `travelLocations` 添加对象。参考相邻国家填写英文名、唯一的大写三字母 `isoCode`、`year`、`coordinates`、`status` 和 `importance`。居住过（`home`）和实习过（`extended-stay`）的国家用金色，旅行到访（`visited`）的国家用蓝色。总数和分组计数自动生成，组内按英文名排序。
2. 城市可以直接写入该国家的 `cities`，如 `["Tokyo", "Kyoto"]`。州和省不要当作城市填写。地图选中后的短记录不要求照片。
3. 新增国家时，在 `scripts/generate-country-data.mjs` 的 `visitedIsoByNumericCode` 中补上该国的 ISO 数字码和三字母代码，运行 `npm run data:countries`，再运行 `python3 scripts/generate-travel-dots.py`。新加坡等小国如果未被网格采到，会在境内补一个点。只改分类、年份或城市无需重生成。
4. **中国省级地区 / 美国州**：分别在 `src/data/chinaRegions.ts` 和 `src/data/usaStates.ts` 更新记录，并同步 `src/types/chinaRegion.ts` 或 `src/types/usaState.ts` 的代码类型。新增边界时，同步对应生成脚本的地区清单，运行 `npm run data:china` 或 `npm run data:usa` 并检查生成的地图及标签；不要手绘边界。

## 预览时可以直接打开

- `/#research`：论文；旧链接 `/#projects` 也有效。
- `/#experience`：科研与实习。
- `/#interests`：可拖动的小地球；旧链接 `/#hobbies` 也有效。
- `/#travel` 或 `/#journey`：直接进入全屏地球。Esc 逐级返回。禁用 WebGL 时仍能查看国家名单。
