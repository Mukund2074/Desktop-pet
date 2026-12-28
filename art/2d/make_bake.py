"""Turns the approved v7 look into art/2d/bake.html (paints every fur part once) and web/draw.js helpers."""
import sys
s=open(sys.argv[1]).read()
def cut(a,b): i=s.index(a); return s[i:s.index(b,i)]
core=cut("const S=3;","const P={}").replace("const S=3;","const S=2.2;")
parts=cut("const P={}","const pair=")
parts=parts[:parts.index("const put=(g,p")]
extra=r'''
// ---- turned (three-quarter) view, facing left
P.headT=bake([-122,-98,122,96],egg(0,0,101,82,76,.1),{o:[-32,24],len:8,g:.1,near:46,
 dark:(x,y)=>1-sm(.74,1.1,Math.min(ell(x,y,-67,17,18,29,.62),ell(x,y,13,17,25,30,-.7))+noise(x*.3,y*.3)*.08),bump:bumps([[-32,37,30,20,.75],[40,40,36,32,.45],[-84,38,18,28,.4]])});
P.bodyT=bake([-88,-84,88,84],egg(0,0,66,68,64,.15),{o:[-10,-90],len:9,g:.5,dark:(x,y)=>1-sm(-5,6,y+15-(x+8)*(x+8)*.0045+noise(x*.16,y*.16)*5),bump:bumps([[-16,18,48,44,.35]])});
P.tail=bake([-24,-24,24,24],egg(0,0,15,14,14),{o:[-10,0],len:9,g:.1,near:10,rad:14,dark:()=>0});
P.up=mk([[0,0,26],[1,19,25],[0,38,22]]);
P.fore=mk([[0,0,22],[-1,18,20.5],[0,36,19.5],[0,46,19]],1);
P.thighT=mk([[0,0,32],[0,15,30],[0,29,26]]);
P.shin=mk([[0,0,26],[0,13,24],[0,25,22]]);
P.footT=mk([[6,0,21],[-8,5,20],[-24,8,17]],1);
P.pinch=mk([[0,0,34],[17,-30,21],[32,-56,12],[40,-76,7]]);
'''
out='''<!DOCTYPE html><meta charset="utf-8"><body><script>
'''+core+parts+extra+'''
const out={};for(const [k,p] of Object.entries(P))out[k]={x:p.x0,y:p.y0,w:p.w,h:p.h,d:p.c.toDataURL('image/webp',.93)};
document.body.textContent='@@'+JSON.stringify(out)+'@@';
</script>'''
open("art/2d/bake.html","w").write(out)
print(len(out), "chars;", sum(1 for l in (parts+extra).splitlines() if l.startswith("P.")), "part lines")
