#!/usr/bin/env python3
"""
StepBoard ビルドスクリプト
Git版（分割ファイル）から配布用単一ファイル StepBoard.html を生成する

使い方:
    python3 build.py              # StepBoard.html を生成
    python3 build.py --check      # 構文チェックのみ（ファイル生成しない）
"""

import re
import sys
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

def read(path):
    with open(os.path.join(BASE_DIR, path), 'r', encoding='utf-8') as f:
        return f.read()

def check_only():
    """nodeがあれば構文チェック、なければスキップ"""
    import subprocess, shutil
    node_cmd = shutil.which('node')
    if not node_cmd:
        # macOSでよくあるパスも探す
        for p in ['/usr/local/bin/node', '/opt/homebrew/bin/node']:
            if os.path.isfile(p):
                node_cmd = p
                break
    if not node_cmd:
        print('=== 構文チェック: スキップ（nodeが見つかりません） ===')
        return True
    print('=== 構文チェック ===')
    ok = True
    for fname in ['js/samples.js','js/main.js','js/interpreter.js','js/ui.js','js/help.js']:
        r = subprocess.run([node_cmd, '--check', os.path.join(BASE_DIR, fname)],
                           capture_output=True, text=True)
        if r.returncode == 0:
            print(f'  ✓ {fname}')
        else:
            print(f'  ✗ {fname}')
            print(r.stderr)
            ok = False
    return ok

def build():
    print('=== StepBoard ビルド ===')

    # --- ファイル読み込み ---
    css          = read('css/style.css').strip()
    js_samples   = read('js/samples.js')
    js_main      = read('js/main.js')
    js_interp    = read('js/interpreter.js')
    js_ui        = read('js/ui.js')
    js_help      = read('js/help.js')

    # --- helpHTML関数からhelp.htmlも再生成 ---
    js_all = js_samples + '\n' + js_main + '\n' + js_interp + '\n' + js_ui + '\n' + js_help
    help_m = re.search(r'function helpHTML\(\)\s*\{\s*return\s*`([\s\S]*?)`\s*\}', js_all)
    if help_m:
        help_body = help_m.group(1).replace('\\`','`').replace('<\\/script>','</script>')
        with open(os.path.join(BASE_DIR, 'help.html'), 'w', encoding='utf-8') as f:
            f.write(help_body + '\n')
        print('  ✓ help.html 再生成')

    # --- index.html のボディ部分を読み込み ---
    # index.html がなければ StepBoard.html のボディから生成
    template_path = os.path.join(BASE_DIR, 'template.html')
    if os.path.exists(template_path):
        template = read('template.html')
    else:
        # テンプレートがない場合は最低限のHTMLを使用
        template = _default_template()

    # --- JS をインライン結合（main.jsの初期化コードは末尾に1回だけ） ---
    # main.js の DOMContentLoaded 初期化ブロックを除去（最後にまとめて追加）
    js_main_clean = re.sub(
        r'\n// 初期化\ndocument\.addEventListener\("DOMContentLoaded"[\s\S]*?\}\)\n?',
        '', js_main)

    inline_js = '\n'.join([
        js_samples,
        js_main_clean,
        js_interp,
        js_ui,
        js_help,
        '',
        '// 初期化',
        'loadSample("s1")',
        'updateLineNos()',
    ])

    # --- HTML 組み立て ---
    html = template
    # CSS インライン化
    html = re.sub(
        r'<link[^>]+href="css/style\.css"[^>]*>',
        f'<style>\n{css}\n</style>',
        html)
    # JS インライン化（外部scriptタグを1つのインラインscriptに置換）
    js_block = f'<script>\n{inline_js}\n</script>'
    pattern = (r'<script src="js/samples\.js"></script>\s*\n?'
               r'<script src="js/main\.js"></script>\s*\n?'
               r'<script src="js/interpreter\.js"></script>\s*\n?'
               r'<script src="js/ui\.js"></script>\s*\n?'
               r'<script src="js/help\.js"></script>')
    html = re.sub(pattern, lambda m: js_block, html)

    # --- 出力 ---
    out_path = os.path.join(BASE_DIR, 'StepBoard.html')
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(html)

    size = os.path.getsize(out_path)
    print(f'  ✓ StepBoard.html 生成完了 ({size:,} bytes)')
    return True

def _default_template():
    """index.html がない場合の最低限テンプレート（通常は使わない）"""
    return '''<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>StepBoard - 疑似言語デバッガー v2.1</title>
<link rel="stylesheet" href="css/style.css">
</head>
<body>
<!-- BODY_PLACEHOLDER -->
<script src="js/samples.js"></script>
<script src="js/main.js"></script>
<script src="js/interpreter.js"></script>
<script src="js/ui.js"></script>
<script src="js/help.js"></script>
</body>
</html>'''

if __name__ == '__main__':
    if '--check' in sys.argv:
        ok = check_only()
        sys.exit(0 if ok else 1)
    else:
        ok = check_only()
        if not ok:
            print('\n構文エラーがあるためビルドを中止します。')
            sys.exit(1)
        print()
        build()
        print('\n完了！')
