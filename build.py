import base64,urllib.parse,os
d=os.path.dirname(os.path.abspath(__file__))+'/'
svg=open(d+'icon.svg').read().replace('\n','')
uri='data:image/svg+xml,'+urllib.parse.quote(svg,safe="/:=' ()")
head=open(d+'src/head.html').read().replace('%%ICON_URI%%',uri.replace("'","%27"))
css=open(d+'src/style.css').read()
js=''.join(open(d+'src/'+f).read()+'\n' for f in ['js1.js','js2.js','js3.js'])
html=head+'<style>\n'+css+'</style>\n'+open(d+'src/body.html').read()+'<script>\n'+js+'\nboot();\n</script>\n</body>\n</html>\n'
import base64
def b64(p,m): return 'data:'+m+';base64,'+base64.b64encode(open(d+p,'rb').read()).decode()
js=js.replace('%%HDR%%',b64('assets/header.jpg','image/jpeg'))
for n in ['home','work','kids']: js=js.replace('%%'+n+'%%',b64('assets/'+n+'.png','image/png'))
for f in sorted(os.listdir(d+'assets/ui')):
  stem,ext=os.path.splitext(f)
  js=js.replace('%%ui:'+stem+'%%',b64('assets/ui/'+f,'image/jpeg' if ext=='.jpg' else 'image/png'))
gapi=os.environ.get('GOOGLE_PLACES_API_KEY','')
if gapi:js=js.replace("const GAPI_KEY=''","const GAPI_KEY='"+gapi+"'")
html=head+'<style>\n'+css+'</style>\n'+open(d+'src/body.html').read()+'<script>\n'+js+'\nboot();\n</script>\n</body>\n</html>\n'
open(d+'index.html','w').write(html)
print(len(html))
