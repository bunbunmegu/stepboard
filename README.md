# StepBoard v2.1

IPA疑似言語インタープリタ・デバッガー

## 概要

「基本情報技術者試験」科目B 疑似言語仕様 Ver.5.0 に準拠したステップ実行デバッガーです。  
専門学校・情報系授業での活用を念頭に設計しています。

## ファイル構成

```
StepBoard_v2/
├── template.html           # HTMLテンプレート（ビルドの元になるファイル）
├── build.py                # ビルドスクリプト（配布用 StepBoard.html を生成）
├── help.html               # ヘルプドキュメント（build.py が自動生成）
├── StepBoard.html          # 配布用単一ファイル版（build.py が自動生成・.gitignore対象）
├── css/
│   └── style.css           # スタイルシート
├── js/
│   ├── samples.js          # サンプルコード集（s0〜s17, serr）
│   ├── main.js             # グローバル変数・ファイル操作・初期化・リサイズ
│   ├── interpreter.js      # 静的チェック・式評価・ステップ実行エンジン
│   ├── ui.js               # 描画・コードビュー・トレースタブ・実行制御
│   └── help.js             # ヘルプHTML生成（単一ファイル版互換用）
├── .github/
│   └── workflows/
│       └── build.yml       # GitHub Actions（push時に自動ビルド）
├── StepBoard_reference.md  # 開発者向けリファレンス
├── StepBoard_architecture.drawio  # アーキテクチャ構成図（draw.io形式）
├── README.md
├── CHANGELOG.md
└── LICENSE
```

## 使い方（開発・学習環境）

### ローカルサーバーで起動する（推奨）

```bash
cd StepBoard_v2
python3 -m http.server 8000
```

ブラウザで `http://localhost:8000/template.html` を開く。

### 配布用単一ファイル版を使う

`StepBoard.html`（後述のビルド手順で生成）をブラウザで直接開く。  
インストール不要・サーバー不要。

## 修正からStepBoard.html生成までの手順

### 1. ファイルを修正する

修正対象のファイルを編集する。

| 修正内容 | 対象ファイル |
|---|---|
| 画面レイアウト・HTML構造 | `template.html` |
| スタイル・デザイン | `css/style.css` |
| サンプルコードの追加・修正 | `js/samples.js` |
| グローバル変数・初期化・ファイル操作 | `js/main.js` |
| 疑似言語の解釈・実行エンジン | `js/interpreter.js` |
| 画面描画・実行制御・トレースタブ | `js/ui.js` |
| ヘルプ文書 | `js/help.js` |

### 2. 構文チェックのみ実行する

```bash
python3 build.py --check
```

全JSファイルの構文チェックを行う。エラーがなければ `✓` が表示される。

### 3. StepBoard.html をビルドする

```bash
python3 build.py
```

以下の処理が自動で行われる：

1. `js/*.js` の構文チェック
2. `template.html` + `css/style.css` + `js/*.js` を結合
3. `StepBoard.html`（配布用単一ファイル版）を生成
4. `help.html` を `js/help.js` の内容から再生成

### 4. 動作確認する

生成された `StepBoard.html` をブラウザで直接開いて動作確認する。

```bash
# Windows
start StepBoard.html

# Mac
open StepBoard.html
```

### 5. Gitにコミットしてプッシュする

```bash
git add .
git commit -m "feat: 修正内容の説明"
git push
```

`StepBoard.html` は `.gitignore` で除外されているため、コミット対象にならない。

### 6. GitHub Actions による自動ビルド

`main` ブランチにプッシュすると GitHub Actions が自動で起動し：

- `build.py` を実行して `StepBoard.html` を生成
- Artifacts として30日間保存（Actions画面からダウンロード可能）

### 7. リリース版を公開する（任意）

```bash
git tag v2.1.0
git push origin v2.1.0
```

タグをプッシュすると GitHub Release が自動作成され、`StepBoard.html` が添付される。  
生徒への配布はこのファイルをダウンロードして渡す。

---

## ブラウザ要件

| ブラウザ | 動作 | ファイル保存 |
|---|---|---|
| Chrome / Edge | ✓ 推奨 | File System Access API（直接保存） |
| Firefox / Safari | ✓ 動作 | ダウンロード方式 |

## 対応疑似言語構文

- **変数宣言**: 整数型 / 実数型 / 文字型 / 文字列型 / 論理型 / 構造型（配列含む）
- **制御構造**: if / elseif / else / endif、while / endwhile、for / endfor、do-while（拡張）
- **関数**: 定義（○）・呼び出し・return・手続き呼び出し（再帰対応）
- **演算子**: 算術（＋ － × ÷ mod div）、比較（＝ ≠ ≦ ≧ ＜ ＞）、論理（and or not）
- **組み込み**: 表示する() / 入力する() / 配列操作 / 文字列操作 / 2次元配列
- **拡張機能**: 構造型・日本語比較表現・do-while・🎯 トレースタブ

詳細は `help.html` または `StepBoard_reference.md` を参照。

## ライセンス

MIT License — 詳細は `LICENSE` を参照。
