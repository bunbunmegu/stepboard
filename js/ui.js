// StepBoard v2.1 - UI
// 描画・コードビュー・トレースタブ・ステップ実行制御

function finish(){
  finished=true;running=false
  setStatus('done','実行完了')
  renderCode(lines)  // ハイライトをクリア
  renderOutput(output)
  addOutput('— 正常終了 —',false,true)
}

// ===========================================================
//  stepNext / continueRun
// ===========================================================
function fatalError(msg){
  // 実行時エラーに行番号とコード内容を付加
  const lineNo=pc+1
  const lineContent=(pc>=0&&pc<lines.length)?lines[pc].trim().slice(0,40):''
  const lineInfo=lineContent?` （行 ${lineNo}: 「${lineContent}」）`:` （行 ${lineNo}）`
  addOutput(msg+lineInfo,true)
  setStatus('error','実行時エラー')
  finished=true
  const _bs=document.getElementById('btn-step');if(_bs)_bs.disabled=true
  const _bc=document.getElementById('btn-cont');if(_bc)_bc.disabled=true
  // 現在行を赤くする
  const cur=document.getElementById('cl'+pc)
  if(cur)cur.classList.add('err-line')
}

function stepNext(){
  if(finished||!running)return
  const delay=getStepDelay()
  if(delay>0){
    setTimeout(()=>{ _doStep() },delay)
  } else {
    _doStep()
  }
}

function _doStep(){
  if(finished||!running)return
  let prev=JSON.stringify(vars)
  try{
    executeStep()
    const prevObj=JSON.parse(prev)
    renderVars(vars,prevObj)
    renderVisual(vars,prevObj)
    renderOutput(output)
    renderCode(lines)
  }catch(e){fatalError('実行時エラー: '+e.message)}
}

function continueRun(){
  if(finished||!running)return
  const delay=getStepDelay()
  let max=50000
  if(delay>0){
    // 待ち時間あり: 1ステップごとにUI更新してsetTimeoutで次ステップ
    function tickSlow(){
      if(finished||max--<=0){
        renderOutput(output)
        if(max<=0){addOutput('実行時エラー: 無限ループを検出しました（50,000ステップ超）（行 '+(pc+1)+' 付近）',true);setStatus('error','タイムアウト');finished=true}
        return
      }
      // ブレークポイント判定: 実行前にチェック（最初の1回はスキップ）
      if(max<49999&&!finished&&breakpoints.has(pc)){
        renderCode(lines);renderOutput(output)
        setStatus('paused','ブレークポイントで停止 — 行'+(pc+1));return
      }
      let prev=JSON.stringify(vars)
      try{executeStep()}catch(e){fatalError('実行時エラー: '+e.message);renderOutput(output);return}
      // executeStep後チェック: 空行スキップでpcが進んだ先にBPがある場合
      if(!finished&&breakpoints.has(pc)){
        const prevObj2a=JSON.parse(prev)
        renderVars(vars,prevObj2a);renderVisual(vars,prevObj2a)
        renderCode(lines);renderOutput(output)
        setStatus('paused','ブレークポイントで停止 — 行'+(pc+1));return
      }
      const prevObj2=JSON.parse(prev)
      renderVars(vars,prevObj2)
      renderVisual(vars,prevObj2)
      renderOutput(output)
      renderCode(lines)
      setTimeout(tickSlow,delay)
    }
    tickSlow()
  } else {
    // 待ち時間なし: 同期ループで一気に実行し最後にUI一括更新
    let prev=JSON.stringify(vars)
    while(!finished&&max-->0){
      // ブレークポイント判定: 実行前にチェック（ただし最初の1回はスキップ）
      if(max<49999&&!finished&&breakpoints.has(pc)){
        renderVars(vars,JSON.parse(prev))
        renderCode(lines);renderOutput(output)
        setStatus('paused','ブレークポイントで停止 — 行'+(pc+1));return
      }
      const prevSnap=prev
      try{executeStep()}catch(e){fatalError('実行時エラー: '+e.message);break}
      // executeStep後チェック: 空行スキップ・関数return後にBPがある場合
      if(!finished&&breakpoints.has(pc)){
        renderVars(vars,JSON.parse(prevSnap))
        renderCode(lines);renderOutput(output)
        setStatus('paused','ブレークポイントで停止 — 行'+(pc+1));return
      }
      prev=JSON.stringify(vars)
    }
    if(max<=0){addOutput('実行時エラー: 無限ループを検出しました（50,000ステップ超）（行 '+(pc+1)+' 付近）',true);setStatus('error','タイムアウト');finished=true}
    renderVars(vars,JSON.parse(prev))
    renderVisual(vars,JSON.parse(prev))
    renderOutput(output)
    renderCode(lines)
  }
}

// noNewline=true のとき次の出力と同じ行に連結する（end="" 対応）
function addOutput(text,isErr,isInfo,noNewline){
  // 直前エントリが noNewline なら連結
  if(output.length>0&&output[output.length-1].noNewline){
    const prev=output[output.length-1]
    prev.text+=text
    prev.noNewline=!!noNewline
    renderOutput(output)
    return
  }
  output.push({text,isErr:!!isErr,isInfo:!!isInfo,noNewline:!!noNewline})
  renderOutput(output)
}

// ===========================================================
//  レンダリング
// ===========================================================
function renderOutput(out){
  const el=document.getElementById('output')
  if(!out.length){el.innerHTML='<span style="color:var(--text-muted);font-size:12px">出力なし</span>';return}
  el.innerHTML=out.map(o=>{
    let cls=o.isErr?'out-err':o.isInfo?'out-info':'out-normal'
    return `<div class="${cls}">${esc(String(o.text))}</div>`
  }).join('')
  el.scrollTop=el.scrollHeight
}

// コードビュー（ドラッグ可能フローティングパネル）
function openCodeWin(){
  let ov=document.getElementById('code-overlay')
  if(!ov){
    ov=document.createElement('div')
    ov.id='code-overlay'
    ov.style.position='fixed'
    ov.style.top='60px'
    ov.style.left='50%'
    ov.style.width='480px'
    ov.style.height='500px'
    ov.style.background='var(--surface-1)'
    ov.style.border='1px solid var(--border-strong)'
    ov.style.borderRadius='8px'
    ov.style.boxShadow='0 8px 32px rgba(0,0,0,.25)'
    ov.style.display='flex'
    ov.style.flexDirection='column'
    ov.style.zIndex='200'
    ov.style.minWidth='300px'
    ov.style.minHeight='200px'
    ov.innerHTML=`
      <div id="cv-titlebar" style="padding:7px 10px;background:var(--surface-2);border-bottom:1px solid var(--border);border-radius:8px 8px 0 0;display:flex;align-items:center;gap:8px;flex-shrink:0;cursor:move;user-select:none;font-size:12px">
        <span style="font-weight:600;color:var(--text-primary)">📋 コードビュー</span>
        <span id="cv-status" style="color:#2980b9;font-size:11px"></span>
        <div style="margin-left:auto;display:flex;gap:5px">
          <button id="cv-btn-start" onclick="startDebug()" style="padding:3px 10px;font-size:12px;border:0.5px solid var(--border-strong);border-radius:5px;background:#2980b9;color:#fff;cursor:pointer">▶ 実行開始</button>
          <button id="cv-btn-step" onclick="stepNext()" style="padding:3px 10px;font-size:12px;border:0.5px solid var(--border-strong);border-radius:5px;background:var(--surface-1);color:var(--text-primary);cursor:pointer">→ ステップ</button>
          <button id="cv-btn-cont" onclick="continueRun()" style="padding:3px 10px;font-size:12px;border:0.5px solid var(--border-strong);border-radius:5px;background:var(--surface-1);color:var(--text-primary);cursor:pointer">▶▶ 続行</button>
          <button onclick="resetDebug()" style="padding:3px 10px;font-size:12px;border:0.5px solid var(--border-strong);border-radius:5px;background:var(--surface-1);color:var(--text-primary);cursor:pointer">↺ リセット</button>
          <button onclick="document.getElementById('code-overlay').style.display='none'" style="padding:3px 8px;font-size:12px;border:0.5px solid var(--border-strong);border-radius:5px;background:var(--surface-1);color:var(--text-muted);cursor:pointer">✕</button>
        </div>
      </div>
      <div id="cv-hint" style="font-size:11px;color:var(--text-muted);padding:2px 10px;background:var(--surface-2);border-bottom:1px solid var(--border);flex-shrink:0">行クリック = ブレークポイント &nbsp;|&nbsp; タイトルバーをドラッグで移動</div>
      <div id="cv-scroll" style="flex:1;overflow:auto;min-height:0">
        <table id="cv-table" style="border-collapse:collapse;width:100%;min-width:max-content;font-family:var(--font-mono);font-size:13px;line-height:1.7"></table>
      </div>
      <div id="cv-resize-handle" style="position:absolute;right:0;bottom:0;width:14px;height:14px;cursor:se-resize;opacity:0.4">◢</div>`
    document.body.appendChild(ov)

    // タイトルバーのドラッグ移動
    const tb=ov.querySelector('#cv-titlebar')
    let dx=0,dy=0,ox=0,oy=0,dragging=false
    tb.addEventListener('mousedown',function(e){
      if(e.target.tagName==='BUTTON')return
      dragging=true
      const r=ov.getBoundingClientRect()
      ox=e.clientX-r.left; oy=e.clientY-r.top
      document.body.style.userSelect='none'
      e.preventDefault()
    })
    document.addEventListener('mousemove',function(e){
      if(!dragging)return
      ov.style.left=Math.max(0,Math.min(window.innerWidth-100,e.clientX-ox))+'px'
      ov.style.top=Math.max(0,Math.min(window.innerHeight-40,e.clientY-oy))+'px'
    })
    document.addEventListener('mouseup',function(){
      dragging=false; document.body.style.userSelect=''
    })

    // 右下のリサイズハンドル
    const rh=ov.querySelector('#cv-resize-handle')
    let rDrag=false,rX=0,rY=0,rW=0,rH=0
    rh.addEventListener('mousedown',function(e){
      rDrag=true; rX=e.clientX; rY=e.clientY
      rW=ov.offsetWidth; rH=ov.offsetHeight
      document.body.style.userSelect='none'
      e.preventDefault()
    })
    document.addEventListener('mousemove',function(e){
      if(!rDrag)return
      ov.style.width=Math.max(300,rW+(e.clientX-rX))+'px'
      ov.style.height=Math.max(200,rH+(e.clientY-rY))+'px'
    })
    document.addEventListener('mouseup',function(){
      rDrag=false; document.body.style.userSelect=''
    })
  } else {
    ov.style.display='flex'
  }
  // エディタの内容を表示（未実行時はlinesが空なのでsrcから取得）
  const _src=document.getElementById('src')
  const _ls=lines.length?lines:(_src?_src.value.split('\n'):[])
  renderCode(_ls)
}

function renderCode(ls,errLines=[]){
  const ov=document.getElementById('code-overlay')
  if(!ov||ov.style.display==='none')return
  const tbl=document.getElementById('cv-table')
  if(!tbl)return
  const errSet=new Set(errLines)

  tbl.innerHTML=ls.map((l,i)=>{
    const hasBp=breakpoints.has(i)
    const isErr=errSet.has(i)
    const isCur=running&&!finished&&i===pc&&pc>=0&&pc<ls.length
    let rowBg='',rowColor=''
    if(isErr){rowBg='rgba(180,60,60,0.18)';rowColor='var(--text-danger)'}
    else if(isCur){rowBg='#2980b9';rowColor='#fff'}
    else if(hasBp){rowBg='rgba(180,60,60,0.1)'}
    const lnColor=isCur?'rgba(255,255,255,0.7)':isErr?'var(--text-danger)':'var(--text-muted)'
    const dot=hasBp&&!isErr?`<span style="color:${isCur?'#fff':'#c0392b'}">●</span> `:'  '
    const escaped=l.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    return `<tr style="background:${rowBg};color:${rowColor};cursor:pointer" onclick="toggleBp(${i})">
      <td style="width:40px;text-align:right;padding:0 6px;color:${lnColor};user-select:none;border-right:1px solid var(--border);white-space:nowrap">${i+1}</td>
      <td style="padding:0 8px;white-space:pre">${dot}${escaped||' '}</td>
    </tr>`
  }).join('')

  // ステータス・ボタン更新
  const st=document.getElementById('cv-status')
  if(st) st.textContent=running&&!finished?`● 実行中 — 行 ${pc+1}`:finished?'✓ 完了 — ↺ リセットで再実行':''
  const bs=document.getElementById('cv-btn-step')
  const bc=document.getElementById('cv-btn-cont')
  const bstart=document.getElementById('cv-btn-start')
  const canStep=running&&!finished
  if(bs){bs.disabled=!canStep;bs.style.display=canStep?'':'none'}
  if(bc){bc.disabled=!canStep;bc.style.display=canStep?'':'none'}
  if(bstart){bstart.style.display=canStep?'none':'inline-block'}

  // 現在行へスクロール
  const rows=tbl.querySelectorAll('tr')
  if(rows[pc]) rows[pc].scrollIntoView({block:'center',behavior:'smooth'})
}


function highlightLine(){
  const ov=document.getElementById('code-overlay')
  if(!ov||ov.style.display==='none') openCodeWin()
  else renderCode(lines)
}

function syncEditorScroll(){} // 廃止（互換性のため残す）

function toggleBp(i){
  if(breakpoints.has(i))breakpoints.delete(i)
  else breakpoints.add(i)
  // lines が空の場合はエディタのテキストから取得
  const _ls=lines.length?lines:(()=>{
    const src=document.getElementById('src')
    return src?src.value.split('\n'):[]
  })()
  renderCode(_ls)
}

// ===========================================================
//  タブ切り替え
// ===========================================================
function switchTab(name){
  document.querySelectorAll('.tab-btn').forEach((b,i)=>{
    b.classList.toggle('active',['watch','visual'][i]===name)
  })
  document.getElementById('tab-watch').classList.toggle('active',name==='watch')
  document.getElementById('tab-visual').classList.toggle('active',name==='visual')
}

// ===========================================================
//  トレースパネル描画
// ===========================================================
let prevVarsForVis={}

function renderVisual(v, prev){
  const panel=document.getElementById('visual-panel')
  if(!panel)return
  const tab=document.getElementById('tab-visual')
  if(!tab||!tab.classList.contains('active'))return  // 非表示時はスキップ

  // 変数を分類
  const scalars={}
  const arrays1d={}   // {arrName: {idx: val}}
  const arrays2d={}   // {arrName: {row: {col: val}}}
  const structs={}    // {varName: {field: val}}        スカラー構造体
  const structArrs={} // {arrName: {idx: {field: val}}} 構造体配列

  Object.entries(v).forEach(([k,val])=>{
    // 構造体配列メンバー: arr[i].field
    const ms=k.match(/^(\w+)\[(\d+)\]\.(\w+)$/)
    if(ms){
      const [,name,idx,field]=ms
      if(!structArrs[name])structArrs[name]={}
      const i=parseInt(idx)
      if(!structArrs[name][i])structArrs[name][i]={}
      structArrs[name][i][field]=val
      return
    }
    // スカラー構造体メンバー: a.field
    const msc=k.match(/^(\w+)\.(\w+)$/)
    if(msc&&!k.includes('.__')){
      const [,name,field]=msc
      if(!structs[name])structs[name]={}
      structs[name][field]=val
      return
    }
    const m2=k.match(/^(\w+)\[(\d+),(\d+)\]$/)
    const m1=k.match(/^(\w+)\[(\d+)\]$/)
    if(m2){
      const [,name,r,c]=m2
      if(!arrays2d[name])arrays2d[name]={}
      if(!arrays2d[name][parseInt(r)])arrays2d[name][parseInt(r)]={}
      arrays2d[name][parseInt(r)][parseInt(c)]=val
    } else if(m1){
      const [,name,idx]=m1
      if(!arrays1d[name])arrays1d[name]={}
      arrays1d[name][parseInt(idx)]=val
    } else if(/^\w+$/.test(k)){
      scalars[k]=val
    }
  })

  let html=''

  // スカラー変数
  const scalarKeys=Object.keys(scalars)
  if(scalarKeys.length){
    html+=`<div class="vis-section"><div class="vis-label">📦 変数</div><div class="vis-scalar">`
    scalarKeys.forEach(k=>{
      const changed=prev&&prev[k]!==v[k]
      html+=`<div class="vis-scalar-item">
        <span class="vis-scalar-name">${esc(k)}</span>
        <div class="vis-scalar-val${changed?' changed':''}" id="vs_${k}">${esc(String(v[k]))}</div>
      </div>`
    })
    html+=`</div></div>`
  }

  // 1次元配列
  Object.entries(arrays1d).forEach(([name,idxMap])=>{
    const idxs=Object.keys(idxMap).map(Number).sort((a,b)=>a-b)
    if(!idxs.length)return
    const minIdx=idxs[0], maxIdx=idxs[idxs.length-1]
    // 連続範囲を表示
    html+=`<div class="vis-section"><div class="vis-label">📋 ${esc(name)}（1次元配列）</div><div class="vis-array">`
    for(let i=minIdx;i<=maxIdx;i++){
      const key=name+'['+i+']'
      const val=idxMap[i]
      const changed=prev&&prev[key]!==v[key]
      const empty=val===undefined
      html+=`<div class="vis-cell">
        <div class="vis-cell-idx">[${i}]</div>
        <div class="vis-cell-val${changed?' changed':''}${empty?' empty':''}">${empty?'—':esc(String(val))}</div>
      </div>`
    }
    html+=`</div></div>`
  })

  // 2次元配列
  Object.entries(arrays2d).forEach(([name,rowMap])=>{
    const rows=Object.keys(rowMap).map(Number).sort((a,b)=>a-b)
    if(!rows.length)return
    // 全列インデックスを取得
    const allCols=new Set()
    rows.forEach(r=>Object.keys(rowMap[r]).forEach(c=>allCols.add(parseInt(c))))
    const cols=[...allCols].sort((a,b)=>a-b)
    const gridCols=cols.length+1

    html+=`<div class="vis-section"><div class="vis-label">🗂 ${esc(name)}（2次元配列）</div>`
    html+=`<div class="vis-grid" style="grid-template-columns:repeat(${gridCols},auto)">`
    // ヘッダ行（列番号）
    html+=`<div class="vis-grid-header"></div>`
    cols.forEach(c=>{ html+=`<div class="vis-grid-header">[,${c}]</div>` })
    // データ行
    rows.forEach(r=>{
      html+=`<div class="vis-grid-header">[${r},]</div>`
      cols.forEach(c=>{
        const key=name+'['+r+','+c+']'
        const val=v[key]
        const changed=prev&&prev[key]!==v[key]
        html+=`<div class="vis-grid-cell${changed?' changed':''}">${val!==undefined?esc(String(val)):'—'}</div>`
      })
    })
    html+=`</div></div>`
  })

  // スカラー構造体
  Object.entries(structs).forEach(([name,fields])=>{
    html+=`<div class="vis-section"><div class="vis-label">🏗 ${esc(name)}（構造体）</div>`
    html+=`<div class="vis-array">`
    Object.entries(fields).forEach(([field,val])=>{
      const key=name+'.'+field
      const changed=prev&&prev[key]!==v[key]
      html+=`<div class="vis-cell">
        <div class="vis-cell-idx">.${esc(field)}</div>
        <div class="vis-cell-val${changed?' changed':''}">${esc(String(val))}</div>
      </div>`
    })
    html+=`</div></div>`
  })

  // 構造体配列
  Object.entries(structArrs).forEach(([name,idxMap])=>{
    const idxs=Object.keys(idxMap).map(Number).sort((a,b)=>a-b)
    if(!idxs.length)return
    // 全フィールド名を収集
    const allFields=[]
    idxs.forEach(i=>Object.keys(idxMap[i]).forEach(f=>{if(!allFields.includes(f))allFields.push(f)}))
    const gridCols=allFields.length+1
    html+=`<div class="vis-section"><div class="vis-label">🏗 ${esc(name)}（構造体配列）</div>`
    html+=`<div class="vis-grid" style="grid-template-columns:repeat(${gridCols},auto)">`
    // ヘッダ行
    html+=`<div class="vis-grid-header"></div>`
    allFields.forEach(f=>{ html+=`<div class="vis-grid-header">.${esc(f)}</div>` })
    // データ行
    idxs.forEach(i=>{
      html+=`<div class="vis-grid-header">[${i}]</div>`
      allFields.forEach(f=>{
        const key=name+'['+i+'].'+f
        const val=idxMap[i][f]
        const changed=prev&&prev[key]!==v[key]
        html+=`<div class="vis-grid-cell${changed?' changed':''}">${val!==undefined?esc(String(val)):'—'}</div>`
      })
    })
    html+=`</div></div>`
  })

  if(!html) html=`<div style="color:var(--text-muted);font-size:12px;padding:12px">実行するとここに配列・変数が表示されます</div>`
  panel.innerHTML=html

  // changed クラスを一定時間後に消す
  setTimeout(()=>{
    document.querySelectorAll('.changed').forEach(el=>el.classList.remove('changed'))
  }, 600)
}

function renderVars(v,prev){
  const body=document.getElementById('vars-body')
  // globalVarsに登録されているが vars に一切エントリがない変数（初期値なし配列など）を補完
  const vCopy=Object.assign({},v)
  if(typeof globalVars!=='undefined'){
    globalVars.forEach(gname=>{
      const hasEntry=Object.keys(vCopy).some(k=>{
        const base=k.includes('[')?k.replace(/\[.*/,''):k.includes('.')?k.replace(/\..*/,''):k
        return base===gname
      })
      if(!hasEntry) vCopy[gname]=undefined
    })
  }
  const entries=Object.entries(vCopy)
  if(!entries.length){
    body.innerHTML='<tr><td colspan="3" style="color:var(--text-muted);padding:8px 10px;font-size:12px">変数なし</td></tr>'
    return
  }

  function makeRow([k,val]){
    const changed=prev&&JSON.stringify(prev[k])!==JSON.stringify(val)
    let type,disp
    if(val===undefined){
      // varTypesから型情報を取得（大域配列の初期値なし宣言など）
      const baseName=k.includes('[')?k.replace(/\[.*/,''):k.includes('.')?k.replace(/\..*/,''):k
      const declT=(typeof varTypes!=='undefined'&&varTypes[baseName])||'整数型'
      type=declT+(k===baseName?'の配列':'')
      disp='—'
    } else {
      type=typeof val==='boolean'?'論理型':typeof val==='string'?'文字列型':Number.isInteger(val)?'整数型':'実数型'
      disp=typeof val==='boolean'?(val?'真':'偽'):String(val)
    }
    return `<tr><td>${esc(k)}</td><td class="${changed?'changed':''}">${esc(disp)}</td><td style="color:var(--text-muted)">${type}</td></tr>`
  }

  function sectionHeader(label){
    return `<tr><td colspan="3" style="font-size:11px;color:var(--text-muted);padding:4px 8px 2px;background:var(--surface-1);border-top:1px solid var(--border)">${label}</td></tr>`
  }

  // 関数実行中: 引数とローカル変数を分けて表示
  if(callStack.length>0){
    const frame=callStack[callStack.length-1]
    const def=functions[frame.fname]||{params:[]}
    // 引数名一覧（スカラー・配列どちらも）
    const paramNames=new Set(def.params.map(p=>p.name))

    const paramEntries=[], globalEntries=[], localEntries=[]
    // globalVars に登録されている変数名ベースのキー集合
    const globalBaseSet=globalVars||new Set()
    for(const [k,val] of entries){
      // 配列要素はベース名で判定（array[1] → array, arr[i].field → arr）
      const base=k.includes('[')?k.replace(/\[.*/,''):k.includes('.')?k.replace(/\..*/,''):k
      if(paramNames.has(base)){
        paramEntries.push([k,val])
      } else if(globalBaseSet.has(base)){
        globalEntries.push([k,val])
      } else {
        localEntries.push([k,val])
      }
    }
    // globalVars に登録されているが vars にエントリがない変数（初期値なし配列等）をプレースホルダー表示
    const seenBases=new Set(globalEntries.map(([k])=>k.includes('[')?k.replace(/\[.*/,''):k.includes('.')?k.replace(/\..*/,''):k))
    globalBaseSet.forEach(gname=>{
      if(!seenBases.has(gname)){
        // varsに配列要素が一つもない大域配列 → 行として追加
        globalEntries.push([gname, undefined])
      }
    })

    let html=''
    const fname=frame.fname||'関数'
    if(paramEntries.length){
      html+=sectionHeader(`📥 ${fname} の引数`)
      html+=paramEntries.map(makeRow).join('')
    }
    if(localEntries.length){
      html+=sectionHeader(`📋 ${fname} のローカル変数`)
      html+=localEntries.map(makeRow).join('')
    }
    if(globalEntries.length){
      html+=sectionHeader('🌐 大域変数')
      html+=globalEntries.map(makeRow).join('')
    }
    if(!html){
      html='<tr><td colspan="3" style="color:var(--text-muted);padding:8px 10px;font-size:12px">変数なし</td></tr>'
    }
    body.innerHTML=html
    return
  }

  // 通常時: スカラー / 構造体 / 1次元配列 / 2次元配列 を分けて表示
  const structEntries=entries.filter(([k])=>k.includes('.') && !k.includes('.__'))
  const scalarEntries=entries.filter(([k])=>!/\[/.test(k)&&!k.includes('.'))
  const arr1Entries=entries.filter(([k])=>/\[\d+\]$/.test(k))
  const arr2Entries=entries.filter(([k])=>/\[\d+,\d+\]$/.test(k))
  // 構造体配列メンバー: arr[i].field
  const structArrEntries=entries.filter(([k])=>/\[\d+\]\.[^.]+$/.test(k))
  let html=''
  if(scalarEntries.length){
    html+=sectionHeader('変数')
    html+=scalarEntries.map(makeRow).join('')
  }
  if(structEntries.length){
    html+=sectionHeader('構造体メンバー')
    html+=structEntries.map(makeRow).join('')
  }
  if(arr1Entries.length){
    html+=sectionHeader('配列要素（1次元）')
    html+=arr1Entries.map(makeRow).join('')
  }
  if(arr2Entries.length){
    html+=sectionHeader('配列要素（2次元）')
    html+=arr2Entries.map(makeRow).join('')
  }
  if(structArrEntries.length){
    html+=sectionHeader('構造体配列メンバー')
    html+=structArrEntries.map(makeRow).join('')
  }
  body.innerHTML=html
}

// init
loadSample("s1")
updateLineNos()

// ===========================================================
//  リサイズ機能
// ===========================================================
;(function(){
  const hRes=document.getElementById('h-resizer')
  const left=document.getElementById('left')
  const app=document.getElementById('app')
  const vRes1=document.getElementById('v-resizer-1')
  const varsW=document.getElementById('vars-wrap')
  const outW=document.getElementById('output-wrap')
  if(!hRes||!left||!vRes1||!varsW||!outW)return

  // 左右リサイズ
  let hDrag=false,hX=0,hW=0
  hRes.addEventListener('mousedown',function(e){
    hDrag=true;hX=e.clientX;hW=left.offsetWidth
    hRes.classList.add('dragging');document.body.classList.add('h-drag')
    e.preventDefault()
  })
  document.addEventListener('mousemove',function(e){
    if(!hDrag)return
    const w=Math.max(200,Math.min(app.offsetWidth-216,hW+e.clientX-hX))
    left.style.width=w+'px'
  })
  document.addEventListener('mouseup',function(){
    if(!hDrag)return
    hDrag=false;hRes.classList.remove('dragging');document.body.classList.remove('h-drag')
  })

  // 縦リサイズ（変数ウォッチ↔出力）
  let vDrag=false,vY=0,vH=0,vH2=0
  vRes1.addEventListener('mousedown',function(e){
    vDrag=true;vY=e.clientY;vH=varsW.offsetHeight;vH2=outW.offsetHeight
    vRes1.classList.add('dragging');document.body.classList.add('v-drag')
    e.preventDefault()
  })
  document.addEventListener('mousemove',function(e){
    if(!vDrag)return
    const dy=e.clientY-vY
    varsW.style.flex='none'
    varsW.style.height=Math.max(60,vH+dy)+'px'
    outW.style.height=Math.max(60,vH2-dy)+'px'
  })
  document.addEventListener('mouseup',function(){
    if(!vDrag)return
    vDrag=false;vRes1.classList.remove('dragging');document.body.classList.remove('v-drag')
  })
})()

// ===========================================================
//  ステップ間隔（continueRunで使用）
// ===========================================================
function getStepDelay(){
  return parseInt(document.getElementById('step-delay').value)||0
}
