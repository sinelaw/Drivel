import json,numpy as np,struct,base64,io
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage
B='/tmp/dl/mh/ara3d-data/package/assets/textures/';R=json.load(open('/tmp/bake/raw.json'));S=512
SLOT=dict(outfit=(0,0,288,320),head=(288,0,224,224),hair=(288,224,224,192),skin=(0,320,192,192),shoes=(192,320,96,96),hat=(192,416,96,96),eyes=(288,416,48,48),brow=(336,416,96,48),phone=(432,416,80,96))
cols=4;rows=3;A=Image.new('RGBA',(S*cols,S*rows),(60,50,45,0))
KIND=dict(male_casualsuit02='tee',female_casualsuit01='tee',male_casualsuit04='tee',female_casualsuit02='tee',female_sportsuit01='tee',male_casualsuit06='tee')
def phone():
    im=Image.new('RGBA',(256,256),(14,15,17,255));d=ImageDraw.Draw(im);d.rounded_rectangle((6,6,249,121),12,fill=(30,33,37,255));d.rounded_rectangle((14,16,66,70),14,fill=(12,13,15,255))
    for x,y in((28,30),(52,30),(28,54)): d.ellipse((x-9,y-9,x+9,y+9),fill=(52,60,72,255),outline=(90,94,98,255))
    d.rectangle((10,136,245,248),fill=(120,150,170,255));d.rectangle((10,200,245,248),fill=(70,84,62,255));return im
def drawn(tris,W,H,grow):
    k=Image.new('L',(W,H),0);d=ImageDraw.Draw(k)
    for t in tris: d.polygon([(u*W,(1-v)*H) for u,v in t],fill=255,outline=255)
    a=np.asarray(k)>0;return ndimage.binary_dilation(a,iterations=grow) if grow>0 else ndimage.binary_erosion(a,iterations=-grow)
def dye(im,m):
    """Printed shirts become plain cloth in grey, marked by a lower alpha, so that every spectator can wear their own colour. m: where the shirt is"""
    x=np.asarray(im.convert('RGB')).astype(np.float32);H,W=x.shape[:2];l=x.max(2);med=np.median(l[m&(l>40)]);hsv=np.asarray(im.convert('HSV'));print_=m&((hsv[...,1]<110)|(hsv[...,0]<100))
    l=np.where(m&~print_,l,med);soft=ndimage.gaussian_filter(l,W/60);g=(soft/med*190).clip(120,235)
    x[m]=g[m][:,None];a=np.full((H,W,1),255,np.float32);a[m]=205;return Image.fromarray(np.concatenate([x,a],2).astype(np.uint8),'RGBA')
def bleed(im,tris):
    """The drawings end in pale outlines. The colour a little inside each piece is spread over its edge, so that no outline shows on the body."""
    W,H=im.size;core=drawn(tris,W,H,-max(2,W//110));edge=drawn(tris,W,H,max(3,W//60));_,(iy,ix)=ndimage.distance_transform_edt(~core,return_indices=True);yy,xx=np.mgrid[0:H,0:W];near=np.hypot(iy-yy,ix-xx)<W/40;x=np.asarray(im).copy();c=x[...,:3].astype(int);m=edge&~core&near&(c.min(2)>150)&(c.max(2)-c.min(2)<45)&(c.sum(2)>x[iy,ix][...,:3].astype(int).sum(2)+60);x[m]=x[iy[m],ix[m]];return Image.fromarray(x,'RGBA')
for n,p in enumerate(R['people']):
    ox,oy=(n%cols)*S,(n//cols)*S;UV=np.array(p['UV']).reshape(-1,2);NU=UV.copy()
    for i in p['info']:
        x,y,w,h=SLOT[i['name']];u0,v0,u1,v1=i['uv'];im=phone() if i['name']=='phone' else Image.open(B+i['tex']);im=im.convert('RGBA');t=p['tint'].get(i['name'])
        tee=i['name']=='outfit' and any(k in i['tex'] for k in KIND)
        T=np.array(p['IDX']).reshape(-1,3);own=T[(T[:,0]>=i['v0'])&(T[:,0]<i['v1'])]
        if i['name'] in('outfit','skin','shoes'): im=im.resize((1024,1024),Image.LANCZOS);im=bleed(im,UV[own])
        if tee: top=np.zeros(len(UV),bool);top[p['TOP']]=True;im=dye(im,drawn(UV[own[top[own].all(1)]],*im.size,6))
        tone=p.get('tone')
        if tone and i['name'] in('hair','brow'): a=np.asarray(im).astype(np.float32);l=a[...,:3].mean(2,keepdims=True);k=a[...,3:]/255;a[...,:3]=l/max(1,(l*k).sum()/max(1,k.sum()))*np.array(tone)*(.62 if i['name']=='brow' else 1);im=Image.fromarray(a.clip(0,255).astype(np.uint8),'RGBA')
        W,H=im.size;u0,v0,u1,v1=[min(1,max(0,q)) for q in(u0,v0,u1,v1)]
        if i['name'] in('hair','brow'):                       # bleed colour under transparent texels so edges do not go pale
            a=np.asarray(im).astype(np.float32);al=a[...,3:]/255;mean=(a[...,:3]*al).sum((0,1))/max(1,al.sum());a[...,:3]=a[...,:3]*np.minimum(1,al*1.6)+mean*(1-np.minimum(1,al*1.6));im=Image.fromarray(a.clip(0,255).astype(np.uint8),'RGBA')
        # keep only the texture the visible surface uses
        mk=Image.new('L',(512,512),0);d=ImageDraw.Draw(mk);q=UV*[512,-512]+[0,512];T=np.array(p['IDX']).reshape(-1,3)
        for t3 in T[(T[:,0]>=i['v0'])&(T[:,0]<i['v1'])]: d.polygon([tuple(q[k]) for k in t3],fill=255,outline=255)
        mk=mk.filter(ImageFilter.MaxFilter(9)).resize((W,H));fl=np.asarray(im).astype(np.float32);mm=np.asarray(mk)>0;avg=fl[mm][:,:4].mean(0) if mm.any() else np.zeros(4);avg=np.append(avg[:3],205) if tee else avg;fl=np.where(mm[...,None],fl,avg if i['name'] not in('hair','brow') else avg*[1,1,1,0]);im=Image.fromarray(fl.astype(np.uint8),'RGBA')
        pad=2;box=(u0*W,(1-v1)*H,u1*W,(1-v0)*H)
        c=im.resize((w-2*pad,h-2*pad),Image.LANCZOS,box=box,reducing_gap=3)
        if i['name'] not in('hair','brow') and not tee: c.putalpha(255)
        big=Image.fromarray(np.pad(np.asarray(c),((pad,pad),(pad,pad),(0,0)),'edge'),'RGBA');A.paste(big,(ox+x,oy+y))
        a,b=i['v0'],i['v1'];q=UV[a:b].clip(0,1)
        NU[a:b,0]=(ox+x+pad+(q[:,0]-u0)/(u1-u0+1e-9)*(w-2*pad))/(S*cols);NU[a:b,1]=(oy+y+pad+(v1-q[:,1])/(v1-v0+1e-9)*(h-2*pad))/(S*rows)
    p['UV']=NU
f=io.BytesIO();A.save(f,'WEBP',quality=80,method=6,alpha_quality=100,exact=False);A.convert('RGB').save('/tmp/shots/atlas.jpg',quality=80)
# geometry: per vertex 20 bytes
blob=bytearray();meta=[]
for p in R['people']:
    P=np.array(p['POS']).reshape(-1,3);N=np.array(p['NOR']).reshape(-1,3);n=len(P);BI=np.array(p['BI'],np.uint8).reshape(-1,4);BW=np.array(p['BW']).reshape(-1,4)
    w=np.round(BW*255).astype(int);w[:,0]=255-w[:,1:].sum(1)
    v=np.zeros(n,dtype=[('p','<i2',3),('u','<u2',2),('n','i1',3),('i','u1',4),('w','u1',3)]);v['p']=np.round(P*10000);v['u']=np.round(p['UV']*65535);v['n']=np.round(N*127);v['i']=BI;v['w']=w[:,:3]   # the fourth weight is what is left
    I=np.array(p['IDX'],'<u2');o=len(blob);blob+=v.tobytes();oi=len(blob);blob+=I.tobytes()
    while len(blob)%4:blob+=b'\0'
    hair=[i for i in p['info'] if i['name']=='head'][0]
    meta.append(dict(id=p['id'],sex=p['sex'],v=[o,n],i=[oi,len(I)],J=[[round(a,4) for a in j] for j in p['J']],tips={k:[round(a,4) for a in t] for k,t in p['tips'].items()},H=round(p['H'],3)))
print('verts',v.dtype.itemsize,'geometry',len(blob),'atlas',len(f.getvalue()))
open('/tmp/sim/js/peopledata.js','w').write('/* Twelve rigged people baked from the MakeHuman base mesh, clothes, hair and skins (makehumancommunity.org), all released as CC0 1.0. Made by tools/people. */\n(function () {\n  const PeopleData = '+json.dumps(dict(bones=R['bones'],people=meta,geo=base64.b64encode(blob).decode(),atlas=[S*cols,S*rows],map='data:image/webp;base64,'+base64.b64encode(f.getvalue()).decode()),separators=(',',':'))+';\n  window.PeopleData = PeopleData;\n})();\n')
