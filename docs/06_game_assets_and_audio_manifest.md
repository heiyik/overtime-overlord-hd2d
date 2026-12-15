# 06. 程式化美術精靈圖與 Web Audio 音效資產清單 (Assets & Audio Manifest)

> **核心原則（零外部資產依賴）**：為確保 AGY 能直接生成可完整執行、無缺圖與無破音的成品，所有像素精靈圖（Sprites）、地磚貼圖（Tiles）與音效（SFX / BGM）均透過 **HTML5 Offscreen Canvas 像素矩陣繪製器** 與 **Web Audio API 復古合成器** 在啟動時即時生成，同時保留外部 PNG / OGG 覆蓋掛載點。

---

## 1. 程式化像素精靈圖清單 (Procedural Sprite Atlas)

所有精靈圖統一使用 `32 × 32` 像素畫布生成 `THREE.CanvasTexture`（啟用 `NearestFilter`），每個角色包含 `idle_0`、`idle_1`（上下浮動呼吸幀）與 `hit`（受擊閃白幀）。

### 1.1 環境與建築地磚 (`tiles_*`)
| Asset ID | 尺寸 | 視覺描述與色彩規範 |
| :--- | :--- | :--- |
| `tile_floor_stone` | `32×32` | 深灰藍石板磚（`#3D3B54` 主色，`#2B293D` 磚縫，角落點綴苔蘚綠 `#4E7A5B`） |
| `tile_floor_carpet` | `32×32` | 魔王核心室專用暗紅金邊地毯（`#8C2D3D` 主色，`#E5B84B` 邊框花紋） |
| `tile_wall_brick` | `32×48` | 2.5D 立體石牆立面，頂部較亮（`#565375`），側面帶陰影與壁掛火把支架 |
| `obj_demon_core` | `64×64` | 懸浮於王座上方的紫色魔力水晶球（`#9D4EDD`）＋ 黃金底座 |
| `obj_torch_wall` | `16×24` | 壁掛鐵製火把，頂部 3 幀循環像素火焰（`#FF5400` ➔ `#FFBD00` ➔ `#FFF3B0`） |

### 1.2 陷阱與寶箱 (`trap_*`, `chest_*`)
| Asset ID | 尺寸 | 視覺描述與狀態幀 |
| :--- | :--- | :--- |
| `trap_spike` | `32×32` | `idle`（金屬孔洞地板）；`active`（伸出 4 根銀白色帶血跡尖刺） |
| `trap_slime_pad` | `32×32` | 亮綠色半透明黏液灘（`#52B788`），帶 2 個高光氣泡點 |
| `trap_arrow_wall` | `32×32` | 石牆上的青銅獸首射箭口，眼睛發紅光 |
| `trap_spring` | `32×32` | 紅色圓形彈簧踏板，帶白色箭頭指示方向（隨旋轉改變朝向） |
| `trap_flame_vent` | `32×32` | 暗紅色黑鐵龍頭噴口；`active` 時生成 `32×96` 像素火焰噴射貼圖 |
| `trap_gravity_rune` | `32×32` | 紫色發光魔法陣圓環，緩慢旋轉 |
| `chest_wood` | `32×32` | `closed`（棕色木箱＋黃銅鎖扣）；`open`（掀開蓋子） |
| `chest_poison` | `32×32` | 墨綠色木箱＋骷髏標誌鎖扣；`open` 時冒出紫綠色毒煙粒子 |
| `chest_mimic` | `32×32` | `closed`（外觀與木寶箱高度相似，僅鎖扣微紅）；`active`（張開血盆大口與長舌頭，露出尖牙） |
| `chest_cursed_gold` | `32×32` | 華麗純金寶箱＋紅寶石鑲嵌，自帶金色閃光粒子 |

### 1.3 魔物與冒險家 (`mon_*`, `adv_*`, `hero_*`)
| Asset ID | 尺寸 | 視覺關鍵像素特徵 |
| :--- | :--- | :--- |
| `mon_slime` | `32×32` | 藍色水滴果凍體（`#4CC9F0`）＋ 白色「必勝」頭帶 |
| `mon_goblin` | `32×32` | 綠色小人（`#70E000`）＋ 黃色安全帽 ＋ 木弓 |
| `mon_skeleton` | `32×32` | 象牙白骷髏（`#F8F9FA`）＋ 藍色保全制服帽 ＋ 黑色防暴盾 |
| `mon_succubus` | `32×32` | 粉紫長髮（`#F72585`）＋ 黑框眼鏡 ＋ 惡魔小翅膀 |
| `mon_gargoyle` | `32×32` | 岩石灰（`#6C757D`）雙翼蹲姿雕像，攻擊幀雙眼亮紅（`#FF0000`） |
| `mon_lich` | `32×32` | 金邊黑袍骷髏法師 ＋ 懸浮金幣符文 |
| `adv_warrior` | `32×32` | 銀色鐵鍋頭盔 ＋ 棕色披風 ＋ 短劍 |
| `adv_rogue` | `32×32` | 森林綠兜帽（`#2D6A4F`）＋ 雙匕首 ＋ 背後大麻袋 |
| `adv_mage` | `32×32` | 寶藍色尖頂法師帽（`#3A86FF`）＋ 木法杖 |
| `adv_cleric` | `32×32` | 純白修道服 ＋ 金色十字權杖 |
| `adv_tank` | `32×32` | 銀灰色重甲頭盔 ＋ 巨型鐵塔盾 |
| `adv_sapper` | `32×32` | 棕色護目鏡 ＋ 背後紅色火藥桶 |
| `hero_leon` | `32×32` | 亮藍短髮（`#00B4D8`）＋ 白金勇者披風 ＋ 發光聖劍 |
| `hero_sylvie` | `32×32` | 銀白雙馬尾（`#E0E1DD`）＋ 白金魔導袍 ＋ 月牙紅寶石法杖（另附 `hero_sylvie_trapped` 被擬態怪咬住只露雙腳的專屬幀） |
| `hero_barnaby` | `32×32` | 草綠短髮（`#55A630`）＋ 白色神官袍 ＋ 綠色酒瓶 |
| `hero_durin` | `32×32` | 矮壯比例 ＋ 雙角鐵盔 ＋ 濃密棕鬍子 ＋ 雙手巨斧 |

---

## 2. Web Audio API 復古音效合成規格 (Procedural Audio)

建立單例 `AudioEngine` 類別，使用 `OscillatorNode`（方波 `square`、三角波 `triangle`、鋸齒波 `sawtooth`）與白噪音緩衝（White Noise Buffer）合成以下 16-bit 復古音效：

| 音效 ID | 觸發時機 | 波形與頻率包絡設計 (Envelope) |
| :--- | :--- | :--- |
| `sfx_place_tile` | 放置房間或陷阱 | `triangle` 波，`180Hz -> 90Hz` 快速下潛（`0.08s`），清脆積木落定感 |
| `sfx_rotate` | 旋轉房間方向 | `sine` 波，`440Hz -> 660Hz` 極短上升音（`0.04s`） |
| `sfx_trap_spike` | 尖刺/弩箭觸發 | 白噪音高通濾波 burst（`0.06s`）＋ `sawtooth` `300Hz -> 80Hz` 金屬彈出聲 |
| `sfx_trap_spring` | 彈簧板彈飛敵人 | `sine` 波快速滑音 `220Hz -> 880Hz`（`0.18s`），卡通彈跳音效 |
| `sfx_chest_open` | 冒險家開啟寶箱 | `square` 波三連音和弦琶音 `C5 - E5 - G5`（`0.25s`） |
| `sfx_mimic_bite` | 擬態怪咬住目標 | 低頻 `sawtooth` `140Hz -> 45Hz` 重擊（`0.2s`）＋ 滑稽高音滑落（若目標為席爾薇） |
| `sfx_coin_gain` | 擊倒冒險家獲金幣 | `square` 波經典雙音 `B5 (0.05s) -> E6 (0.12s)` |
| `sfx_wave_start` | 點擊「開始入侵」 | 低音銅管感 `sawtooth` 號角和弦 `D3 + A3`（`0.5s`） |
| `sfx_core_hit` | 魔王核心受損 | 低頻方波警報脈衝 `110Hz` 閃爍兩次（`0.3s`） |
| `sfx_victory` | 擊退整波或通關 | 明亮 8-bit 凱旋旋律琶音 `C4 - E4 - G4 - C5` |

---

## 3. AGY 實作分期驗收檢查點 (Implementation Milestones)

建議 AGY 按以下 4 個階段依序建構並驗證，避免一次生成過多檔案導致上下文遺失：
1. **Phase 1（骨架與 HD-2D 場景）**：初始化 Vite + React + Three.js，實作程式化精靈圖生成器（`06`）與 2.5D 網格場景、壁掛火把光影及 PC/手機攝影機操作（`05`）。
2. **Phase 2（房間拼接與尋路驗證）**：實作 `BUILD_PHASE` 房間拖放、旋轉、BFS 連通性檢測與動態 A* 尋路路徑預覽（`01`、`02`）。
3. **Phase 3（實體戰鬥與誘餌 AI）**：實作全套陷阱、魔物、誘餌寶箱數值、協同 Combo、冒險家性格標籤與 15 天波次生成器（`02`、`03`）。
4. **Phase 4（終焉勇者小隊、局外解鎖與存檔）**：加入 Day 15 四人勇者頭目戰與擬態怪專屬演出（`04`）、Roguelike 三選一遺物/藍圖、局外成就解鎖與 itch.io JSON 存檔備份（`01`、`03`、`05`）。
