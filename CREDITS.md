# 弈山河的素材与依赖

## 项目来源

参考 [Flower-MUYi/ChineseChess](https://github.com/Flower-MUYi/ChineseChess/tree/65e2da2) 的玩法、分享格式、房间协议与绝杀主题。这里重新实现了棋规、界面、动画、场景、模型、音效、棋谱、联机客户端及引擎桥接。棋子和桌面陈设由 Three.js 几何体、参数曲面及字形轮廓生成。落子、吃子与演出音效由 Web Audio 合成。

## 搜索、开局库与本地引擎

- 网页使用本项目的浏览器搜索、预计算的开局着法及自建残局表。开局库是通过 UCI 分析生成的走法与评估记录，不是引擎或网络权重。
- Windows 本地服务可选择使用独立的 [Pikafish 2026-09-06](https://github.com/official-pikafish/Pikafish/releases/tag/Pikafish-2026-09-06) 进程。[对应源码](https://github.com/official-pikafish/Pikafish/tree/Pikafish-2026-09-06)和 [GPL v3 文本](engine/Copying.txt)可供查阅。
- `pikafish.nnue` 另有 [NNUE 条款](engine/NNUE-License.md)，未经许可不得商用。不要把该权重与其他项目的 CC0 权重混为一谈。
- Git 源码、Pages 站点和 Windows 便携包都不分发 Pikafish 可执行文件或 NNUE 权重，`engine/` 仅保留上游说明、作者及许可。[安装脚本](scripts/engine.ps1)仅在本地用户主动运行时从上游下载并校验。未经核对上游许可及源码提供义务，不应另行捆绑分发。

## 字体和图标

- [霞鹜文楷 Medium](https://github.com/lxgw/LxgwWenKai) 用于棋子轮廓和部分标题，见 [OFL](public/KAI-OFL.txt)。
- [马善政毛笔楷书](https://github.com/google/fonts/tree/main/ofl/mashanzheng) 用于书法标题，见 [OFL](public/OFL.txt)。
- [子集生成脚本](scripts/fonts.mjs) 将字体子集更名为 River kai 和 River brush。相应文件为 `public/kai.otf`、`public/brush.otf`、`src/world/glyphs.json`。
- 界面图标使用 [Lucide](https://lucide.dev/license)，印章标识为本项目绘制的 SVG。
- 客户端使用 Vue、Three.js、PeerJS、qrcode 和 jsQR。所有包的具体版本在 [package-lock.json](package-lock.json) 中。

静态站点包含两份字体授权与生产依赖许可汇编 `THIRD-PARTY.txt`；Windows 便携包保留 Node.js 运行库对应的 `runtime/Node-LICENSE.txt` 和依赖许可汇编 `THIRD-PARTY.txt`。打包脚本会先检查本机 Node 可执行文件的数字签名。

## 山水画

以下三幅独立画作用内置 `image_gen` 工具生成。它们是棋桌后方的静态绘景。棋盘、棋子、陈设和绝杀场景均由引擎实时绘制。下列文件位于源码的 `public/` 目录，亦包含于本地包的 `dist/`。

<details>
<summary>查看三幅绘景的生成提示词</summary>

### [听竹山房 · public/dawn.png](public/dawn.png)

```text
Use case: illustration-story. Asset for a Chinese chess game, a wide 16:9 panoramic Chinese ink and subtle mineral pigment landscape on warm ivory fine xuan paper, masterfully painted shan shui, soft luminous atmospheric morning mist, nuanced brushstrokes and intricate stipple textures. Elegant contemporary interpretation of Song dynasty painting. Pure artwork, edge to edge. The composition is an asymmetric U shape. Deliberately leave the middle 55% of the width as nearly empty warm pale ivory haze and blank expanse of lake. On the LEFT EDGE, layered jagged blue green mountains rising from the mist with a beautiful small finely detailed Chinese pagoda temple nestled among pine trees on a cliff at the far left, and a small pale red sun toward the upper left quarter. Across the lower left foreground a dark teal ink cliff with elegant spreading old pine. On the RIGHT EDGE, hazy far mountains and a closer forest in smoky desaturated jade, a few tiny flying ink birds. A graceful branch with calligraphic bamboo leaves from the upper right corner. A small distant fishing boat near the right shore. Keep top strip mostly pale. Refined, poetic, meditative, breathing space. Palette of celadon greens, dusky teal, ivory paper, charcoal ink, faded gold and a single vermilion sun. No lettering, no calligraphy, no writing, no seals, no watermarks, no borders, no objects outside the landscape, no chessboard, no interface or mockup.
```

### [赤壁烽烟 · public/dusk.png](public/dusk.png)

```text
Use case: illustration-story. Pure art for a Chinese chess game's painted silk. Ultra wide panoramic 16:9 Chinese shan shui landscape with sunset at a historic mountain fortress, incredibly fine atmospheric Chinese traditional painting with ink and mineral gold on a deep oxblood lacquer background. At left edge, multi-tiered ancient Chinese mountain pass fortress perched on sweeping mountain ridge, tiny long red flags on the ridge, ancient winding Great Wall with glow of fire beacon towers. Giant setting disc of the sun in glowing amber at x=18% y=32%, golden illuminated clouds and dusky red mist. At far RIGHT edge, dark charcoal cliffs with the silhouette of windswept pines and another misty distant watchtower and red flying banners. A winding river of reflected copper light across the lower third. Dark foreground. Palette black and rich russet, ochre, amber, smoky deep burgundy, touches of vermilion. Premium, poetic and dramatic, ink brushwork, fine stippling. Left and right edges have all the detail. Keep the middle 52% empty, filled by misty darkness, most of painting dark especially the top. No text or letters or calligraphy, no seals, no logos, no border, no watermark, no people, no action, no modern elements, no chess or UI elements.
```

### [云阙月华 · public/moon.png](public/moon.png)

```text
Use case: illustration-story. Pure original illustration edge to edge for a Chinese chess game's painted silk. A wide 16:9 panoramic dark nighttime Chinese shan shui ink painting in the most delicate mineral pigment and gold foil on a midnight indigo silk ground. On far left a luminous full moon at x=17% and y=26% illumines the hazy blue peaks of the mountains above a placid lake with a stream of shimmering reflected silver light. An ancient Chinese pagoda nestled among pines on the LEFT bank with a few tiny warm glowing windows. At far right silhouettes of dark mountains with a winding thread of waterfalls. A scattering of tiny golden floating lights on the lake with reflections. A few pale jade lotus flowers and leaves at the bottom right. Mist rising like gentle clouds near the dark lake and distant layered misty peaks. A pine branch hangs from upper right. Mystical, meditative. Intricate ink brushstrokes, subtle stippling. Palette almost black with rich Prussian blue and teal and icy silver and sparse touches of gold. Keep center 55% of picture almost empty, dark and misty, all details at the edges. No writing at all, no seals, no text, no watermark, no frame, no chess objects, no people, no UI or mockup.
```


</details>
