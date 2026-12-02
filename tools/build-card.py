"""Build the single-page "card" version of the app for the Claude Artifact viewer.

    python3 tools/build-card.py OUT_DIR

The Artifact host cannot serve binary .glb files and wraps the page in its own
<html>/<head>, so this script:
  - copies js/, vendor/, data/ (without data/src) and models/manifest.json,
  - writes every model listed in the manifest as base64 text (models/<name>.glb.txt),
  - writes OUT_DIR/body-decomposition.html: the <body> of index.html with the
    stylesheet inlined and `window.BD_MODELS_BASE64 = true` set,
  - writes OUT_DIR/index.html, a full page for testing the card locally,
  - prints the list of supporting files to pass to the Artifact tool.

Publish OUT_DIR/body-decomposition.html with root=OUT_DIR and those files.
"""
import base64
import json
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main(out):
    os.makedirs(out, exist_ok=True)
    for d in ('js', 'vendor', 'data'):
        shutil.rmtree(os.path.join(out, d), ignore_errors=True)
        shutil.copytree(os.path.join(ROOT, d), os.path.join(out, d), ignore=shutil.ignore_patterns('src', '*LICENSE*'))
    models = os.path.join(out, 'models')
    os.makedirs(models, exist_ok=True)
    manifest = json.load(open(os.path.join(ROOT, 'models', 'manifest.json')))
    shutil.copy(os.path.join(ROOT, 'models', 'manifest.json'), models)
    for name in manifest:
        with open(os.path.join(ROOT, 'models', name + '.glb'), 'rb') as f:
            data = base64.b64encode(f.read()).decode()
        with open(os.path.join(models, name + '.glb.txt'), 'w') as f:
            f.write(data)

    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    css = open(os.path.join(ROOT, 'css', 'app.css'), encoding='utf-8').read()
    body = html[html.index('<body>') + 6:html.index('</body>')].strip()
    tag = '<script type="module" src="js/main.js"></script>'
    assert tag in body, 'index.html no longer loads js/main.js the expected way'
    body = body.replace(tag, '<script>window.BD_MODELS_BASE64 = true;</script>\n' + tag)
    page = f'<title>Body Decomposition</title>\n<style>\n{css}\n</style>\n{body}\n'
    open(os.path.join(out, 'body-decomposition.html'), 'w', encoding='utf-8').write(page)
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(
        '<!doctype html><html><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body>'
        + page + '</body></html>')

    files = []
    for d in ('js', 'vendor', 'data'):
        for f in sorted(os.listdir(os.path.join(out, d))):
            files.append(f'{d}/{f}')
    files += ['models/manifest.json'] + [f'models/{n}.glb.txt' for n in manifest]
    print(json.dumps([{'path': f} for f in files]))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
