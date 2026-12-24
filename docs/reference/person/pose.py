from body import *
import numpy as np
V=Vector
def head(a,n): return a.matrix_world@a.pose.bones[n].head
def turn(a,n,axis,deg):
    b=a.pose.bones[n];h=b.head.copy();b.matrix=Matrix.Translation(h)@Matrix.Rotation(math.radians(deg),4,V(axis).normalized())@Matrix.Translation(-h)@b.matrix;bpy.context.view_layer.update()
def aim(a,n,end,to,twist=0):
    b=a.pose.bones[n];h=b.head.copy();cur=(a.pose.bones[end].head-h).normalized();to=V(to).normalized();q=cur.rotation_difference(to).to_matrix().to_4x4()
    b.matrix=Matrix.Translation(h)@Matrix.Rotation(math.radians(twist),4,to)@q@Matrix.Translation(-h)@b.matrix;bpy.context.view_layer.update()
def reach(a,s,up,lo,at,pole):
    # 2本の骨で手足を目標へ届かせる
    p0,p1,p2=[a.pose.bones[n].head.copy() for n in (up,lo,s)];l1=(p1-p0).length;l2=(p2-p1).length;at=V(at);d=at-p0;L=min(d.length,(l1+l2)*.995);d.normalize()
    c=(l1*l1+L*L-l2*l2)/(2*l1*L);pole=V(pole);pole=(pole-d*pole.dot(d)).normalized();el=p0+d*l1*c+pole*l1*math.sqrt(max(0,1-c*c));aim(a,up,lo,el-p0);aim(a,lo,s,p0+d*L-el)
def spine(a,lean=0,side=0,yaw=0):
    for n in ('spine04','spine03','spine02','spine01'): turn(a,n,(1,0,0),lean/4);turn(a,n,(0,1,0),side/4);turn(a,n,(0,0,1),yaw/4)
def look(a,yaw=0,nod=0,tilt=0):
    for n,w in (('neck01',.25),('neck02',.2),('neck03',.15),('head',.4)): turn(a,n,(0,0,1),yaw*w);turn(a,n,(1,0,0),nod*w);turn(a,n,(0,1,0),tilt*w)
def fist(a,s,curl=62,thumb=35):
    # 指を手のひら側へ曲げる
    b=a.pose.bones;w=b['wrist.'+s].head;k=b['finger3-1.'+s].head;f=(k-w).normalized();ac=(b['finger5-1.'+s].head-b['finger2-1.'+s].head).normalized();palm=f.cross(ac);th=b['finger1-3.'+s].head-w
    if palm.dot(th)<0: palm=-palm
    ax=f.cross(palm).normalized()
    for i in (2,3,4,5):
        for j,m in ((1,1),(2,1.15),(3,.7)): turn(a,f'finger{i}-{j}.{s}',ax,curl*m)
    for j in (2,3): turn(a,f'finger1-{j}.{s}',ax,thumb)
def foot(a,s,to): aim(a,'foot.'+s,'toe3-1.'+s,to)
def person(kind):
    T={}
    if kind==0: o,a=human({'gender':1,'age':.62,'muscle':.8,'weight':.42,'proportions':.8,'height':.72},{'head-square':.45,'chin-jaw-drop-incr':.3,'chin-width-incr':.45,'forehead-nubian-incr':0,'nose-hump-incr':.5,'*cheek-bones-incr':.7,'*cheek-volume-decr':.7,'eyebrows-angle-down':.7,'eyebrows-trans-down':.6,'*eye-height2-decr':.5})
    if kind==1: o,a=human({'gender':.0,'age':.44,'muscle':.6,'weight':.3,'proportions':1.0,'height':.68,'cupsize':.36,'firmness':.8,'race':{'asian':.5,'caucasian':.5,'african':0.0}},{'*cheek-bones-decr':.2,'chin-width-decr':.9,'nose-width1-decr':.6,'nose-scale-horiz-decr':.6,'nose-hump-decr':.6,'nose-scale-depth-decr':.35,'mouth-scale-horiz-decr':.5,'mouth-scale-depth-decr':.4,'head-scale-horiz-decr':.3,'neck-scale-vert-incr':.7,'neck-scale-horiz-decr':.45,'measure-waist-circ-decr':.35,'measure-shoulder-dist-incr':.3,'measure-lowerleg-height-incr':.35,'measure-upperleg-height-incr':.2,'measure-lowerarm-length-incr':.2})
    if kind==2: o,a=human({'gender':.5,'age':.5,'muscle':.55,'weight':.28,'proportions':.9,'height':.7,'cupsize':.05},{'*cheek-bones-incr':.8,'*cheek-volume-decr':.8,'eyebrows-angle-down':.3,'*eye-height2-decr':.3})
    b=a.pose.bones
    for x in b: x.rotation_mode='QUATERNION'
    bpy.context.view_layer.update();hip=b['spine05'].head.copy();G=b['foot.L'].head.z
    if kind==0:
        b['root'].location+=V((0,0,0));turn(a,'root',(0,0,1),-22);turn(a,'root',(0,1,0),3)
        reach(a,'foot.L','upperleg01.L','lowerleg01.L',(.2,-.16,G+.0),(.35,-1,0));reach(a,'foot.R','upperleg01.R','lowerleg01.R',(-.2,.13,G),(-.75,-.8,0));foot(a,'L',(.25,-1,-.55));foot(a,'R',(-.75,-.8,-.55))
        spine(a,9,-5,12);turn(a,'clavicle.R',(0,1,0),8);look(a,16,12,-4)
        sh=b['upperarm01.R'].head;reach(a,'wrist.R','upperarm01.R','lowerarm01.R',sh+V((-.10,-.30,-.06)),(-.6,.1,-1));sl=b['upperarm01.L'].head;reach(a,'wrist.L','upperarm01.L','lowerarm01.L',sl+V((.17,-.12,-.48)),(.7,.8,0))
    if kind==1:
        # 右脚に体重を乗せ、腰と肩を逆へ傾ける
        turn(a,'root',(0,0,1),16);turn(a,'root',(0,1,0),-8)
        reach(a,'foot.L','upperleg01.L','lowerleg01.L',(.2,-.27,G+.01),(.35,-1,0));reach(a,'foot.R','upperleg01.R','lowerleg01.R',(-.13,.1,G),(-.35,-1,0));foot(a,'L',(.4,-1,-.55));foot(a,'R',(-.6,-1,-.55))
        spine(a,-3,15,-12);turn(a,'clavicle.R',(0,1,0),6);look(a,-12,-12,4)
        sh=b['upperarm01.R'].head;reach(a,'wrist.R','upperarm01.R','lowerarm01.R',sh+V((-.33,-.24,-.03)),(-.7,.3,-1));sl=b['upperarm01.L'].head;reach(a,'wrist.L','upperarm01.L','lowerarm01.L',sl+V((.25,-.17,-.4)),(.8,1,0))
    if kind==2:
        turn(a,'root',(0,0,1),-14);turn(a,'root',(0,1,0),4)
        reach(a,'foot.L','upperleg01.L','lowerleg01.L',(.13,-.1,G),(.3,-1,0));reach(a,'foot.R','upperleg01.R','lowerleg01.R',(-.13,.1,G),(-.6,-1,0));foot(a,'L',(.25,-1,-.55));foot(a,'R',(-.6,-.9,-.55))
        spine(a,7,-4,6);look(a,20,13,8)
        c=b['spine02'].head;reach(a,'wrist.R','upperarm01.R','lowerarm01.R',c+V((-.06,-.32,-.06)),(-1,.1,-.5));reach(a,'wrist.L','upperarm01.L','lowerarm01.L',c+V((.05,-.32,.0)),(1,.2,-.5))
    for s in 'LR': fist(a,s)
    if kind==1: b['head'].scale=(.96,.96,.96);b['foot.L'].scale=b['foot.R'].scale=(.84,.84,.84);bpy.context.view_layer.update()
    return o,a
