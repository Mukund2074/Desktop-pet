"""Tall bamboo in the same scale and camera as the climbing panda. Usage: Blender -b --factory-startup -P bamboo.py -- <out.png> <px per unit>"""
import bpy, os, sys, math, numpy as np
sys.argv, args = sys.argv[:1], sys.argv[sys.argv.index('--')+1:]
HERE = os.path.dirname(os.path.abspath(__file__)); G = {'__name__': 'rig_lib', '__file__': os.path.join(HERE, 'rig_panda.py')}
exec(compile(open(G['__file__']).read(), G['__file__'], 'exec'), G)
HEIGHT, RAD, STEP = 11.8, .150, 1.18; rng = np.random.default_rng(5); B = G['B']; Y = G['POLE_Y']
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
col = bpy.data.collections.new('Studio'); bpy.context.scene.collection.children.link(col); B['studio'](col); bpy.context.scene.view_settings.look = 'AgX - Medium High Contrast'
def mat(name, ramp, rough, trans=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = .25; b.inputs['Coat Roughness'].default_value = .3
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'v'; r = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(a.outputs['Fac'], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color'])
    e = r.color_ramp.elements
    while len(e) < len(ramp): e.new(.5)
    for q, (pos, c) in zip(e, ramp): q.position = pos; q.color = (*c, 1)
    return m
culm = mat('Culm', [(0,(.55,.56,.26)), (.05,(.09,.22,.03)), (.16,(.15,.36,.04)), (.85,(.22,.44,.055)), (.96,(.38,.50,.12)), (1,(.10,.16,.04))], .34)
leaf = mat('Leaf', [(0,(.07,.20,.025)), (.5,(.15,.36,.045)), (1,(.30,.52,.10))], .45)
def mesh(name, v, f, a, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.attributes.new('v', 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(a, np.float32)); me.materials.append(m)
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
# canes: gently waisted sections with raised rings
rings, N = [], 40; nseg = round(HEIGHT/STEP)
for i in range(nseg):
    for t in (0, .012, .03, .06, .12, .5, .88, .94, .97, .985, 1):
        k = 1+.16*math.exp(-((t-.012)/.016)**2)+.20*math.exp(-((t-.985)/.013)**2)-.16*math.exp(-((t-.0)/.008)**2)-.035*math.sin(math.pi*t); z = (i+t)*STEP
        rings.append((z, RAD*k*(1-.10*max(0, z/HEIGHT-.8)/.2), t))
v = [(r*math.cos(2*math.pi*j/N), r*math.sin(2*math.pi*j/N), z) for z, r, t in rings for j in range(N)]; f = [(i*N+j, i*N+(j+1)%N, (i+1)*N+(j+1)%N, (i+1)*N+j) for i in range(len(rings)-1) for j in range(N)]
top = len(v); v.append((0, 0, HEIGHT+.02)); f += [((len(rings)-1)*N+j, (len(rings)-1)*N+(j+1)%N, top) for j in range(N)]
mesh('Bamboo', v, f, [t for z, r, t in rings for j in range(N)]+[0], culm)
def blade(o, d, length, width, droop):
    d = np.array(d, float); d /= np.linalg.norm(d); s = np.cross(d, [0,0,1.]); s /= np.linalg.norm(s)+1e-6; roll = rng.uniform(-.7, .7); s = s*math.cos(roll)+np.cross(d, s)*math.sin(roll); up = np.cross(s, d); V, F, A = [], [], []; M = 12
    for i in range(M+1):
        t = i/M; w = width*(math.sin(math.pi*min(1, t**.62))**.8)*(1-t*.15)+.002; c = o+d*length*t+np.array([0,0,-1.])*droop*length*t*t
        for q in (-1, 0, 1): V.append(tuple(c+s*w*q+up*w*.35*abs(q))); A.append(np.clip(.25+.5*t+.22*(q == 0)+rng.normal(0,.03), 0, 1))
    F = [(i*3+j, i*3+j+1, i*3+j+4, i*3+j+3) for i in range(M) for j in (0, 1)]; mesh('Blade', V, F, A, leaf)
def twig(z, az, size, n):
    """side branch with a fan of leaves"""
    o = np.array([RAD*.9*math.cos(az), RAD*.9*math.sin(az), z]); d = np.array([math.cos(az)*.85, math.sin(az)*.85, .62]); d /= np.linalg.norm(d); L = size*.75; P = [o+d*L*t+np.array([0,0,-.16*L])*t*t for t in np.linspace(0, 1, 9)]
    V, A = [], []; s = np.cross(d, [0,0,1.]); s /= np.linalg.norm(s); u = np.cross(s, d)
    for i, c in enumerate(P):
        for j in range(8): a = j*math.pi/4; V.append(tuple(c+(s*math.cos(a)+u*math.sin(a))*(.026-.017*i/8))); A.append(.4)
    mesh('Twig', V, [(i*8+j, i*8+(j+1)%8, i*8+8+(j+1)%8, i*8+8+j) for i in range(8) for j in range(8)], A, culm)
    n += 3
    for i in range(n):
        q = P[3+(i*5)//max(1, n-1)] if n > 1 else P[-1]; a = az+(-1)**i*rng.uniform(.25, .95); blade(q, (math.cos(a), math.sin(a), rng.uniform(-.25, .55)), size*rng.uniform(.62, .95), size*.088, rng.uniform(.12, .4))
AZ = G['ANIM']['climb'][2]; left = math.pi+AZ; right = AZ                    # screen directions; the panda climbs on the right side
for z, a, s, n in ((2*STEP, left+.35, 1.0, 5), (4*STEP, left-.45, 1.15, 6), (6*STEP, left+.25, 1.15, 6), (8*STEP, left-.3, 1.2, 7), (9*STEP, left+.5, 1.2, 7), (9*STEP, right-.3, 1.0, 6), (10*STEP-.05, right+.35, 1.15, 7), (10*STEP-.05, left, 1.2, 7), (10*STEP-.03, right-1.3, 1.0, 6), (10*STEP-.03, left-1.1, 1.0, 5)): twig(z, a, s, n)
sc = bpy.context.scene; W, H = 4.4, HEIGHT+1.5; G['G']['aim'](AZ, 0., 30, (0, 0, H/2), ortho=max(W, H)); px = float(args[1])
c = bpy.data.objects['Cam'].data; c.clip_end = 100
for l in [o for o in bpy.data.objects if o.type == 'LIGHT']: l.location.z = l.location.z; l.data.energy *= .0
for loc, e, size in (((-3.2,-4.6), 520, 9), ((4.5,-3.5), 90, 9), ((2.2,4.2), 420, 8)):
    l = bpy.data.lights.new('L', 'AREA'); l.shape = 'RECTANGLE'; l.size = 2.5; l.size_y = 13; l.energy = e; o = bpy.data.objects.new('L', l); sc.collection.objects.link(o)
    x, y = loc; o.location = (x*math.cos(AZ)-y*math.sin(AZ), x*math.sin(AZ)+y*math.cos(AZ), 6.5); o.rotation_euler = (G['Vector']((0,0,6.5))-o.location).to_track_quat('-Z', 'Y').to_euler()
G['gpu'](); sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = int(W*px), int(H*px); sc.render.filepath = args[0]; bpy.ops.render.render(write_still=True)
print('bamboo', sc.render.resolution_x, sc.render.resolution_y)
