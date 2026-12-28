"""Skeleton + movements. Usage: Blender -b --factory-startup -P rig_panda.py -- <anim> <outdir> <px> <samples> [frame,frame,...]"""
import bpy, numpy as np, os, sys, math, time
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__))
G = {'__name__': 'groom_lib', '__file__': os.path.join(HERE, 'groom_panda.py')}
exec(compile(open(G['__file__']).read(), G['__file__'], 'exec'), G)
B, BONES = G['B'], G['BONES']
V = lambda *a: np.array(a, float)
def R(axis, deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return np.array({'x': [[1,0,0],[0,c,-s],[0,s,c]], 'y': [[c,0,s],[0,1,0],[-s,0,c]], 'z': [[c,-s,0],[s,c,0],[0,0,1]]}[axis])
def about(Rm, pivot, to=None):
    M = np.eye(4); M[:3,:3] = Rm; M[:3,3] = (pivot if to is None else to)-Rm@pivot; return M
at = lambda M, p: M[:3,:3]@p+M[:3,3]
def between(a, b):
    a, b = a/np.linalg.norm(a), b/np.linalg.norm(b); return np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())
def basis(u, n):
    u = u/np.linalg.norm(u); n = n-u*n.dot(u); n = n/np.linalg.norm(n); return np.stack([u, n, np.cross(u, n)], 1)

J = {'hips': V(0,.02,.74), 'chest': V(0,.03,1.06), 'head': V(0,.04,1.58)}
for s, k in (('L', 1), ('R', -1)):
    f = lambda q: V(k*q[0][0], q[0][1], q[0][2]); A, L = B['ARM'], B['LEG']
    J.update({'uparm'+s: f(A[0]), 'forearm'+s: f(A[2]), 'hand'+s: f(A[4]), 'thigh'+s: f(L[0]), 'shin'+s: f(L[1]), 'foot'+s: f(L[2])})
PARENT = {'hips': None, 'chest': 'hips', 'head': 'chest'}
for s in 'LR': PARENT.update({'uparm'+s: 'chest', 'forearm'+s: 'uparm'+s, 'hand'+s: 'forearm'+s, 'thigh'+s: 'hips', 'shin'+s: 'thigh'+s, 'foot'+s: 'shin'+s})

def limb(base, a, b, c, target, pole):
    """two-bone reach: returns transforms for both bones and the end position"""
    S = at(base, J[a]); l1, l2 = np.linalg.norm(J[b]-J[a]), np.linalg.norm(J[c]-J[b]); d = target-S; D = min(max(np.linalg.norm(d), abs(l1-l2)+.02), (l1+l2)*.995); d = d/np.linalg.norm(d)
    x = (l1*l1-l2*l2+D*D)/(2*D); h = math.sqrt(max(l1*l1-x*x, 0)); p = pole-d*pole.dot(d); p = p/np.linalg.norm(p); E = S+d*x+p*h; W = S+d*D
    R0 = base[:3,:3]; R1 = between(R0@(J[b]-J[a]), E-S)@R0; M1 = about(R1, J[a], S); R2 = between(R1@(J[c]-J[b]), W-E)@R1
    return M1, about(R2, J[b], E), W
def solve(p):
    D = {}; D['hips'] = about(p.get('hipsR', np.eye(3)), J['hips'], J['hips']+p.get('root', V(0,0,0)))
    D['chest'] = D['hips']@about(p.get('chestR', np.eye(3)), J['chest']); D['head'] = D['chest']@about(p.get('headR', np.eye(3)), J['head'], J['head']+p.get('headT', V(0,0,0)))
    for s, k in (('L', 1), ('R', -1)):
        h = p['hand'+s]; M1, M2, W = limb(D['chest'], 'uparm'+s, 'forearm'+s, 'hand'+s, h['at'], h.get('pole', V(k*.8,.5,-.7))); D['uparm'+s], D['forearm'+s] = M1, M2
        u0, n0 = B['PU']*[k,1,1], B['PN']*[k,1,1]
        Rh = basis(h['dir'], h['palm'])@basis(u0, n0).T if 'dir' in h else M2[:3,:3]; D['hand'+s] = about(Rh, J['hand'+s], W)
        f = p['foot'+s]; M1, M2, W = limb(D['hips'], 'thigh'+s, 'shin'+s, 'foot'+s, f['at'], f.get('pole', V(k*.25,-1,.1))); D['thigh'+s], D['shin'+s] = M1, M2; D['foot'+s] = about(f.get('R', np.eye(3)), J['foot'+s], W)
    return D

# ---------------------------------------------------------------- movements (t runs 0..1 and loops)
sm = lambda x: x*x*(3-2*x)
def walk(t):
    """toddler waddle: weight rolls over the standing leg while the other swings through"""
    P, S, duty = 2*math.pi, .40, .60; sway = math.cos(P*(t-.30)); p = {}
    for s, k, o in (('L', 1, 0), ('R', -1, .5)):
        q = (t+o) % 1; swing = math.sin(P*(q-.05))
        if q < duty: y, lift, pitch = -S/2+S*q/duty, 0, -26*sm(max(0, (q-duty+.14)/.14))
        else: u = (q-duty)/(1-duty); y, lift, pitch = S/2-S*sm(u), .15*math.sin(math.pi*u), -26*(1-sm(min(1, u/.45)))+17*math.sin(math.pi*max(0, (u-.45)/.55))
        z0 = J['foot'+s][2]
        p['foot'+s] = {'at': V(k*.335, y-.02, z0+lift+abs(min(pitch, 0))*.0042), 'R': R('z', k*9)@R('x', pitch)}
        a = math.cos(P*(q-.05))                                            # arm swings against the leg
        p['hand'+s] = {'at': V(k*.70+.05*sway, -.30+.20*a, .92+.07*max(0, -a)+.02*sway*k), 'dir': V(-k*.25, -.55, -.75), 'palm': V(-k*.9, .2, -.2), 'pole': V(k*.7, .8, -.2)}
    p['root'] = V(.065*sway, 0, -.030+.026*math.cos(2*P*(t-.30))); p['hipsR'] = R('z', 7*math.sin(P*(t-.05)))@R('y', 5.5*sway)
    p['chestR'] = R('z', -11*math.sin(P*(t-.05)))@R('y', -7*sway)@R('x', 4); p['headR'] = R('z', 9+5*math.sin(P*(t-.05)))@R('y', 4.5*math.cos(P*(t-.38)))@R('x', -3+2*math.cos(2*P*(t-.2)))
    return p
POLE_Y, CLIMB_STEP = -.80, .50
def grip(k, z, x=.215): return {'at': V(k*x, POLE_Y+.20, z), 'dir': V(-k*.50, -.80, .18), 'palm': V(-k*.85, .45, 0), 'pole': V(k*1.0, .25, -.75)}
def hug(k, z, up=0): return {'at': V(k*.27, POLE_Y+.36, z), 'R': R('z', -k*16)@R('x', up)@R('y', k*50), 'pole': V(k*1.0, -.55, .15)}
def climb(t):
    """hand over hand; paws that hold stay fixed on the bamboo while the body rises"""
    P = 2*math.pi; p = {}
    for s, k, oh in (('L', 1, 0), ('R', -1, .5)):
        for nm, o, duty, zc in (('hand', oh, .64, 1.54), ('foot', (oh+.5) % 1, .62, .40)):
            q = (t+o) % 1; span = CLIMB_STEP*duty
            if q < duty: z, out = zc+span/2-CLIMB_STEP*q, 0
            else: u = (q-duty)/(1-duty); z, out = zc-span/2+span*sm(u), math.sin(math.pi*u)
            g = grip(k, z) if nm == 'hand' else hug(k, z, -8); g['at'] = g['at']+(V(k*.09, .07, 0) if nm == 'hand' else V(k*.05, .10, 0))*out; p[nm+s] = g
    a = math.sin(P*(t+.08)); p['root'] = V(.03*a, .05, .02*math.cos(2*P*t)); p['hipsR'] = R('x', -9)@R('y', 6*a); p['chestR'] = R('y', -8*a)@R('z', 6*a)@R('x', 2)
    p['headT'] = V(0, .13, .02); p['headR'] = R('z', 44+4*a)@R('x', -9)@R('y', 3*a); return p
def slide(t):
    """fireman's pole: loose hug, legs out, big smile"""
    P = 2*math.pi; a, b = math.sin(P*t), math.cos(P*t); p = {'joy': True}
    p['handL'], p['handR'] = grip(1, 1.60+.012*b), grip(-1, 1.40-.012*b)
    for s, k in (('L', 1), ('R', -1)):
        g = hug(k, .52+.035*(a if k > 0 else b), -34); g['at'] = g['at']+V(k*.05, -.05, 0); p['foot'+s] = g
    p['root'] = V(.02*a, .07, 0); p['hipsR'] = R('x', -13+1.5*b)@R('y', 3*a); p['chestR'] = R('x', 3)@R('y', -3*a); p['headT'] = V(0, .12, .03+.012*b); p['headR'] = R('z', 48)@R('x', -13+2.5*a)@R('y', 6+3*b); return p
def stand(t):
    b = math.sin(2*math.pi*t); p = {'root': V(0, 0, .008*b)}
    for s, k in (('L', 1), ('R', -1)):
        p['foot'+s] = {'at': J['foot'+s]*[.92,1,1], 'R': R('z', k*10)}; p['hand'+s] = {'at': V(k*.44, -.60, .97+.012*b), 'dir': V(-k*.80, -.30, -.12), 'palm': V(-k*.2, .95, -.1), 'pole': V(k*1., .5, -.45)}
    p['headR'] = R('y', 5+1.5*b)@R('x', 1); return p
def eat(t):
    P = 2*math.pi; c = math.sin(P*t*3); b = math.sin(P*t); p = {'chew': c > .1, 'stalk': (3, 1, Matrix.Translation((.06, -1.10, 1.19+.012*c))@Matrix.Rotation(-.20, 4, 'Y'))}
    p['root'] = V(0, .10, -.335); p['hipsR'] = R('x', -7); p['chestR'] = R('x', 6+.8*b)
    for s, k in (('L', 1), ('R', -1)):
        p['foot'+s] = {'at': V(k*.53, -.42, .27), 'R': R('z', k*17)@R('x', -72+3*b*k), 'pole': V(k*1.1, -.2, .55)}
        p['hand'+s] = {'at': V(k*.35, -.80, .97+.018*c+.03*k), 'dir': V(-k*.45, -.50, .62), 'palm': V(-k*.35, .15, .55), 'pole': V(k*1.0, .15, -.7)}
    p['headR'] = R('y', 3*b)@R('x', 3+1.6*c); return p
def sit(t):
    # like eating, but with his paws resting in his lap; he blinks once per loop
    P = 2*math.pi; b = math.sin(P*t); p = {'asleep': t > .87, 'root': V(0, .10, -.335), 'hipsR': R('x', -7), 'chestR': R('x', 5+.8*b)}
    for s, k in (('L', 1), ('R', -1)):
        p['foot'+s] = {'at': V(k*.53, -.42, .27), 'R': R('z', k*17)@R('x', -72+2*b*k), 'pole': V(k*1.1, -.2, .55)}
        p['hand'+s] = {'at': V(k*.40, -.66, .72+.010*b), 'dir': V(-k*.70, -.45, -.30), 'palm': V(-k*.2, .95, -.1), 'pole': V(k*1., .5, -.45)}
    p['headR'] = R('y', 4*b)@R('x', 1); return p
def joy(t): return {**stand(t), 'joy': True}
def wave(t):
    # bye bye: one paw up beside his face, open palm swinging
    w = math.sin(2*math.pi*t); p = {**stand(0), 'chew': True}
    p['handL'] = {'at': V(.93+.07*w, -.42, 1.62), 'dir': V(.22+.42*w, -.10, 1.), 'palm': V(0, -1, .05), 'pole': V(1., .2, -.8)}
    p['chestR'] = R('y', -3); p['headR'] = R('y', -7+2*w)@R('x', 1); return p
def dizzy(t):
    # sitting, head rolling round; the app draws the swirling eyes
    P = 2*math.pi; p = {**sit(0), 'blank': True, 'chew': True}; p['headR'] = R('y', 11*math.cos(P*t))@R('x', 2+7*math.sin(P*t)); p['chestR'] = R('x', 5+2*math.sin(P*t))@R('y', 3*math.cos(P*t)); return p
def cry(t):
    # sobbing: shoulders jerk, mouth wide open, eyes shut; the app draws the tears
    b = abs(math.sin(2*math.pi*t)); p = {**sit(0), 'asleep': True, 'wail': .75+.35*b}
    p['headR'] = R('x', -7+4*b)@R('y', 3*math.sin(math.pi*2*t)); p['chestR'] = R('x', 3+3*b)
    for s, k in (('L', 1), ('R', -1)): p['hand'+s] = {**p['hand'+s], 'at': V(k*.40, -.66, .72+.05*b)}
    return p
def jet(t):
    # arms up for the bamboo, legs trailing, a jetpack on his back; the app draws the flames
    P = 2*math.pi; a = math.sin(P*t); p = {'pack': True, 'chew': True, 'chestR': R('x', -4), 'headR': R('y', 3*a)@R('x', -7)}
    for s, k in (('L', 1), ('R', -1)):
        p['hand'+s] = {'at': V(k*.93, -.42, 1.64+.02*a*k), 'dir': V(-k*.12, -.15, 1.), 'palm': V(0, -1, .05), 'pole': V(k*1., .2, -.8)}
        p['foot'+s] = {'at': V(k*.36, -.16+.05*a*k, .33), 'R': R('z', k*12)@R('x', 30+7*a*k), 'pole': V(k*.2, -1, .1)}
    return p
def blink(t): return {**stand(t), 'asleep': True}
def sleep(t):
    # flat on his tummy, chin resting on folded arms
    b = math.sin(2*math.pi*t); p = {'asleep': True, 'root': V(0, .55, -.16+.012*b), 'hipsR': R('x', 74), 'chestR': R('x', 8-1.2*b)}; rot = p['hipsR']@p['chestR']
    p['headR'] = rot.T@R('y', 7)@R('x', 3+.8*b); p['headT'] = rot.T@V(0, -.20, -.40+.014*b)
    for s, k in (('L', 1), ('R', -1)):
        p['hand'+s] = {'at': V(k*.50, -1.14, .19), 'dir': V(-k*.80, -.55, -.02), 'palm': V(0, 0, -1), 'pole': V(k*1., .1, .2)}
        p['foot'+s] = {'at': V(k*.62, .72, .25), 'R': R('z', k*38), 'pole': V(k*1., -.5, .3)}
    return p
SCRUFF = V(0, .52, 1.50)
def held(t):
    # lifted under the arms: facing you, arms out to the sides, legs dangling and paddling a little
    P = 2*math.pi; a, l = math.sin(P*t), math.sin(P*t-1.1); p = {'chew': True, 'root': V(0, 0, .11), 'chestR': R('x', -3), 'headR': R('y', 3*l)@R('x', 5), 'headT': V(0, -.02, -.07)}
    for s, k in (('L', 1), ('R', -1)):
        p['hand'+s] = {'at': V(k*1.03, -.40, 1.42+.03*a), 'dir': V(k*.85, -.45, .05), 'palm': V(-k*.10, -.55, -.80), 'pole': V(k*.5, .5, .5)}
        p['foot'+s] = {'at': V(k*.29, -.14+.12*l*k, .41+.03*l*k), 'R': R('z', k*12)@R('x', 46+9*l*k), 'pole': V(k*.2, -1, .1)}
    return p
def bar(t):
    # caught on the jetpack: swings from a bamboo trapeze; the app draws the vines up to your pointer
    P = 2*math.pi; a, l = math.sin(P*t), math.sin(P*t-1.1); p = {**held(t), 'stalk': (5, .5, Matrix.Translation((-.87, -.02, 1.90))@Matrix.Diagonal((1.27, 1.15, 1.15, 1)))}
    p['headR'] = R('y', 3*l)@R('x', -2)
    for s, k in (('L', 1), ('R', -1)): p['hand'+s] = {'at': V(k*1.14, -.12, 1.66), 'dir': V(k*.06, -.05, 1.), 'palm': V(0, 1, .05), 'pole': V(k*1., .1, -.6)}
    return p
def hugging(t):
    # taken off the bamboo: he brings a piece along and clings to it like a koala
    P = 2*math.pi; a = math.sin(P*t); p = {'chew': True, 'root': V(.02*a, .05, .02), 'hipsR': R('x', -9)@R('y', 2*a), 'chestR': R('x', 2)@R('y', -2*a), 'headT': V(0, .13, .02), 'headR': R('z', 46)@R('x', -8)@R('y', 3*a)}
    p['handL'], p['handR'] = grip(1, 1.58), grip(-1, 1.42)
    for s, k in (('L', 1), ('R', -1)): p['foot'+s] = hug(k, .50+.02*a*k, -16)
    p['stalk'] = (4, .4, Matrix.Translation((0, POLE_Y, 2.44))@Matrix.Rotation(math.pi/2, 4, 'Y')@Matrix.Diagonal((1.74, 1.9, 1.9, 1))); return p
def paw(t):
    # caught in mid-air: hangs on by one paw, the rest of him kicking; the app tilts him
    P = 2*math.pi; a, l = math.sin(P*t), math.sin(P*t-1.1); p = {**held(t), 'chestR': R('y', -4), 'headR': R('y', 7+3*l)@R('x', 2)}
    p['handL'] = {'at': V(1.0, -.46, 1.72), 'dir': V(.12, -.10, 1.), 'palm': V(0, -1, .05), 'pole': V(1., .2, -.6)}
    p['handR'] = {'at': V(-.98, -.36, 1.02+.05*l), 'dir': V(-.55, -.45, -.65), 'palm': V(.55, -.2, -.75), 'pole': V(-.8, .4, .3)}
    for s, k in (('L', 1), ('R', -1)): p['foot'+s] = {**p['foot'+s], 'at': V(k*.30, -.18+.20*a*k, .43+.06*a*k)}
    return p
def tent(C):
    # pulled-up skin at the scruff
    d = np.exp(-(((C-SCRUFF)/[.27,.25,.24])**2).sum(-1)); return d[..., None]*V(0, .66, .52)
ANIM = {'sit': (sit, 12, .22, False), 'joy': (joy, 6, 0, False), 'blink': (blink, 1, 0, False), 'wave': (wave, 8, 0, False), 'dizzy': (dizzy, 24, .22, False), 'cry': (cry, 8, .22, False), 'jet': (jet, 8, .22, False), 'eat': (eat, 16, .22, False), 'sleep': (sleep, 12, .62, False), 'held': (held, 12, 0, False), 'bar': (bar, 12, 0, False), 'hug': (hugging, 12, 1.12, False), 'paw': (paw, 12, 0, False), 'walk': (walk, 16, .74, False), 'climb': (climb, 16, 1.12, True), 'slide': (slide, 8, 1.12, True), 'stand': (stand, 12, 0, False)}   # fn, frames, camera turn, bamboo

# ---------------------------------------------------------------- scene
def setup():
    b = dict(B); b['main'](); sc = bpy.context.scene; sc.view_settings.look = 'AgX - Medium High Contrast'; G['groom']()
    if 'Skeleton' in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects['Skeleton'], do_unlink=True)
    col = bpy.data.collections['PandaRig']; ar = bpy.data.objects.new('Skeleton', bpy.data.armatures.new('Skeleton')); col.objects.link(ar); ar.show_in_front = True
    bpy.context.view_layer.objects.active = ar; bpy.ops.object.mode_set(mode='EDIT')
    ends = {'hips': J['chest'], 'chest': J['head'], 'head': J['head']+V(0,0,.9)}
    for s, k in (('L', 1), ('R', -1)): ends.update({'uparm'+s: J['forearm'+s], 'forearm'+s: J['hand'+s], 'hand'+s: J['hand'+s]+B['PU']*[k,1,1]*.28, 'thigh'+s: J['shin'+s], 'shin'+s: J['foot'+s], 'foot'+s: J['foot'+s]+V(0,-.45,-.1)})
    for n in BONES: e = ar.data.edit_bones.new(n); e.head, e.tail = J[n], ends[n]; e.parent = ar.data.edit_bones[PARENT[n]] if PARENT[n] else None
    bpy.ops.object.mode_set(mode='OBJECT')
    o = bpy.data.objects['Panda']; co = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get('co', co); W = G['weights'](co.reshape(-1, 3).astype(float))
    for i, n in enumerate(BONES):
        g = o.vertex_groups.new(name=n)
        for lv in range(1, 33):                                            # 32 weight steps, written in bulk
            idx = np.nonzero(np.round(W[:, i]*32) == lv)[0]
            if len(idx): g.add(idx.tolist(), lv/32, 'REPLACE')
    co = co.reshape(-1, 3).astype(float); o.shape_key_add(name='Basis'); o.shape_key_add(name='Scruff').data.foreach_set('co', (co+tent(co)).astype(np.float32).ravel())
    m = o.modifiers.new('Skeleton', 'ARMATURE'); m.object = ar
    bpy.context.view_layer.update()
    for q in col.objects:
        if q.name.startswith(('Eye','Pupil','Glint','Nose','Mouth','SleepLids','JoyLids','OpenMouth','Tongue')): FACE[q.name] = np.array(q.matrix_world)
    return ar
FACE = {}
def apply(p, frame=None):
    D = solve(p); ar = bpy.data.objects['Skeleton']; M = {}
    for n in BONES:
        b = ar.data.bones[n]; M[n] = Matrix(D[n])@b.matrix_local; pa = PARENT[n]; kw = {'parent_matrix': M[pa], 'parent_matrix_local': ar.data.bones[pa].matrix_local} if pa else {}
        pb = ar.pose.bones[n]; pb.rotation_mode = 'QUATERNION'; pb.matrix_basis = b.convert_local_to_pose(M[n], b.matrix_local, invert=True, **kw)
        if frame is not None: pb.keyframe_insert('location', frame=frame); pb.keyframe_insert('rotation_quaternion', frame=frame)
    T = np.stack([D[n][:3] for n in BONES]).reshape(len(BONES), 12)
    pull = p.get('scruff', 0.); bpy.data.objects['Panda'].data.shape_keys.key_blocks['Scruff'].value = pull
    for name, (C, W) in G['REST'].items():
        if pull: C = C+tent(C[:, :1])*pull
        X = (W@T).reshape(-1, 3, 4); Q = np.einsum('nij,nkj->nki', X[:,:,:3], C)+X[:,None,:,3]; c = bpy.data.objects[name].data
        c.attributes['position'].data.foreach_set('vector', Q.astype(np.float32).ravel()); c.update_tag()
    joy, asleep, chew = p.get('joy', False), p.get('asleep', False), p.get('chew', False); blank, wail = p.get('blank', False), p.get('wail', 0); shut = joy or asleep or blank; chew = chew or wail > 0; stalk(p.get('stalk')); jetpack(D['chest'] if p.get('pack') else None)
    for n, m in FACE.items(): q = bpy.data.objects[n]; q.matrix_world = Matrix(D['head']@m)@(Matrix.Diagonal((1.55, 2.0*wail, 1., 1)) if wail and n == 'OpenMouth' else Matrix()); q.hide_render = q.hide_viewport = shut if n.startswith(('Eye','Pupil','Glint')) else (not joy if n.startswith('JoyLids') else not asleep if n.startswith('SleepLids') else not (joy or chew) if n.startswith(('OpenMouth','Tongue')) else wail > 0 if n.startswith('Mouth') else False)
    bpy.data.objects['FurLids'].hide_render = bpy.data.objects['FurLids'].hide_viewport = not shut
    bpy.context.view_layer.update(); return D
NOZZLES = [(.86, .22, .40), (-.86, .22, .40)]
def jetpack(M):
    o = bpy.data.objects.get('Jetpack')
    if M is not None and not o:
        import bmesh; me = bpy.data.meshes.new('Jetpack'); bm = bmesh.new()
        def ring(x, prof, mat_i):                                          # turned shape: (radius, height) pairs
            n0 = len(bm.faces); N = 40; V_ = [[bm.verts.new((x+r*math.cos(2*math.pi*j/N), .22+r*math.sin(2*math.pi*j/N), z-.22)) for j in range(N)] for r, z in prof]
            for a, b in zip(V_, V_[1:]):
                for j in range(N): fc = bm.faces.new((a[j], a[(j+1)%N], b[(j+1)%N], b[j])); fc.smooth = True; fc.material_index = mat_i
        for x in (.86, -.86):
            ring(x, [(.02,.78),(.185,.78),(.20,.80),(.20,1.30),(.19,1.32)], 0); ring(x, [(.205,1.0),(.21,1.01),(.21,1.10),(.205,1.11)], 1)
            ring(x, [(.20,1.31),(.195,1.38),(.16,1.48),(.10,1.56),(.03,1.60),(.001,1.602)], 1); ring(x, [(.09,.79),(.10,.74),(.15,.64),(.155,.62),(.13,.62),(.07,.74)], 2)
        for q in (('JetWhite', (.80,.82,.84), .25), ('JetRed', (.75,.05,.04), .28), ('JetDark', (.06,.065,.075), .35)): me.materials.append(B['mat'](q[0], q[1], q[2], .6)[0])
        bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('Jetpack', me); bpy.data.collections['PandaRig'].objects.link(o)
    if o:
        o.hide_render = o.hide_viewport = M is None
        if M is not None: o.matrix_world = Matrix(M)
def spots(D, anim):
    # where the app has to draw tears, swirls and flames: pixels in a 436 x 480 frame
    from bpy_extras.object_utils import world_to_camera_view as wc
    sc = bpy.context.scene; f = lambda q: (lambda c: [round(c.x*436, 1), round((1-c.y)*480, 1)])(wc(sc, sc.camera, Vector(q)))
    if anim == 'jet': return [f(at(D['chest'], V(*q))) for q in NOZZLES]
    c = [np.mean([np.array(FACE[n])[:3,3] for n in FACE if n.startswith('Eye') and np.array(FACE[n])[0,3]*k > 0], 0) for k in (-1, 1)]; return [f(at(D['head'], q)) for q in c]
def stalk(want):
    # the short bamboo he eats, hangs from or hugs: (sections, leaf size, place)
    n, leaf, M = want or (0, 1, None); name = f'Snack{n}'; o = bpy.data.objects.get(name); end = -.44+.42*n
    for q in bpy.data.objects:
        if q.name.startswith('Snack'): q.hide_render = q.hide_viewport = q.name != name
    if want and not o:
        import bmesh; me = bpy.data.meshes.new(name); bm = bmesh.new()
        def tube(x0, x1, r0, r1): bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=r0, radius2=r1, depth=x1-x0, matrix=Matrix.Translation(((x0+x1)/2, 0, 0))@Matrix.Rotation(math.pi/2, 4, 'Y'))
        for i in range(n): tube(-.42+i*.42, i*.42, .062, .062); tube(i*.42-.018, i*.42+.018, .074, .074)
        me.materials.append(B['mat']('SnackStem', (.20,.42,.055), .35, .2)[0]); me.materials.append(B['mat']('SnackLeaf', (.10,.30,.03), .5)[0]); nf = len(bm.faces)
        for ang, ln, y in ((.80, .46, -.1), (.22, .56, .06), (-.38, .52, -.05), (-.95, .40, .08)):
            prev = None; ln *= leaf
            for i in range(11):
                u = i/10; w = .075*leaf*math.sin(math.pi*min(1, u**.6))**.8+.002; x, z = end+ln*u*math.cos(ang), ln*u*math.sin(ang)-.10*leaf*u*u
                cur = [bm.verts.new((x-w*math.sin(ang)*q, y*u-.03*abs(q), z+w*math.cos(ang)*q)) for q in (-1, 0, 1)]
                if prev:
                    for q in (0, 1): fc = bm.faces.new((prev[q], prev[q+1], cur[q+1], cur[q])); fc.material_index = 1; fc.smooth = True
                prev = cur
        bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.data.collections['PandaRig'].objects.link(o)
    if want: o.matrix_world = M
def holdout_pole(on):
    o = bpy.data.objects.get('PoleGuide')
    if on and not o:
        bpy.ops.mesh.primitive_cylinder_add(radius=.150, depth=14, location=(0, POLE_Y, 1.5), vertices=48); o = bpy.context.object; o.name = 'PoleGuide'; o.is_holdout = True
    if o: o.hide_render = not on
WIDTH, MID = 4.0, (0, -.05, 1.62)                                          # sprite is 4.0 x 4.4 units
def shoot(anim, out, px, samples, frames=None):
    fn, n, az, pole = ANIM[anim]; os.makedirs(out, exist_ok=True); holdout_pole(pole); G['aim'](az, .05, 9, MID, ortho=WIDTH*1.1)
    for i in (frames if frames is not None else range(n)):
        D = apply(fn(i/n)); print('SPOTS', anim, i, spots(D, anim)) if anim in ('dizzy', 'cry', 'jet') else None; G['render'](os.path.join(out, f'{anim}_{i:02d}.png'), px, samples)
def gpu():
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = True
if __name__ == '__main__' and '--' in sys.argv:
    a = sys.argv[sys.argv.index('--')+1:]; gpu(); setup()
    for an in a[0].split(','): shoot(an, a[1], int(a[2]), int(a[3]), [int(q) for q in a[4].split(',')] if len(a) > 4 else None)
