"""Builds the baby panda: body shape, markings, eyes, nose, studio. Front is -Y, 1 unit = 100 design px."""
import bpy, numpy as np, openvdb as vdb, math
from mathutils import Vector

VOX = 0.020
LO = np.array([-1.75, -1.55, -0.12]); HI = np.array([1.75, 1.35, 3.40])

def smin(a, b, k):
    h = np.clip(.5 + .5*(b-a)/k, 0, 1); return b*(1-h) + a*h - k*h*(1-h)
def smax(a, b, k): return -smin(-a, -b, k)
def ell(P, c, r, tilt=0.):
    """ellipsoid; tilt rotates in the front plane (radians)"""
    x, y, z = P[0]-c[0], P[1]-c[1], P[2]-c[2]
    ct, st = math.cos(tilt), math.sin(tilt); x, z = x*ct+z*st, -x*st+z*ct
    k0 = np.sqrt((x/r[0])**2+(y/r[1])**2+(z/r[2])**2)
    k1 = np.sqrt((x/r[0]**2)**2+(y/r[1]**2)**2+(z/r[2]**2)**2)+1e-9
    return k0*(k0-1)/k1
def cone(P, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float); d = b-a
    t = np.clip(((P[0]-a[0])*d[0]+(P[1]-a[1])*d[1]+(P[2]-a[2])*d[2])/d.dot(d), 0, 1)
    return np.sqrt(sum((P[i]-a[i]-t*d[i])**2 for i in range(3))) - (ra+(rb-ra)*t)
def spline(J, sub=9):
    """dense smooth curve through joints [(x,y,z), radius]; also returns the joint parameter of every sample"""
    A = np.array([[*p, r] for p, r in J], float); n = len(A)-1; out, par = [], []
    for i in range(n):
        a, b, c, d = A[max(i-1,0)], A[i], A[i+1], A[min(i+2,n)]
        for k in range(sub):
            t = k/sub; par.append(i+t); out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    out.append(A[n]); par.append(n); return np.array(out), np.array(par)
def limb(P, J, param=False):
    """union of spheres along the curve: smooth muscle, no bulging joints"""
    D, par = spline(J); best = np.full(np.shape(P[0]), 9.); t = np.zeros(np.shape(P[0]))
    for (x, y, z, r), q in zip(D, par):
        d = np.sqrt((P[0]-x)**2+(P[1]-y)**2+(P[2]-z)**2)-r
        if param: t = np.where(d < best, q, t)
        best = np.minimum(best, d)
    return (best, t) if param else best

HEAD = (0, -.06, 2.14)
EYE = (.40, 2.02)          # x, z
# shoulder, bicep, elbow, forearm, wrist, paw
ARM = [((.44,.04,1.33),.27), ((.63,.02,1.20),.262), ((.80,-.02,1.05),.232), ((.97,-.08,.90),.222), ((1.12,-.16,.76),.188), ((1.21,-.215,.665),.188)]
# hip, knee, ankle, instep, ball of foot
LEG = [((.32,.03,.70),.335), ((.37,-.05,.43),.285), ((.385,-.03,.245),.245), ((.395,-.18,.205),.222), ((.405,-.33,.170),.188)]
def frame(u, n0):
    u = np.array(u, float); u /= np.linalg.norm(u); n = np.array(n0, float); n -= u*n.dot(u); n /= np.linalg.norm(n); return u, n, np.cross(u, n)
PU, PN, PV = frame(np.subtract(ARM[5][0], ARM[3][0]), (-1, 0, -.35))      # paw: forward, palm normal, sideways
PAW = np.array(ARM[5][0]); FOOT = np.array(LEG[4][0])
FINGERS = [(-.135, .115), (-.048, .165), (.048, .165), (.135, .115)]        # sideways, forward
def local(P, o, u, v, n):
    q = [P[i]-o[i] for i in range(3)]; return [sum(q[i]*a[i] for i in range(3)) for a in (u, v, n)]
def pads(P):
    """distance-like masks (<1 inside) for the pink pads on palms and soles"""
    a, b, c = local(P, PAW, PU, PV, PN); f = [np.sqrt((b/.105)**2+((a+.03)/.078)**2)]+[np.sqrt(((b-s*.98)/.042)**2+((a-t+.015)/.046)**2) for s, t in FINGERS]
    hand = np.where((c > .05) & (c < .32) & (a > -.25), np.minimum.reduce(f), 9.)
    x, y = P[0]-FOOT[0], -(P[1]-FOOT[1]); g = [np.sqrt((x/.115)**2+((y+.045)/.085)**2)]+[np.sqrt(((x-s*1.02)/.044)**2+((y-t+.02)/.048)**2) for s, t in FINGERS]
    return hand, np.where(P[2] < .075, np.minimum.reduce(g), 9.)

def parts(P):
    """P = (|x|, y, z): the panda is symmetric"""
    hz = HEAD[2]
    head = ell(P, HEAD, (1.0,.86,.80))
    head = smin(head, ell(P, (.50,-.34,hz-.27), (.44,.42,.36)), .30)     # chubby cheeks
    head = smin(head, ell(P, (0,-.80,hz-.28), (.29,.29,.205)), .16)      # muzzle
    head = smax(head, -ell(P, (EYE[0],-.98,EYE[1]+.01), (.19,.17,.19)), .13)  # soft eye sockets
    ear = ell(P, (.71,.02,hz+.61), (.29,.18,.28), .3)
    ear = smax(ear, -ell(P, (.74,-.15,hz+.63), (.17,.13,.17), .3), .07)
    torso = smin(ell(P, (0,.02,.93), (.69,.64,.60)), ell(P, (0,.03,1.32), (.50,.45,.38)), .30)
    torso = smin(torso, ell(P, (0,.66,.70), (.16,.15,.15)), .08)          # tail
    arm, leg = limb(P, ARM), limb(P, LEG)
    a, b, c = local(P, PAW, PU, PV, PN)
    for s, t in FINGERS:
        arm = smin(arm, np.sqrt((a-t)**2+(b-s)**2+(c-.02)**2)-.072, .035)
        leg = smin(leg, np.sqrt((P[0]-FOOT[0]-s*1.05)**2+(P[1]-FOOT[1]+t+.02)**2+(P[2]-.095)**2)-.078, .035)
    leg = smax(leg, .012-P[2], .05)                                       # flat soles
    hand, sole = pads(P)
    arm = arm-.022*(1-ss(.55, 1.05, hand)); leg = leg-.016*(1-ss(.55, 1.05, sole))
    return head, ear, torso, arm, leg
def body(P):
    head, ear, torso, arm, leg = parts(P)
    d = smin(torso, leg, .10); d = smin(d, arm, .14); d = smin(d, head, .09)
    return smin(d, ear, .06)

def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def black(P):
    """0 = white fur, 1 = black fur"""
    head, ear, torso, arm, leg = parts(P); x, y, z = P
    m = ss(-.03, .05, np.minimum(head, torso)-ear)*(z > HEAD[2]+.18)
    limbs = np.minimum(arm, leg)
    m = np.maximum(m, ss(-.02, .05, np.minimum(torso, head)-limbs))
    edge = 1.17 - .10*np.clip(x/.5, 0, 1)**2 - .02*np.clip(y, 0, 1)       # shoulder band
    m = np.maximum(m, ss(-.03, .04, z-edge)*ss(-.03, .04, head-torso))
    a = -.62; dx, dz = x-EYE[0]-.03, z-EYE[1]+.05                          # drooping patches
    u, v = dx*math.cos(a)-dz*math.sin(a), dx*math.sin(a)+dz*math.cos(a)
    m = np.maximum(m, (1-ss(.82, 1.10, np.sqrt((u/.225)**2+(v/.30)**2)))*(y < -.3)*(z > 1.5))
    return m

def new_obj(name, mesh, col):
    old = bpy.data.objects.get(name)
    if old: bpy.data.objects.remove(old, do_unlink=True)
    o = bpy.data.objects.new(name, mesh); col.objects.link(o); return o
def mat(name, color, rough=.5, coat=0., sheen=0.):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .03
    b.inputs['Sheen Weight'].default_value = sheen; return m, b
def ball(name, loc, scale, material, col, seg=48):
    import bmesh
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg//2, radius=1)
    bm.to_mesh(me); bm.free(); me.shade_smooth(); me.materials.append(material)
    o = new_obj(name, me, col); o.location = loc; o.scale = scale; return o

def build_body(col):
    n = np.ceil((HI-LO)/VOX).astype(int)
    ax = [LO[i]+np.arange(n[i])*VOX for i in range(3)]
    X, Y, Z = np.meshgrid(*ax, indexing='ij'); D = body((np.abs(X), Y, Z)).astype(np.float32)
    g = vdb.FloatGrid(background=float(VOX*4)); g.copyFromArray(np.clip(D, -VOX*4, VOX*4)); g.gridClass = vdb.GridClass.LEVEL_SET
    pts, quads = g.convertToQuads(isovalue=0.0); co = pts*VOX+LO
    me = bpy.data.meshes.new('Panda'); me.from_pydata(co.tolist(), [], quads[:, ::-1].tolist()); me.update()
    m = black((np.abs(co[:,0]), co[:,1], co[:,2]))
    at = me.attributes.new('black', 'FLOAT', 'POINT'); at.data.foreach_set('value', m.astype(np.float32))
    hand, sole = pads((np.abs(co[:,0]), co[:,1], co[:,2])); pk = 1-ss(.88, 1.04, np.minimum(hand, sole))
    at = me.attributes.new('pad', 'FLOAT', 'POINT'); at.data.foreach_set('value', pk.astype(np.float32))
    me.shade_smooth()
    o = new_obj('Panda', me, col)
    fur, b = mat('PandaSkin', (.8,.8,.8), .75, 0, .4); nt = fur.node_tree
    for nd in [q for q in nt.nodes if q.type in ('ATTRIBUTE','MIX')]: nt.nodes.remove(nd)
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'black'
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    cin = [s for s in mx.inputs if s.type == 'RGBA']; cin[0].default_value = (.83,.79,.74,1); cin[1].default_value = (.018,.016,.018,1)
    nt.links.new(a.outputs['Fac'], mx.inputs[0]); p2 = nt.nodes.new('ShaderNodeAttribute'); p2.attribute_name = 'pad'; m2 = nt.nodes.new('ShaderNodeMix'); m2.data_type = 'RGBA'; ci = [s for s in m2.inputs if s.type == 'RGBA']; ci[1].default_value = (.62,.27,.26,1)
    nt.links.new([s for s in mx.outputs if s.type == 'RGBA'][0], ci[0]); nt.links.new(p2.outputs['Fac'], m2.inputs[0]); nt.links.new([s for s in m2.outputs if s.type == 'RGBA'][0], b.inputs['Base Color'])
    me.materials.append(fur)
    vol = sum(p.normal.dot(p.center)*p.area for p in me.polygons)
    print('body verts', len(me.vertices), 'outward', vol > 0); return o

def surface(o, x, z):
    bpy.context.view_layer.update()
    hit, loc, nor, _ = o.ray_cast(Vector((x, -3, z)), Vector((0, 1, 0))); assert hit, (x, z); return loc, nor

def build_face(o, col):
    dark, _ = mat('EyeDark', (.004,.003,.003), .5); shine, sb = mat('EyeShine', (1,1,1), .2)
    sb.inputs['Emission Color'].default_value = (1,1,1,1); sb.inputs['Emission Strength'].default_value = 1.2
    brown, _ = mat('EyeBrown', (.16,.058,.018), .5); nose, _ = mat('Nose', (.012,.009,.010), .28, .5)
    for mm in ('EyeDark','EyeBrown'):
        next(n for n in bpy.data.materials[mm].node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Specular IOR Level'].default_value = .12
    R = .185
    for s, tag in ((-1,'R'), (1,'L')):
        loc, nor = surface(o, s*EYE[0], EYE[1]); c = loc - nor*R*.50
        ball('Eye'+tag, c, (R,R,R), brown, col)
        look = Vector((s*.10, -1, .02)).normalized()
        ball('Pupil'+tag, c+look*R*.225+Vector((0,0,.014)), (R*.86,R*.86,R*.86), dark, col)
        for nm, off, r in (('A', (-.36,-.90,.42), .27), ('B', (.36,-.96,-.30), .12)):
            d = Vector(off).normalized(); q = ball('Glint'+nm+tag, c+d*R*1.075, (R*r,R*r*1.1,R*.05), shine, col, 24); q.rotation_euler = d.to_track_quat('Z','Y').to_euler()
    loc, nor = surface(o, 0, HEAD[2]-.20); ball('Nose', loc+Vector((0,.03,.02)), (.128,.085,.088), nose, col)

    line, _ = mat('Mouth', (.045,.028,.026), .8)
    cu = bpy.data.curves.new('Mouth', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0085; cu.bevel_resolution = 4; cu.use_fill_caps = True
    top = HEAD[2]-.265; mz = top-.075
    strokes = [[(0, top+(mz-top)*t/6) for t in range(7)]]
    for s in (-1, 1): strokes.append([(s*.17*t/16, mz-.055*math.sin(math.pi*min(1,t/16*.86))+.035*(t/16)**3) for t in range(17)])
    for st in strokes:
        sp = cu.splines.new('POLY'); sp.points.add(len(st)-1)
        for q, (x, z) in zip(sp.points, st):
            loc, nor = surface(o, x, z); q.co = (*(loc+nor*.016), 1)
    cu.materials.append(line); new_obj('Mouth', cu, col)
    lid, _ = mat('LidLine', (.60,.47,.47), .7); cl = bpy.data.curves.new('JoyLids', 'CURVE'); cl.dimensions = '3D'; cl.bevel_depth = .0135; cl.bevel_resolution = 4; cl.use_fill_caps = True
    for s in (-1, 1):                                                     # happy closed eyes  ^ ^
        sp = cl.splines.new('POLY'); sp.points.add(20)
        for i, q in enumerate(sp.points):
            a = math.pi*(.10+.80*i/20); x = s*EYE[0]+.125*math.cos(a); z = EYE[1]-.075+.115*math.sin(a); loc, nor = surface(o, x, z); q.co = (*(loc+nor*.075), 1)
    cl.materials.append(lid); new_obj('JoyLids', cl, col)
    cz = cl.copy(); cz.name = 'SleepLids'; cz.splines.clear()
    for s in (-1, 1):                                                     # sleeping eyes  u u
        sp = cz.splines.new('POLY'); sp.points.add(20)
        for i, q in enumerate(sp.points):
            a = math.pi*(1.10+.80*i/20); x = s*EYE[0]+.125*math.cos(a); z = EYE[1]+.035+.095*math.sin(a); loc, nor = surface(o, x, z); q.co = (*(loc+nor*.075), 1)
    new_obj('SleepLids', cz, col)
    red, _ = mat('MouthIn', (.20,.03,.035), .5); tong, _ = mat('Tongue', (.75,.22,.24), .45)
    loc, nor = surface(o, 0, mz-.082); q = nor.to_track_quat('Z', 'Y').to_euler()
    ball('OpenMouth', loc+nor*.008, (.072,.066,.030), red, col, 32).rotation_euler = q
    ball('Tongue', loc+nor*.024+Vector((0,0,-.028)), (.045,.030,.020), tong, col, 32).rotation_euler = q

def studio(col):
    sc = bpy.context.scene
    w = sc.world or bpy.data.worlds.new('World'); sc.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.90,.87,.83,1); bg.inputs[1].default_value = .38
    for nm, loc, e, size, c in (('Key',(-3.2,-4.6,5.2),620,2.4,(1,.95,.88)), ('Fill',(4.5,-3.5,2.0),110,4,(.86,.92,1)), ('Rim',(2.2,4.2,4.8),620,2.2,(1,.97,.92)), ('RimL',(-3.4,3.6,2.6),260,2.,(.9,.95,1))):
        l = bpy.data.lights.new(nm, 'AREA'); l.energy = e; l.size = size; l.color = c; l.shape = 'DISK'
        o = new_obj(nm, l, col); o.location = loc; o.rotation_euler = (Vector((0,0,1.3))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    cam = bpy.data.cameras.new('Cam'); cam.lens = 70; o = new_obj('Cam', cam, col); o.location = (0,-7.9,1.8)
    o.rotation_euler = (Vector((0,0,1.42))-o.location).to_track_quat('-Z','Y').to_euler(); sc.camera = o
    sc.render.film_transparent = True; sc.render.resolution_x = 1000; sc.render.resolution_y = 1100
    v = sc.view_settings; v.exposure = .30; v.view_transform = 'AgX' if 'AgX' in [i.identifier for i in v.bl_rna.properties['view_transform'].enum_items] else v.view_transform

def main():
    for n in ('Cube','Light','Camera'):
        if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n], do_unlink=True)
    def coll(n):
        c = bpy.data.collections.get(n)
        if not c: c = bpy.data.collections.new(n); bpy.context.scene.collection.children.link(c)
        return c
    c = coll('PandaRig'); o = build_body(c); build_face(o, c); studio(coll('Studio'))
if __name__ in ('panda', '__main__'): main()
