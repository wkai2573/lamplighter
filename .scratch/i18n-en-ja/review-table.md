# 三語審稿對照表

依畫面分區排列。每列是一個字串 key，三欄分別是繁體中文（基準）、English、日本語，最後一欄是程式裡使用它的位置（`檔案:行號`）。

由 `src/i18n/` 三張字串表直接產生，共 105 個 key。字串中的全形空格、換行與直線符號都保留在表格裡。

## 標題（8 條）

畫面：開啟遊戲後的標題畫面：大字、小字、底部說明，以及標題選單的按鈕。

| key | 繁體中文 | English | 日本語 | 使用位置 |
| --- | --- | --- | --- | --- |
| `title.main` | 守燈人 | The Lamplighter | 灯守り | src/ui/ui.js:46, 400 |
| `title.sub` | The Lamplighter | 守燈人 | The Lamplighter | src/ui/ui.js:47, 400 |
| `title.foot` | 建議使用 \<b\>電腦\</b\> 與 \<b\>耳機\</b\> 遊玩　·　支援手把　·　\<b\>M\</b\> 靜音 | Best played on a \<b\>computer\</b\> with \<b\>headphones\</b\> · Gamepad supported · \<b\>M\</b\> to mute | \<b\>PC\</b\> と \<b\>ヘッドホン\</b\> でのプレイを推奨　·　ゲームパッド対応　·　\<b\>M\</b\> でミュート | src/ui/ui.js:48 |
| `title.continue` | 繼續旅程 | Continue the Journey | 旅を続ける | src/main.js:51 |
| `title.restart` | 重新開始 | Start Over | はじめから | src/main.js:52 |
| `title.start` | 開始旅程 | Begin the Journey | 旅をはじめる | src/main.js:52 |
| `title.settings` | 設　　定 | Settings | 設　　定 | src/main.js:53 |
| `title.controls` | 操作說明 | Controls | 操作説明 | src/main.js:54 |

## 選單與面板（28 條）

畫面：標題畫面與暫停選單裡的設定面板、操作說明面板、暫停選單，包括音量與畫質列的文字。

| key | 繁體中文 | English | 日本語 | 使用位置 |
| --- | --- | --- | --- | --- |
| `settings.title` | 設　定 | Settings | 設　定 | src/main.js:89, 150 |
| `settings.master` | 主音量 | Master Volume | 主音量 | src/main.js:80（`settings.${key}`） |
| `settings.music` | 音　樂 | Music | 音　楽 | src/main.js:80（`settings.${key}`） |
| `settings.sfx` | 音　效 | Sound Effects | 効果音 | src/main.js:80（`settings.${key}`） |
| `settings.amb` | 環境音 | Ambience | 環境音 | src/main.js:80（`settings.${key}`） |
| `settings.quality` | 畫　質 | Graphics | 画　質 | src/main.js:95 |
| `settings.quality.high` | 高 | High | 高 | src/main.js:96, 233（`settings.quality.${S.quality}`） |
| `settings.quality.medium` | 中 | Medium | 中 | src/main.js:96, 233（`settings.quality.${S.quality}`） |
| `settings.quality.low` | 低 | Low | 低 | src/main.js:96, 233（`settings.quality.${S.quality}`） |
| `settings.shake` | 畫面震動 | Screen Shake | 画面の揺れ | src/main.js:105 |
| `settings.on` | 開 | On | オン | src/main.js:106 |
| `settings.off` | 關 | Off | オフ | src/main.js:106 |
| `settings.language` | 語　言 | Language | 言　語 | src/main.js:114 |
| `settings.note` | ← → 調整　·　Esc 返回 | ← → Adjust · Esc Back | ← → 調整　·　Esc 戻る | src/main.js:123 |
| `panel.back` | 返　回 | Back | 戻　る | src/main.js:76 |
| `pause.title` | 暫　停 | Paused | 一時停止 | src/main.js:148 |
| `pause.resume` | 繼　續 | Resume | 再　開 | src/main.js:149 |
| `pause.toTitle` | 回到標題 | Return to Title | タイトルへ | src/main.js:152 |
| `controls.title` | 操作說明 | Controls | 操作説明 | src/main.js:143, 151 |
| `controls.move` | 移動 | Move | 移動 | src/main.js:130 |
| `controls.jump` | 跳躍（長按跳得更高） | Jump (hold to jump higher) | ジャンプ（長押しで高く跳ぶ） | src/main.js:131 |
| `controls.drop` | 從木板上落下 | Drop down through planks | 板の足場から降りる | src/main.js:132 |
| `controls.raise` | 高舉提燈：照得更遠，驅退暗影，燈油消耗加快 | Raise the lantern: reaches farther, repels the Shadows, burns more oil | ランタンを掲げる：遠くまで照らして影を退けるが、油の減りが速くなる | src/main.js:133 |
| `controls.flare` | 光爆：消耗燈油，驅散周圍的暗影 | Flare: burn oil, scatter the Shadows | 閃光：油を使い、周りの影を追い払う | src/main.js:134 |
| `controls.light` | 點亮石燈（存檔點，補滿燈油） | Light a stone lantern (saves game, refills oil) | 石灯籠に火を灯す（記録と油の補充） | src/main.js:135 |
| `controls.pause` | 暫停 | Pause | 一時停止 | src/main.js:136 |
| `controls.mute` | 靜音 | Mute | ミュート | src/main.js:137 |
| `controls.note` | 也支援遊戲手把　·　建議戴上耳機 | Gamepad supported · Headphones recommended | ゲームパッドにも対応　·　ヘッドホン推奨 | src/main.js:139 |

## 操作提示（11 條）

畫面：遊戲中 HUD 的操作提示（按鍵加動作說明）、靠近石燈或燈塔時的互動提示，以及按鍵名稱（操作說明表也會用到）。

| key | 繁體中文 | English | 日本語 | 使用位置 |
| --- | --- | --- | --- | --- |
| `key.space` | 空白鍵 | Space | スペース | src/main.js:128；src/ui/ui.js:445 |
| `key.mouseLeft` | 滑鼠左鍵 | Left Click | 左クリック | src/main.js:134；src/ui/ui.js:443 |
| `key.mouseRight` | 滑鼠右鍵 | Right Click | 右クリック | src/main.js:133；src/ui/ui.js:444 |
| `key.or` | 或 | or | または | src/ui/ui.js:435 |
| `hint.move` | 移動 | Move | 移動 | src/world/level.js:180 |
| `hint.jump` | 跳躍　長按跳得更高 | Jump · hold to jump higher | ジャンプ　長押しでさらに高く | src/world/level.js:181 |
| `hint.raise` | 按住高舉提燈　照得更遠，燈油消耗更快 | Hold to raise the lantern · it reaches farther but burns more oil | 押し続けてランタンを掲げる　遠くまで照らすが、油の減りが速くなる | src/world/level.js:182 |
| `hint.flare` | 光爆　消耗燈油，驅散暗影 | Flare · burns oil, scatters the Shadows | 閃光　油を使い、影を追い払う | src/world/level.js:183 |
| `hint.crystals` | 高舉提燈，讓晶石顯形 | Raise the lantern to reveal the crystals | ランタンを掲げて、結晶を浮かび上がらせる | src/world/level.js:184 |
| `prompt.light` | {key}　點亮石燈 | {key} Light the stone lantern | {key}　石灯籠に火を灯す | src/game/game.js:573 |
| `prompt.lighthouse` | {key}　長按點亮燈塔 | {key} Hold to light the Lighthouse | {key}　長押しで灯台に火を灯す | src/game/game.js:583 |

## 旁白與章節（27 條）

畫面：遊戲中的旁白字幕、章節卡，以及追逐段的「——跑。」。

| key | 繁體中文 | English | 日本語 | 使用位置 |
| --- | --- | --- | --- | --- |
| `chapter.1.num` | 第一章 | Chapter I | 第一章 | src/world/level.js:157 |
| `chapter.1.name` | 林　緣 | The Forest Edge | 林　縁 | src/world/level.js:157 |
| `chapter.2.num` | 第二章 | Chapter II | 第二章 | src/world/level.js:158 |
| `chapter.2.name` | 沉　村 | The Drowned Village | 沈んだ村 | src/world/level.js:158 |
| `chapter.3.num` | 第三章 | Chapter III | 第三章 | src/world/level.js:159 |
| `chapter.3.name` | 斷　橋 | The Broken Bridge | 落ちた橋 | src/world/level.js:159 |
| `chapter.4.num` | 第四章 | Chapter IV | 第四章 | src/world/level.js:160 |
| `chapter.4.name` | 螢　窟 | The Firefly Cave | 蛍　窟 | src/world/level.js:160 |
| `chapter.5.num` | 終　章 | Final Chapter | 終　章 | src/world/level.js:161 |
| `chapter.5.name` | 燈　塔 | The Lighthouse | 灯　台 | src/world/level.js:161 |
| `narr.1.1` | 世界沉入長夜，已經很久了。 | The world sank into the long night ages ago. | 世界が長い夜に沈んで、もう久しい。 | src/world/level.js:166 |
| `narr.1.2` | 燈塔熄滅的那一晚，暗影從海上來。 | The night the Lighthouse went out, the Shadows came from the sea. | 灯台の火が消えた夜、影は海からやって来た。 | src/world/level.js:166 |
| `narr.2.1` | 我是最後一個守燈人。 | I am the last Lamplighter. | 私は最後の灯守り。 | src/world/level.js:167 |
| `narr.3.1` | 燈油會耗盡。 | The oil will run dry. | 油はやがて尽きる。 | src/world/level.js:168 |
| `narr.3.2` | 螢火，是林間僅存的光。 | Fireflies are the last light in these woods. | 蛍は、森に残された最後の光。 | src/world/level.js:168 |
| `narr.4.1` | 這裡曾經有人。 | People lived here once. | かつて、ここにも人がいた。 | src/world/level.js:169 |
| `narr.4.2` | 他們點著燈，等船回來。 | They kept lights burning, waiting for ships to return. | 明かりを灯し、船の帰りを待っていた。 | src/world/level.js:169 |
| `narr.5.1` | 暗影畏懼光。 | The Shadows fear the light. | 影は光を恐れる。 | src/world/level.js:170 |
| `narr.5.2` | 但光，也會引來牠們。 | Yet light draws them near. | だが、光は影を呼び寄せもする。 | src/world/level.js:170 |
| `narr.6.1` | 燈塔就在群山的另一邊。 | The Lighthouse stands beyond the mountains. | 灯台は、山並みの向こうにある。 | src/world/level.js:171 |
| `narr.7.1` | 山腹裡沒有月光。 | No moonlight reaches inside the mountain. | 山の奥には、月明かりも届かない。 | src/world/level.js:172 |
| `narr.7.2` | 只有我手中這一點。 | Only this small light in my hand. | あるのは、この手の中の小さな光だけ。 | src/world/level.js:172 |
| `narr.8.1` | 有些路，只在光裡存在。 | Some paths exist only in the light. | 光の中にしか、現れない道がある。 | src/world/level.js:173 |
| `narr.9.1` | 海的聲音。 | The sound of the sea. | 海の音。 | src/world/level.js:174 |
| `narr.9.2` | 燈塔，就在前方。 | The Lighthouse is just ahead. | 灯台は、もう目の前。 | src/world/level.js:174 |
| `narr.10.1` | 點亮它。 | Light it. | 火を灯せ。 | src/world/level.js:175 |
| `chase.run` | ——跑。 | —Run. | ——走れ。 | src/game/game.js:611 |

## HUD 與 Toast（14 條）

畫面：遊戲中的 HUD 燈油標籤、點亮石燈時的提示（Toast）、靜音與畫質的 Toast，以及死亡畫面的「燈火熄滅」。

| key | 繁體中文 | English | 日本語 | 使用位置 |
| --- | --- | --- | --- | --- |
| `hud.oil` | 燈油 | Oil | 油 | src/ui/ui.js:53, 315 |
| `death.text` | 燈　火　熄　滅 | THE LIGHT GOES OUT | 灯　が　消　え　た | src/ui/ui.js:54, 316 |
| `beacon.1` | 林緣石燈 | Forest Edge Lantern | 林縁の石灯籠 | src/world/level.js:109 |
| `beacon.2` | 山脊石燈 | Ridge Lantern | 尾根の石灯籠 | src/world/level.js:110 |
| `beacon.3` | 水神祠 | Water Shrine | 水神の祠 | src/world/level.js:111 |
| `beacon.4` | 橋頭石燈 | Bridgehead Lantern | 橋詰の石灯籠 | src/world/level.js:112 |
| `beacon.5` | 崖上石燈 | Clifftop Lantern | 崖上の石灯籠 | src/world/level.js:113 |
| `beacon.6` | 螢窟石燈 | Firefly Cave Lantern | 蛍窟の石灯籠 | src/world/level.js:114 |
| `beacon.7` | 海崖石燈 | Sea Cliff Lantern | 海崖の石灯籠 | src/world/level.js:115 |
| `toast.beacon` | {name} | {name} | {name} | src/game/game.js:553 |
| `toast.beacon.sub` | 已點亮　·　旅程已記錄 | Lit · Journey recorded | 火を灯した　·　旅を記録した | src/game/game.js:553 |
| `toast.muted` | 靜音 | Muted | ミュート | src/main.js:41 |
| `toast.unmuted` | 聲音開啟 | Sound on | ミュート解除 | src/main.js:41 |
| `toast.quality` | 畫質已自動調整 | Graphics adjusted automatically | 画質を自動調整しました | src/main.js:233 |

## 載入（8 條）

畫面：載入畫面的進度訊息，以及載入失敗時的錯誤訊息。

| key | 繁體中文 | English | 日本語 | 使用位置 |
| --- | --- | --- | --- | --- |
| `load.trail` | 整理山路…… | Clearing the mountain path… | 山道を整える…… | src/game/game.js:46 |
| `load.pines` | 種下松林…… | Planting the pine woods… | 松林を植える…… | src/game/game.js:48 |
| `load.bridge` | 搭起木橋…… | Raising the wooden bridge… | 木の橋を架ける…… | src/game/game.js:50 |
| `load.tide` | 引來潮水…… | Drawing in the tide… | 潮を呼び込む…… | src/game/game.js:59 |
| `load.fireflies` | 喚醒螢火…… | Waking the fireflies… | 蛍を目覚めさせる…… | src/game/game.js:70 |
| `load.wick` | 點燃燈芯…… | Lighting the wick… | 灯芯に火をともす…… | src/game/game.js:103 |
| `load.journey` | 準備旅程…… | Preparing the journey… | 旅支度をととのえる…… | src/game/game.js:117 |
| `load.failed` | 載入失敗：{error} | Failed to load: {error} | 読み込みに失敗しました：{error} | src/main.js:249 |

## 結尾與製作名單（9 條）

畫面：燈塔點亮後的結尾旁白，以及結尾之後的製作名單（統計標籤與標語）。

| key | 繁體中文 | English | 日本語 | 使用位置 |
| --- | --- | --- | --- | --- |
| `ending.1` | 光越過海面，照向每一條回家的路。 | The light crosses the sea, toward every road home. | 光は海を越え、すべての帰り道を照らしていく。 | src/game/game.js:687 |
| `ending.2` | 長夜，終於過去了。 | The long night is over at last. | 長い夜が、ようやく明けた。 | src/game/game.js:687 |
| `ending.3` | 守燈人放下提燈，靜靜看著日出。 | The Lamplighter sets down the lantern and quietly watches the sunrise. | 灯守りはランタンを置き、静かに日の出を見つめた。 | src/game/game.js:687 |
| `credits.time` | 旅程時間 | Journey Time | 旅の時間 | src/ui/ui.js:402 |
| `credits.fireflies` | 收集螢火 | Fireflies | 集めた蛍 | src/ui/ui.js:403 |
| `credits.beacons` | 點亮石燈 | Lanterns Lit | 灯した石灯籠 | src/ui/ui.js:404 |
| `credits.deaths` | 燈火熄滅 | Lights Out | 灯が消えた | src/ui/ui.js:405 |
| `credits.generated` | 一切畫面與聲音皆由程式即時生成 | Every sight and sound is generated live by code | 映像と音はすべてプログラムがリアルタイムに生成 | src/ui/ui.js:407 |
| `credits.thanks` | 感謝遊玩　·　按任意鍵回到標題 | Thanks for playing · Press any key to return to the title | 遊んでくれてありがとう　·　何かキーを押すとタイトルへ | src/ui/ui.js:408 |

## 行內腳本自帶文字（不在字串表中）

這幾條由 `www/index.html` 的行內腳本在載入前寫入，不經字串表。分頁標題在腳本執行時覆寫靜態 `<title>`；載入畫面的文字同樣由腳本覆寫靜態內容。

| 項目 | 繁體中文 | English | 日本語 | 位置 |
| --- | --- | --- | --- | --- |
| 分頁標題（`document.title`） | 守燈人 · The Lamplighter | The Lamplighter · 守燈人 | 灯守り · The Lamplighter | www/index.html:15、16、17（行內腳本 `PAGE`） |
| 載入畫面標題（`#loading .lt`） | 守燈人 | The Lamplighter | 灯守り | www/index.html:15、16、17（行內腳本 `PAGE`） |
| 載入畫面文字（`#loading .lmsg`） | 點燃燈芯…… | Lighting the wick… | 灯芯に火をともす…… | www/index.html:15、16、17（行內腳本 `PAGE`） |
