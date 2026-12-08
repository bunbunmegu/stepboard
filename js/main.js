// StepBoard v2.1 - Main
// グローバル変数・ファイル操作・初期化・リサイズ

// ===========================================================
//  グローバル変数宣言
// ===========================================================
let lines=[]
let pc=0
let vars={}
let varTypes={}
let functions={}
let output=[]
let running=false
let finished=false
let loopStack=[]
let ifStack=[]
let declaredVars=new Set()
let breakpoints=new Set()
let arrayBase=0
let fileHandle=null
let pendingReturn=undefined
let callStack=[]
let globalVars=new Set()  // 大域変数名の集合

function loadSample(n){
  const src=document.getElementById('src')
  if(!src)return
  // サンプルを選んだらファイルの関連付けを解除（上書き保護）
  fileHandle=null
  setFilenameLabel('（未保存）')
  if(n==='s0'||!SAMPLES[n]){src.value='';updateLineNos();resetDebug();return}
  src.value=SAMPLES[n]
  updateLineNos()
  resetDebug()
  // コードビューが開いていれば内容を更新
  lines=SAMPLES[n].split('\n').map(l=>l.trimEnd())
  setTimeout(function(){ renderCode(lines) },0)
  // 配列添字ラジオボタンを自動切り替え
  const base0=['s14','s15','s16']  // 0始まりサンプル
  const base1=['s2','s3','s4','s5','s6','s7','s8','s9','s12','s13','s17']
  if(base0.includes(n)){
    setArrayBase(0)
    const r=document.querySelector('input[name="arr-base"][value="0"]')
    if(r)r.checked=true
  } else if(base1.includes(n)){
    setArrayBase(1)
    const r=document.querySelector('input[name="arr-base"][value="1"]')
    if(r)r.checked=true
  }
}

function updateLineNos(){
  const src=document.getElementById('src')
  const ln=document.getElementById('src-linenos')
  if(!src||!ln)return
  const count=(src.value.match(/\n/g)||[]).length+1
  // 行数が変わったときだけ再生成（スクロール同期は毎回）
  if(ln.children.length!==count){
    const items=[]
    for(let i=1;i<=count;i++) items.push(`<span>${i}</span>`)
    ln.innerHTML=items.join('')
  }
  // エディタとスクロール位置を同期
  ln.scrollTop=src.scrollTop
}
function syncLnScroll(){
  const src=document.getElementById('src')
  const ln=document.getElementById('src-linenos')
  if(src&&ln)ln.scrollTop=src.scrollTop
}


function openHelp(){
  window.open('help.html','stepboard_help','width=820,height=700,scrollbars=yes,resizable=yes')
}

function helpHTML(){
return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<title>StepBoard ヘルプ</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,'Hiragino Sans',sans-serif;font-size:14px;line-height:1.7;
  background:#fafaf8;color:#1a1a18;padding:0}
#toc-wrap{position:fixed;top:0;left:0;width:180px;height:100vh;overflow-y:auto;
  background:#f0ede6;border-right:1px solid #ddd;padding:12px 8px}
#toc-wrap h2{font-size:12px;color:#888;font-weight:600;letter-spacing:.05em;
  padding:4px 8px;margin-bottom:4px}
#toc-wrap a{display:block;font-size:12px;padding:4px 8px;border-radius:4px;
  color:#444;text-decoration:none}
#toc-wrap a:hover{background:#e0ddd6;color:#000}
#content{margin-left:180px;padding:24px 28px;max-width:680px}
h1{font-size:18px;font-weight:600;padding-bottom:8px;
  border-bottom:2px solid #c8b97a;margin-bottom:20px;color:#2a2a20}
h2{font-size:15px;font-weight:600;margin:28px 0 10px;padding:6px 10px;
  background:#f0ede6;border-left:4px solid #c8b97a;border-radius:0 4px 4px 0}
h3{font-size:13px;font-weight:600;margin:16px 0 6px;color:#444}
p{margin:6px 0 10px}
ul,ol{padding-left:20px;margin:4px 0 10px}
li{margin:3px 0}
table{border-collapse:collapse;width:100%;margin:8px 0 14px;font-size:13px}
th{background:#f0ede6;padding:6px 10px;border:1px solid #ccc;text-align:left;font-weight:600}
td{padding:5px 10px;border:1px solid #ddd;vertical-align:top}
code,kbd{font-family:'Consolas','Courier New',monospace;font-size:12px;
  background:#e8e5de;padding:1px 5px;border-radius:3px}
pre{background:#1e1e1c;color:#d4d0c8;font-family:'Consolas','Courier New',monospace;
  font-size:12px;padding:12px 14px;border-radius:6px;overflow-x:auto;
  margin:8px 0 14px;line-height:1.6}
.note{background:#fffbe6;border:1px solid #e8d87a;border-radius:4px;
  padding:8px 12px;margin:10px 0;font-size:13px}
.warn{background:#fff0f0;border:1px solid #f0a0a0;border-radius:4px;
  padding:8px 12px;margin:10px 0;font-size:13px}
.step{counter-reset:step}
.step li{list-style:none;padding-left:8px}
.step li::before{counter-increment:step;content:counter(step);
  display:inline-block;width:20px;height:20px;line-height:20px;
  text-align:center;background:#c8b97a;color:#fff;border-radius:50%;
  font-size:11px;font-weight:700;margin-right:8px;flex-shrink:0}
</style>
</head>
<body>
<div id="toc-wrap">
  <h2>目次</h2>
  <a href="#sec-start">▶ 基本的な使い方</a>
  <a href="#sec-rules">▶ 記述ルール</a>
  <a href="#sec-decl">▶ 変数宣言</a>
  <a href="#sec-assign">▶ 代入</a>
  <a href="#sec-io">▶ 入出力</a>
  <a href="#sec-if">▶ 条件分岐</a>
  <a href="#sec-while">▶ while ループ（前判定）</a>
  <a href="#sec-dowhile">▶ do-while ループ（後判定）</a>
  <a href="#sec-for">▶ for ループ</a>
  <a href="#sec-array">▶ 配列（1次元）</a>
  <a href="#sec-array2">▶ 配列（2次元）</a>
  <a href="#sec-func">▶ 関数</a>
  <a href="#sec-ops">▶ 演算子一覧</a>
  <a href="#sec-jpexpr">▶ 日本語比較表現（拡張）</a>
  <a href="#sec-struct">▶ 構造型（StepBoard拡張）</a>
  <a href="#sec-comments">▶ コメント</a>
  <a href="#sec-debug">▶ デバッグ操作</a>
  <a href="#sec-visual">▶ 🎯 トレースタブ</a>
  <a href="#sec-errors">▶ エラーへの対処</a>
  <a href="#sec-string">▶ 文字列型</a>
  <a href="#sec-limits">▶ 制限事項</a>
  <a href="#sec-hash">▶ ハッシュ法</a>
  <a href="#sec-unsupported">▶ 未対応の機能</a>
  <a href="#sec-changelog">▶ バージョン履歴</a>
</div>
<div id="content">
<h1>StepBoard ヘルプ <span style="font-size:12px;color:#888;font-weight:400">v2.1</span></h1>

<!-- ===== 基本的な使い方 ===== -->
<h2 id="sec-start">基本的な使い方</h2>
<ol class="step">
  <li>プルダウンからサンプルを選ぶか、エディタにコードを直接入力する</li>
  <li>「📋 コードビューを開く」ボタンを押してコードビューパネルを表示する</li>
  <li>コードビューの「▶ 実行開始」を押すと静的チェックが行われ、問題がなければデバッグが始まる</li>
  <li>「→ ステップ」で1行ずつ実行し、右の「変数ウォッチ」で変数の変化を確認する</li>
  <li>コードビューの行をクリックしてブレークポイントを設定し「▶▶ 続行」で一気に実行できる</li>
  <li>「↺ リセット」で変数・出力をクリアして最初から実行し直せる</li>
</ol>

<h3>サンプル一覧</h3>
<table>
  <tr><th>番号</th><th>内容</th><th>配列添字</th></tr>
  <tr><td>0</td><td>新規（空）</td><td>—</td></tr>
  <tr><td>1</td><td>合計（1〜n）— while ループの基本</td><td>どちらでも可</td></tr>
  <tr><td>2</td><td>配列の最大値 — 1次元配列と比較</td><td>1始まり</td></tr>
  <tr><td>3</td><td>1次元配列の挿入 — 関数呼び出し</td><td>1始まり</td></tr>
  <tr><td>4</td><td>1次元配列の削除 — 関数呼び出し</td><td>1始まり</td></tr>
  <tr><td>5</td><td>2次元配列 — 行列の合計と要素表示</td><td>1始まり</td></tr>
  <tr><td>6</td><td>線形探索 — 配列の逐次検索</td><td>1始まり</td></tr>
  <tr><td>7</td><td>２分木探索 — 整列配列の高速検索</td><td>1始まり</td></tr>
  <tr><td>8</td><td>FizzBuzz — 条件分岐の複合</td><td>どちらでも可</td></tr>
  <tr><td>9</td><td>選択ソート — 配列の並び替え</td><td>1始まり</td></tr>
  <tr><td>10</td><td>再帰（階乗）— 再帰呼び出しの基本</td><td>どちらでも可</td></tr>
  <tr><td>11</td><td>文字列操作 — 文字列型の各種操作</td><td>どちらでも可</td></tr>
  <tr><td>12</td><td>ハッシュ法（オープンアドレス法）</td><td>1始まり</td></tr>
  <tr><td>13</td><td>構造型 — 学生情報の管理</td><td>1始まり</td></tr>
  <tr><td>14</td><td>スタック — push/pop（LIFO）</td><td>0始まり</td></tr>
  <tr><td>15</td><td>キュー — enq/deq（FIFO・リングバッファ）</td><td>0始まり</td></tr>
  <tr><td>16</td><td>リスト構造 — 単方向連結リスト（挿入）</td><td>0始まり</td></tr>
  <tr><td>17</td><td>木構造 — 2分探索木の探索</td><td>1始まり</td></tr>
  <tr><td>E</td><td>エラー例集 — 静的チェックのデモ</td><td>—</td></tr>
</table>

<h3>配列添字の設定</h3>
<p>エディタ下部の「配列添字」ラジオボタンで、配列のインデックス開始値を切り替えられる。<strong>実行開始前に設定</strong>する。</p>
<table>
  <tr><th>設定</th><th>インデックス範囲</th><th>用途</th></tr>
  <tr><td>1始まり</td><td><code>arr[1]</code>〜<code>arr[n]</code></td><td>IPA試験の標準</td></tr>
  <tr><td><strong>0始まり</strong>（デフォルト）</td><td><code>arr[0]</code>〜<code>arr[n-1]</code></td><td>C言語・Java等と同様</td></tr>
</table>
<p>このスイッチが影響するのは以下の3操作のみ。個別の <code>arr[i]</code> アクセスには影響しない。</p>
<table>
  <tr><th>操作</th><th>1始まり</th><th>0始まり</th></tr>
  <tr><td>一括初期化 <code>arr ← {10, 20, 30}</code></td><td><code>arr[1]=10, arr[2]=20, arr[3]=30</code></td><td><code>arr[0]=10, arr[1]=20, arr[2]=30</code></td></tr>
  <tr><td>要素数取得 <code>arrの要素数</code></td><td>[1]から連続するキーを数える</td><td>[0]から連続するキーを数える</td></tr>
  <tr><td>末尾追加 <code>arrの末尾に 値 を追加する</code></td><td>要素数+1番に追加</td><td>要素数番に追加</td></tr>
</table>
<div class="warn">⚠️ コードと設定が食い違っていても静的チェックではエラーにならない。<code>{...}</code>で初期化するコードを書く場合は設定と合わせること。</div>

<h3>ファイル操作</h3>
<ul>
  <li><kbd>📂 開く</kbd> — ローカルのテキストファイルを読み込む（Chrome/Edge はファイル選択ダイアログ）</li>
  <li><kbd>💾 保存</kbd> — Chrome/Edge では任意のフォルダに直接保存できる。2回目以降は同じファイルに上書き保存。Firefox/Safari はダウンロード方式</li>
</ul>
<h3>コードビューパネル</h3>
<ul>
  <li>タイトルバーをドラッグして好きな位置に移動できる</li>
  <li>右下の「◢」をドラッグしてサイズを変更できる</li>
  <li>「✕」で一時的に閉じられる。再度「📋 コードビューを開く」で再表示できる</li>
  <li>ステップ間隔スライダー（0〜5秒）でステップ実行の速度を調整できる</li>
</ul>

<!-- ===== 記述ルール ===== -->
<h2 id="sec-rules">記述ルール</h2>
<ul>
  <li>変数宣言はプログラムの<strong>先頭</strong>にまとめて書く</li>
  <li>ブロック内（if・while・for の中）は必ず<strong>字下げ（インデント）</strong>する</li>
  <li>同じブロック内の字下げ幅は統一する（スペース数は何でもよいが、混在はエラー）</li>
  <li><code>if</code> と <code>endif</code>、<code>while</code> と <code>endwhile</code>、<code>for</code> と <code>endfor</code> は必ず対にする</li>
  <li>半角・全角どちらの演算子も使用できる（一部は全角のみ: ≦ ≧ ≠ ＜ ＞ ＝ ＋ －）</li>
</ul>

<!-- ===== 変数宣言 ===== -->
<h2 id="sec-decl">変数宣言</h2>
<table>
  <tr><th>型名</th><th>書き方</th><th>例</th></tr>
  <tr><td>整数型</td><td><code>整数型: 変数名</code></td><td><code>整数型: i, j, n</code></td></tr>
  <tr><td>実数型</td><td><code>実数型: 変数名</code></td><td><code>実数型: avg</code></td></tr>
  <tr><td>文字型</td><td><code>文字型: 変数名</code></td><td><code>文字型: c</code></td></tr>
  <tr><td>論理型</td><td><code>論理型: 変数名</code></td><td><code>論理型: found</code></td></tr>
  <tr><td>文字列型</td><td><code>文字列型: 変数名</code></td><td><code>文字列型: s, msg</code></td></tr>
  <tr><td>整数型配列</td><td><code>整数型の配列: 変数名</code><br>または<br><code>整数型配列: 変数名</code></td><td><code>整数型の配列: arr</code></td></tr>
</table>
<p>宣言と同時に初期値を設定することもできる：</p>
<pre>整数型: n ← 10
整数型: i, sts ← -1
整数型配列: arr ← {1, 2, 3, 4, 5}</pre>

<!-- ===== 代入 ===== -->
<h2 id="sec-assign">代入</h2>
<p>代入には必ず <code>←</code>（左向き矢印）を使う。</p>
<pre>x ← 10
x ← x + 1
arr[i] ← 0</pre>
<div class="warn">⚠️ <code>=</code> は代入ではなく等値比較の演算子。<code>x = 10</code> と書くとエラーになる</div>

<!-- ===== 入出力 ===== -->
<h2 id="sec-io">入出力</h2>
<h3>表示する</h3>
<pre>表示する(x)
表示する("合計 = " + sum)
表示する("score[" + i + "]=" + score[i])</pre>
<p>文字列は <code>"..."</code> で囲む。<code>+</code> で文字列と変数を結合できる。</p>
<h3>入力する</h3>
<pre>/* 基本形: 変数 ← 入力する("プロンプト文字列") */
整数型: n
n ← 入力する("n の値を入力してください")

/* 式中でも使用可 */
整数型: x
x ← 入力する("x = ") × 2</pre>
<ul>
  <li>引数に表示したい文字列を渡すと、ダイアログにその文字列が表示される</li>
  <li>入力された値は<strong>文字列</strong>として返される。整数型変数に代入すると自動的に整数に変換される</li>
  <li>「キャンセル」を押した場合は空文字（<code>""</code>）として扱われる</li>
  <li>入力内容と「→ 入力値」が出力パネルにも記録される</li>
</ul>

<!-- ===== 条件分岐 ===== -->
<h2 id="sec-if">条件分岐（if）</h2>
<pre>if (条件式)
    /* 真のとき実行 */
elseif (別の条件式)
    /* 別の条件が真のとき */
else
    /* それ以外 */
endif</pre>
<ul>
  <li>条件式は必ず <code>( )</code> で囲む</li>
  <li><code>elseif</code> と <code>else</code> は省略可</li>
  <li><code>else</code> の後に <code>elseif</code> は書けない</li>
</ul>

<!-- ===== while ===== -->
<h2 id="sec-while">繰り返し（while / 前判定）</h2>
<pre>while (条件式)
    /* 条件が真の間くり返す */
endwhile</pre>
<pre>/* 例: 1〜10の合計 */
整数型: i, sum
i ← 1
sum ← 0
while (i ≦ 10)
    sum ← sum + i
    i ← i + 1
endwhile</pre>

<!-- ===== do-while ===== -->
<h2 id="sec-dowhile">繰り返し（do-while / 後判定）</h2>
<p>ループ本体を先に実行し、後から条件を判定する。条件に関わらず<strong>必ず1回は実行される</strong>。</p>
<pre>do
    処理
while (継続条件式)</pre>

<ul>
  <li><code>do</code> でループを開始し、<code>while (条件式)</code> で終端する（<code>endwhile</code> は不要）</li>
  <li>条件式が <code>真</code> の間、本体を繰り返す</li>
  <li>条件式が最初から <code>偽</code> でも、本体を1回は実行する</li>
</ul>

<h3>使用例</h3>
<pre>/* 1以上の整数を入力するまで繰り返す */
整数型: n
do
    n ← 入力する("1以上の整数を入力:")
    n ← nを数値に変換する
while (n < 1)
表示する("入力値: " + n)</pre>

<pre>/* while との比較 */
/* 前判定: 最初から条件が偽なら1回も実行されない */
while (条件)
    処理
endwhile

/* 後判定: 必ず1回は実行される */
do
    処理
while (条件)</pre>

<div class="note">⚠️ <code>do-while</code> はIPA公式仕様（Ver.5.0）に明記されていません。StepBoardの拡張対応です。試験問題では通常の <code>while</code> が使われます。</div>

<!-- ===== for ===== -->
<h2 id="sec-for">繰り返し（for）</h2>
<p>2つの書き方が使える：</p>
<pre>/* 書き方① IPA標準形式 */
for (i を 1 から n まで 1 ずつ増やす)
    /* 処理 */
endfor

/* 書き方② カンマ区切り形式 */
for (i: 1, n, 1)
    /* 処理 */
endfor</pre>
<ul>
  <li>「減らす」ループは <code>i を n から 1 まで 1 ずつ減らす</code> と書く</li>
  <li>終了条件に <code>arrの要素数</code> などの式も使用可</li>
</ul>

<!-- ===== 配列 ===== -->
<h2 id="sec-array">配列（1次元）</h2>
<h3>宣言と初期化</h3>
<pre>整数型の配列: arr
arr ← {10, 20, 30, 40, 50}   /* まとめて初期化 */
arr[1] ← 10                   /* 個別に代入 */</pre>

<h3>配列添字（開始インデックス）</h3>
<p>詳細は「基本的な使い方」の「配列添字の設定」を参照。</p>

<h3>配列操作</h3>
<table>
  <tr><th>操作</th><th>書き方</th></tr>
  <tr><td>要素数の取得</td><td><code>arrの要素数</code></td></tr>
  <tr><td>末尾に追加</td><td><code>arrの末尾に 値 を追加する</code></td></tr>
  <tr><td>要素を未定義にする</td><td><code>arr[i] ← 未定義の値</code></td></tr>
</table>

<!-- ===== 関数 ===== -->
<h2 id="sec-func">関数の定義と呼び出し</h2>
<h3>定義</h3>
<pre>○戻り値の型: 関数名(型: 引数名, ...)
    /* 処理 */
    return 戻り値

/* 戻り値なしの場合 */
○main()
    /* 処理 */</pre>

<h3>呼び出し</h3>
<pre>result ← 関数名(引数1, 引数2)</pre>

<h3>return の書き方</h3>
<pre>return 変数名        /* 値を返して終了 */
return ← 変数名      /* ← あり形式も可 */
return  -1           /* リテラル値も可 */</pre>

<div class="note">💡 関数定義はコードの先頭・末尾どちらでも書ける。呼び出しより後に書いても問題ない</div>

<!-- ===== 演算子 ===== -->
<h2 id="sec-ops">演算子一覧</h2>
<h3>算術演算子</h3>
<table>
  <tr><th>演算子</th><th>意味</th><th>例</th></tr>
  <tr><td><code>+</code> または <code>＋</code></td><td>加算</td><td><code>x + 1</code></td></tr>
  <tr><td><code>-</code> または <code>－</code></td><td>減算・単項マイナス</td><td><code>x - 1</code>、<code>-x</code></td></tr>
  <tr><td><code>×</code></td><td>乗算</td><td><code>x × 2</code></td></tr>
  <tr><td><code>÷</code></td><td>除算（実数）</td><td><code>x ÷ 2</code></td></tr>
  <tr><td><code>mod</code></td><td>剰余</td><td><code>x mod 3</code></td></tr>
  <tr><td><code>div</code></td><td>整数除算（切り捨て）</td><td><code>x div 3</code></td></tr>
</table>
<div class="warn">⚠️ <code>*</code>（アスタリスク）は乗算には使えない → <code>×</code> を使う<br>
⚠️ <code>/</code>（スラッシュ）は除算には使えない → <code>÷</code> を使う</div>

<h3>比較演算子</h3>
<table>
  <tr><th>演算子</th><th>意味</th></tr>
  <tr><td><code>=</code> または <code>＝</code></td><td>等しい</td></tr>
  <tr><td><code>≠</code></td><td>等しくない</td></tr>
  <tr><td><code>≦</code> または <code>&lt;=</code></td><td>以下</td></tr>
  <tr><td><code>≧</code> または <code>&gt;=</code></td><td>以上</td></tr>
  <tr><td><code>＜</code> または <code>&lt;</code></td><td>より小さい</td></tr>
  <tr><td><code>＞</code> または <code>&gt;</code></td><td>より大きい</td></tr>
</table>
<div class="warn">⚠️ <code>==</code> <code>!=</code> <code>&lt;&gt;</code> は使えない（仕様外）</div>

<h3>論理演算子</h3>
<table>
  <tr><th>演算子</th><th>意味</th><th>例</th></tr>
  <tr><td><code>and</code> または <code>∧</code></td><td>論理積（かつ）</td><td><code>x &gt; 0 and x &lt; 10</code></td></tr>
  <tr><td><code>or</code> または <code>∨</code></td><td>論理和（または）</td><td><code>x &lt; 0 or x &gt; 100</code></td></tr>
  <tr><td><code>not</code> または <code>〜</code></td><td>否定</td><td><code>not (x = 0)</code></td></tr>
</table>
<div class="warn">⚠️ <code>&amp;&amp;</code> <code>||</code> は使えない（仕様外）</div>

<!-- ===== 日本語比較表現 ===== -->
<h2 id="sec-jpexpr">日本語比較表現（StepBoard拡張）</h2>
<p>IPA仕様の比較演算子（<code>≦</code> <code>≧</code> <code>＜</code> <code>＞</code> <code>＝</code> <code>≠</code>）の代わりに、日本語の比較表現を条件式に使用できる。</p>

<div class="note">⚠️ 日本語比較表現はIPA公式仕様にはない <strong>StepBoard独自の拡張機能</strong>です。試験問題では IPA仕様の演算子を使ってください。</div>

<h3>対応している表現</h3>
<table>
  <tr><th>日本語表現</th><th>対応する演算子</th><th>例</th></tr>
  <tr><td><code>X が Y より小さい</code></td><td><code>X ＜ Y</code></td><td><code>i が n より小さい</code></td></tr>
  <tr><td><code>X が Y より大きい</code></td><td><code>X ＞ Y</code></td><td><code>i が 0 より大きい</code></td></tr>
  <tr><td><code>X が Y 以上</code></td><td><code>X ≧ Y</code></td><td><code>c[i] が 50 以上</code></td></tr>
  <tr><td><code>X が Y 以下</code></td><td><code>X ≦ Y</code></td><td><code>n が 100 以下</code></td></tr>
  <tr><td><code>X が Y と等しい</code></td><td><code>X ＝ Y</code></td><td><code>s が "hello" と等しい</code></td></tr>
  <tr><td><code>X が Y でない</code></td><td><code>X ≠ Y</code></td><td><code>x が 0 でない</code></td></tr>
  <tr><td><code>X が Y と等しくない</code></td><td><code>X ≠ Y</code></td><td><code>x が -1 と等しくない</code></td></tr>
</table>

<h3>使用例</h3>
<pre>整数型: i, k
整数型の配列: c ← {61, 20, 30, 75, 12, 9, 93, 52}
k ← 0
i ← 0
while (iが8より小さい)
    if (c[i]が50以上)
        k ← k + 1
    endif
    i ← i + 1
endwhile
表示する("50以上の要素数: " + k)</pre>

<div class="note">💡 <code>X が Y より小さい</code> の「が」の前後にスペースがあってもなくても認識される。配列要素（<code>c[i]が50以上</code>）や変数同士の比較（<code>iがnより小さい</code>）にも対応している。</div>

<h3>and / or との組み合わせ</h3>
<p><code>and</code>（<code>∧</code>）や <code>or</code>（<code>∨</code>）と組み合わせた複合条件式でも使用できる。</p>
<pre>/* 複合条件式の例 */
while (nodeが7以下 and foundが0と等しい)
    /* 処理 */
endwhile

if (iが0より大きい and iがnより小さい)
    /* 処理 */
endif</pre>
<div class="note">💡 <code>and</code>/<code>or</code> を含む式では、まず <code>and</code>/<code>or</code> で分割してから各部分に日本語比較表現を適用する。</div>

<!-- ===== 構造型 ===== -->
<h2 id="sec-struct">構造型（StepBoard拡張）</h2>
<p>複数のデータ型をひとまとめにして一つの大きな変数として扱うデータ型。ウィネットテキスト 第10章 データ構造の記述形式に準拠。</p>

<div class="note">⚠️ 構造型はIPA公式仕様（Ver.5.0）に明記されていません。StepBoardの拡張機能です。</div>

<h3>宣言形式</h3>
<pre>/* スカラー構造体 */
構造型: a（文字列型:name, 文字列型:addr, 文字列型:tel, 整数型:age）

/* 構造型の配列 */
構造型の配列: b（文字列型:name, 文字列型:addr, 文字列型:tel, 整数型:age）</pre>

<h3>メンバーアクセス（ドット記法）</h3>
<pre>/* スカラー構造体のメンバーへの代入・参照 */
a.name ← "山田"
a.age ← 33
表示する(a.name + " " + a.age)

/* 構造型配列のメンバーへの代入・参照 */
b[1].name ← "田中"
b[1].age ← 29
表示する(b[1].name + " " + b[1].age)</pre>

<h3>使用例（学生情報）</h3>
<pre>構造型の配列: gakusei（文字列型:studentNo, 文字列型:name, 整数型:kokugo, 整数型:sugaku, 整数型:eigo）
整数型: i
gakusei[1].studentNo ← "1001"
gakusei[1].name ← "山田 一郎"
gakusei[1].kokugo ← 52
gakusei[1].sugaku ← 71
gakusei[1].eigo ← 46
表示する(gakusei[1].name + " 合計:" + (gakusei[1].kokugo + gakusei[1].sugaku + gakusei[1].eigo))</pre>

<div class="note">💡 変数ウォッチでは構造体メンバーは「構造体メンバー」「構造体配列メンバー」の各セクションに分けて表示される</div>

<!-- ===== コメント ===== -->
<h2 id="sec-comments">コメント</h2>
<pre>/* これはコメントです */
x ← 10  /* 行末コメントも可 */
x ← 10  //* こちらの形式も可 *//</pre>
<p>コメント内に <code>*</code> や <code>/</code> が含まれていても演算子エラーにはならない。</p>

<!-- ===== デバッグ操作 ===== -->
<h2 id="sec-debug">デバッグ操作</h2>
<table>
  <tr><th>操作</th><th>場所</th><th>説明</th></tr>
  <tr><td>📋 コードビューを開く</td><td>エディタ下</td><td>コードビューパネルを表示する</td></tr>
  <tr><td>▶ 実行開始</td><td>コードビュー</td><td>静的チェックを行い、問題がなければデバッグを開始する</td></tr>
  <tr><td>→ ステップ</td><td>コードビュー</td><td>1行実行して一時停止する</td></tr>
  <tr><td>▶▶ 続行</td><td>コードビュー</td><td>次のブレークポイントまで、またはプログラム終了まで実行する</td></tr>
  <tr><td>↺ リセット</td><td>コードビュー</td><td>変数・出力をクリアして待機状態に戻す（コードビューは閉じない）</td></tr>
  <tr><td>行クリック</td><td>コードビュー</td><td>ブレークポイントの設定・解除（赤丸で表示、その行で停止）</td></tr>
  <tr><td>⏱ ステップ間隔</td><td>エディタ下</td><td>0〜5秒のスライダーでステップ速度を調整</td></tr>
</table>
<h3>変数ウォッチパネル</h3>
<ul>
  <li>ステップ実行中に変化した変数は<span style="color:#854f0b;font-weight:bold">黄色</span>でハイライト表示される</li>
  <li>整数型・実数型・文字型・論理型を自動判別して表示する</li>
  <li>論理型の値は <code>真</code> / <code>偽</code> で表示される</li>
</ul>

<!-- ===== トレースタブ ===== -->
<h2 id="sec-visual">🎯 トレースタブ</h2>
<p>右ペインの「<strong>🎯 トレース</strong>」タブを開くと、ステップ実行に連動して変数・配列・構造体の内容がリアルタイムで可視化される。プロジェクタでの講義や、データ構造の動きを直感的に理解したいときに活用できる。</p>

<h3>表示内容</h3>
<table>
  <tr><th>種類</th><th>アイコン</th><th>表示形式</th></tr>
  <tr><td>スカラー変数</td><td>📦</td><td>変数名と値のボックスが横に並ぶ</td></tr>
  <tr><td>1次元配列</td><td>📋</td><td>インデックス番号付きのセルが横に並ぶ</td></tr>
  <tr><td>2次元配列</td><td>🗂</td><td>行・列番号付きのグリッド（表）で表示</td></tr>
  <tr><td>構造体（スカラー）</td><td>🏗</td><td>フィールド名付きのセルが横に並ぶ</td></tr>
  <tr><td>構造体配列</td><td>🏗</td><td>行=インデックス・列=フィールドのグリッドで表示</td></tr>
</table>

<h3>ハイライトアニメーション</h3>
<ul>
  <li>ステップ実行のたびに値が変化したセル・変数が<strong>黄色</strong>でハイライトされる</li>
  <li>約0.6秒後に元の白色に戻る</li>
  <li>プロジェクタでの視認性を考慮した配色（白背景・濃い文字・黄色ハイライト）</li>
</ul>

<h3>表示タイミング</h3>
<ul>
  <li>「→ ステップ」: 1ステップごとに即時更新</li>
  <li>「▶▶ 続行」（ステップ間隔 = 0秒）: 実行完了後に一括更新</li>
  <li>「▶▶ 続行」（ステップ間隔 &gt; 0秒）: 毎ステップごとに更新（アニメーションが見える）</li>
</ul>

<div class="note">💡 配列・構造体の動きをアニメーションで見せたい場合は、ステップ間隔スライダーを <strong>0.5〜1秒</strong> に設定して「▶▶ 続行」を押すと、セルが埋まっていく様子が分かりやすく表示される。</div>

<!-- ===== エラー ===== -->
<h2 id="sec-errors">エラーへの対処</h2>
<h3>静的チェックエラー（実行開始時）</h3>
<ul>
  <li>エラーのある行が<span style="color:#a32d2d;font-weight:bold">赤く</span>ハイライトされ、出力欄にエラー内容が表示される</li>
  <li>複数のエラーがある場合はすべてまとめて表示される</li>
  <li>エラーを修正してから再度「▶ 実行開始」を押す</li>
</ul>
<h3>よくあるエラーと対処法</h3>
<table>
  <tr><th>エラーメッセージ</th><th>原因と対処</th></tr>
  <tr><td>endwhile がない / endfor がない</td><td>対応する <code>endwhile</code> または <code>endfor</code> を追加する</td></tr>
  <tr><td>インデントエラー</td><td>ブロック内の字下げ幅を統一する</td></tr>
  <tr><td>仕様外の演算子</td><td><code>*</code>→<code>×</code>、<code>/</code>→<code>÷</code>、<code>==</code>→<code>=</code> に直す</td></tr>
  <tr><td>認識できない文</td><td>IPA疑似言語にない命令（for文の書き方の誤りなど）を確認する</td></tr>
  <tr><td>変数宣言が実行文より後</td><td>すべての変数宣言をプログラム先頭にまとめる</td></tr>
  <tr><td>無限ループを検出</td><td>ループの終了条件や変数の更新を見直す</td></tr>
</table>

<!-- ===== 2次元配列 ===== -->
<h2 id="sec-array2">配列（2次元）</h2>
<p>IPA疑似言語では2次元配列をサポートしている。要素番号は <strong>行番号, 列番号</strong> の順にカンマで区切って指定する。</p>

<h3>宣言と初期化</h3>
<pre>/* 宣言（1次元配列と同じ形式） */
整数型の配列: matrix

/* 一括初期化: 内側の {} が1行分 */
matrix ← {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}}

/* 個別代入 */
matrix[1, 1] ← 10   /* 1行1列目 */
matrix[2, 3] ← 20   /* 2行3列目 */</pre>

<h3>要素アクセス</h3>
<pre>/* 参照 */
x ← matrix[i, j]

/* 代入 */
matrix[i, j] ← x + 1

/* 未定義の値 */
matrix[i, j] ← 未定義の値</pre>

<h3>行数・列数の取得（StepBoard拡張）</h3>
<div class="note">⚠️ <code>の行数</code> と <code>の列数</code> はIPA公式仕様にはない <strong>StepBoard独自の拡張機能</strong>です。試験問題では行数・列数を別変数で与える形式が一般的です。</div>
<pre>整数型: rows, cols
rows ← matrixの行数   /* 行数（= ユニークな行インデックスの個数）を取得 */
cols ← matrixの列数   /* 列数（= ユニークな列インデックスの個数）を取得 */</pre>
<div class="note">💡 <code>の行数</code> と <code>の列数</code> は配列添字の設定（0始まり/1始まり）に関わらず、実際に格納されているユニークな行・列の個数を返す。要素数として使用できる。<br>
例: <code>matrix ← {{1,2,3},{4,5,6}}</code>（0始まり）→ <code>matrix[0,0]〜matrix[1,2]</code> に格納<br>
→ <code>matrixの行数</code> = 2、<code>matrixの列数</code> = 3</div>
<p>試験対策として行数・列数を明示する場合は以下の書き方を推奨：</p>
<pre>整数型: ROWS, COLS
ROWS ← 3
COLS ← 3
for (i を 1 から ROWS まで 1 ずつ増やす)
    for (j を 1 から COLS まで 1 ずつ増やす)
        /* 処理 */
    endfor
endfor</pre>

<h3>2重ループでの全要素処理</h3>
<pre>整数型の配列: matrix
整数型: i, j, sum
matrix ← {{1,2,3},{4,5,6},{7,8,9}}
sum ← 0
for (i を 1 から matrixの行数 まで 1 ずつ増やす)
    for (j を 1 から matrixの列数 まで 1 ずつ増やす)
        sum ← sum + matrix[i,j]
    endfor
endfor
表示する("合計: " + sum)   /* 45 */</pre>

<div class="note">💡 <strong>配列添字ラジオボタンの効果</strong><br>
「配列添字」の設定は2次元配列の一括初期化 <code>{{...}}</code> にも影響する。<br>
1始まり設定: <code>matrix[1,1]</code>〜<code>matrix[行数,列数]</code><br>
0始まり設定: <code>matrix[0,0]</code>〜<code>matrix[行数-1,列数-1]</code></div>

<div class="note">💡 変数ウォッチでは2次元配列の要素は「配列要素（2次元）」セクションに分けて表示される</div>

<!-- ===== 文字列型 ===== -->
<h2 id="sec-string">文字列型</h2>
<h3>宣言</h3>
<pre>文字列型: s, msg
文字型: c          /* 1文字を扱う場合 */</pre>

<h3>文字列操作一覧</h3>
<table>
  <tr><th>操作</th><th>書き方</th><th>例・結果</th></tr>
  <tr><td>文字数取得</td><td><code>変数の文字数</code></td><td><code>"hello"の文字数</code> → 5</td></tr>
  <tr><td>1文字取り出し</td><td><code>変数のI文字目</code>（1始まり）</td><td><code>sの1文字目</code> → 先頭文字</td></tr>
  <tr><td>部分文字列</td><td><code>変数のI文字目からJ文字取り出す</code></td><td><code>sの2文字目から3文字取り出す</code></td></tr>
  <tr><td>文字列結合</td><td><code>変数 + 変数</code> または <code>"文字列"</code></td><td><code>s + " World"</code></td></tr>
  <tr><td>数値→文字列</td><td><code>変数を文字列に変換する</code></td><td><code>42を文字列に変換する</code> → "42"</td></tr>
  <tr><td>文字列→数値</td><td><code>変数を数値に変換する</code></td><td><code>"123"を数値に変換する</code> → 123</td></tr>
</table>

<h3>文字列比較</h3>
<pre>if (s ＝ "hello")         /* 等しい */
if (s ≠ "world")          /* 等しくない */
if (s ＜ t)               /* 辞書順で s が t より前 */</pre>

<h3>使用例</h3>
<pre>文字列型: s, sub
整数型: n, i
s ← "Hello"
n ← sの文字数          /* n = 5 */
表示する(sの1文字目)    /* "H" */
sub ← sの2文字目から4文字取り出す   /* "ello" */
表示する(sub)</pre>

<div class="note">💡 文字列型変数に数値を代入した場合は自動的に文字列に変換される。逆に整数型変数に文字列を代入すると数値として解釈される（変換できない場合は 0）</div>

<!-- ===== 制限事項 ===== -->
<h2 id="sec-limits">制限事項・注意事項</h2>
<ul>
  <li><strong>break 文</strong>: IPA公式仕様外だが、このデバッガーでは拡張機能として動作する</li>
  <li><strong>do-while</strong>: ✓ 対応。詳細は「繰り返し（do-while）」セクション参照</li>
  <li><strong>switch</strong> 文: 未対応。<code>if</code> / <code>elseif</code> / <code>else</code> で代替する</li>
  <li><strong>多次元配列</strong>: 未対応。1次元配列のみ使用できる</li>
  <li><strong>文字列型変数</strong>: <code>文字列型</code> として宣言可。文字数取得・部分文字列・数値変換などの操作に対応。詳細は「文字列型」セクション参照</li>
  <li><strong>入力（キーボード）</strong>: 未対応。変数の初期値は宣言時または代入で設定する</li>
  <li><strong>ステップ実行と関数</strong>: 文レベルの関数呼び出し（<code>result ← func()</code>）はステップで関数内に入れる。式中の関数呼び出し（<code>x × func(n)</code>）は一括実行される</li>
  <li><strong>再帰の深さ</strong>: 深い再帰はブラウザのスタック制限に達する場合がある</li>
    <li><strong>配列添字の設定</strong>: <code>{...}</code>での一括初期化・要素数取得・末尾追加の3操作に影響する。個別の <code>arr[i]</code> アクセスには影響しない。詳細はヘルプの「配列」セクション参照</li>

</ul>

<!-- ===== バージョン履歴 ===== -->
<h2 id="sec-changelog">バージョン履歴</h2>
<table>
  <tr><th>バージョン</th><th>主な変更内容</th></tr>
  <tr><td><strong>v2.1</strong></td><td>
    構造型（レコード型）対応（<code>構造型:</code> 宣言・ドット記法）、
    サンプル s13〜s17 追加（構造型・スタック・キュー・リスト構造・木構造）、
    🎯 トレースタブに構造体・構造体配列の表示を追加、
    日本語比較表現を <code>and</code>/<code>or</code> との複合条件に対応、
    複数行ブロックコメント・関数後メイン処理のインデントチェック修正
  </td></tr>
  <tr><td>v2.0</td><td>
    トレースタブ追加、do-while（後判定ループ）対応、2次元配列対応（<code>matrix[i,j]</code>）、
    日本語比較表現対応、エラーメッセージに行番号付加、
    関数から配列を返すときの arrayBase 対応修正
  </td></tr>
</table>

<!-- ===== ハッシュ法 ===== -->
<h2 id="sec-hash">ハッシュ法</h2>
<p>ハッシュ法はデータをハッシュ関数で変換して得たインデックスに直接格納・探索する方法。平均的に1回の比較で目的のデータに到達できる。</p>

<h3>オープンアドレス法（線形探索法）</h3>
<p>衝突（同じインデックスになるデータが複数ある）したとき、次の空きスロットを順番に探して格納する方法。</p>
<pre>/* ハッシュ関数の例（1始まりインデックス） */
h ← (val mod SIZE) + 1

/* 衝突時に次のスロットへ */
h ← (h mod SIZE) + 1</pre>

<table>
  <tr><th>操作</th><th>平均計算量</th><th>最悪計算量</th></tr>
  <tr><td>格納（insert）</td><td>O(1)</td><td>O(n)（表が満杯に近いとき）</td></tr>
  <tr><td>探索（search）</td><td>O(1)</td><td>O(n)</td></tr>
</table>

<div class="note">💡 <strong>ハッシュ表のサイズは素数にすること</strong>を推奨。衝突が分散しやすくなる<br>
💡 <strong>負荷率（格納数÷表サイズ）は0.7以下</strong>を目安にするとパフォーマンスが安定する</div>

<h3>チェイン法</h3>
<p>衝突したデータを連結リスト（チェイン）でつないで同じスロットに複数格納する方法。配列と <code>next</code> ポインタ配列を組み合わせて疑似的に実装できる。</p>
<pre>/* 複数配列でチェインを模擬 */
整数型の配列: table   /* 各スロットの値 */
整数型の配列: next    /* 次ノードのインデックス（-1=末尾） */
整数型の配列: head    /* 各ハッシュ値の先頭インデックス */</pre>
<p>基本情報技術者試験では主に科目Aの概念問題として出題され、科目Bの疑似言語実装問題としてはオープンアドレス法が中心。</p>

<h3>線形探索との違い</h3>
<table>
  <tr><th></th><th>線形探索法</th><th>ハッシュ法（オープンアドレス）</th></tr>
  <tr><td>格納方法</td><td>配列に順番通り</td><td>ハッシュ関数で位置を計算</td></tr>
  <tr><td>探索方法</td><td>先頭から順番に比較</td><td>ハッシュ値の位置を直接参照</td></tr>
  <tr><td>平均比較回数</td><td>n÷2回</td><td>ほぼ1回</td></tr>
  <tr><td>前提条件</td><td>なし</td><td>ハッシュ表サイズを事前に確保</td></tr>
</table>

<!-- ===== 未対応の機能 ===== -->
<h2 id="sec-unsupported">未対応の機能・アルゴリズム・データ構造</h2>
<p>このデバッガーが現時点で対応していない主な機能を以下に示す。授業で扱う際の参考にしてください。</p>

<h3>制御構文</h3>
<table>
  <tr><th>機能</th><th>代替手段</th></tr>
  <tr><td>do-while（後判定ループ）</td><td>✓ 対応（「繰り返し（do-while）」セクション参照）</td></tr>
  <tr><td>switch / case 文</td><td>if / elseif / else で代替</td></tr>
  <tr><td>continue（ループ継続）</td><td>if で処理をスキップして代替</td></tr>
  <tr><td>goto 文</td><td>構造化プログラミングの観点から不使用を推奨</td></tr>
</table>

<h3>データ構造</h3>
<table>
  <tr><th>データ構造</th><th>状況</th></tr>
  <tr><td>2次元配列</td><td>✓ 対応（<code>matrix[i,j]</code> 形式・サンプルあり）</td></tr>
  <tr><td>3次元以上の配列</td><td>未対応</td></tr>
  <tr><td>do-while（後判定ループ）</td><td>✓ 対応（下記「繰り返し」セクション参照）</td></tr>
  <tr><td>レコード型（構造体）</td><td>✓ 対応（<code>構造型:</code> 宣言・ドット記法。サンプル13参照）</td></tr>
  <tr><td>スタック（push/pop）</td><td>✓ 対応（配列＋整数型変数で実装。サンプル14参照）</td></tr>
  <tr><td>キュー（enqueue/dequeue）</td><td>✓ 対応（配列＋整数型変数で実装。サンプル15参照）</td></tr>
  <tr><td>連結リスト</td><td>✓ 対応（構造型配列で実装。サンプル16参照）</td></tr>
  <tr><td>木構造</td><td>✓ 対応（配列の添字で親子関係を表現。サンプル17参照）</td></tr>
  <tr><td>グラフ構造</td><td>未対応</td></tr>
</table>

<h3>アルゴリズム</h3>
<table>
  <tr><th>アルゴリズム</th><th>状況</th></tr>
  <tr><td>線形探索・二分探索</td><td>✓ 対応（サンプルあり）</td></tr>
  <tr><td>バブルソート・選択ソート・挿入ソート</td><td>✓ 対応（選択ソートサンプルあり）</td></tr>
  <tr><td>クイックソート・マージソート</td><td>△ 再帰で記述可能だが多次元配列が使えないため制限あり</td></tr>
  <tr><td>ハッシュ法（オープンアドレス法）</td><td>✓ 対応（サンプルあり）</td></tr>
  <tr><td>ハッシュ法（チェイン法）</td><td>△ 複数配列で模擬実装は可能</td></tr>
  <tr><td>木の探索（2分探索木）</td><td>✓ 対応（サンプル17参照）</td></tr>
  <tr><td>深さ優先・幅優先探索</td><td>△ スタック・キューを使った基本的な実装は可能</td></tr>
  <tr><td>動的計画法</td><td>△ 配列を使った基本的な実装は可能</td></tr>
</table>

<h3>その他</h3>
<table>
  <tr><th>機能</th><th>状況</th></tr>
  <tr><td>乱数生成</td><td>未対応</td></tr>
  <tr><td>ファイル入出力</td><td>未対応（入出力は 入力する / 表示する のみ）</td></tr>
  <tr><td>例外処理（try/catch）</td><td>未対応</td></tr>
  <tr><td>クラス・オブジェクト指向</td><td>未対応</td></tr>
  <tr><td>型変換（キャスト）</td><td>△ を数値に変換する / を文字列に変換する で対応</td></tr>
  <tr><td>ビット演算</td><td>未対応</td></tr>
</table>

<div class="note">💡 上記の未対応機能については、授業・試験での疑似言語記述はできますが、このデバッガーでの実行確認はできません。今後のバージョンアップで順次対応予定です。</div>

<p style="margin-top:28px;font-size:12px;color:#aaa;text-align:center">
  StepBoard v2.1 &nbsp;|&nbsp; 
  IPA「基本情報技術者試験」科目B 疑似言語仕様 Ver.5.0 準拠（一部拡張）
</p>
</div>
</body>
</html>`
}

function setArrayBase(base){
  arrayBase=base
  const hint=document.getElementById('arr-base-hint')
  if(hint)hint.textContent=base===0?'（array[0]〜array[n-1]）':'（array[1]〜array[n]）'
}

async function fileOpen(){
  if(window.showOpenFilePicker){
    // File System Access API（Chrome/Edge）
    try{
      const [handle]=await window.showOpenFilePicker({
        types:[{description:'疑似言語ファイル',accept:{'text/plain':['.txt','.pseudo','.ipa']}}],
        multiple:false
      })
      fileHandle=handle
      const file=await handle.getFile()
      const text=await file.text()
      document.getElementById('src').value=text
      setFilenameLabel(file.name)
      document.getElementById('sample-sel').value=''
      resetDebug()
    }catch(e){
      if(e.name!=='AbortError')console.error(e)
    }
  } else {
    // フォールバック: 従来の input[file]
    document.getElementById('file-input').click()
  }
}

function fileLoaded(input){
  const file=input.files[0]
  if(!file)return
  fileHandle=null  // input経由のときはハンドルなし
  const reader=new FileReader()
  reader.onload=e=>{
    document.getElementById('src').value=e.target.result
    setFilenameLabel(file.name)
    document.getElementById('sample-sel').value=''
    resetDebug()
    updateLineNos()
  }
  reader.readAsText(file,'UTF-8')
  input.value=''
}

async function fileSave(){
  const src=document.getElementById('src').value
  if(!src.trim())return
  if(window.showSaveFilePicker){
    // File System Access API（Chrome/Edge）
    try{
      // ラベルが（未保存）なら fileHandle を強制クリア（新規選択後の上書き防止）
      const labelEl=document.getElementById('filename-label')
      if(labelEl&&labelEl.textContent==='（未保存）') fileHandle=null
      if(!fileHandle){
        // 初回または新規: 保存先を選ぶダイアログ
        const label=labelEl?labelEl.textContent:''
        const suggestedName=(label&&label!=='（未保存）')?label:'program.txt'
        fileHandle=await window.showSaveFilePicker({
          suggestedName,
          types:[{description:'テキストファイル',accept:{'text/plain':['.txt','.pseudo','.ipa']}}]
        })
      }
      // ファイルに書き込む
      const writable=await fileHandle.createWritable()
      await writable.write(src)
      await writable.close()
      setFilenameLabel(fileHandle.name)
      // 一時的に「保存しました」と表示
      const btn=document.querySelector('button.file-btn[onclick="fileSave()"]')
      if(btn){const orig=btn.textContent;btn.textContent='✓ 保存完了';setTimeout(()=>btn.textContent=orig,1500)}
    }catch(e){
      if(e.name!=='AbortError')console.error(e)
    }
  } else {
    // フォールバック: ダウンロード方式
    const label=document.getElementById('filename-label').textContent
    const name=label||'program.txt'
    const blob=new Blob([src],{type:'text/plain;charset=utf-8'})
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download=name
    a.click()
    URL.revokeObjectURL(a.href)
  }
}

function setFilenameLabel(name){
  const el=document.getElementById('filename-label')
  if(el)el.textContent=name
}

function resetDebug(){
  lines=[];pc=0;vars={};output=[];running=false;finished=false
  loopStack=[];ifStack=[];declaredVars=new Set();varTypes={};functions={};globalVars=new Set()
  // arrayBase はリセットしない（ユーザー設定を維持）
  renderCode([]);renderVars({});renderVisual({},{});renderOutput([])
  // コードビューは閉じずにコードを再表示（実行前の状態に戻す）
  const _ov=document.getElementById('code-overlay')
  if(_ov&&_ov.style.display!=='none'){
    const _src=document.getElementById('src')
    const _ls=_src?_src.value.split('\n'):[]
    renderCode(_ls)
  }

  setStatus('','待機中')

}

function setStatus(cls,text){
  document.getElementById('sdot').className='sdot '+cls
  document.getElementById('stext').textContent=text
}

function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}

// ===========================================================
//  静的バリデーション（実行前に全行チェック）
// ===========================================================

// IPA仕様で認められた文の先頭パターン
const VALID_STMT_PATTERNS=[
  /^\/\*/,                        // コメント開始
  /^\*/,                          // コメント継続
  /^[整実文論]/,                   // 変数宣言
  /^文字列型/,                      // 文字列型変数宣言
  /^構造型/,                        // 構造型宣言
  /^.+←.+/,                      // 代入（配列初期化 {..} も含む）
  /^表示する\(/,                   // 出力
  /^入力する\(/,                   // 入力
  /^while\s*\(/,                  // while（前判定・後判定の終端）
  /^do$/,                          // do-while の開始
  /^endwhile$/,                   // endwhile
  /^if\s*\(/,                     // if
  /^elseif\s*\(/,                 // elseif
  /^else$/,                       // else
  /^endif$/,                      // endif
  /^for\s*\(/,                    // for
  /^endfor$/,                     // endfor
  /^break$/,                      // break（ループ中断）
  /^○/,                           // 関数定義
  /^return\b/,                    // return
  /^.+の文字数$/,                  // 文字数取得
  /^.+の行数$/,                    // 2次元配列行数取得
  /^.+の列数$/,                    // 2次元配列列数取得
  /^.+を数値に変換する$/,          // 数値変換
  /^.+を文字列に変換する$/,        // 文字列変換
  /^\w+の末尾に.+を追加する$/,     // 配列末尾追加
  /^\w+から.+を削除する$/,         // 配列要素削除
  /^[\w぀-鿿豈-﫿゠-ヿ]+\(.+\)$/,  // 手続き呼び出し（戻り値なし）
  /^\w+(\[\w+\])?\.\w+\s*←/,                               // 構造体メンバー代入
  /^大域(?:変数)?\s*[：:]/,                                   // 大域変数宣言（大域: / 大域変数: 両形式）
]

// IPA仕様外だと判断するキーワード（先頭一致）
const INVALID_KEYWORDS=[

  {pat:/^print\b/i, msg:'print文はIPA疑似言語の仕様にありません。「表示する()」を使ってください'},
  {pat:/^puts\b/i,  msg:'puts文はIPA疑似言語の仕様にありません。「表示する()」を使ってください'},
  {pat:/^echo\b/i,  msg:'echo文はIPA疑似言語の仕様にありません。「表示する()」を使ってください'},
  {pat:/^function\b/i,msg:'function宣言はIPA疑似言語の仕様にありません'},
  {pat:/^def\b/i,   msg:'def文はIPA疑似言語の仕様にありません'},
  {pat:/^class\b/i, msg:'class宣言はIPA疑似言語の仕様にありません'},
  {pat:/^switch\b/i,msg:'switch文はIPA疑似言語の仕様にありません。if文を使ってください'},
  {pat:/^case\b/i,  msg:'case文はIPA疑似言語の仕様にありません。if文を使ってください'},

  {pat:/^repeat\b/i,msg:'repeat文はIPA疑似言語の仕様にありません。while文を使ってください'},
  {pat:/^until\b/i, msg:'until文はIPA疑似言語の仕様にありません。while文を使ってください'},

  {pat:/^import\b/i,msg:'import文はIPA疑似言語の仕様にありません'},
]

// 代入左辺が有効か（変数名 or 配列要素）

// 初期化
document.addEventListener("DOMContentLoaded",function(){
  loadSample("s1")
  updateLineNos()
})
