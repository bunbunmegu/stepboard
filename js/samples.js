// StepBoard v2.1 - Samples
// サンプルコード集（s0〜s17, serr）

// ===========================================================
//  サンプル集
// ===========================================================
const SAMPLES={

s0:``,

s1:`/* 1からnまでの合計 */
整数型: goukei, i, n
n ← 10
goukei ← 0
i ← 1
while (i ≦ n)
    goukei ← goukei + i
    i ← i + 1
endwhile
表示する(goukei)`,


s2:`/* 配列の最大値を求める */
/* 配列添字: 1始まり */
整数型の配列: arr
整数型: max, i, n
n ← 6
arr[1] ← 3
arr[2] ← 7
arr[3] ← 2
arr[4] ← 9
arr[5] ← 4
arr[6] ← 1
max ← arr[1]
i ← 2
while (i ≦ n)
    if (arr[i] > max)
        max ← arr[i]
    endif
    i ← i + 1
endwhile
表示する(max)`,


s3:`/* 呼び出し元 */
/* 配列添字: 1始まり */
整数型の配列: score
整数型: i, x
score ← {10,20,30,40,50}
i ← 3
x ← 100
score ← insertElement(score, i, x)
表示する("score"+score[3])
/* ――――――――――――――――――――――――――――――――――― */
/* 関数定義 */
○整数型の配列: insertElement(整数型の配列: score, 整数型: i, 整数型: x)
    整数型: j
    scoreの末尾に 0 を追加する
    j ← scoreの要素数
    while (j > i)
        score[j] ← score[j - 1]
        j ← j - 1
    endwhile
    score[i] ← x
    return score`,


s4:`/* 一次元配列の削除 */
/* 配列添字: 1始まり */
/* 呼び出し元 */
整数型の配列: score
整数型: i,cnt
score ← {1,2,3,4,5,6,7,8,9,10}
i ← 4
表示する("削除前")
for(cnt:1,scoreの要素数,1)
    表示する("score[" + cnt + "]=" + score[cnt])
endfor
score ← deleteElement(score, i)
表示する("削除後")
for(cnt:1,scoreの要素数,1)
    表示する("score[" + cnt + "]=" + score[cnt])
endfor
/* ――――――――――――――――――――――――――――――――――― */
/* 関数定義 */
○整数型の配列: deleteElement(整数型の配列: score, 整数型: i)
    整数型: j, size
    size ← scoreの要素数
    j ← i
    while (j < size)
        score[j] ← score[j + 1]
        j ← j + 1
    endwhile
    size ← size - 1
    score[size + 1] ← 未定義の値
    return score`,


s5:`/* 2次元配列の例: 3×3行列の合計 */
/* 配列添字: 1始まり */
整数型の配列: matrix
整数型: i, j, sum ← 0
/* 初期化: {{行1},{行2},{行3}} */
matrix ← {{1,2,3},{4,5,6},{7,8,9}}
/* 要素を表示 */
for (i を 1 から matrixの行数 まで 1 ずつ増やす)
    for (j を 1 から matrixの列数 まで 1 ずつ増やす)
        表示する("matrix[" + i + "," + j + "]=" + matrix[i,j])
    endfor
endfor
/* 全要素の合計 */
for (i を 1 から matrixの行数 まで 1 ずつ増やす)
    for (j を 1 から matrixの列数 まで 1 ずつ増やす)
        sum ← sum + matrix[i,j]
    endfor
endfor
表示する("合計: " + sum)`,


s6:`/* 線形探索 */
/* 配列添字: 1始まり */
整数型配列: array ← {15, 3, 42, 8, 27, 61, 4, 19, 35, 7}
整数型: n ← arrayの要素数
整数型: target ← 27
整数型: idx
idx ← linearSearch(array, target, n)
if (idx ≠ -1)
  表示する("探索結果　一致添字[" + idx + "]")
else
  表示する("該当なし")
endif
/*  ─────────────────────────  */
○linearSearch(整数型配列: array, 整数型: target, 整数型: n)
  整数型: i,sts ← -1
  for (i を 1 から n まで 1 ずつ増やす)
    if (array[i] ＝ target)
      sts ← i
      break  //* 見つかった *//
    endif
  endfor
  return sts`,


s7:`/* ２分木探索 */
/* 配列添字: 1始まり */
整数型配列: array　←　{9,11,13,16,18,24,34,42,45,46,50,56,66,71,79,88,90,92,94}
整数型: n ← arrayの要素数
整数型: target ← 92
整数型: idx
idx ← binarySearch(array, target, n)
if (idx ≠ -1)
   表示する("見つかった：" + idx)  
endif
 /* ───────────────────────── */
○binarySearch(整数型配列: array, 整数型: target, 整数型: n)
    整数型: left, right, mid
    left ← 0
    right ← n+1
    while (left ≦ right)
        mid ← (left + right) ÷ 2
        if (array[mid] ＝ target)
            return ← mid  /* 見つかった */
        elseif (array[mid] ＜ target)
            left ← mid + 1
        else
            right ← mid-1
        endif
    endwhile
    return  -1  /* 見つからなかった */`,


s8:`/* FizzBuzz */
整数型: i
i ← 1
while (i ≦ 20)
    if (i mod 15 = 0)
        表示する("FizzBuzz")
    elseif (i mod 3 = 0)
        表示する("Fizz")
    elseif (i mod 5 = 0)
        表示する("Buzz")
    else
        表示する(i)
    endif
    i ← i + 1
endwhile`,


s9:`/* 選択ソート */
/* 配列添字: 1始まり */
整数型の配列: a
整数型: n, i, j, minIdx, tmp
n ← 5
a[1] ← 64
a[2] ← 25
a[3] ← 12
a[4] ← 22
a[5] ← 11
i ← 1
while (i ≦ n - 1)
    minIdx ← i
    j ← i + 1
    while (j ≦ n)
        if (a[j] < a[minIdx])
            minIdx ← j
        endif
        j ← j + 1
    endwhile
    tmp ← a[i]
    a[i] ← a[minIdx]
    a[minIdx] ← tmp
    i ← i + 1
endwhile
i ← 1
while (i ≦ n)
    表示する(a[i])
    i ← i + 1
endwhile`,


s10:`/* 再帰呼び出し: 階乗 n! */
整数型: n, result
n ← 5
result ← fact(n)
表示する(result)
/* ――――――――――――――――――――――――――――――――――― */
○整数型: fact(整数型: n)
    整数型: r
    if (n ≦ 1)
        r ← 1
    else
        r ← n × fact(n - 1)
    endif
    return r`,


s11:`/* 文字列操作の例 */
文字列型: s, sub, numStr
整数型: n, i, num

s ← 入力する("文字列を入力してください")
n ← sの文字数
表示する("入力文字列: " + s)
表示する("文字数: " + n)

/* 1文字ずつ表示 */
表示する("--- 1文字ずつ ---")
for (i を 1 から n まで 1 ずつ増やす)
    表示する(sのi文字目)
endfor

/* 先頭3文字を取り出す */
sub ← sの1文字目から3文字取り出す
表示する("先頭3文字: " + sub)

/* 数値変換 */
numStr ← "42"
num ← numStrを数値に変換する
num ← num × 2
表示する("42×2 = " + num)`,


s12:`/* ハッシュ法（オープンアドレス法）*/
  /* 配列添字: 1始まり */
/* ハッシュ表サイズは素数を推奨 */
整数型の配列: table
整数型: SIZE, i, key, idx, count

SIZE ← 11  /* ハッシュ表のサイズ（素数） */

/* ハッシュ表を -1（空）で初期化 */
for (i を 1 から SIZE まで 1 ずつ増やす)
    table[i] ← -1
endfor

/* データを登録 */
table ← hashInsert(table, SIZE, 15)
table ← hashInsert(table, SIZE, 3)
table ← hashInsert(table, SIZE, 42)
table ← hashInsert(table, SIZE, 26)
table ← hashInsert(table, SIZE, 7)

/* ハッシュ表の内容を表示 */
表示する("--- ハッシュ表 ---")
for (i を 1 から SIZE まで 1 ずつ増やす)
    if (table[i] ≠ -1)
        表示する("table[" + i + "] = " + table[i])
    endif
endfor

/* 探索 */
key ← 42
idx ← hashSearch(table, SIZE, key)
if (idx ≠ -1)
    表示する("探索 " + key + " → table[" + idx + "] に存在")
else
    表示する("探索 " + key + " → 見つからない")
endif

/* ───────────────────────── */
/* 登録: 衝突時は線形探索で次の空きへ */
○整数型の配列: hashInsert(整数型の配列: tbl, 整数型: size, 整数型: val)
    整数型: h, cnt
    h ← (val mod size) + 1
    cnt ← 0
    while (cnt < size)
        if (tbl[h] = -1)
            tbl[h] ← val
            return tbl
        endif
        h ← (h mod size) + 1
        cnt ← cnt + 1
    endwhile
    return tbl  /* 満杯 */

/* 探索: 一致またはキーのハッシュ位置から線形探索 */
○整数型: hashSearch(整数型の配列: tbl, 整数型: size, 整数型: val)
    整数型: h, cnt
    h ← (val mod size) + 1
    cnt ← 0
    while (cnt < size)
        if (tbl[h] = val)
            return h
        endif
        if (tbl[h] = -1)
            return -1  /* 空スロット＝存在しない */
        endif
        h ← (h mod size) + 1
        cnt ← cnt + 1
    endwhile
    return -1`,


s13:`/* 13: 構造型 — 学生情報の管理 */
/* 配列添字: 1始まり */
/* ウィネットテキスト 10-1 参考 */
構造型の配列: gakusei（文字列型:studentNo, 文字列型:name, 整数型:kokugo, 整数型:sugaku, 整数型:eigo）
整数型: i

/* データ設定 */
gakusei[1].studentNo ← "1001"
gakusei[1].name ← "山田 一郎"
gakusei[1].kokugo ← 52
gakusei[1].sugaku ← 71
gakusei[1].eigo ← 46
gakusei[2].studentNo ← "1004"
gakusei[2].name ← "鈴木 次郎"
gakusei[2].kokugo ← 90
gakusei[2].sugaku ← 98
gakusei[2].eigo ← 99
gakusei[3].studentNo ← "1008"
gakusei[3].name ← "佐藤 三子"
gakusei[3].kokugo ← 37
gakusei[3].sugaku ← 56
gakusei[3].eigo ← 47

/* 全学生の合計点を表示 */
for (i を 1 から 3 まで 1 ずつ増やす)
    表示する(gakusei[i].name + " 合計:" + (gakusei[i].kokugo + gakusei[i].sugaku + gakusei[i].eigo))
endfor`,


s14:`/* 14: スタック — LIFO（後入れ先出し） */
/* 配列添字: 0始まり */
/* ウィネットテキスト 10-3 参考 */
大域:整数型の配列:stack
大域:整数型:sp ← 0  /* スタックポインタ（次に格納する位置） */
整数型: ret, val

/* メイン処理 */
ret ← push(10)
ret ← push(20)
ret ← push(30)
表示する("push: 10, 20, 30")
val ← pop()
表示する("pop: " + val)
val ← pop()
表示する("pop: " + val)
val ← pop()
表示する("pop: " + val)

/* push: データをスタックに積む */
○整数型: push(整数型: data)
    整数型: ret
    ret ← -1
    if (spが99以下)
        stack[sp] ← data
        sp ← sp + 1
        ret ← 0
    endif
    return ret

/* pop: スタックからデータを取り出す */
○整数型: pop()
    整数型: ret
    ret ← -1
    if (spが1以上)
        sp ← sp - 1
        ret ← stack[sp]
    endif
    return ret`,


s15:`/* 15: キュー — FIFO（先入れ先出し）リングバッファ方式 */
/* 配列添字: 0始まり */
/* ウィネットテキスト 10-3 参考 */
大域:整数型の配列:queue  /* 要素数100を持つ配列 */
大域:整数型:first ← 0   /* 先頭要素番号 */
大域:整数型:last ← 0    /* 末尾要素番号 */
大域:整数型:num ← 0     /* 格納されているデータ数 */
整数型: ret, val

/* メイン処理 */
ret ← enq(10)
ret ← enq(20)
ret ← enq(30)
表示する("enq: 10, 20, 30")
val ← deq()
表示する("deq: " + val)
val ← deq()
表示する("deq: " + val)
ret ← enq(40)
表示する("enq: 40")
val ← deq()
表示する("deq: " + val)
val ← deq()
表示する("deq: " + val)

/* enq: キューにデータを追加 */
○整数型: enq(整数型: data)
    整数型: ret
    ret ← -1
    if (numが99以下)
        queue[last] ← data
        last ← (last + 1) mod 100
        num ← num + 1
        ret ← 0
    endif
    return ret

/* deq: キューからデータを取り出す */
○整数型: deq()
    整数型: ret
    ret ← -1
    if (numが0より大きい)
        ret ← queue[first]
        first ← (first + 1) mod 100
        num ← num - 1
    endif
    return ret`,


s16:`/* 16: リスト構造 — 単方向連結リスト（挿入） */
/* 配列添字: 0始まり */
/* ウィネットテキスト 10-2 参考 */
構造型の配列: list（整数型:key, 整数型:next）
整数型: top ← -1  /* 先頭要素番号（-1=空） */
整数型: i, j, k, newkey

/* 初期データ設定（15→26→34→39→48）*/
list[0].key ← 15
list[0].next ← 1
list[1].key ← 26
list[1].next ← 5
list[2].key ← -1  /* 空き */
list[2].next ← -1
list[3].key ← 34
list[3].next ← 0
list[4].key ← 48
list[4].next ← -1
list[5].key ← 39
list[5].next ← 4
top ← 3  /* 先頭は34(添字3) */

/* 挿入するキー */
newkey ← 12

/* 空き領域を探す */
i ← 0
while (list[i].keyが-1と等しくない)
    i ← i + 1
endwhile

/* 挿入位置を探す（先頭から順に比較） */
list[i].key ← newkey
j ← top
if (newkeyがlist[j].keyより小さい)
    list[i].next ← top
    top ← i
else
    while (list[j].nextが-1と等しくない and newkeyがlist[list[j].next].keyより大きい)
        k ← j
        j ← list[j].next
    endwhile
    if (jがtopと等しい)
        list[i].next ← top
        top ← i
    else
        list[k].next ← i
        list[i].next ← j
    endif
endif

/* リストを順に表示 */
j ← top
while (jが-1と等しくない)
    表示する("key=" + list[j].key)
    j ← list[j].next
endwhile`,


s17:`/* 17: 木構造 — 2分探索木の探索 */
/* 配列添字: 1始まり */
/* ウィネットテキスト 10-4 参考 */
/* 節番号で親子関係を表現: 左の子=親×2, 右の子=親×2+1 */
整数型の配列: tree
整数型: node, target, found

/* 2分探索木の構造: ルート=6, 左=3(左:1,右:4), 右=7  節番号: 1=ルート,2=左の子,3=右の子,4=2の左,5=2の右 */
tree[1] ← 6   /* ルート */
tree[2] ← 3   /* 1の左の子 */
tree[3] ← 7   /* 1の右の子 */
tree[4] ← 1   /* 2の左の子 */
tree[5] ← 4   /* 2の右の子 */

/* 探索する値 */
target ← 4
found ← 0
node ← 1  /* ルートから開始 */

while (nodeが7以下 and foundが0と等しい)
    if (tree[node]がtargetと等しい)
        found ← 1
        表示する("見つかりました: 節番号=" + node + " 値=" + tree[node])
    elseif (targetがtree[node]より小さい)
        node ← node × 2  /* 左の子へ */
    else
        node ← node × 2 + 1  /* 右の子へ */
    endif
endwhile

if (foundが0と等しい)
    表示する("見つかりませんでした")
endif`,


serr:`/* エラーデモ集 — 1つだけ残して他をコメントアウトしてお試しください */

/* ① while の endwhile 忘れ
整数型: i
i ← 1
while (i ≦ 3)
    表示する(i)
    i ← i + 1
*/

/* ② elseif が if の外にある
整数型: x
x ← 5
elseif (x > 3)
    表示する("big")
endif
*/

/* ③ IPA仕様外キーワード (for文)
整数型: i
for i ← 1 to 5
    表示する(i)
next
*/

/* ④ 代入左辺が不正
整数型: a, b
a + b ← 10
*/

/* ⑤ ブロック本体のインデント不足 (whileの中身が字下げされていない)
整数型: i
i ← 1
while (i ≦ 3)
表示する(i)
i ← i + 1
endwhile
*/

/* ⑥ endwhile のインデントが深すぎる
整数型: i
i ← 1
while (i ≦ 3)
    表示する(i)
    i ← i + 1
    endwhile
*/

/* ⑦ elseif が if と異なるインデント
整数型: x
x ← 5
if (x > 10)
    表示する("big")
        elseif (x > 3)
    表示する("mid")
endif
*/

/* 正常コード (コメントをはずしてお試しください) */
整数型: x
x ← 42
表示する(x)`
}
