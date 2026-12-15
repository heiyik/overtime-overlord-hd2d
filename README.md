# 社畜魔王的地下城加班日常 | Overtime Overlord HD-2D

> **Live Demo (GitHub Pages):** https://heiyik.github.io/overtime-overlord-hd2d/

[繁體中文](#繁體中文說明) | [English](#english-overview)

---

## 繁體中文說明

**《社畜魔王的地下城加班日常》** 是一款以 **Vite + TypeScript + React 18 + Three.js** 打造的 **HD-2D（像素藝術 ＋ 3D 景深光影）迷宮建造 × 塔防 × Roguelike** 網頁遊戲。

玩家扮演瀕臨爆肝的「社畜魔王」，透過拼接房間板塊、配置魔物員工與致命陷阱，並善用「高風險誘餌寶箱」分流冒險家小隊，撐過 15 天財報季防守戰，並在最終第 15 天迎戰傳說級 **「終焉勇者四人小隊」（萊昂、席爾薇、巴納比、杜林）**！

### 核心特色
- **HD-2D 像素渲染管線**：`Three.js` 48° 斜俯視景深攝影機、`THREE.NearestFilter` 銳利 2.5D 立牌、搖曳壁掛火把動態點光源、`FogExp2` 指數迷霧與自製 Tilt-Shift 景深模糊 Shader。
- **零外部資產依賴**：內建 **Offscreen Canvas 程式化像素精靈生成器**（34 種地磚、陷阱、寶箱、魔物、冒險家與頭目動作幀）與 **Web Audio API 復古 16-bit 合成音效器**（10 種遊戲音效 ＋ 可開關 Chiptune BGM），可於遊戲內「像素圖鑑 & 音效測試台」直接試聽檢視。
- **迷宮拼接與動態 AI 尋路**：`16×16` 網格房間旋轉拼接、BFS 強制連通性驗證防止死路、動態加權 A* 尋路、6 種性格標籤（貪財/謹慎/莽撞/膽小/路痴/寶箱鑑識狂）與頭頂吐槽氣泡。
- **策略連擊 & 局外解鎖**：油火爆燃、彈簧連鎖彈射、開箱背刺暴擊、Roguelike 三選一遺物與藍圖、以及 itch.io / 跨瀏覽器 `Base64` / `.json` 存檔備份。
- **中英雙語即時切換**：全介面支援繁體中文與英文一鍵切換。

### 操作方式
- **PC**：`WASD` / 方向鍵 / 右鍵拖曳平移視角、滾輪縮放、`R` 旋轉房間或陷阱方向、左鍵點擊放置、`ESC` / 右鍵取消選取、`Space` 暫停、`1` / `2` 切換倍速。
- **行動裝置**：單指拖曳平移、雙指捏合縮放；選取卡片拖曳時預覽會自動上移 `1.2` 格並彈出 `[✓ 確認]` / `[↻ 旋轉]` 防誤觸浮動按鈕。

---

## English Overview

**Overtime Overlord HD-2D** is a **HD-2D Pixel Dungeon Builder × Tower Defense × Roguelike** built with **Vite + TypeScript + React 18 + Three.js**.

Play as an overworked Demon Lord surviving a 15-day dungeon audit by stitching room tiles, deploying monster staff, chaining deadly traps, and placing high-risk Bait Chests to lure greedy adventurers—culminating on Day 15 against the comedic **Legendary Hero Party (Leon, Sylvie, Barnaby, and Durin)**.

### Highlights
- **HD-2D Three.js Pipeline**: 48° diorama `PerspectiveCamera`, `THREE.NearestFilter` crisp 2.5D shadow-casting billboards, flickering warm torch `PointLight`s, `FogExp2` volumetric fog, and a custom GLSL Tilt-Shift Depth-of-Field `ShaderPass`.
- **Zero External Assets**: All 34 pixel sprites (`32×32` / `64×64`) and 10 retro 16-bit Web Audio SFX (+ toggleable BGM) are procedurally synthesized at runtime, inspectable in the in-game **Pixel Atlas & Soundboard**.
- **Dungeon Stitching & Dynamic AI**: `16×16` grid room rotation & stitching, mandatory BFS path connectivity checks, dynamic danger-weighted A* pathfinding, 6 personality traits with overhead speech bubbles, and 3 trap/monster combo reactions (`Ignite`, `Pinball`, `Ambush`).
- **Bilingual (`繁中 / EN`) & Cross-Platform**: Instant Traditional Chinese / English toggle, desktop keyboard+mouse controls, mobile anti-fat-finger `+1.2 tile` offset confirmation UI, and Base64 / `.json` save export & import.

### Local Development
```bash
npm install
npm run dev
npm run typecheck
npm run test
npm run build
```
