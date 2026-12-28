#!/bin/sh
# Paint the 2D fur parts and save them where the app loads them from.
cd "$(dirname "$0")/../.." && T=$(mktemp -d)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --user-data-dir="$T/p" --virtual-time-budget=60000 --dump-dom "file://$PWD/art/2d/bake.html" > "$T/dom" 2>/dev/null
python3 - "$T/dom" <<'P'
import sys,json,base64,os
d=json.loads(open(sys.argv[1]).read().split("@@")[1]); os.makedirs("web/parts",exist_ok=True); m={}
for k,p in d.items(): open(f"web/parts/{k}.webp","wb").write(base64.b64decode(p.pop("d").split(",")[1])); m[k]=p
json.dump(m,open("web/parts/parts.json","w")); print(len(m),"parts")
P
