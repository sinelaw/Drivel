import sys,os,json,numpy as np,struct,base64,io
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage
B='/tmp/dl/mh/ara3d-data/package/assets/textures/';R=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'raw.json'));HERE=os.path.dirname(os.path.abspath(__file__));C={c['id']:c for c in json.load(open(HERE+'/cast.json'))};S=512
SLOT=dict(outfit=(0,0,288,320),head=(288,0,224,224),hair=(288,224,224,192),skin=(0,320,192,192),shoes=(192,320,96,96),hat=(192,416,96,96),eyes=(288,416,48,48),brow=(336,416,96,48),phone=(432,416,80,96))
cols=4;rows=3;A=Image.new('RGBA',(S*cols,S*rows),(60,50,45,0))
"""Which parts of each outfit take the wearer's own colour, as boxes (left, top, right, bottom) in shares of its drawing. A box in "not" is left out again: shirts, ties, buttons. "white" becomes white linen, and "tie" gets the colour that cast.json gives."""
ALL=(0,0,1,1);BREASTED=dict(dye=[ALL],keep=[(.435,0,1,.265),(.435,.265,.56,.31)],white=[(.435,.06,.79,.182),(.59,.182,.79,.21)],tie=(.475,.182,.56,.31))
DYE={'toigo_male_double-breasted_suit':BREASTED,'toigo_female_double-breasted_suit':BREASTED,
 'toigo_suit_with_jacket_and_bowtie':dict(dye=[ALL],keep=[(.735,0,1,1)],white=[(.735,0,1,.215)],tie=(.78,.215,1,.46)),
 'toigo_suit_with_dinner_jacket':dict(dye=[(0,0,.17,.385),(.32,0,.67,.385),(.39,.67,.68,1)],keep=[],white=[]),
 'male_elegantsuit01':dict(dye=[ALL],keep=[(.34,0,.5,.115),(.34,.115,.425,.19),(.72,.455,1,.7)],white=[],pale=True),
 'toigo_female_suit':dict(dye=[ALL],keep=[(.635,0,1,.14),(.666,0,1,1)],white=[]),
 'aethelraed_flapper_dress':dict(dye=[ALL],keep=[],white=[])}
SOCKS=(.80,0,1,.28);STOCKING=(34,31,34)
def phone():
    im=Image.new('RGBA',(256,256),(14,15,17,255));d=ImageDraw.Draw(im);d.rounded_rectangle((6,6,249,121),12,fill=(30,33,37,255));d.rounded_rectangle((14,16,66,70),14,fill=(12,13,15,255))
    for x,y in((28,30),(52,30),(28,54)): d.ellipse((x-9,y-9,x+9,y+9),fill=(52,60,72,255),outline=(90,94,98,255))
    d.rectangle((10,136,245,248),fill=(120,150,170,255));d.rectangle((10,200,245,248),fill=(70,84,62,255));return im
def drawn(tris,W,H,grow):
    k=Image.new('L',(W,H),0);d=ImageDraw.Draw(k)
    for t in tris: d.polygon([(u*W,(1-v)*H) for u,v in t],fill=255,outline=255)
    a=np.asarray(k)>0;return ndimage.binary_dilation(a,iterations=grow) if grow>0 else ndimage.binary_erosion(a,iterations=-grow)
def boxes(L,W,H):
    m=np.zeros((H,W),bool)
    for a,b,c,d in L: m[round(b*H):round(d*H),round(a*W):round(c*W)]=True
    return m
def dye(im,d,own,tie,plain):
    """Cloth becomes grey, with its weave, seams and folds, and is marked by a lower alpha, so that every spectator can wear their own colour. own: the cloth that is drawn, without the paper around it. plain: a print is taken out, 0 to 1"""
    x=np.asarray(im.convert('RGB')).astype(np.float32);H,W=x.shape[:2];l=x.max(2);m=boxes(d['dye'],W,H)&~boxes(d['keep'],W,H);med=np.median(l[m&own])
    if d.get('pale'): m&=~ndimage.binary_dilation(own&(l>med*2.4),iterations=3)
    g=(190*(np.maximum(l,1)/med)**(.7*(1-plain))).clip(40,235);g[~own]=190
    for box in d['white']: w=boxes([box],W,H);k=l[w&own];x[w]=(l[w]/max(1,np.median(k) if k.size else 1)*226).clip(120,240)[:,None]*np.array([1,.99,.97])
    if d.get('tie') and tie: w=boxes([d['tie']],W,H);k=l[w&own];x[w]=((l[w]/max(1,np.median(k)))**.6)[:,None].clip(.5,1.7)*np.array(tie)
    x[m]=g[m][:,None];a=np.full((H,W,1),255,np.float32);a[m]=205;return Image.fromarray(np.concatenate([x.clip(0,255),a],2).astype(np.uint8),'RGBA')
def felt(im,tone):
    """A hat in one colour of felt, with its band and folds"""
    x=np.asarray(im.convert('RGB')).astype(np.float32);l=ndimage.gaussian_filter(x.mean(2),3);l=(l/np.median(l)).clip(.55,1.35)[...,None];return Image.fromarray((l*np.array(tone)).clip(0,255).astype(np.uint8)).convert('RGBA')
def stockings(im,legs):
    """Dark stockings over the legs, which let a little of the skin through"""
    x=np.asarray(im).astype(np.float32);m=ndimage.gaussian_filter(legs.astype(np.float32),2)[...,None]*.95;x[...,:3]=x[...,:3]*(1-m)+np.array(STOCKING)*m;return Image.fromarray(x.astype(np.uint8),'RGBA')
def bleed(im,tris):
    """The drawings end in pale outlines. The colour a little inside each piece is spread over its edge, so that no outline shows on the body."""
    W,H=im.size;core=drawn(tris,W,H,-max(2,W//50));edge=drawn(tris,W,H,max(3,W//60));_,(iy,ix)=ndimage.distance_transform_edt(~core,return_indices=True);yy,xx=np.mgrid[0:H,0:W];near=np.hypot(iy-yy,ix-xx)<W/18;x=np.asarray(im).copy();c=x[...,:3].astype(int);m=edge&~core&near&(c.min(2)>185)&(c.max(2)-c.min(2)<45)&(c.sum(2)>x[iy,ix][...,:3].astype(int).sum(2)+60);x[m]=x[iy[m],ix[m]];return Image.fromarray(x,'RGBA')
for n,p in enumerate(R['people']):
    ox,oy=(n%cols)*S,(n//cols)*S;UV=np.array(p['UV']).reshape(-1,2);NU=UV.copy()
    for i in p['info']:
        x,y,w,h=SLOT[i['name']];u0,v0,u1,v1=i['uv'];im=phone() if i['name']=='phone' else Image.open(B+i['tex']);im=im.convert('RGBA');
        cut=next((DYE[k] for k in DYE if i['name']=='outfit' and i['tex'].startswith('outfit_'+k)),None)
        T=np.array(p['IDX']).reshape(-1,3);own=T[(T[:,0]>=i['v0'])&(T[:,0]<i['v1'])]
        if i['name'] in('outfit','skin','shoes'): im=im.resize((1024,1024),Image.LANCZOS);im=bleed(im,UV[own])
        look=C[p['id']]
        if cut: im=dye(im,cut,drawn(UV[own],*im.size,4),look.get('tie'),look.get('plain',0))
        if i['name']=='hat' and look.get('felt'): im=felt(im,look['felt'])
        if i['name']=='shoes' and 'shoes01' in i['tex']: s=np.asarray(im).astype(np.float32);s[...,:3]*=(.62,.60,.62);im=Image.fromarray(s.astype(np.uint8),'RGBA')   # polished, dark tan
        if i['name']=='shoes' and 'shoes03' not in i['tex']: s=np.asarray(im).copy();s[boxes([SOCKS],*im.size)]=(*STOCKING,255);im=Image.fromarray(s,'RGBA')
        if i['name']=='skin' and look.get('stockings'): bone=np.array(p['BI']).reshape(-1,4)[:,0];im=stockings(im,drawn(UV[own[((bone[own]>=27)&(bone[own]<=32)).all(1)]],*im.size,6))
        tone=p.get('tone')
        if tone and i['name'] in('hair','brow'): a=np.asarray(im).astype(np.float32);l=a[...,:3].mean(2,keepdims=True);k=a[...,3:]/255;a[...,:3]=l/max(1,(l*k).sum()/max(1,k.sum()))*np.array(tone)*(.62 if i['name']=='brow' else 1);im=Image.fromarray(a.clip(0,255).astype(np.uint8),'RGBA')
        W,H=im.size;u0,v0,u1,v1=[min(1,max(0,q)) for q in(u0,v0,u1,v1)]
        if i['name'] in('hair','brow'):                       # bleed colour under transparent texels so edges do not go pale
            a=np.asarray(im).astype(np.float32);al=a[...,3:]/255;mean=(a[...,:3]*al).sum((0,1))/max(1,al.sum());a[...,:3]=a[...,:3]*np.minimum(1,al*1.6)+mean*(1-np.minimum(1,al*1.6));im=Image.fromarray(a.clip(0,255).astype(np.uint8),'RGBA')
        # keep only the texture the visible surface uses
        mk=Image.new('L',(512,512),0);d=ImageDraw.Draw(mk);q=UV*[512,-512]+[0,512];T=np.array(p['IDX']).reshape(-1,3)
        for t3 in T[(T[:,0]>=i['v0'])&(T[:,0]<i['v1'])]: d.polygon([tuple(q[k]) for k in t3],fill=255,outline=255)
        mk=mk.filter(ImageFilter.MaxFilter(9)).resize((W,H));fl=np.asarray(im).astype(np.float32);mm=np.asarray(mk)>0;avg=fl[mm][:,:4].mean(0) if mm.any() else np.zeros(4);fl=fl if cut else np.where(mm[...,None],fl,avg if i['name'] not in('hair','brow') else avg*[1,1,1,0]);im=Image.fromarray(fl.astype(np.uint8),'RGBA')
        pad=2;box=(u0*W,(1-v1)*H,u1*W,(1-v0)*H)
        c=im.resize((w-2*pad,h-2*pad),Image.LANCZOS,box=box,reducing_gap=3)
        if i['name'] not in('hair','brow') and not cut: c.putalpha(255)
        big=Image.fromarray(np.pad(np.asarray(c),((pad,pad),(pad,pad),(0,0)),'edge'),'RGBA');A.paste(big,(ox+x,oy+y))
        a,b=i['v0'],i['v1'];q=UV[a:b].clip(0,1)
        NU[a:b,0]=(ox+x+pad+(q[:,0]-u0)/(u1-u0+1e-9)*(w-2*pad))/(S*cols);NU[a:b,1]=(oy+y+pad+(v1-q[:,1])/(v1-v0+1e-9)*(h-2*pad))/(S*rows)
    p['UV']=NU
f=io.BytesIO();A.save(f,'WEBP',quality=80,method=6,alpha_quality=100,exact=False)
# geometry: per vertex 20 bytes
blob=bytearray();meta=[]
for p in R['people']:
    P=np.array(p['POS']).reshape(-1,3);N=np.array(p['NOR']).reshape(-1,3);n=len(P);BI=np.array(p['BI'],np.uint8).reshape(-1,4);BW=np.array(p['BW']).reshape(-1,4)
    w=np.round(BW*255).astype(int);w[:,0]=255-w[:,1:].sum(1)
    v=np.zeros(n,dtype=[('p','<i2',3),('u','<u2',2),('n','i1',3),('i','u1',4),('w','u1',3)]);v['p']=np.round(P*10000);v['u']=np.round(p['UV']*65535);v['n']=np.round(N*127);v['i']=BI;v['w']=w[:,:3]   # the fourth weight is what is left
    I=np.array(p['IDX'],'<u2');o=len(blob);blob+=v.tobytes();oi=len(blob);blob+=I.tobytes()
    while len(blob)%4:blob+=b'\0'
    hair=[i for i in p['info'] if i['name']=='head'][0]
    meta.append(dict(id=p['id'],sex=p['sex'],skirt=bool(C[p['id']].get('skirt')),v=[o,n],i=[oi,len(I)],J=[[round(a,4) for a in j] for j in p['J']],tips={k:[round(a,4) for a in t] for k,t in p['tips'].items()},H=round(p['H'],3)))
print('verts',v.dtype.itemsize,'geometry',len(blob),'atlas',len(f.getvalue()))
open(HERE+'/../../js/peopledata.js','w').write('/* Twelve rigged people baked from the MakeHuman base mesh, clothes, hair and skins (makehumancommunity.org), all released as CC0 1.0. Made by tools/people. */\n(function () {\n  const PeopleData = '+json.dumps(dict(bones=R['bones'],people=meta,geo=base64.b64encode(blob).decode(),atlas=[S*cols,S*rows],map='data:image/webp;base64,'+base64.b64encode(f.getvalue()).decode()),separators=(',',':'))+';\n  window.PeopleData = PeopleData;\n})();\n')
