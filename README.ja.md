# Minecraft Server MCP

[English](./README.md) | **日本語**

Minecraft Java Editionサーバーの管理・操作を行うMCP（Model Context Protocol）サーバー。
AIがMinecraftワールドの生成、設定変更、サーバー管理を直接行えるようにします。

> 既存のMinecraft MCPサーバー（Mineflayer経由のボット操作中心）とは異なり、**サーバー管理者レベル**の操作に特化しています。ワールド生成、`server.properties` 編集、RCONコマンド、NBTデータ操作、バックアップ、プレイヤー管理を網羅します。

## 特徴

- **サーバーライフサイクル管理** — 起動 / 停止 / 再起動 / ステータス監視
- **ワールド生成・設定** — シード値、ワールドタイプ（通常・フラット・増幅・大きなバイオーム）、スーパーフラット設定
- **server.properties操作** — 全設定の読み書き
- **RCON経由コマンド実行** — あらゆるサーバーコマンドをリモート実行
- **ワールドデータ操作** — level.datのNBT解析による読み書き
- **プレイヤー管理** — OP / BAN / ホワイトリスト / ゲームモード / エフェクト
- **バックアップ/リストア** — 圧縮バックアップ、ホットバックアップ対応（save-off/save-on）
- **ビルディング支援** — setblock / fill / summon / teleport / give
- **ゲームルール管理** — keepInventory、doDaylightCycle、mobGriefing等

## ツール一覧（40個）

### サーバー管理
| ツール | 説明 |
|--------|------|
| `start_server` | サーバー起動（EULA自動承認対応） |
| `stop_server` | グレースフルシャットダウン（RCON → stdin → SIGKILL） |
| `restart_server` | サーバー再起動 |
| `server_status` | 稼働状態・アップタイム・オンラインプレイヤー・MOTD |
| `server_logs` | コンソール出力の取得 |
| `validate_server` | JAR・EULA・RCON設定の検証 |
| `configure_mcp` | MCP実行時設定の変更 |

### 設定・ワールド生成
| ツール | 説明 |
|--------|------|
| `get_server_properties` | 全設定を説明付きで読み取り |
| `set_server_property` | 個別設定の変更 |
| `set_server_properties_bulk` | 複数設定の一括変更 |
| `setup_world` | ワールド生成設定（シード・タイプ・ゲームモード・難易度・構造物） |
| `get_game_rules` | ゲームルール一覧（RCON経由） |
| `set_game_rule` | ゲームルールの変更 |

### ワールド管理
| ツール | 説明 |
|--------|------|
| `list_worlds` | ワールド一覧（サイズ・シード・ゲームタイプ付き） |
| `get_world_info` | level.datの詳細情報（NBT解析） |
| `delete_world` | ワールド削除（確認必須） |
| `set_world_spawn` | level.datのスポーン地点変更 |

### コマンド実行
| ツール | 説明 |
|--------|------|
| `execute_command` | 任意のサーバーコマンドをRCON経由で実行 |
| `execute_commands` | 複数コマンドの一括実行 |
| `set_time` | 時刻設定（プリセット: day, noon, sunset, night, midnight, sunrise） |
| `set_weather` | 天候設定（clear, rain, thunder） |
| `set_block` | 指定座標にブロック設置 |
| `fill_blocks` | 範囲をブロックで充填 |
| `summon_entity` | エンティティ召喚（NBTデータ対応） |
| `teleport` | プレイヤー/エンティティのテレポート |
| `give_item` | プレイヤーにアイテム付与 |

### プレイヤー管理
| ツール | 説明 |
|--------|------|
| `list_players` | オンラインプレイヤーと最大人数 |
| `op_player` / `deop_player` | OP権限の付与/剥奪 |
| `kick_player` / `ban_player` / `pardon_player` | モデレーション |
| `whitelist_manage` | ホワイトリスト管理（add, remove, on, off, reload） |
| `set_gamemode` | ゲームモード変更 |
| `apply_effect` | ステータス効果の付与 |
| `list_ops` | ops.jsonからOP一覧表示 |

### バックアップ
| ツール | 説明 |
|--------|------|
| `create_backup` | 圧縮バックアップ作成（tar.gz、ホットバックアップ対応） |
| `list_backups` | バックアップ一覧 |
| `restore_backup` | バックアップからリストア（上書き前に安全バックアップ自動作成） |
| `delete_backup` | バックアップ削除 |

### リソース（読み取り専用データ）
| URI | 説明 |
|-----|------|
| `minecraft://server/status` | サーバーステータス（JSON） |
| `minecraft://server/properties` | 現在のserver.properties（JSON） |
| `minecraft://server/worlds` | ワールド一覧と情報 |
| `minecraft://server/logs` | コンソール出力 |

## セットアップ

### 前提条件
- **Node.js** >= 20.0.0
- **Java**（Minecraftサーバー実行用）
- **Minecraft Java Edition サーバーJAR**（[ダウンロード](https://www.minecraft.net/ja-jp/download/server)）

### インストール

```bash
git clone https://github.com/tamo2918/Minecraft-Server-MCP.git
cd Minecraft-Server-MCP
npm install
npm run build
```

### サーバーJARの取得

```bash
mkdir -p minecraft-server
cd minecraft-server
# https://www.minecraft.net/ja-jp/download/server からserver.jarをダウンロード
# このディレクトリに配置
```

## 使い方

### Claude Desktop

`~/Library/Application Support/Claude/claude_desktop_config.json` に追加:

```json
{
  "mcpServers": {
    "minecraft": {
      "command": "node",
      "args": [
        "/path/to/Minecraft-Server-MCP/dist/index.js",
        "--server-dir", "/path/to/minecraft-server",
        "--rcon-password", "your_secure_password"
      ]
    }
  }
}
```

### Claude Code

`.claude/settings.json` または `~/.claude.json` に追加:

```json
{
  "mcpServers": {
    "minecraft": {
      "command": "node",
      "args": [
        "/path/to/Minecraft-Server-MCP/dist/index.js",
        "--server-dir", "/path/to/minecraft-server",
        "--rcon-password", "your_secure_password"
      ]
    }
  }
}
```

### 環境変数での設定

```bash
export MC_SERVER_DIR="/path/to/minecraft-server"
export MC_RCON_PASSWORD="your_secure_password"
export MC_BACKUP_DIR="/path/to/backups"
node dist/index.js
```

### コマンドラインオプション

```
--server-dir <path>      サーバーディレクトリ (default: ./minecraft-server)
--server-jar <filename>  JARファイル名 (default: server.jar)
--java-path <path>       Java実行パス (default: java)
--jvm-args <args>        JVM引数 (default: "-Xmx2G -Xms1G")
--rcon-host <host>       RCONホスト (default: localhost)
--rcon-port <port>       RCONポート (default: 25575)
--rcon-password <pass>   RCONパスワード
--backup-dir <path>      バックアップ先 (default: ./backups)
```

## 使用例

AIに以下のような指示が可能:

```
「シード値12345でフラットワールドを生成して、ゲームモードをクリエイティブにして」
  → setup_world + restart_server

「全プレイヤーにダイヤモンドの剣を配って」
  → give_item(@a, diamond_sword, 1)

「0,64,0 から 10,70,10 をダイヤモンドブロックで埋めて」
  → fill_blocks(0, 64, 0, 10, 70, 10, diamond_block)

「天候を晴れにして、時間を昼にして」
  → set_weather(clear) + set_time(noon)

「現在のワールドをバックアップしてから、新しいワールドを生成して」
  → create_backup + setup_world + delete_world + restart_server

「keepInventoryをオンにして」
  → set_game_rule(keepInventory, true)
```

## 他のMinecraft MCPとの比較

| 機能 | 本プロジェクト | mcp-minecraft | mcp-minecraft-remote |
|------|:---:|:---:|:---:|
| サーバー起動/停止 | Yes | Yes | No |
| server.properties編集 | Yes | No | No |
| ワールド生成設定 | Yes | No | No |
| level.dat NBT解析 | Yes | No | No |
| バックアップ/リストア | Yes | No | No |
| RCONコマンド | Yes | No | No |
| ゲームルール | Yes | No | No |
| プレイヤー管理 | Yes | 限定的 | 限定的 |
| ボット移動 | No | Yes | Yes |
| ブロック採掘/設置（ボット） | No | Yes | Yes |
| クラフト/取引 | No | No | Yes |

本プロジェクトはボット系MCPと**相互補完的**です。両方を組み合わせることで、AIによるMinecraftの完全制御が可能になります。

## アーキテクチャ

```
src/
  index.ts                    # MCPサーバーエントリポイント + CLI引数解析
  core/
    types.ts                  # 共通型定義
    RconClient.ts             # RCON接続管理
    ServerProperties.ts       # server.propertiesパーサー/ライター
    ServerManager.ts          # サーバープロセスライフサイクル
    WorldManager.ts           # ワールドファイル操作（NBT）
    BackupManager.ts          # バックアップ/リストア（tar.gz）
  tools/
    server-tools.ts           # サーバーライフサイクルツール
    config-tools.ts           # 設定・ゲームルールツール
    world-tools.ts            # ワールド管理ツール
    command-tools.ts          # RCONコマンドツール
    player-tools.ts           # プレイヤー管理ツール
    backup-tools.ts           # バックアップツール
  resources/
    server-resources.ts       # MCPリソース定義
```

## ライセンス

MIT
