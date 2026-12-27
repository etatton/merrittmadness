set -e
node_modules/.bin/rolldown src/main.js -f iife -m -o bundle.js
python3 - <<'PY'
import base64,pathlib
s=open('shell.html').read().replace('FONTDATA',base64.b64encode(open('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-900-normal.woff2','rb').read()).decode()).replace('BUNDLE',open('bundle.js').read().replace('</script','<\\/script'))
s=s.replace('ET3BRAND',base64.b64encode(pathlib.Path('et3-white.png').read_bytes()).decode()).replace('SPEEDDATA',base64.b64encode(pathlib.Path('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-900-italic.woff2').read_bytes()).decode())
for key in ['diesel','impact','siren','hit','rip','hens','ducks','boxes','supply','autos','oranges']:
 s=s.replace(key.upper()+'_MP3',base64.b64encode(pathlib.Path('audio/'+key+'.mp3').read_bytes()).decode())
open('Merritt-Mayhem.html','w').write(s+'\n<!-- '+open('LICENSES.txt').read().replace('--','—')+' -->')
PY
