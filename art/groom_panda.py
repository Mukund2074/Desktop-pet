"""Grows soft fur on the current (possibly posed) Panda mesh. Same seed = same hairs, so it is stable between poses."""
import bpy, numpy as np, os, time
from mathutils import kdtree
HERE = os.path.dirname(os.path.abspath(__file__))
B = {'__name__': 'panda_lib', '__file__': os.path.join(HERE, 'build_panda.py')}
exec(compile(open(B['__file__']).read(), B['__file__'], 'exec'), B)
parts, ss, HEAD, EYE = B['parts'], B['ss'], B['HEAD'], B['EYE']
COUNT, SEG = 460000, 6
unit = lambda v: v/(np.linalg.norm(v, axis=1, keepdims=True)+1e-9)

def noise3(p, seed):
    """cheap smooth noise: sum of random waves"""
    r = np.random.default_rng(seed); out = np.zeros((len(p), 3))
    for _ in range(10):
        k = r.normal(size=3); k *= r.uniform(4, 11)/np.linalg.norm(k); out += np.sin(p@k + r.uniform(0, 6.28))[:, None]*r.normal(size=3)
    return out/5

def sample(me):
    me.calc_loop_triangles(); nt = len(me.loop_triangles); nv = len(me.vertices)
    tri = np.empty(nt*3, np.int32); me.loop_triangles.foreach_get('vertices', tri); tri = tri.reshape(-1, 3)
    co = np.empty(nv*3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(float)
    no = np.empty(nv*3, np.float32); me.vertex_normals.foreach_get('vector', no); no = no.reshape(-1, 3).astype(float)
    bk = np.empty(nv, np.float32); me.attributes['black'].data.foreach_get('value', bk)
    a = np.linalg.norm(np.cross(co[tri[:,1]]-co[tri[:,0]], co[tri[:,2]]-co[tri[:,0]]), axis=1)
    r = np.random.default_rng(11); t = tri[r.choice(nt, COUNT, p=a/a.sum())]
    u, v = r.random(COUNT), r.random(COUNT); f = u+v > 1; u[f], v[f] = 1-u[f], 1-v[f]; w = np.stack([1-u-v, u, v], 1)[:, :, None]
    return (co[t]*w).sum(1), unit((no[t]*w).sum(1)), (bk[t]*w[:, :, 0]).sum(1), r

def groom():
    t0 = time.time(); o = bpy.data.objects['Panda']; P, N, blk, rng = sample(o.data)
    x, y, z = np.abs(P[:,0]), P[:,1], P[:,2]; side = np.sign(P[:,0]); head, ear, torso, arm, leg = parts((x, y, z))
    wh = 1-ss(-.02, .10, head-np.minimum(torso, np.minimum(arm, leg)))   # 1 on head
    we = 1-ss(-.02, .05, ear-head); we = we*(z > HEAD[2]+.11); wa = (1-ss(-.03, .08, arm-np.minimum(torso, leg)))*(1-wh); wl = (1-ss(-.03, .08, leg-np.minimum(torso, arm)))*(1-wh)
    nose = np.array([0, -1.12, HEAD[2]-.16])
    flow = np.tile([0., .12, -1.], (COUNT, 1))
    mixin = lambda f, v, w: f*(1-w[:, None]) + v*w[:, None]
    flow = mixin(flow, np.stack([side*.45, np.full(COUNT, -.45), np.full(COUNT, -.8)], 1), wa)
    flow = mixin(flow, np.stack([side*.08, np.full(COUNT, -.35), np.full(COUNT, -.8)], 1), wl)
    flow = mixin(flow, unit(P-nose)+np.array([0, .25, -.18]), wh)
    ec = np.array([.70, .02, HEAD[2]+.42]); flow = mixin(flow, unit(np.stack([(x-ec[0])*side, y*.3, z-ec[2]], 1)), we)
    ex, ez = x-EYE[0], z-EYE[1]; de = np.where(y < -.3, np.sqrt(ex**2+ez**2), 9.)
    flow = mixin(flow, unit(np.stack([ex*side, np.zeros(COUNT), ez], 1)), 1-ss(.18, .34, de))
    flow = unit(flow)+noise3(P, 3)*.13+noise3(P*2.6, 4)*.05
    tan = unit(flow-N*(flow*N).sum(1, keepdims=True))

    L = np.full(COUNT, .115)
    L = L*(1-wh)+.100*wh; cheek = np.exp(-((x-.80)**2+(z-HEAD[2]+.34)**2)/.10)*wh; L += cheek*.04
    L = L*(1-wa*.18)*(1-wl*.22); L = L*(1-we)+.080*we
    dn = np.linalg.norm(P-nose, axis=1); L *= .20+.80*ss(.10, .62, dn); L *= .30+.70*ss(.17, .40, de)
    L *= np.where(z < .05, .25, 1); crown = np.exp(-(x**2+(y+.12)**2)/.018)*(z > HEAD[2]+.58); L += crown*.09
    hand, sole = B['pads']((x, y, z)); at_pad = np.minimum(hand, sole)
    paw = np.maximum(1-ss(.10, .34, np.sqrt(((np.stack([x, y, z], 1)-B['PAW'])**2).sum(1))), 1-ss(.12, .36, np.sqrt(((np.stack([x, y, z], 1)-B['FOOT'])**2).sum(1)))); L *= 1-.55*paw
    L *= rng.uniform(.45, 1.1, COUNT)
    lift = .40+rng.normal(0, .15, COUNT)+crown*.5+we*.12
    side_v = np.cross(N, tan); bend = rng.normal(0, .20, COUNT)

    t = np.linspace(0, 1, SEG)[None, :, None]
    up, along = lift[:, None, None]*(t-.42*t**2)*1.25, (.55*t+.45*t**2)*(1-lift[:, None, None]*.35)
    C = P[:, None]+L[:, None, None]*(N[:, None]*up+tan[:, None]*along+side_v[:, None]*bend[:, None, None]*t**2)
    # soft tufts: tips lean gently toward a neighbour strand
    guides = rng.choice(COUNT, COUNT//70, replace=False); kd = kdtree.KDTree(len(guides))
    for i, g in enumerate(guides): kd.insert(P[g], i)
    kd.balance(); near = guides[np.fromiter((kd.find(q)[1] for q in P), int, COUNT)]
    ok = np.linalg.norm(P-P[near], axis=1) < .09; amt = (.05*ok*rng.uniform(.5, 1, COUNT))[:, None, None]
    Rel = C[near]-P[near][:, None]; Rel *= (L/L[near])[:, None, None]; C += (P[near][:, None]+Rel-C)*amt*t**1.5
    body_ok = (at_pad > 1.0) & ~((np.linalg.norm((P-np.array([0,-1.10,HEAD[2]-.20]))*[1,.7,1.3], axis=1) < .11))
    W = weights(P); vary = rng.random(COUNT); tone = np.clip(blk+rng.normal(0, .07, COUNT)*(blk*(1-blk)*4), 0, 1)
    bl = np.exp(-(((x-.63)/.20)**2+((z-HEAD[2]+.555)/.12)**2))*(y < 0)*(1-blk)
    for name, keep in (('Fur', body_ok & (de > .150)), ('FurLids', body_ok & (de <= .150))):
        curves(name, C[keep], tone[keep], bl[keep], vary[keep]); REST[name] = (C[keep], W[keep])
    print('hairs', COUNT, 'in', round(time.time()-t0, 1), 's')

REST = {}
def curves(name, C, tone, blush, vary):
    n = len(C); old = bpy.data.objects.get(name)
    if old: d = old.data; bpy.data.objects.remove(old, do_unlink=True); bpy.data.hair_curves.remove(d)
    hc = bpy.data.hair_curves.new(name); hc.add_curves([SEG]*n)
    hc.attributes['position'].data.foreach_set('vector', C.astype(np.float32).ravel())
    rad = .0017*(1-.90*np.linspace(0, 1, SEG)**1.4); at = hc.attributes.get('radius') or hc.attributes.new('radius', 'FLOAT', 'POINT')
    at.data.foreach_set('value', np.tile(rad, n).astype(np.float32))
    for k, v in (('tone', tone), ('blush', blush), ('vary', vary)): hc.attributes.new(k, 'FLOAT', 'CURVE').data.foreach_set('value', v.astype(np.float32))
    hc.materials.append(fur_mat()); bpy.data.collections['PandaRig'].objects.link(bpy.data.objects.new(name, hc))

BONES = ['hips','chest','head']+[b+s for s in 'LR' for b in ('uparm','forearm','hand','thigh','shin','foot')]
def weights(P):
    """smooth skin weights straight from the sculpt, so hair and skin always bend together"""
    x, y, z = np.abs(P[:,0]), P[:,1], P[:,2]; head, ear, torso, arm, leg = parts((x, y, z))
    _, ta = B['limb']((x, y, z), B['ARM'], True); _, tl = B['limb']((x, y, z), B['LEG'], True)
    ds = np.stack([np.minimum(head, ear), torso, arm, leg], 1); ds = ds-ds.min(1, keepdims=True); r = np.exp(-ds/np.array([.035, .06, .042, .05])); r[:, 2:] *= ss(.0, .24, x)[:, None]; r /= r.sum(1, keepdims=True)
    W = np.zeros((len(P), len(BONES))); k = {b: i for i, b in enumerate(BONES)}; up = ss(.80, 1.28, z)
    W[:, k['head']] = r[:, 0]; W[:, k['chest']] = r[:, 1]*up; W[:, k['hips']] = r[:, 1]*(1-up)
    e, w = ss(1.35, 2.65, ta), ss(3.6, 4.5, ta); kn, an = ss(.25, 1.75, tl), ss(1.5, 2.7, tl)
    for s, on in (('L', P[:,0] >= 0), ('R', P[:,0] < 0)):
        W[:, k['uparm'+s]] = r[:, 2]*(1-e)*on; W[:, k['forearm'+s]] = r[:, 2]*e*(1-w)*on; W[:, k['hand'+s]] = r[:, 2]*w*on
        W[:, k['thigh'+s]] = r[:, 3]*(1-kn)*on; W[:, k['shin'+s]] = r[:, 3]*kn*(1-an)*on; W[:, k['foot'+s]] = r[:, 3]*an*on
    return W/W.sum(1, keepdims=True)

def fur_mat():
    m = bpy.data.materials.get('FurHair') or bpy.data.materials.new('FurHair'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    new = nt.nodes.new; out = new('ShaderNodeOutputMaterial'); h = new('ShaderNodeBsdfHairPrincipled')
    try: h.parametrization = 'COLOR'
    except TypeError as e: print(e)
    rgba = lambda ss_: [s for s in ss_ if s.type == 'RGBA']
    def mix(a, b, f):
        k = new('ShaderNodeMix'); k.data_type = 'RGBA'; i = rgba(k.inputs)
        for sock, v in zip(i, (a, b)):
            if isinstance(v, tuple): sock.default_value = (*v, 1)
            else: nt.links.new(v, sock)
        nt.links.new(f, k.inputs[0]); return rgba(k.outputs)[0]
    at = new('ShaderNodeAttribute'); at.attribute_name = 'tone'; va = new('ShaderNodeAttribute'); va.attribute_name = 'vary'
    white = mix((.965,.94,.895), (.92,.875,.81), va.outputs['Fac']); dark = mix((.0135,.0122,.0145), (.018,.0165,.0195), va.outputs['Fac'])
    bu = new('ShaderNodeAttribute'); bu.attribute_name = 'blush'; mu = new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 1.; nt.links.new(bu.outputs['Fac'], mu.inputs[0])
    white = mix(white, (.95,.30,.32), mu.outputs[0])
    nt.links.new(mix(white, dark, at.outputs['Fac']), h.inputs['Color'])
    for k, v in (('Roughness', .62), ('Radial Roughness', .75), ('Coat', 0.), ('Random Roughness', .2)):
        if k in h.inputs: h.inputs[k].default_value = v
    nt.links.new(h.outputs[0], out.inputs['Surface']); return m

def aim(az=0., el=.06, dist=7.95, at=(0, -.05, 1.42), ortho=None):
    import math as _m
    for o in bpy.data.collections['Studio'].objects:                       # the light turns with the camera
        if o.type == 'LIGHT':
            r = o.get('rest') or (*o.location, *o.rotation_euler); o['rest'] = list(r)
            o.location = (r[0]*_m.cos(az)-r[1]*_m.sin(az), r[0]*_m.sin(az)+r[1]*_m.cos(az), r[2]); o.rotation_euler = (r[3], r[4], r[5]+az)
    cd = bpy.data.objects['Cam'].data; cd.type = 'ORTHO' if ortho else 'PERSP'
    if ortho: cd.ortho_scale = ortho
    from mathutils import Vector
    import math
    c = bpy.data.objects['Cam']; at = Vector(at); c.location = at+Vector((math.sin(az)*math.cos(el), -math.cos(az)*math.cos(el), math.sin(el)))*dist
    c.rotation_euler = (at-c.location).to_track_quat('-Z', 'Y').to_euler()

def render(path, px=900, samples=96):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'GPU'; c.samples = samples; c.use_denoising = True
    c.max_bounces = 16; c.transmission_bounces = 14; c.glossy_bounces = 14; sc.render.resolution_x = px; sc.render.resolution_y = int(px*1.1); sc.render.resolution_percentage = 100
    sc.render.filepath = path; t0 = time.time(); bpy.ops.render.render(write_still=True); print('rendered in', round(time.time()-t0, 1), 's')
