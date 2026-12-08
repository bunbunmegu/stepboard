// StepBoard v2.1 - Interpreter
// IPA疑似言語インタープリタ・式評価・静的チェック

function isValidLhs(lhs){
  lhs=lhs.trim()
  // スカラー変数 / 1次元配列 arr[i] / 2次元配列 arr[i,j]
  // 構造体メンバー a.name / 構造体配列メンバー arr[i].name
  return /^\w+$/.test(lhs)
      || /^\w+\[.+\]$/.test(lhs)
      || /^\w+\[.+,.+\]$/.test(lhs)
      || /^\w+\.\w+$/.test(lhs)
      || /^\w+\[.+\]\.\w+$/.test(lhs)
}

/**
 * 静的バリデーション
 * エラーがあれば {line:0-index, msg:string} の配列を返す（空配列=OK）
 */
function staticValidate(ls){
  const errors=[]
  const E=(lineIdx,msg)=>errors.push({line:lineIdx,msg})

  // --- パス1: コメント除去して有効行インデックスを収集 ---
  let inBlockComment=false
  const active=[]  // {idx, text} コメント外の有効行
  for(let i=0;i<ls.length;i++){
    const t=ls[i].trim()
    if(!t){active.push({idx:i,text:'',blank:true});continue}
    if(inBlockComment){
      if(t.includes('*/'))inBlockComment=false
      active.push({idx:i,text:'',comment:true});continue
    }
    if(t.startsWith('/*')){
      if(!t.includes('*/'))inBlockComment=true
      active.push({idx:i,text:'',comment:true});continue
    }
    active.push({idx:i,text:t})
  }

  if(inBlockComment){
    E(ls.length-1,'コメントが閉じられていません（「*/」がありません）')
  }

  // --- パス2: IPA仕様外キーワード & 認識不能文のチェック ---
  let declPhase=true  // 宣言フェーズ中か
  for(const {idx,text,blank,comment} of active){
    if(blank||comment)continue
    const t=text

    // インラインコメントを除去したクリーン版（パターン照合に使用）
    const tClean=t.replace(/\/\*.*?\*\//g,'').replace(/\/\/.*$/,'').trim()

    // IPA仕様外キーワード
    let foundInvalid=false
    for(const {pat,msg} of INVALID_KEYWORDS){
      if(pat.test(tClean)){E(idx,msg);foundInvalid=true;break}
    }
    if(foundInvalid)continue

    // 宣言フェーズ管理（宣言は実行文より前、または関数定義内の先頭でなければならない）
    const isDeclLine=isDecl(tClean)
    const isFuncDef=/^○/.test(tClean)
    if(isFuncDef)declPhase=true    // 関数定義開始でフェーズをリセット
    if(!isDeclLine&&!isFuncDef)declPhase=false
    if(isDeclLine&&!declPhase){
      E(idx,'変数宣言は実行文より前に記述してください（IPA仕様ではプログラム先頭に宣言をまとめます）')
      continue
    }

    if(isDeclLine)continue  // 宣言行はここで終わり

    // 有効文パターンに一致するか（コメント除去済みの tClean で照合）
    const matched=VALID_STMT_PATTERNS.some(p=>p.test(tClean))
    if(!matched){
      E(idx,`IPA疑似言語として認識できない文です: 「${t.length>40?t.slice(0,40)+'…':t}」`)
      continue
    }

    // 代入文: 左辺チェック（宣言行は除く）
    if(/←/.test(tClean)&&!isDeclLine&&!/^while\s*\(/.test(tClean)&&!/^if\s*\(/.test(tClean)&&!/^elseif\s*\(/.test(tClean)){
      const arrowIdx=tClean.indexOf('←')
      const lhs=tClean.slice(0,arrowIdx)
      if(!isValidLhs(lhs)){
        E(idx,`代入の左辺が不正です: 「${lhs.trim()}」— 左辺は変数名または配列要素（例: a[1]）でなければなりません`)
      }
    }

    // while/if/elseif条件の括弧チェック（コメント除去後のtCleanで判定）
    if(/^while\b/.test(tClean)&&!/^while\s*\(.+\)$/.test(tClean)){
      E(idx,'while文の条件式は括弧で囲んでください（例: while (i ≦ n)）')
    }
    if(/^if\b/.test(tClean)&&!/^if\s*\(.+\)$/.test(tClean)){
      E(idx,'if文の条件式は括弧で囲んでください（例: if (x > 0)）')
    }
    if(/^elseif\b/.test(tClean)&&!/^elseif\s*\(.+\)$/.test(tClean)){
      E(idx,'elseif文の条件式は括弧で囲んでください（例: elseif (x > 0)）')
    }

    // 表示する の括弧チェック
    if(t.startsWith('表示する')&&!/^表示する\(.+\)$/.test(t)){
      E(idx,'「表示する」の引数は括弧で囲んでください（例: 表示する(x) / 表示する(x, y, sep=",") / 表示する(f"{x:.2f}")）')
    }

    // 仕様外演算子チェック（文字列リテラルとインラインコメントを除外してから検査）
    const tNoStr=t.replace(/\/\*.*?\*\//g,'').replace(/\/\/.*$/,'').replace(/"[^"]*"|'[^']*'/g,'""')
    const INVALID_OPS=[
      {re:/<>/,      sym:'<>',  alt:'≠'},
      {re:/==/,      sym:'==',  alt:'='},
      {re:/!=/,      sym:'!=',  alt:'≠'},
      {re:/&&/,      sym:'&&',  alt:'∧ または and'},
      {re:/\|\|/,    sym:'||',  alt:'∨ または or'},
      {re:/\+\+/,    sym:'++',  alt:'変数 ← 変数 + 1'},
      {re:/(?<![←\-])\-\-/,sym:'--',alt:'変数 ← 変数 - 1'},
      {re:/(?<![×÷])\*/,    sym:'*',  alt:'×'},
      {re:/(?<![←])\/(?!\/)/,sym:'/', alt:'÷'},
    ]
    for(const {re,sym,alt} of INVALID_OPS){
      if(re.test(tNoStr)){
        const hint=alt?`IPA疑似言語では「${alt}」を使ってください`:'IPA疑似言語の仕様にない演算子です'
        E(idx,`仕様外の演算子「${sym}」が使われています — ${hint}`)
        break
      }
    }
  }

  // --- パス3: ブロック対応チェック ---
  const wStack=[]  // while/for/do のネスト
  const iStack=[]  // if のネスト（状態: 'if'|'else'）

  for(const {idx,text,blank,comment} of active){
    if(blank||comment)continue
    const t=text

    if(t==='do'){
      wStack.push({type:'do',idx})
    } else if(/^while\s*\(/.test(t)){
      // 直近フレームが do なら後判定の終端（endwhileは不要）
      if(isDoEnd(ls,idx)&&wStack.length>0&&wStack[wStack.length-1].type==='do'){
        wStack.pop()
      } else {
        wStack.push({type:'while',idx})
      }
    } else if(/^for\s*\(/.test(t)){
      wStack.push({type:'for',idx})
    } else if(t==='endfor'){
      if(wStack.length===0){
        E(idx,'対応する for がない endfor です')
      } else {
        wStack.pop()
      }
    } else if(t==='break'){
      if(wStack.length===0){
        E(idx,'break はループ（while/for）の中でのみ使えます')
      }
    } else if(t==='endwhile'){
      if(wStack.length===0){
        E(idx,'対応する while がない endwhile です')
      } else {
        wStack.pop()
      }
    } else if(/^if\s*\(/.test(t)){
      iStack.push({idx,state:'if'})
    } else if(/^elseif\s*\(/.test(t)){
      if(iStack.length===0){
        E(idx,'対応する if がない elseif です')
      } else {
        const top=iStack[iStack.length-1]
        if(top.state==='else'){
          E(idx,'else の後に elseif を書くことはできません')
        }
        // state は 'if' のまま（elseif が続いても良い）
      }
    } else if(t==='else'){
      if(iStack.length===0){
        E(idx,'対応する if がない else です')
      } else {
        const top=iStack[iStack.length-1]
        if(top.state==='else'){
          E(idx,'else が重複しています（1つの if ブロックに else は1つだけ）')
        } else {
          top.state='else'
        }
      }
    } else if(t==='endif'){
      if(iStack.length===0){
        E(idx,'対応する if がない endif です')
      } else {
        iStack.pop()
      }
    }
  }

  // 閉じていないブロック
  for(const w of wStack){
    const msg=w.type==='do'?'この do に対応する while(条件) がありません（do と同じ字下げで書いてください）'
             :w.type==='for'?'この for に対応する endfor がありません'
             :'この while に対応する endwhile がありません'
    E(w.idx,msg)
  }
  for(const {idx} of iStack){
    E(idx,'この if に対応する endif がありません')
  }

  // --- パス4: インデントチェック ---
  // ブロック対応エラーがあると深さの計算が崩れるため、既にエラーがある場合はスキップ
  if(errors.length===0){
    indentValidate(ls, active, E)
  }

  return errors
}

/**
 * インデントチェック
 * IPAルール:
 *  - while/if/elseif/else/endwhile/endif/宣言/トップレベル文 は
 *    現在のブロック深さに応じた「期待インデント」に一致しなければならない
 *  - ブロック本体（while〜endwhile、if〜endif の内側）は
 *    ヘッダより1段深くなければならない
 *  - elseif/else/endwhile/endif はヘッダ（while/if）と同じ深さでなければならない
 *
 * インデント単位: コード全体で最初に使われた字下げ幅を基準とし、
 * 1段 = その幅のスペース数とする。タブは4スペースに換算する。
 */
function indentValidate(ls, active, E){
  // 実行可能行（空行・コメント除く）だけを対象にする
  const execLines=active.filter(a=>!a.blank&&!a.comment)
  if(execLines.length===0)return

  // タブを4スペースに換算してインデント量（スペース数）を返す
  function indentOf(raw){
    let n=0
    for(const c of raw){
      if(c===' ')n++
      else if(c==='\t')n+=4
      else break
    }
    return n
  }

  // インデント単位: スコープ（トップレベル/関数）ごとに個別に推測する
  // → グローバルな unit は使わず、スタックフレームごとに unit を保持する

  // ネストスタック: {type, headerIndent, bodyIndent, unit} を積む
  const stack=[]
  function expectedIndent(){
    return stack.length===0?0:stack[stack.length-1].bodyIndent
  }
  // 現在スコープの unit を取得
  function currentUnit(){
    // スタックを遡って最初の unit を返す
    for(let i=stack.length-1;i>=0;i--){
      if(stack[i].unit!==undefined)return stack[i].unit
    }
    return 4  // デフォルト
  }
  // 次の実行文のインデントから unit を推測する
  function guessUnit(headerIdx, execLines, ls){
    for(let i=headerIdx+1;i<execLines.length;i++){
      const ni=indentOf(ls[execLines[i].idx])
      const hi=indentOf(ls[execLines[headerIdx].idx])
      if(ni>hi)return ni-hi
    }
    return 4
  }

  for(let ei=0;ei<execLines.length;ei++){
    const {idx,text}=execLines[ei]
    const raw=ls[idx]
    const actual=indentOf(raw)
    const t=text

    // ○ 関数定義行: スタックをクリアして関数本体用フレームを積む
    if(/^○/.test(t)){
      while(stack.length)stack.pop()
      // 関数本体の unit を ○行直後の実行文から推測
      const funcUnit=guessUnit(ei,execLines,ls)
      stack.push({type:'func',headerIndent:actual,bodyIndent:actual+funcUnit,unit:funcUnit})
      continue
    }

    // funcフレーム内でインデントがヘッダ以下になったら関数終了（メイン処理に戻る）
    if(stack.length>0&&stack[stack.length-1].type==='func'){
      const fframe=stack[stack.length-1]
      if(actual<=fframe.headerIndent){
        stack.pop()
      }
    }
    // 関数内の宣言行・return文はインデントチェックをスキップ
    // （関数本体の字下げは ○ 行基準で管理するが、宣言と return は自由）
    if(isDecl(t)||/^return\b/.test(t)||t==='break')continue

    if(t==='do'){
      // do（後判定ループの開始）: 本体は1段深く、終端の while(条件) は do と同じ深さ
      const exp=expectedIndent()
      if(actual!==exp){
        E(idx,`インデントエラー: do のインデントが正しくありません（期待: ${exp}スペース、実際: ${actual}スペース）`)
      }
      const u=guessUnit(ei,execLines,ls)||currentUnit()
      stack.push({type:'do',headerIndent:actual,bodyIndent:actual+u,unit:u})
    } else if(/^while\s*\(/.test(t)&&isDoEnd(ls,idx)&&stack.length>0&&stack[stack.length-1].type==='do'){
      // 直近フレームが do なら後判定ループの終端（パス3・実行時と同じ判定）
      const frame=stack[stack.length-1]
      if(actual!==frame.headerIndent){
        E(idx,`インデントエラー: 後判定の while は対応する do（${frame.headerIndent}スペース）と同じ深さにしてください（実際: ${actual}スペース）`)
      }
      stack.pop()
    } else if(/^while\s*\(/.test(t)||/^for\s*\(/.test(t)){
      const kw=/^for/.test(t)?'for':'while'
      const exp=expectedIndent()
      if(actual!==exp){
        E(idx,`インデントエラー: ${kw} のインデントが正しくありません（期待: ${exp}スペース、実際: ${actual}スペース）`)
      }
      const u=guessUnit(ei,execLines,ls)||currentUnit()
      stack.push({type:kw,headerIndent:actual,bodyIndent:actual+u,unit:u})
    } else if(t==='endwhile'||t==='endfor'){
      const kw=t==='endfor'?'for':'while'
      if(stack.length>0&&stack[stack.length-1].type===kw){
        const frame=stack[stack.length-1]
        if(actual!==frame.headerIndent){
          E(idx,`インデントエラー: ${t} は対応する ${kw}（${frame.headerIndent}スペース）と同じ深さにしてください（実際: ${actual}スペース）`)
        }
        stack.pop()
      }
      // 対応なしはパス3で検出済み
    } else if(/^if\s*\(/.test(t)){
      const exp=expectedIndent()
      if(actual!==exp){
        E(idx,`インデントエラー: if のインデントが正しくありません（期待: ${exp}スペース、実際: ${actual}スペース）`)
      }
      const u=guessUnit(ei,execLines,ls)||currentUnit()
      stack.push({type:'if',headerIndent:actual,bodyIndent:actual+u,unit:u})
    } else if(/^elseif\s*\(/.test(t)||t==='else'){
      if(stack.length>0&&stack[stack.length-1].type==='if'){
        const frame=stack[stack.length-1]
        if(actual!==frame.headerIndent){
          const kw=t==='else'?'else':'elseif'
          E(idx,`インデントエラー: ${kw} は対応する if（${frame.headerIndent}スペース）と同じ深さにしてください（実際: ${actual}スペース）`)
        }
        // bodyIndentはそのまま維持（elseifのbodyも同じ深さ）
      }
    } else if(t==='endif'){
      if(stack.length>0&&stack[stack.length-1].type==='if'){
        const frame=stack[stack.length-1]
        if(actual!==frame.headerIndent){
          E(idx,`インデントエラー: endif は対応する if（${frame.headerIndent}スペース）と同じ深さにしてください（実際: ${actual}スペース）`)
        }
        stack.pop()
      }
    } else {
      // 通常の実行文（代入・表示する・宣言など）
      const exp=expectedIndent()
      if(actual!==exp){
        const ctx=stack.length>0
          ?`${stack[stack.length-1].type} ブロック内は ${exp}スペースの字下げが必要です`
          :`トップレベルの文は ${exp}スペース（字下げなし）にしてください`
        E(idx,`インデントエラー: ${ctx}（実際: ${actual}スペース）`)
      }
    }
  }
}

// ===========================================================
//  実行開始
// ===========================================================
// do〜while(条件) の対応表: 後判定の終端 while は「直近の do と同じ字下げ」の while とする
// （do 本体の中に前判定の while〜endwhile を書いても区別できるように）
const _doLoopCache=new WeakMap()
function doLoopMap(ls){
  if(_doLoopCache.has(ls))return _doLoopCache.get(ls)
  const ind=raw=>{let n=0;for(const c of raw){if(c===' ')n++;else if(c==='\t')n+=4;else break}return n}
  const st=[],ends=new Set(),pair=new Map()
  for(let i=0;i<ls.length;i++){
    const t=ls[i].trim()
    if(t==='do')st.push({i,ind:ind(ls[i])})
    else if(/^while\s*\(/.test(t)&&st.length&&ind(ls[i])===st[st.length-1].ind){
      const d=st.pop();ends.add(i);pair.set(d.i,i)
    }
  }
  const r={ends,pair};_doLoopCache.set(ls,r);return r
}
function isDoEnd(ls,i){return doLoopMap(ls).ends.has(i)}
function isComment(t){return t.startsWith('/*')||t.startsWith('*')||t.startsWith('//')}
function isDecl(t){return (/^[整実文論]/.test(t)||/^文字列型/.test(t)||/^構造型/.test(t)||/^大域変数/.test(t)||/^大域[：:]/.test(t))&&t.includes(':')}

function startDebug(){
  const src=document.getElementById('src').value.trim()
  if(!src)return
  lines=src.split('\n').map(l=>l.trimEnd())

  // --- 静的バリデーション ---
  const errors=staticValidate(lines)
  if(errors.length>0){
    // コードビューを開いてエラー行をハイライト
    openCodeWin()
    renderCode(lines, errors.map(e=>e.line))
    // エラーメッセージ出力
    const msgs=[]
    msgs.push({text:`静的チェックで ${errors.length} 件のエラーが見つかりました。実行を中止します。`,isErr:true})
    for(const e of errors){
      const lineContent=lines[e.line]?lines[e.line].trim().slice(0,40):''
      msgs.push({text:`  行 ${e.line+1}: ${e.msg}${lineContent?' → 「'+lineContent+'」':''}`,isErr:true})
    }
    output=msgs
    renderOutput(output)
    setStatus('error',`構文エラー (${errors.length}件) — 修正後に再度「実行開始」を押してください`)
    const _bs=document.getElementById('btn-step');if(_bs)_bs.disabled=true
    const _bc=document.getElementById('btn-cont');if(_bc)_bc.disabled=true
    running=false
    return
  }

  // --- バリデーションOK → 実行準備 ---
  pc=0;vars={};output=[];running=true;finished=false
  loopStack=[];ifStack=[];declaredVars=new Set()
  varTypes={};functions={};pendingReturn=undefined;callStack=[];globalVars=new Set()
  scanFunctions()  // 関数定義を事前スキャン
  renderCode(lines,[])
  renderVars({})
  renderOutput([{text:'— 実行開始 —',isInfo:true}])
  openCodeWin()

  setStatus('paused','デバッグ中 — ステップ実行してください')
  // main() 関数が定義されていてトップレベルの実行文がなければ main() を自動呼び出し
  const topExec=findNextExec(0)
  if(functions['main']&&topExec>=lines.length){
    // main() を最初の実行としてセット
    pc=functions['main'].startLine
    highlightLine()
    // main の本体先頭へ進める（○main() 行自体はスキップ）
    stepNext()
  } else {
    // 宣言行（pc=0 〜 topExec-1）を事前処理して変数を初期化する
    // （大域変数を含む宣言行は findNextExec でスキップされ executeStep が処理しないため）
    pc=0
    while(pc<topExec){
      const _t=lines[pc].trim()
      if(_t&&!isComment(_t)&&isDecl(_t)){
        executeStep()  // 宣言行を処理（pc++ される）
      } else {
        pc++
      }
    }
    pc=topExec
    highlightLine()
  }
}

// for文の制御記述を解析
// 対応形式:
//   for (i を 1 から n まで 1 ずつ増やす)
//   for (i を 1 から n まで 1 ずつ減らす)
//   for (cnt: 1, n, 1)          ← カンマ区切り
//   for (cnt: 1, n, -1)
function parseForCtrl(t){
  // for ( ... ) から内部を取り出す
  const inner=t.match(/^for\s*\((.+)\)$/)
  if(!inner)return null
  const s=inner[1].trim()

  // 形式1: var を start から end まで step ずつ増やす/減らす
  const m1=s.match(/^(\w+)\s*を\s*(.+?)\s*から\s*(.+?)\s*まで\s*(.+?)\s*ずつ(増やす|減らす)$/)
  if(m1){
    const step=m1[5]==='減らす'?`-(${m1[4]})`:m1[4]
    return {varName:m1[1],start:m1[2],end:m1[3],step}
  }

  // 形式2: var: start, end, step  (カンマ区切り)
  const m2=s.match(/^(\w+)\s*:\s*(.+)$/)
  if(m2){
    const parts=m2[2].split(',').map(p=>p.trim())
    if(parts.length===3)return {varName:m2[1],start:parts[0],end:parts[1],step:parts[2]}
    if(parts.length===2)return {varName:m2[1],start:parts[0],end:parts[1],step:'1'}
  }

  // 形式3: start, end, step のみ（変数名なし）→ 不正
  return null
}

function findNextExec(from){
  let inFunc=false
  for(let i=from;i<lines.length;i++){
    const t=lines[i].trim()
    if(/^○/.test(t)){inFunc=true;continue}
    if(inFunc){
      if(!t)continue
      const raw=lines[i]
      const indent=raw.match(/^(\s*)/)[1].length
      if(indent===0){inFunc=false}
      else{continue}
    }
    if(!t||isComment(t))continue
    // 宣言+初期値行（← を含む宣言）は実行対象
    if(isDecl(t)&&!t.includes('←'))continue
    return i
  }
  return lines.length
}

// ===========================================================
//  表示する() 引数パーサ・書式評価
//  Python3 print / f文字列 / format() 仕様準拠（ローカル拡張）
//
//  対応記法:
//    表示する(x)                  → String(x)
//    表示する(x, y)               → "x y"（sep=" "）
//    表示する(x, y, sep=",")      → "x,y"
//    表示する(x, end="")          → 末尾文字を空に（デフォルト改行）
//    表示する(f"{x}番目")         → f文字列展開
//    表示する(f"{x:5d}")          → 幅5右揃え整数
//    表示する(f"{x:.2f}")         → 小数2桁
//    表示する(f"{x:>10s}")        → 幅10右揃え文字列
//    表示する(f"{x:0>5d}")        → ゼロ埋め5桁
// ===========================================================

// トップレベルカンマで分割（括弧・文字列内は無視）
function splitTopComma(s){
  const parts=[];let depth=0,inStr=false,strCh='',cur=''
  for(let i=0;i<s.length;i++){
    const c=s[i]
    if(inStr){cur+=c;if(c===strCh&&s[i-1]!=='\\')inStr=false}
    else if(c==='"'||c==="'"){inStr=true;strCh=c;cur+=c}
    else if(c==='('||c==='['||c==='{'){depth++;cur+=c}
    else if(c===')'||c===']'||c==='}'){depth--;cur+=c}
    else if(c===','&&depth===0){parts.push(cur.trim());cur=''}
    else cur+=c
  }
  if(cur.trim()!=='')parts.push(cur.trim())
  return parts
}

// Python書式指定子を適用: formatVal(value, spec)
// spec例: "5d", ".2f", ">10s", "0>5d", "<-10s"
// 構文: [[fill]align][width][.prec][type]
//   fill+align: fill は align(<>^) が直後にある場合のみ有効（1文字）
//   align単独: <, >, ^ のみ（fill なし）
//   width: 幅（数字）
//   prec:  精度（.数字）
//   type:  d f F e E g G s %（省略可）
function formatVal(val,spec){
  if(!spec)return val===undefined?'未定義の値':String(val)
  // fill+align は「任意1文字 + [<>^]」の形のみ有効
  // パターン: (fill[<>^] | [<>^])? width? (.prec)? type?
  const m=spec.match(/^(.[<>^]|[<>^])?(\d*)(\.(\d+))?([dfsFeEgG%]?)$/)
  if(!m)return String(val===undefined?'未定義の値':val)
  const[,alignPart,widthStr,,precStr,type]=m
  let fill=' ',align=''
  if(alignPart){
    if(alignPart.length===2){fill=alignPart[0];align=alignPart[1]}
    else{align=alignPart[0]}
  }
  // align なしのデフォルト: 数値型は右揃え、文字列型は左揃え
  const isNumType=type&&'dfeEgG%'.includes(type)
  const al=align||(isNumType?'>':'<')
  const width=widthStr?parseInt(widthStr):0
  const prec=precStr!==undefined?parseInt(precStr):-1
  let s
  const num=Number(val)
  switch(type){
    case 'd':s=String(Math.trunc(isNaN(num)?0:num));break
    case 'f':case 'F':s=(isNaN(num)?0:num).toFixed(prec>=0?prec:6);break
    case 'e':s=(isNaN(num)?0:num).toExponential(prec>=0?prec:6);break
    case 'E':s=(isNaN(num)?0:num).toExponential(prec>=0?prec:6).toUpperCase();break
    case 'g':case 'G':
      s=prec>=0?(isNaN(num)?0:num).toPrecision(prec||1):String(isNaN(num)?0:num)
      if(type==='G')s=s.toUpperCase();break
    case '%':s=((isNaN(num)?0:num)*100).toFixed(prec>=0?prec:6)+'%';break
    case 's':default:
      s=val===undefined?'未定義の値':String(val)
      if(prec>=0)s=s.substring(0,prec)
  }
  if(width>0&&s.length<width){
    const padLen=width-s.length
    const pad=fill.repeat(padLen)
    if(al==='>')s=pad+s
    else if(al==='^'){const l=Math.floor(padLen/2);s=fill.repeat(l)+s+fill.repeat(padLen-l)}
    else s=s+pad
  }
  return s
}

// f文字列 f"...{expr:spec}..." を展開
function evalFString(raw){
  const inner=raw.replace(/^f["']/,'').replace(/["']$/,'')
  return inner.replace(/\{([^{}]+)\}/g,(_,body)=>{
    const colon=body.indexOf(':')
    if(colon>=0){
      const v=evalExpr(body.slice(0,colon).trim())
      return formatVal(v,body.slice(colon+1))
    }
    const v=evalExpr(body.trim())
    return v===undefined?'未定義の値':String(v)
  })
}

// 表示する(argsStr) を解析して出力文字列を返す
// 戻り値: {text:string, newline:boolean}
function evalPrint(argsStr){
  const parts=splitTopComma(argsStr)
  let sep=' ',end='\n'
  const valueParts=[]
  for(const p of parts){
    const kwSep=p.match(/^sep\s*=\s*(["'])(.*)\1$/)
    const kwEnd=p.match(/^end\s*=\s*(["'])(.*)\1$/)
    if(kwSep){sep=kwSep[2].replace(/\\n/g,'\n').replace(/\\t/g,'\t')}
    else if(kwEnd){end=kwEnd[2].replace(/\\n/g,'\n').replace(/\\t/g,'\t')}
    else valueParts.push(p)
  }
  const strs=valueParts.map(p=>{
    const tr=p.trim()
    if(/^f["']/.test(tr))return evalFString(tr)
    const v=evalExpr(tr)
    return v===undefined?'未定義の値':String(v)
  })
  const text=strs.join(sep)
  const newline=(end==='\n')
  return{text:newline?text:text+(end==='\n'?'':end),newline}
}

// ===========================================================
//  評価器
//  優先順位（低→高）:
//    OR(∨/or) → AND(∧/and) → NOT(not/〜) → 比較(=≠≦≧＜＞) →
//    加減(+/-) → mod/div → 乗除(×/÷/*/) → 単項マイナス →
//    括弧 → リテラル/変数/配列
// ===========================================================
function evalExpr(expr){
  expr=expr.trim()
  // インラインコメントを除去してから評価
  expr=expr.replace(/\/\*.*?\*\//g,'').replace(/\/\/.*$/,'').trim()
  if(!expr)return 0

  // 日本語比較表現を最優先で評価（加算ループより前に処理する必要あり）
  // 例: list[i].keyが-1と等しくない / iが8より小さい / c[i]が50以上
  // ただし and/or を含む複合条件は除外（and/orの分割後に個々の式に適用される）
  if(!/\band\b|∧|\bor\b|∨/.test(expr)){
    const jpCmp=expr.match(/^(.+?)が(.+?)(より小さい|より大きい|以上|以下|と等しい|でない|と等しくない)$/)
    if(jpCmp){
      const L=evalExpr(jpCmp[1].trim())
      const R=evalExpr(jpCmp[2].trim())
      const op=jpCmp[3]
      if(op==='より小さい')return L<R
      if(op==='より大きい')return L>R
      if(op==='以上')return L>=R
      if(op==='以下')return L<=R
      if(op==='と等しい')return L===R||L==R
      if(op==='でない'||op==='と等しくない')return L!==R
    }
  }

  // 仕様外演算子を最優先で検出（文字列リテラル外のみ）
  const exprNoStr=expr.replace(/"[^"]*"|'[^']*'/g,'""')
  if(/<>/.test(exprNoStr)) throw new Error(`仕様外の演算子「<>」— IPA疑似言語では「≠」を使ってください`)
  if(/[^!<>=]=[^>]|^=[^>]/.test(exprNoStr)&&/==/.test(exprNoStr)) throw new Error(`仕様外の演算子「==」— IPA疑似言語では「=」を使ってください`)
  if(/!=/.test(exprNoStr)) throw new Error(`仕様外の演算子「!=」— IPA疑似言語では「≠」を使ってください`)
  if(/&&/.test(exprNoStr)) throw new Error(`仕様外の演算子「&&」— IPA疑似言語では「∧」または「and」を使ってください`)
  if(/\|\|/.test(exprNoStr)) throw new Error(`仕様外の演算子「||」— IPA疑似言語では「∨」または「or」を使ってください`)

  // --- 1. OR（最低優先） ---
  let r=findTopKeyword(expr,['∨','or','OR'])
  if(r)return evalExpr(expr.slice(0,r[1]))||evalExpr(expr.slice(r[1]+r[0].length))

  // --- 2. AND ---
  r=findTopKeyword(expr,['∧','and','AND'])
  if(r)return evalExpr(expr.slice(0,r[1]))&&evalExpr(expr.slice(r[1]+r[0].length))

  // --- 3. NOT（前置） ---
  if(/^(?:not|NOT|〜)\s/.test(expr)){
    return !evalExpr(expr.replace(/^(?:not|NOT|〜)\s*/,''))
  }

  // --- 4. 比較演算子（右→左で最初に見つかったものを使う） ---
  for(const op of['≠','≦','≧','＜','＞','＝','<=','>=','<','>','=']){
    const pos=findTopOp(expr,op)
    if(pos>=0){
      const L=evalExpr(expr.slice(0,pos)),R=evalExpr(expr.slice(pos+op.length))
      if(op==='='||op==='＝') return L==R
      if(op==='≠')  return L!=R
      if(op==='≦'||op==='<=') return L<=R
      if(op==='≧'||op==='>=') return L>=R
      if(op==='＜'||op==='<') return L<R
      if(op==='＞'||op==='>') return L>R
    }
  }

  // --- 5. 加減（右→左、ただし単項マイナスは飛ばす）---
  // 全角＋（U+FF0B）・全角－（U+FF0D）も正式IPA演算子として処理
  for(let i=expr.length-1;i>=1;i--){
    if(!atDepth0(expr,i))continue
    const c=expr[i]
    if(c!=='+'&&c!=='-'&&c!=='＋'&&c!=='－')continue
    const prevTrimmed=expr.slice(0,i).trimEnd()
    if(prevTrimmed==='')continue
    const prevChar=prevTrimmed[prevTrimmed.length-1]
    if('(+-＋－*×÷/'.includes(prevChar))continue
    const L=evalExpr(expr.slice(0,i)),R=evalExpr(expr.slice(i+1))
    if(c==='+'||c==='＋')return L+R
    return L-R
  }

  // --- 6. mod / div（右→左でキーワード境界を確認） ---
  for(let i=expr.length-1;i>=1;i--){
    if(!atDepth0(expr,i))continue
    // 'mod' にマッチ: expr[i-2..i] === 'mod' で前後がスペースまたは境界
    for(const kw of['mod','div']){
      const start=i-kw.length+1
      if(start<0)continue
      if(expr.slice(start,start+kw.length)!==kw)continue
      // 直前: スペースまたは先頭
      const before=expr[start-1]
      if(start>0&&before!==' ')continue
      // 直後: スペースまたは末尾
      const after=expr[start+kw.length]
      if(start+kw.length<expr.length&&after!==' ')continue
      const L=evalExpr(expr.slice(0,start)),R=evalExpr(expr.slice(start+kw.length))
      if(kw==='mod'){
        if(R===0)throw new Error('0 による剰余演算（mod）はできません')
        return((L%R)+R)%R
      } else {
        if(R===0)throw new Error('0 による整数除算（div）はできません')
        return Math.trunc(L/R)
      }
    }
  }

  // --- 7. 乗除（× ÷ のみIPA仕様） ---
  for(let i=expr.length-1;i>=1;i--){
    if(!atDepth0(expr,i))continue
    const c=expr[i]
    if(c==='*')throw new Error(`仕様外の演算子「*」が使われています — IPA疑似言語では「×」を使ってください`)
    if(c==='/')throw new Error(`仕様外の演算子「/」が使われています — IPA疑似言語では「÷」を使ってください`)
    if(c==='×'||c==='÷'){
      const L=evalExpr(expr.slice(0,i)),R=evalExpr(expr.slice(i+1))
      if(c==='÷'){if(R===0)throw new Error('0 による除算はできません');return L/R}
      return L*R
    }
  }

  // --- 8. 単項マイナス ---
  if(expr.startsWith('-')||expr.startsWith('－'))return -evalExpr(expr.slice(1))

  // --- 9. 括弧 ---
  if(expr.startsWith('(')&&expr.endsWith(')')){
    let d=0,balanced=true
    for(let i=0;i<expr.length-1;i++){
      if(expr[i]==='(')d++; else if(expr[i]===')')d--
      if(d===0){balanced=false;break}
    }
    if(balanced)return evalExpr(expr.slice(1,-1))
  }

  // --- 10. 配列リテラル { v1, v2, ... } ---
  // 関数引数に配列リテラルを直接渡す場合（例: buildTree({50,70,30})）に対応
  if(expr.startsWith('{')&&expr.endsWith('}')){
    const inner=expr.slice(1,-1)
    const elems=splitTopComma(inner).map(e=>evalExpr(e.trim()))
    return {__arr:elems}
  }

  // --- 11. リテラル・変数・配列 ---
  if((expr.startsWith('"')&&expr.endsWith('"'))||(expr.startsWith("'")&&expr.endsWith("'")))
    return expr.slice(1,-1)
  if(expr==='真'||expr==='true') return true
  if(expr==='偽'||expr==='false') return false
  if(expr==='未定義の値'||expr==='undefined'||expr==='null') return undefined
  if(/^-?\d+(\.\d+)?$/.test(expr)) return parseFloat(expr)
  // 小数点リテラル（先頭が . の場合: .5 → 0.5）
  if(/^\.\d+$/.test(expr)) return parseFloat('0'+expr)
  // 配列アクセス（2次元: arr[i,j] を先に判定してから1次元: arr[i]）
  const am2d=expr.trim().match(/^(\w+)\[(.+),(.+)\]$/)
  if(am2d){
    const row=Math.round(evalExpr(am2d[2].trim()))
    const col=Math.round(evalExpr(am2d[3].trim()))
    const k2=am2d[1]+'['+row+','+col+']'
    return vars[k2]!==undefined?vars[k2]:0
  }
  // 1次元: arr[i]（カンマを含まないインデックスのみ）
  const am=expr.trim().match(/^(\w+)\[([^,]+)\]$/)
  if(am){const k=am[1]+'['+Math.round(evalExpr(am[2]))+']';return vars[k]!==undefined?vars[k]:0}
  // 文字列操作 — exprNoStr（リテラル除去版）でパターンを検出し
  // パーツ位置は exprNoStr 上のインデックスをそのまま元 expr に適用する
  // （"..." → '""' に置換するので文字数が変わらないことを利用）
  const _eNS=expr.replace(/"[^"]*"|'[^']*'/g,s=>'"'+' '.repeat(s.length-2)+'"')
  // Xの I 文字目から J 文字取り出す（最優先）
  const substrM=_eNS.match(/^(.+)の(.+)文字目から(.+)文字取り出す$/)
  if(substrM&&substrM[1].trim()!==''){
    // _eNS 上でのパーツ位置は expr と一致
    const sv=String(evalExpr(expr.slice(0,substrM[1].length).trim()))
    const restAfterNo=expr.slice(substrM[1].length+1)
    const m2=restAfterNo.match(/^(.+)文字目から(.+)文字取り出す$/)
    if(m2){
      const start=Math.round(evalExpr(m2[1].trim()))
      const len=Math.round(evalExpr(m2[2].trim()))
      return sv.substring(start-1,start-1+len)
    }
  }
  // XのI文字目
  const strCharM=_eNS.match(/^(.+)の(.+)文字目$/)
  if(strCharM&&strCharM[1].trim()!==''){
    const sv=String(evalExpr(expr.slice(0,strCharM[1].length).trim()))
    const idxStr=expr.slice(strCharM[1].length+1,expr.length-3).trim()
    if(idxStr){
      const ci=Math.round(evalExpr(idxStr))
      if(ci<1||ci>sv.length)return ''
      return sv[ci-1]
    }
  }
  // Xの文字数
  const strLenM=_eNS.match(/^(.+)の文字数$/)
  if(strLenM&&strLenM[1].trim()!==''){
    const sv=evalExpr(expr.slice(0,strLenM[1].length).trim())
    return String(sv).length
  }
  // Xを数値に変換する
  const toNumM=_eNS.match(/^(.+)を数値に変換する$/)
  if(toNumM&&toNumM[1].trim()!==''){
    const sv=evalExpr(expr.slice(0,toNumM[1].length).trim())
    const n=Number(sv); return isNaN(n)?0:n
  }
  // Xを文字列に変換する
  const toStrM=_eNS.match(/^(.+)を文字列に変換する$/)
  if(toStrM&&toStrM[1].trim()!==''){
    const sv=evalExpr(expr.slice(0,toStrM[1].length).trim())
    return sv===undefined?'未定義の値':String(sv)
  }

  // 2次元配列: Xの行数・Xの列数（ユニークな行・列の個数を返す）
  const rowM=expr.match(/^(\w+)の行数$/)
  if(rowM){
    const nm=rowM[1]
    const keys=Object.keys(vars).filter(k=>k.startsWith(nm+'['))
    const rowSet=new Set()
    for(const k of keys){
      const m2=k.match(/^\w+\[(\d+),(\d+)\]$/)
      if(m2)rowSet.add(m2[1])
    }
    return rowSet.size
  }
  const colM=expr.match(/^(\w+)の列数$/)
  if(colM){
    const nm=colM[1]
    const keys=Object.keys(vars).filter(k=>k.startsWith(nm+'['))
    const colSet=new Set()
    for(const k of keys){
      const m2=k.match(/^\w+\[(\d+),(\d+)\]$/)
      if(m2)colSet.add(m2[2])
    }
    return colSet.size
  }

  // Xの要素数（arrayBaseに応じた連続インデックスをカウント）
  const lenM=expr.match(/^(\w+)の要素数$/)
  if(lenM){
    const nm=lenM[1]
    let cnt=0
    while(vars[nm+'['+(arrayBase+cnt)+']']!==undefined)cnt++
    if(cnt===0){
      // arrayBase から始まるキーがない場合: 1次元配列キーのみカウント（スカラーキーを除外）
      cnt=Object.keys(vars).filter(k=>/^\w+\[\d+\]$/.test(k)&&k.startsWith(nm+'[')).length
    }
    return cnt
  }
  // 入力する() — evalExpr から呼ばれる場合（代入右辺: x ← 入力する("...")）
  if(expr.startsWith('入力する(')){
    const im=matchFuncCall(expr)
    if(im&&im[0]==='入力する'){
      const prompt_str=im[1].trim()===''?'':evalExpr(im[1].trim())
      const val=window.prompt(String(prompt_str===undefined?'':prompt_str))
      const inputVal=val===null?'':val  // キャンセルは空文字
      addOutput(String(prompt_str===undefined?'':prompt_str)+' → '+inputVal)
      return inputVal
    }
  }
  // 関数呼び出し式: funcName(arg1, arg2, ...) — 括弧対応を確認
  const callM=matchFuncCall(expr)
  if(callM){
    const [fname,argStr]=callM
    if(functions[fname]){
      return callFunction(fname,argStr)
    }
  }


  // 構造体メンバー参照: b[i].name / a.name（日本語比較表現より後に判定）
  const smM=expr.trim().match(/^(\w+)(?:\[([^\]]+)\])?\.([\w\u3040-\u9FFF\uF900-\uFAFF\u30A0-\u30FF]+)$/)
  if(smM){
    const sname=smM[1], sidxE=smM[2], field=smM[3]
    if(sidxE!==undefined){
      const idx=Math.round(evalExpr(sidxE.trim()))
      const key=sname+'['+idx+'].'+field
      return vars[key]!==undefined?vars[key]:0
    } else {
      const key=sname+'.'+field
      return vars[key]!==undefined?vars[key]:0
    }
  }

  // 変数
  if(/^\w+$/.test(expr))return vars[expr]!==undefined?vars[expr]:0

  throw new Error(`式を評価できません: 「${expr}」`)
}

// 深さ0にいるか判定（丸括弧・角括弧を考慮、文字列リテラル内は無視）
function atDepth0(expr,i){
  let depth=0,inStr=false,strChar=''
  for(let j=0;j<i;j++){
    const c=expr[j]
    if(inStr){if(c===strChar)inStr=false;continue}
    if(c==='"'||c==="'"){inStr=true;strChar=c;continue}
    if(c==='('||c==='[')depth++
    else if(c===')'||c===']')depth--
  }
  // 位置 i 自体が文字列リテラル内にあるか確認
  let inStr2=false,strChar2=''
  for(let j=0;j<=i;j++){
    const c=expr[j]
    if(inStr2){if(c===strChar2)inStr2=false;continue}
    if(c==='"'||c==="'"){inStr2=true;strChar2=c;continue}
  }
  return depth===0&&!inStr2
}

// 右→左で演算子文字列を検索（深さ0のみ、文字列リテラル内は無視）
function findTopOp(expr,op){
  const strRanges=[]
  let inStr=false,strChar='',strStart=0
  for(let k=0;k<expr.length;k++){
    const c=expr[k]
    if(inStr){if(c===strChar){strRanges.push([strStart,k]);inStr=false}}
    else if(c==='"'||c==="'"){inStr=true;strChar=c;strStart=k}
  }
  const inStrRange=k=>strRanges.some(([a,b])=>k>=a&&k<=b)
  let depth=0
  for(let i=expr.length-1;i>=0;i--){
    if(inStrRange(i))continue
    if(expr[i]===')'||expr[i]===']')depth++
    else if(expr[i]==='('||expr[i]==='[')depth--
    if(depth===0&&expr.slice(i,i+op.length)===op){
      if((op==='<'||op==='>')&&expr[i+1]==='=')continue
      return i
    }
  }
  return -1
}

// キーワード演算子（or/and/∨/∧）を右→左で検索。単語境界を確認（文字列リテラル内は無視）
function findTopKeyword(expr,ops){
  const strRanges=[]
  let inStr=false,strChar='',strStart=0
  for(let i=0;i<expr.length;i++){
    const c=expr[i]
    if(inStr){if(c===strChar){strRanges.push([strStart,i]);inStr=false}}
    else if(c==='"'||c==="'"){inStr=true;strChar=c;strStart=i}
  }
  const inStrRange=i=>strRanges.some(([a,b])=>i>=a&&i<=b)
  let depth=0
  for(let i=expr.length-1;i>=0;i--){
    if(inStrRange(i))continue
    if(expr[i]===')'||expr[i]===']')depth++
    else if(expr[i]==='('||expr[i]==='[')depth--
    if(depth!==0)continue
    for(const op of ops){
      if(expr.slice(i,i+op.length)!==op)continue
      if(op.length>1&&/\w/.test(op)){
        const before=expr[i-1]||''
        const after=expr[i+op.length]||''
        if(/\w/.test(before)||/\w/.test(after))continue
      }
      return [op,i]
    }
  }
  return null
}

// ===========================================================
//  ステップ実行
// ===========================================================
function executeStep(){
  // 空行・コメント・宣言をスキップ（宣言は初期化も行う）
  while(pc<lines.length){
    const t=lines[pc].trim()
    if(!t){pc++;continue}
    // ブロックコメント継続中の行をスキップ
    if(t.startsWith('*')||t.startsWith('*/')){pc++;continue}
    // /* で始まるが */ で終わらない複数行コメント開始行
    if(t.startsWith('/*')&&!t.includes('*/')){pc++;continue}
    // /* で始まり */ で終わる1行コメント、または // コメント
    if(isComment(t)){pc++;continue}
    if(isDecl(t)){
      // 大域変数の宣言: 「大域:」「大域変数:」形式
      if(/^大域変数/.test(t)||/^大域[：:]/.test(t)){
        const innerDecl=t.replace(/^大域(?:変数)?\s*[：:]\s*/,'').trim()
        const gm=innerDecl.match(/(?:の配列\s*)?[：:]\s*([^（({←\s,]+)/)
        if(gm){
          const vnames=innerDecl
            .replace(/^[整実文論].*?[：:]/,'')
            .replace(/^文字列型\s*(?:の配列\s*)?[：:]/,'')
            .replace(/^構造型\s*(?:の配列\s*)?[：:]/,'')
            .replace(/[（({].*[）)}]/,'')
            .split(',')
          vnames.forEach(v=>{
            const vt=v.trim().replace(/\s*\/\*.*$|\s*\/\/.*$/,'').replace(/\s*←.*$/,'').trim()
            if(/^\w+$/.test(vt)) globalVars.add(vt)
          })
        }
        if(/^構造型/.test(innerDecl)){
          const isArrStruct=/^構造型の配列/.test(innerDecl)
          const memberM=innerDecl.match(/[（({](.+)[）)}]/)
          const members=memberM?memberM[1].split(',').map(s=>{
            const m=s.trim().match(/^(.+?)[：:](\w+)$/)
            return m?{type:m[1].trim(),name:m[2].trim()}:null
          }).filter(Boolean):[]
          const varPart=innerDecl.replace(/^構造型(?:の配列)?\s*[：:]/,'').replace(/[（({].+[）)}]/,'').trim()
          varPart.split(',').forEach(v=>{
            v=v.trim(); if(!v)return
            declaredVars.add(v); varTypes[v]='構造型'
            varTypes[v+'.__members']=members
            if(!isArrStruct){
              members.forEach(m=>{
                vars[v+'.'+m.name]=/文字/.test(m.type)?'':0
              })
            }
          })
        } else {
          const typeMatch=innerDecl.match(/^(文字列型|[整実文論][数字]?型)(?:の配列)?\s*[：:]/)
          const declType=typeMatch?typeMatch[1]:'整数型'
          const isArrDecl=/の配列/.test(innerDecl)
          // インラインコメントを除去してから変数名・初期値を解析
          const innerDeclNoComment=innerDecl.replace(/\s*\/\*.*?\*\/|\s*\/\/.*$/g,'').trim()
          let body=innerDeclNoComment.replace(/^[整実文論数字型の配列\s]+[：:]/,'').trim()
          const initM=body.match(/^(\w+)\s*←\s*(.+)$/)
          if(initM){
            const vname=initM[1].trim(), initRaw=initM[2].trim()
            varTypes[vname]=declType; declaredVars.add(vname)
            if(/^\{.+\}$/.test(initRaw)){
              // 配列初期化 {v1, v2, ...}
              const elems=initRaw.slice(1,-1).split(',').map(s=>evalExpr(s.trim()))
              Object.keys(vars).filter(k=>k.startsWith(vname+'[')).forEach(k=>delete vars[k])
              const isInt=declType==='整数型'
              elems.forEach((v,i)=>{ vars[vname+'['+(i+arrayBase)+']']=isInt&&typeof v==='number'?Math.trunc(v):v })
            } else {
              let val=evalExpr(initRaw)
              if(declType==='整数型'&&typeof val==='number')val=Math.trunc(val)
              vars[vname]=val
            }
          } else {
            body.split(',').forEach(d=>{
              const v=d.trim()
              if(v&&/^\w+$/.test(v)){
                declaredVars.add(v); varTypes[v]=declType
                if(!isArrDecl) vars[v]=0
              }
            })
          }
        }
        pc++;return
      }
      // 構造型の宣言: 構造型: a（型:f1, 型:f2） / 構造型の配列: b（型:f1, 型:f2）
      if(/^構造型/.test(t)){
        const isArrStruct=/^構造型の配列/.test(t)
        // フィールド定義を抽出: （...）の中身
        // フィールド定義: （型:名前,...）または {型:名前,...} の両形式に対応
        const memberM=t.match(/[（({](.+)[）)}]/)
        const members=memberM?memberM[1].split(',').map(s=>{
          const m=s.trim().match(/^(.+?)[：:](\w+)$/)
          return m?{type:m[1].trim(),name:m[2].trim()}:null
        }).filter(Boolean):[]
        // 変数名を抽出（フィールド定義の前）
        const varPart=t.replace(/^構造型(?:の配列)?\s*:/,'').replace(/[（(].+[）)]/,'').trim()
        varPart.split(',').forEach(v=>{
          v=v.trim()
          if(!v)return
          declaredVars.add(v)
          varTypes[v]='構造型'
          varTypes[v+'.__members']=members  // メンバー定義を保存
          if(!isArrStruct){
            // スカラー構造体: 各フィールドをデフォルト初期化
            members.forEach(m=>{
              const key=v+'.'+m.name
              vars[key]=/文字/.test(m.type)?'':0
            })
          }
        })
        pc++;return
      }
      // 型を抽出（整数型/実数型/文字型/論理型）
      const typeMatch=t.match(/^(文字列型|[整実文論][数字]?型)(?:の配列)?\s*:/)
      const declType=typeMatch?typeMatch[1]:'整数型'
      let body=t.replace(/^[整実文論数字型の配列\s]+:/,'').trim()
      // 宣言+初期値: 「varName ← initVal」形式（変数が1つの場合）
      const initM=body.match(/^(\w+)\s*←\s*(.+)$/)
      if(initM){
        const vname=initM[1].trim(), initRaw=initM[2].trim()
        varTypes[vname]=declType; declaredVars.add(vname)
        if(/^\{.+\}$/.test(initRaw)){
          // 配列初期化（arrayBaseに従って開始インデックスを決定）
          const elems=initRaw.slice(1,-1).split(',').map(s=>evalExpr(s.trim()))
          Object.keys(vars).filter(k=>k.startsWith(vname+'[')).forEach(k=>delete vars[k])
          const isInt=declType==='整数型'
          elems.forEach((v,i)=>{ vars[vname+'['+(i+arrayBase)+']']=isInt&&typeof v==='number'?Math.trunc(v):v })
        } else {
          let val=evalExpr(initRaw)
          if(declType==='整数型'&&typeof val==='number')val=Math.trunc(val)
          vars[vname]=val
        }
      } else {
        // カンマ区切りの複数変数宣言（初期値なし）
        const isArrDecl2=/の配列/.test(t)
        body.split(',').forEach(d=>{
          const v=d.trim()
          if(v&&/^\w+$/.test(v)){
            declaredVars.add(v); varTypes[v]=declType
            if(!isArrDecl2) vars[v]=0  // 配列型はスカラー初期値を設定しない
          }
        })
      }
      pc++;return  // 宣言もステップ表示対象にする（continueではなくreturn）
    }
    break
  }
  if(pc>=lines.length){
    // コード末尾 — callStackが残っていれば関数から自動return
    if(callStack.length>0){
      const frame=callStack.pop()
      const globalSnapshot={}
      globalVars.forEach(gv=>{
        Object.keys(vars).forEach(k=>{
          if(k===gv||k.startsWith(gv+'[')||k.startsWith(gv+'.'))globalSnapshot[k]=vars[k]
        })
      })
      Object.keys(vars).forEach(k=>delete vars[k])
      Object.assign(vars,frame.savedVars)
      Object.assign(vars,globalSnapshot)
      Object.keys(varTypes).forEach(k=>delete varTypes[k])
      Object.assign(varTypes,frame.savedTypes)
      loopStack=frame.savedLoopStack||[]
      ifStack=frame.savedIfStack||[]
      pc=frame.returnPc
      return
    }
    finish();return
  }

  const t=lines[pc].trim().replace(/\/\*.*?\*\//g,'').replace(/\/\/.*$/,'').trim()

  // return（代入チェックより前に処理: return ← val 形式が代入に誤マッチするため）
  if(/^return\b/.test(t)){
    const retM=t.match(/^return\s*(?:←\s*)?(.+)$/)
    let retVal=undefined
    if(retM){
      const retName=retM[1].trim()
      const arrKeys=Object.keys(vars).filter(k=>k.startsWith(retName+'[')).sort((a,b)=>{
        const ia=parseInt(a.match(/\[(\d+)\]/)[1])
        const ib=parseInt(b.match(/\[(\d+)\]/)[1])
        return ia-ib
      })
      if(arrKeys.length>0){
        retVal={__arr:arrKeys.map(k=>vars[k])}
      } else {
        retVal=evalExpr(retName)
      }
    }
    loopStack=[];ifStack=[]  // 関数内スタックをクリア
    if(callStack.length>0){
      const frame=callStack.pop()
      // 関数の戻り値型が整数型なら小数を切り捨て（÷ 演算子は実数除算のため）
      if(frame.retType==='整数型'&&typeof retVal==='number')retVal=Math.trunc(retVal)
      // 大域変数の現在値を保存してからsavedVarsで復元
      const globalSnapshot={}
      globalVars.forEach(gv=>{
        Object.keys(vars).forEach(k=>{
          if(k===gv||k.startsWith(gv+'[')||k.startsWith(gv+'.'))
            globalSnapshot[k]=vars[k]
        })
      })
      Object.keys(vars).forEach(k=>delete vars[k])
      Object.assign(vars,frame.savedVars)
      // 大域変数の値を復元（savedVarsより優先）
      Object.assign(vars,globalSnapshot)
      Object.keys(varTypes).forEach(k=>delete varTypes[k])
      Object.assign(varTypes,frame.savedTypes)
      loopStack=frame.savedLoopStack||[]  // 呼び出し元のスタックを復元
      ifStack=frame.savedIfStack||[]
      if(frame.lhs){
        if(retVal&&typeof retVal==='object'&&retVal.__arr){
          Object.keys(vars).filter(k=>k.startsWith(frame.lhs+'[')).forEach(k=>delete vars[k])
          retVal.__arr.forEach((v,i)=>{ vars[frame.lhs+'['+(i+arrayBase)+']']=v })
        } else {
          if(varTypes[frame.lhs]==='整数型'&&typeof retVal==='number')retVal=Math.trunc(retVal)
          vars[frame.lhs]=retVal
        }
      }
      pc=frame.returnPc
    } else {
      pendingReturn=retVal
      finish()
    }
    return
  }

  // 代入
  let asgn=t.match(/^(.+?)\s*←\s*(.+)$/)
  if(asgn){
    let lhs=asgn[1].trim(),rhsRaw=asgn[2].trim()
    // 構造体メンバー代入: b[i].name ← val / a.name ← val
    const smAsgn=lhs.match(/^(\w+)(?:\[(.+)\])?\.([\w\u3040-\u9FFF\uF900-\uFAFF\u30A0-\u30FF]+)$/)
    if(smAsgn){
      const sname=smAsgn[1], sidxE=smAsgn[2], field=smAsgn[3]
      let rhs=rhsRaw==='未定義の値'?undefined:evalExpr(rhsRaw)
      if(sidxE!==undefined){
        const idx=Math.round(evalExpr(sidxE.trim()))
        // 構造型配列の要素を初期化（初回アクセス時）
        const memberDef=varTypes[sname+'.__members']||[]
        if(memberDef.length>0){
          memberDef.forEach(m=>{
            const k=sname+'['+idx+'].'+m.name
            if(vars[k]===undefined) vars[k]=/文字/.test(m.type)?'':0
          })
        }
        const key=sname+'['+idx+'].'+field
        if(rhs===undefined){delete vars[key]}else{vars[key]=rhs}
      } else {
        const key=sname+'.'+field
        if(rhs===undefined){delete vars[key]}else{vars[key]=rhs}
      }
      pc++;return
    }
    // 2次元配列要素代入: arr[i,j] ← val
    let am2=lhs.match(/^(\w+)\[(.+),(.+)\]$/)
    if(am2){
      const name=am2[1]
      const row=Math.round(evalExpr(am2[2].trim()))
      const col=Math.round(evalExpr(am2[3].trim()))
      let rhs=rhsRaw==='未定義の値'?undefined:evalExpr(rhsRaw)
      const key=name+'['+row+','+col+']'
      if(rhs===undefined){delete vars[key]}
      else{
        if(varTypes[name]==='整数型'&&typeof rhs==='number')rhs=Math.trunc(rhs)
        vars[key]=rhs
      }
      pc++;return
    }
    let am=lhs.match(/^(\w+)\[(.+)\]$/)
    if(am){
      // 1次元配列要素への代入
      let name=am[1],aidx=Math.round(evalExpr(am[2]))
      let rhs=evalExpr(rhsRaw)
      const key=name+'['+aidx+']'
      if(rhs===undefined){
        delete vars[key]  // 未定義の値 → 要素を削除
      } else {
        if(varTypes[name]==='整数型'&&typeof rhs==='number')rhs=Math.trunc(rhs)
        vars[key]=rhs
      }
      pc++;return
    }
    if(/^\{.+\}$/.test(rhsRaw)){
      // 2次元配列初期化: {{1,2,3},{4,5,6}} の形式
      if(/^\{\s*\{/.test(rhsRaw)){
        Object.keys(vars).filter(k=>k.startsWith(lhs+'[')).forEach(k=>delete vars[k])
        varTypes[lhs]=varTypes[lhs]||'整数型'
        const inner=rhsRaw.slice(1,-1).trim()
        const rowStrs=[]
        let depth2=0,cur2=''
        for(const ch of inner){
          if(ch==='{'){depth2++;if(depth2===1){cur2='';continue}}
          else if(ch==='}'){depth2--;if(depth2===0){rowStrs.push(cur2);cur2='';continue}}
          if(depth2>0)cur2+=ch
        }
        rowStrs.forEach((rowStr,ri)=>{
          rowStr.split(',').forEach((cell,ci)=>{
            vars[lhs+'['+(ri+arrayBase)+','+(ci+arrayBase)+']']=evalExpr(cell.trim())
          })
        })
        pc++;return
      }
      // 1次元配列初期化 {v1,v2,...}（arrayBaseに従って開始インデックスを決定）
      const elems=rhsRaw.slice(1,-1).split(',').map(s=>evalExpr(s.trim()))
      Object.keys(vars).filter(k=>k.startsWith(lhs+'[')).forEach(k=>delete vars[k])
      const isIntArr=varTypes[lhs]==='整数型'
      elems.forEach((v,i)=>{ vars[lhs+'['+(i+arrayBase)+']']=isIntArr&&typeof v==='number'?Math.trunc(v):v })
      varTypes[lhs]=varTypes[lhs]||'整数型'
      pc++;return
    }
    // 右辺が関数呼び出し？ → ステップ実行のためにフレームを積む
    const callMatch=matchFuncCall(rhsRaw)
    if(callMatch&&functions[callMatch[0]]){
      const [fname,argStr]=callMatch
      pushCallFrame(fname,argStr,lhs,pc+1)  // returnPc = 次の行
      return  // pc は pushCallFrame が設定済み
    }
    // 通常の代入
    let rhs=evalExpr(rhsRaw)
    if(varTypes[lhs]==='整数型'&&typeof rhs==='number')rhs=Math.trunc(rhs)
    vars[lhs]=rhs
    pc++;return
  }

  // 表示する（書式拡張: f文字列・sep/end・桁揃え対応）
  let pm=t.match(/^表示する\((.+)\)$/)
  if(pm){const r=evalPrint(pm[1]);addOutput(r.text,false,false,!r.newline);pc++;return}

  // 入力する("プロンプト") → ダイアログで入力を受け付け、代入先変数に返す
  // 文: 変数 ← 入力する("プロンプト") の形式で使う
  // 単独文としても許可（値は捨てられる）
  const inputM=t.match(/^入力する\((.*)\)$/)
  if(inputM){
    const prompt_str=evalExpr(inputM[1].trim())
    const val=window.prompt(String(prompt_str===undefined?'':prompt_str))
    // キャンセル時は null → 空文字として扱う
    addOutput(String(prompt_str===undefined?'':prompt_str) + (val===null?'（キャンセル）':' → '+val))
    pc++;return
  }

  // do（後判定ループの開始）
  if(t==='do'){
    loopStack.push({type:'do',pc})
    pc++;return
  }

  // while（後判定ループの終端 or 前判定ループの開始）
  if(/^while\s*\(/.test(t)){
    const cm=t.match(/^while\s*\((.+)\)$/)
    // loopStack の直近フレームが 'do' なら後判定ループの終端
    const topFrame=loopStack[loopStack.length-1]
    if(topFrame&&topFrame.type==='do'&&isDoEnd(lines,pc)){
      const cond=cm?evalExpr(cm[1]):false
      if(cond){pc=topFrame.pc+1}  // do の次行（本体先頭）に戻る
      else{loopStack.pop();pc++}
      return
    }
    // 前判定ループの開始
    let cond=cm?evalExpr(cm[1]):true
    if(cond){loopStack.push({type:'while',pc,cond:cm?cm[1]:''});pc++}
    else{
      let d=1,j=pc+1
      while(j<lines.length&&d>0){
        let lt=lines[j].trim()
        if(/^while\s*\(/.test(lt)&&!isDoEnd(lines,j))d++
        if(lt==='endwhile')d--
        j++
      }
      pc=j
    }
    return
  }
  if(t==='endwhile'){
    let f=loopStack[loopStack.length-1]
    if(f&&f.type==='while'){
      if(evalExpr(f.cond)){pc=f.pc+1}else{loopStack.pop();pc++}  // 条件成立時は本体先頭へ（while行に戻ると同じフレームが二重にpushされるため）
    } else {
      throw new Error(`行 ${pc+1}: 対応する while がない endwhile です（実行時）`)
    }
    return
  }

  // for
  if(/^for\s*\(/.test(t)){
    const ctrl=parseForCtrl(t)
    if(!ctrl)throw new Error(`行 ${pc+1}: for文の制御記述を解析できません: 「${t}」`)
    const topFrame=loopStack[loopStack.length-1]
    if(topFrame&&topFrame.type==='for'&&topFrame.pc===pc){
      // endfor から戻ってきた場合: 条件だけ再チェック（変数更新は endfor 側で済み）
      const end=evalExpr(topFrame.end),step=evalExpr(topFrame.step)
      const cond=step>=0?vars[topFrame.varName]<=end:vars[topFrame.varName]>=end
      if(cond){pc++;return}
      loopStack.pop()
      let d=1,j=pc+1
      while(j<lines.length&&d>0){const lt=lines[j].trim();if(/^for\s*\(/.test(lt))d++;if(lt==='endfor')d--;j++}
      pc=j;return
    }
    // 初回: 変数を初期化してフレームを積む
    vars[ctrl.varName]=Math.trunc(evalExpr(String(ctrl.start)))
    varTypes[ctrl.varName]=varTypes[ctrl.varName]||'整数型'
    const end=evalExpr(String(ctrl.end)),step=evalExpr(String(ctrl.step))
    const cond=step>=0?vars[ctrl.varName]<=end:vars[ctrl.varName]>=end
    if(cond){
      loopStack.push({type:'for',pc,varName:ctrl.varName,end:String(ctrl.end),step:String(ctrl.step)})
      pc++
    } else {
      let d=1,j=pc+1
      while(j<lines.length&&d>0){const lt=lines[j].trim();if(/^for\s*\(/.test(lt))d++;if(lt==='endfor')d--;j++}
      pc=j
    }
    return
  }
  if(t==='endfor'){
    const f=loopStack[loopStack.length-1]
    if(f&&f.type==='for'){
      const step=evalExpr(f.step)
      vars[f.varName]=Math.trunc(vars[f.varName]+step)
      pc=f.pc  // for 行に戻して条件再チェック
    } else {
      throw new Error(`行 ${pc+1}: 対応する for がない endfor です（実行時）`)
    }
    return
  }

  // if
  if(/^if\s*\(/.test(t)){
    let cm=t.match(/^if\s*\((.+)\)$/)
    let cond=cm?evalExpr(cm[1]):true
    ifStack.push({pc,taken:cond})
    if(cond){pc++;return}
    skipToElseOrEndif();return
  }
  if(/^elseif\s*\(/.test(t)){
    let f=ifStack[ifStack.length-1]
    if(f&&f.taken){skipToEndif();ifStack.pop();return}
    let cm=t.match(/^elseif\s*\((.+)\)$/)
    let cond=cm?evalExpr(cm[1]):true
    if(cond){f.taken=true;pc++;return}
    skipToElseOrEndif();return
  }
  if(t==='else'){
    let f=ifStack[ifStack.length-1]
    if(f&&f.taken){skipToEndif();ifStack.pop()}else{if(f)f.taken=true;pc++}
    return
  }
  if(t==='endif'){ifStack.pop();pc++;return}

  // break: 最内ループ（while/for）を抜ける
  if(t==='break'){
    // loopStack の最上位フレームに対応するループ末尾（endwhile/endfor）の次へ飛ぶ
    const f=loopStack.pop()
    if(!f)throw new Error(`行 ${pc+1}: break がループの外で使われています`)
    // f.pc から対応する endwhile/endfor を探す
    if(f.type==='do'){pc=doLoopMap(lines).pair.get(f.pc)+1;return}  // do ループは終端 while(条件) の次へ
    const endKw=f.type==='for'?'endfor':'endwhile'
    let d=1,j=f.pc+1
    while(j<lines.length&&d>0){
      const lt=lines[j].trim()
      const startKw=f.type==='for'?/^for\s*\(/:  /^while\s*\(/
      if(startKw.test(lt)&&!(f.type!=='for'&&isDoEnd(lines,j)))d++
      if(lt===endKw)d--
      j++
    }
    pc=j  // endwhile/endfor の次の行へ
    return
  }

  // ○ 関数定義: callStackが残っていれば関数から自動return、なければ本体をスキップ
  if(/^○/.test(t)){
    if(callStack.length>0){
      // 関数末尾（return なし）に到達 → 自動的に return undefined として処理
      const frame=callStack.pop()
      const globalSnapshot={}
      globalVars.forEach(gv=>{
        Object.keys(vars).forEach(k=>{
          if(k===gv||k.startsWith(gv+'[')||k.startsWith(gv+'.'))globalSnapshot[k]=vars[k]
        })
      })
      Object.keys(vars).forEach(k=>delete vars[k])
      Object.assign(vars,frame.savedVars)
      Object.assign(vars,globalSnapshot)
      Object.keys(varTypes).forEach(k=>delete varTypes[k])
      Object.assign(varTypes,frame.savedTypes)
      loopStack=frame.savedLoopStack||[]
      ifStack=frame.savedIfStack||[]
      pc=frame.returnPc
      return
    }
    // トップレベル実行中: 関数定義本体をスキップ
    let j=pc+1
    while(j<lines.length){
      const lt=lines[j].trim()
      if(/^○/.test(lt))break
      j++
    }
    pc=j;return
  }



  // Xの末尾に V を追加する
  const appendM=t.match(/^(\w+)の末尾に\s*(.+?)\s*を追加する$/)
  if(appendM){
    const name=appendM[1],val=evalExpr(appendM[2])
    // 現在の要素数を取得してarrayBaseに応じた次のインデックスに追加
    let cnt=0
    while(vars[name+'['+(arrayBase+cnt)+']']!==undefined)cnt++
    vars[name+'['+(arrayBase+cnt)+']']=val
    pc++;return
  }

  // Xから N番目の要素を削除する（必要に応じて）
  const delM=t.match(/^(\w+)から\s*(.+?)\s*を削除する$/)
  if(delM){
    pc++;return  // 簡易実装: スキップ
  }

  // 手続き呼び出し（戻り値なし単独文）: funcName(args)
  const stmtCall=matchFuncCall(t)
  if(stmtCall){
    const [fname,argStr]=stmtCall
    if(functions[fname]){
      pushCallFrame(fname,argStr,null,pc+1)
      return
    }
  }

  // ここに来る文は静的チェックで弾かれているはずだが念のため
  throw new Error(`行 ${pc+1}: 実行時に認識できない文です: 「${t}」`)
}

function skipToElseOrEndif(){
  let d=1,j=pc+1
  while(j<lines.length&&d>0){
    let lt=lines[j].trim()
    if(/^if\s*\(/.test(lt))d++
    if(lt==='endif')d--
    if(d===1&&(/^elseif\s*\(/.test(lt)||lt==='else'))break
    j++
  }
  pc=j
}
function skipToEndif(){
  let d=1,j=pc+1
  while(j<lines.length&&d>0){let lt=lines[j].trim();if(/^if\s*\(/.test(lt))d++;if(lt==='endif')d--;j++}
  pc=j
}

// ===========================================================
//  関数定義スキャン・呼び出し
// ===========================================================

function scanFunctions(){
  functions={}
  // 日本語を含む関数名にマッチする文字クラス
  const FNAME=/[\w\u3040-\u9FFF\uF900-\uFAFF\u30A0-\u30FF]+/
  for(let i=0;i<lines.length;i++){
    const t=lines[i].trim()
    let fname,paramStr,retType
    // 形式1: ○戻り型: 関数名(引数リスト)  ← コロンは半角・全角両対応
    const m1=t.match(/^○(.+?)[：:]\s*([\w\u3040-\u9FFF\uF900-\uFAFF\u30A0-\u30FF]+)\((.*)\)$/)
    // 形式2: ○関数名(引数リスト)  ← 戻り型なし
    const m2=!m1&&t.match(/^○([\w\u3040-\u9FFF\uF900-\uFAFF\u30A0-\u30FF]+)\((.*)\)$/)
    if(m1){
      retType=m1[1].trim(); fname=m1[2].trim(); paramStr=m1[3].trim()
    } else if(m2){
      retType='void'; fname=m2[1].trim(); paramStr=m2[2].trim()
    } else { continue }
    const params=[]
    if(paramStr){
      splitArgs(paramStr).forEach(p=>{
        // 引数の型と変数名: 「型名: 変数名」または「型名：変数名」（全角コロン対応）
        const pm=p.trim().match(/^(.+?)[：:]\s*([\w\u3040-\u9FFF\uF900-\uFAFF\u30A0-\u30FF]+)$/)
        if(pm)params.push({type:pm[1].trim(),name:pm[2].trim()})
      })
    }
    functions[fname]={startLine:i,params,retType}
  }
}

// pushCallFrame: 関数をスタックに積み pc を関数先頭へ移動
// lhs: 戻り値を代入する左辺文字列（"score" や "arr[1]" など）、なければ null
function pushCallFrame(fname, argStr, lhs, returnPc){
  const def=functions[fname]
  if(!def)throw new Error(`未定義の関数です: 「${fname}」`)
  const argVals=splitArgs(argStr).map(a=>evalExpr(a.trim()))
  // 大域変数はsavedVarsに含めない（関数内外で共有するため）
  const savedVars={}
  Object.keys(vars).forEach(k=>{
    // 大域変数のキー（変数名またはarr[i]等）を除外
    const baseName=k.match(/^(\w+)/)?.[1]
    if(!globalVars.has(baseName)) savedVars[k]=vars[k]
  })
  const savedTypes=Object.assign({},varTypes)
  // 新スコープ: 大域変数の値を退避してからクリア
  const globalSnapshot={}
  const globalTypeSnapshot={}
  Object.keys(vars).forEach(k=>{
    const base=k.match(/^(\w+)/)?.[1]
    if(globalVars.has(base)){
      globalSnapshot[k]=vars[k]
    }
  })
  Object.keys(varTypes).forEach(k=>{
    const base=k.match(/^(\w+)/)?.[1]
    if(globalVars.has(base)) globalTypeSnapshot[k]=varTypes[k]
  })
  Object.keys(vars).forEach(k=>delete vars[k])
  Object.keys(varTypes).forEach(k=>delete varTypes[k])
  // 大域変数を新スコープに復元（関数内から参照可能にする）
  Object.assign(vars, globalSnapshot)
  Object.assign(varTypes, globalTypeSnapshot)
  // 仮引数をセット
  def.params.forEach((p,idx)=>{
    varTypes[p.name]=p.type.replace('の配列','').trim()
    if(p.type.includes('配列')){
      const av=argVals[idx]
      if(av&&typeof av==='object'&&av.__arr){
        // 配列リテラル { v1, v2, ... } が直接渡された場合
        av.__arr.forEach((v,i)=>{ vars[`${p.name}[${i+arrayBase}]`]=v })
      } else {
        const argName=splitArgs(argStr)[idx].trim()
        Object.keys(savedVars).filter(k=>k.startsWith(argName+'[')).forEach(k=>{
          vars[p.name+k.slice(argName.length)]=savedVars[k]
        })
      }
    } else {
      vars[p.name]=argVals[idx]
    }
  })
  callStack.push({returnPc, lhs, savedVars, savedTypes, retType:def.retType, fname,
    savedLoopStack:[...loopStack], savedIfStack:[...ifStack]})
  loopStack=[]; ifStack=[]  // 関数内スコープ用にリセット
  pc=def.startLine+1  // ○行の次（最初の本体行）へ
}

// callFunction: 「続行」や内部一括実行用（ステップ実行では使わない）
// callFunction: evalExpr から呼ばれる同期実行版（再帰対応）
// pc を変えずに関数本体を独自ループで実行して戻り値を返す
function callFunction(fname, argStr){
  const def=functions[fname]
  if(!def)throw new Error(`未定義の関数です: 「${fname}」`)
  const argVals=splitArgs(argStr).map(a=>evalExpr(a.trim()))
  // 現在のインタープリタ状態を完全退避
  const save={
    vars:Object.assign({},vars),
    varTypes:Object.assign({},varTypes),
    pc, loopStack:[...loopStack], ifStack:[...ifStack],
    declaredVars:new Set(declaredVars),
    pendingReturn, finished, running
  }
  // 関数スコープをセット
  Object.keys(vars).forEach(k=>delete vars[k])
  Object.keys(varTypes).forEach(k=>delete varTypes[k])
  loopStack=[]; ifStack=[]; declaredVars=new Set()
  pendingReturn=undefined; finished=false; running=true
  def.params.forEach((p,idx)=>{
    varTypes[p.name]=p.type.replace('の配列','').trim()
    if(p.type.includes('配列')){
      const av=argVals[idx]
      if(av&&typeof av==='object'&&av.__arr){
        // 配列リテラル { v1, v2, ... } が直接渡された場合
        av.__arr.forEach((v,i)=>{ vars[`${p.name}[${i+arrayBase}]`]=v })
      } else {
        const argName=splitArgs(argStr)[idx].trim()
        Object.keys(save.vars).filter(k=>k.startsWith(argName+'[')).forEach(k=>{
          vars[p.name+k.slice(argName.length)]=save.vars[k]
        })
      }
    } else {
      vars[p.name]=argVals[idx]
    }
  })
  // 関数本体を実行
  pc=def.startLine+1
  let guard=0
  while(!finished&&pendingReturn===undefined&&pc<lines.length&&guard++<200000){
    const lt=lines[pc].trim()
    if(/^○/.test(lt))break  // 別関数定義に入ったら終了
    executeSyncStep()       // evalExpr再入に対応した同期ステップ
  }
  // 戻り値を収集
  let retVal=pendingReturn
  if(retVal===undefined){
    // return なしで終了した場合
    retVal=0
  }
  // 関数の戻り値型が整数型なら小数を切り捨て（÷ 演算子は実数除算のため）
  if(def.retType==='整数型'&&typeof retVal==='number')retVal=Math.trunc(retVal)
  // 状態を復元
  Object.keys(vars).forEach(k=>delete vars[k])
  Object.assign(vars,save.vars)
  Object.keys(varTypes).forEach(k=>delete varTypes[k])
  Object.assign(varTypes,save.varTypes)
  pc=save.pc; loopStack=save.loopStack; ifStack=save.ifStack
  declaredVars=save.declaredVars; pendingReturn=save.pendingReturn
  finished=save.finished; running=save.running
  return retVal
}

// executeSyncStep: callFunction 内専用（return で pendingReturn をセットして終了）
function executeSyncStep(){
  // 宣言・空行・コメントをスキップ
  while(pc<lines.length){
    const t=lines[pc].trim()
    if(!t){pc++;continue}
    if(t.startsWith('*')||t.startsWith('*/')){pc++;continue}
    if(t.startsWith('/*')&&!t.includes('*/')){pc++;continue}
    if(isComment(t)){pc++;continue}
    if(isDecl(t)){
      // 大域変数の宣言: 「大域変数: 型宣言」形式
      // 例: 大域変数: 構造型の配列: list（整数型:key, 整数型:next）
      //     大域変数: 整数型: top
      if(/^大域変数/.test(t)||/^大域[：:]/.test(t)){
        // 「大域変数:」「大域:」を取り除いて内側の型宣言を直接処理
        const innerDecl=t.replace(/^大域(?:変数)?\s*[：:]\s*/,'').trim()
        // 変数名を globalVars に登録してから通常の型宣言として処理
        // ① 変数名抽出
        const gm=innerDecl.match(/(?:の配列\s*)?[：:]\s*([^（({←\s,]+)/)
        if(gm){
          const vnames=innerDecl
            .replace(/^[整実文論].*?[：:]/,'')
            .replace(/^文字列型\s*(?:の配列\s*)?[：:]/,'')
            .replace(/^構造型\s*(?:の配列\s*)?[：:]/,'')
            .replace(/[（({].*[）)}]/,'')
            .split(',')
          vnames.forEach(v=>{
            const vt=v.trim().replace(/\s*\/\*.*$|\s*\/\/.*$/,'').replace(/\s*←.*$/,'').trim()
            if(/^\w+$/.test(vt)) globalVars.add(vt)
          })
        }
        // ② 構造型の場合: メンバー定義を登録
        if(/^構造型/.test(innerDecl)){
          const isArrStruct=/^構造型の配列/.test(innerDecl)
          const memberM=innerDecl.match(/[（({](.+)[）)}]/)
          const members=memberM?memberM[1].split(',').map(s=>{
            const m=s.trim().match(/^(.+?)[：:](\w+)$/)
            return m?{type:m[1].trim(),name:m[2].trim()}:null
          }).filter(Boolean):[]
          const varPart=innerDecl.replace(/^構造型(?:の配列)?\s*[：:]/,'').replace(/[（({].+[）)}]/,'').trim()
          varPart.split(',').forEach(v=>{
            v=v.trim(); if(!v)return
            declaredVars.add(v); varTypes[v]='構造型'
            varTypes[v+'.__members']=members
            if(!isArrStruct){
              members.forEach(m=>{
                vars[v+'.'+m.name]=/文字/.test(m.type)?'':0
              })
            }
          })
        } else {
          // ③ 通常型（整数型・実数型・文字列型等）の処理
          const typeMatch=innerDecl.match(/^(文字列型|[整実文論][数字]?型)(?:の配列)?\s*[：:]/)
          const declType=typeMatch?typeMatch[1]:'整数型'
          const isArrDecl=/の配列/.test(innerDecl)
          // インラインコメントを除去してから変数名・初期値を解析
          const innerDeclNoComment=innerDecl.replace(/\s*\/\*.*?\*\/|\s*\/\/.*$/g,'').trim()
          let body=innerDeclNoComment.replace(/^[整実文論数字型の配列\s]+[：:]/,'').trim()
          const initM=body.match(/^(\w+)\s*←\s*(.+)$/)
          if(initM){
            const vname=initM[1].trim(), initRaw=initM[2].trim()
            varTypes[vname]=declType; declaredVars.add(vname)
            if(/^\{.+\}$/.test(initRaw)){
              // 配列初期化 {v1, v2, ...}
              const elems=initRaw.slice(1,-1).split(',').map(s=>evalExpr(s.trim()))
              Object.keys(vars).filter(k=>k.startsWith(vname+'[')).forEach(k=>delete vars[k])
              const isInt=declType==='整数型'
              elems.forEach((v,i)=>{ vars[vname+'['+(i+arrayBase)+']']=isInt&&typeof v==='number'?Math.trunc(v):v })
            } else {
              let val=evalExpr(initRaw)
              if(declType==='整数型'&&typeof val==='number')val=Math.trunc(val)
              vars[vname]=val
            }
          } else {
            body.split(',').forEach(d=>{
              const v=d.trim()
              if(v&&/^\w+$/.test(v)){
                declaredVars.add(v); varTypes[v]=declType
                if(!isArrDecl) vars[v]=0
              }
            })
          }
        }
        pc++;return
      }
      // 構造型の宣言
      if(/^構造型/.test(t)){
        const isArrStruct=/^構造型の配列/.test(t)
        // フィールド定義: （型:名前,...）または {型:名前,...} の両形式に対応
        const memberM=t.match(/[（({](.+)[）)}]/)
        const members=memberM?memberM[1].split(',').map(s=>{
          const m=s.trim().match(/^(.+?)[：:](\w+)$/)
          return m?{type:m[1].trim(),name:m[2].trim()}:null
        }).filter(Boolean):[]
        const varPart=t.replace(/^構造型(?:の配列)?\s*:/,'').replace(/[（(].+[）)]/,'').trim()
        varPart.split(',').forEach(v=>{
          v=v.trim(); if(!v)return
          declaredVars.add(v); varTypes[v]='構造型'
          varTypes[v+'.__members']=members
          if(!isArrStruct){
            members.forEach(m=>{
              const key=v+'.'+m.name
              vars[key]=/文字/.test(m.type)?'':0
            })
          }
        })
        pc++;return
      }
      const typeMatch=t.match(/^(文字列型|[整実文論][数字]?型)(?:の配列)?\s*:/)
      const declType=typeMatch?typeMatch[1]:'整数型'
      let body=t.replace(/^[整実文論数字型の配列\s]+:/,'').trim()
      // 宣言+初期値: 「varName ← initVal」形式（変数が1つの場合）
      const initM=body.match(/^(\w+)\s*←\s*(.+)$/)
      if(initM){
        const vname=initM[1].trim(), initRaw=initM[2].trim()
        varTypes[vname]=declType; declaredVars.add(vname)
        if(/^\{.+\}$/.test(initRaw)){
          const elems=initRaw.slice(1,-1).split(',').map(s=>evalExpr(s.trim()))
          Object.keys(vars).filter(k=>k.startsWith(vname+'[')).forEach(k=>delete vars[k])
          const isInt=declType==='整数型'
          elems.forEach((v,i)=>{ vars[vname+'['+(i+arrayBase)+']']=isInt&&typeof v==='number'?Math.trunc(v):v })
        } else {
          let val=evalExpr(initRaw)
          if(declType==='整数型'&&typeof val==='number')val=Math.trunc(val)
          vars[vname]=val
        }
      } else {
        // カンマ区切りの複数変数宣言（初期値なし）
        const isArrDecl2=/の配列/.test(t)
        body.split(',').forEach(d=>{
          const v=d.trim()
          if(v&&/^\w+$/.test(v)){
            declaredVars.add(v); varTypes[v]=declType
            if(!isArrDecl2) vars[v]=0  // 配列型はスカラー初期値を設定しない
          }
        })
      }
      pc++;continue
    }
    break
  }
  if(pc>=lines.length){finished=true;return}
  const t=lines[pc].trim()
  if(/^○/.test(t)){finished=true;return}

  // 代入（関数呼び出しも evalExpr で解決→再帰対応）
  const asgn=t.match(/^(.+?)\s*←\s*(.+)$/)
  if(asgn){
    let lhs=asgn[1].trim(),rhsRaw=asgn[2].trim()
    // 構造体メンバー代入: b[i].name ← val / a.name ← val
    const smA=lhs.match(/^(\w+)(?:\[(.+)\])?\.([^\s]+)$/)
    if(smA){
      const sname=smA[1],sidxE=smA[2],field=smA[3]
      let rhs=rhsRaw==='未定義の値'?undefined:evalExpr(rhsRaw)
      if(sidxE!==undefined){
        const idx2=Math.round(evalExpr(sidxE.trim()))
        const memberDef=varTypes[sname+'.__members']||[]
        if(memberDef.length>0){
          memberDef.forEach(m=>{
            const k=sname+'['+idx2+'].'+m.name
            if(vars[k]===undefined)vars[k]=/文字/.test(m.type)?'':0
          })
        }
        const key=sname+'['+idx2+'].'+field
        if(rhs===undefined){delete vars[key]}else{vars[key]=rhs}
      }else{
        const key=sname+'.'+field
        if(rhs===undefined){delete vars[key]}else{vars[key]=rhs}
      }
      pc++;return
    }
    const am=lhs.match(/^(\w+)\[(.+)\]$/)
    if(am){
      let name=am[1],aidx=Math.round(evalExpr(am[2]))
      let rhs=evalExpr(rhsRaw)
      const key=name+'['+aidx+']'
      if(rhs===undefined){delete vars[key]}
      else{if(varTypes[name]==='整数型'&&typeof rhs==='number')rhs=Math.trunc(rhs);vars[key]=rhs}
    } else if(/^\{.+\}$/.test(rhsRaw)){
      const elems=rhsRaw.slice(1,-1).split(',').map(s=>evalExpr(s.trim()))
      Object.keys(vars).filter(k=>k.startsWith(lhs+'[')).forEach(k=>delete vars[k])
      const isIntArr2=varTypes[lhs]==='整数型'
      elems.forEach((v,i)=>{ vars[lhs+'['+(i+arrayBase)+']']=isIntArr2&&typeof v==='number'?Math.trunc(v):v })
      varTypes[lhs]=varTypes[lhs]||'整数型'
    } else {
      let rhs=evalExpr(rhsRaw)
      if(retVal_isArr(rhs,lhs)){
        Object.keys(vars).filter(k=>k.startsWith(lhs+'[')).forEach(k=>delete vars[k])
        rhs.__arr.forEach((v,i)=>{ vars[lhs+'['+(i+arrayBase)+']']=v })
      } else {
        if(varTypes[lhs]==='整数型'&&typeof rhs==='number')rhs=Math.trunc(rhs)
        vars[lhs]=rhs
      }
    }
    pc++;return
  }
  // 表示する（書式拡張: f文字列・sep/end・桁揃え対応）
  const pm=t.match(/^表示する\((.+)\)$/)
  if(pm){const r=evalPrint(pm[1]);addOutput(r.text,false,false,!r.newline);pc++;return}
  const inputM2=t.match(/^入力する\((.*)\)$/)
  if(inputM2){
    const ps=evalExpr(inputM2[1].trim())
    const val=window.prompt(String(ps===undefined?'':ps))
    addOutput(String(ps===undefined?'':ps)+(val===null?'（キャンセル）':' → '+val))
    pc++;return
  }
  // do（後判定ループの開始）
  if(t==='do'){loopStack.push({type:'do',pc});pc++;return}
  // while（後判定ループの終端 or 前判定ループの開始）
  if(/^while\s*\(/.test(t)){
    const cm=t.match(/^while\s*\((.+)\)$/)
    const topFrame=loopStack[loopStack.length-1]
    if(topFrame&&topFrame.type==='do'&&isDoEnd(lines,pc)){
      const cond=cm?evalExpr(cm[1]):false
      if(cond){pc=topFrame.pc+1}else{loopStack.pop();pc++}
      return
    }
    const cond=cm?evalExpr(cm[1]):true
    if(cond){loopStack.push({type:'while',pc,cond:cm?cm[1]:''});pc++}
    else{let d=1,j=pc+1;while(j<lines.length&&d>0){const lt=lines[j].trim();if(/^while\s*\(/.test(lt)&&!isDoEnd(lines,j))d++;if(lt==='endwhile')d--;j++};pc=j}
    return
  }
  if(t==='endwhile'){
    const f=loopStack[loopStack.length-1]
    if(f&&f.type==='while'){if(evalExpr(f.cond)){pc=f.pc+1}else{loopStack.pop();pc++}}  /* 条件成立時は本体先頭へ */
    else pc++
    return
  }
  if(/^for\s*\(/.test(t)){
    const ctrl=parseForCtrl(t)
    if(!ctrl)throw new Error(`for文の制御記述を解析できません: 「${t}」`)
    const topFrame=loopStack[loopStack.length-1]
    if(topFrame&&topFrame.type==='for'&&topFrame.pc===pc){
      const end=evalExpr(topFrame.end),step=evalExpr(topFrame.step)
      const cond=step>=0?vars[topFrame.varName]<=end:vars[topFrame.varName]>=end
      if(cond){pc++;return}
      loopStack.pop()
      let d=1,j=pc+1;while(j<lines.length&&d>0){const lt=lines[j].trim();if(/^for\s*\(/.test(lt))d++;if(lt==='endfor')d--;j++};pc=j;return
    }
    vars[ctrl.varName]=Math.trunc(evalExpr(String(ctrl.start)))
    varTypes[ctrl.varName]=varTypes[ctrl.varName]||'整数型'
    const end=evalExpr(String(ctrl.end)),step=evalExpr(String(ctrl.step))
    const cond=step>=0?vars[ctrl.varName]<=end:vars[ctrl.varName]>=end
    if(cond){loopStack.push({type:'for',pc,varName:ctrl.varName,end:String(ctrl.end),step:String(ctrl.step)});pc++}
    else{let d=1,j=pc+1;while(j<lines.length&&d>0){const lt=lines[j].trim();if(/^for\s*\(/.test(lt))d++;if(lt==='endfor')d--;j++};pc=j}
    return
  }
  if(t==='endfor'){
    const f=loopStack[loopStack.length-1]
    if(f&&f.type==='for'){
      const step=evalExpr(f.step); vars[f.varName]=Math.trunc(vars[f.varName]+step); pc=f.pc
    } else pc++
    return
  }
  // if / elseif / else / endif
  if(/^if\s*\(/.test(t)){
    const cm=t.match(/^if\s*\((.+)\)$/),cond=cm?evalExpr(cm[1]):true
    ifStack.push({pc,taken:cond})
    if(cond){pc++;return}
    let d=1,j=pc+1
    while(j<lines.length&&d>0){const lt=lines[j].trim();if(/^if\s*\(/.test(lt))d++;if(lt==='endif')d--;if(d===1&&(/^elseif\s*\(/.test(lt)||lt==='else'))break;j++}
    pc=j;return
  }
  if(/^elseif\s*\(/.test(t)){
    const f=ifStack[ifStack.length-1]
    if(f&&f.taken){let d=1,j=pc+1;while(j<lines.length&&d>0){const lt=lines[j].trim();if(/^if\s*\(/.test(lt))d++;if(lt==='endif')d--;j++};ifStack.pop();pc=j;return}
    const cm=t.match(/^elseif\s*\((.+)\)$/),cond=cm?evalExpr(cm[1]):true
    if(cond){f.taken=true;pc++;return}
    let d=1,j=pc+1
    while(j<lines.length&&d>0){const lt=lines[j].trim();if(/^if\s*\(/.test(lt))d++;if(lt==='endif')d--;if(d===1&&(/^elseif\s*\(/.test(lt)||lt==='else'))break;j++}
    pc=j;return
  }
  if(t==='else'){
    const f=ifStack[ifStack.length-1]
    if(f&&f.taken){let d=1,j=pc+1;while(j<lines.length&&d>0){const lt=lines[j].trim();if(/^if\s*\(/.test(lt))d++;if(lt==='endif')d--;j++};ifStack.pop();pc=j}
    else{if(f)f.taken=true;pc++}
    return
  }
  if(t==='endif'){ifStack.pop();pc++;return}
  // break: 最内ループを抜ける
  if(t==='break'){
    const f=loopStack.pop()
    if(!f)throw new Error('break がループの外で使われています')
    if(f.type==='do'){pc=doLoopMap(lines).pair.get(f.pc)+1;return}  // do ループは終端 while(条件) の次へ
    const endKw=f.type==='for'?'endfor':'endwhile'
    let d=1,j=f.pc+1
    while(j<lines.length&&d>0){
      const lt=lines[j].trim()
      const startKw=f.type==='for'?/^for\s*\(/:  /^while\s*\(/
      if(startKw.test(lt)&&!(f.type!=='for'&&isDoEnd(lines,j)))d++
      if(lt===endKw)d--
      j++
    }
    pc=j;return
  }

  // 末尾追加
  const appendM=t.match(/^(\w+)の末尾に\s*(.+?)\s*を追加する$/)
  if(appendM){
    const name=appendM[1],val=evalExpr(appendM[2])
    let cnt=0
    while(vars[name+'['+(arrayBase+cnt)+']']!==undefined)cnt++
    vars[name+'['+(arrayBase+cnt)+']']=val;pc++;return
  }
  // return（return val / return ← val の両形式対応）
  if(/^return\b/.test(t)){
    const retM=t.match(/^return\s*(?:←\s*)?(.+)$/)
    if(retM){
      const retName=retM[1].trim()
      const arrKeys=Object.keys(vars).filter(k=>k.startsWith(retName+'[')).sort((a,b)=>
        parseInt(a.match(/\[(\d+)\]/)[1])-parseInt(b.match(/\[(\d+)\]/)[1]))
      if(arrKeys.length>0)pendingReturn={__arr:arrKeys.map(k=>vars[k])}
      else pendingReturn=evalExpr(retName)
    } else pendingReturn=undefined
    loopStack=[];ifStack=[]  // ループ途中のreturnに対応
    return
  }
  pc++
}

function retVal_isArr(rhs,lhs){return rhs&&typeof rhs==='object'&&rhs.__arr}

// 式全体が「関数名(...)」形式かチェック。括弧が対応している場合のみ [fname, argStr] を返す
function matchFuncCall(expr){
  expr=expr.trim()
  // 末尾が ) でなければ関数呼び出しではない
  if(!expr.endsWith(')'))return null
  // 関数名: ASCII英数字・アンダースコア・日本語文字（平仮名・片仮名・漢字）
  const m=expr.match(/^([\w　-鿿豈-﫿゠-ヿ぀-ゟ]+)\(/)
  if(!m)return null
  const fname=m[1]
  // fname( から始まる対応する閉じ括弧が末尾かを確認
  let depth=0
  for(let i=fname.length;i<expr.length;i++){
    if(expr[i]==='(')depth++
    else if(expr[i]===')'){
      depth--
      if(depth===0){
        // ここで閉じた。末尾なら関数呼び出し、そうでなければ違う
        if(i===expr.length-1)return [fname,expr.slice(fname.length+1,-1)]
        else return null  // 途中で閉じた → 関数呼び出しではない
      }
    }
  }
  return null
}

// カンマ区切り引数を括弧ネストを考慮して分割
// ( ) だけでなく { } [ ] も深さカウントし、配列リテラル引数を正しく扱う
function splitArgs(s){
  const args=[]
  let depth=0,cur=''
  for(const c of s){
    if(c==='('||c==='{'||c==='[')depth++
    else if(c===')'||c==='}'||c===']')depth--
    if(c===','&&depth===0){args.push(cur);cur=''}
    else cur+=c
  }
  if(cur.trim())args.push(cur)
  return args
}
