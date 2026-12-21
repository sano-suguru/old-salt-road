import math as m
def check():
 n=0;err=0
 for a in [30,120,210,300]:
  s,c=m.sin(m.radians(a)),m.cos(m.radians(a))
  b,d=m.sin(m.radians(35)),m.cos(m.radians(35))
  lengths=[16*m.hypot(c,b*s),16*m.hypot(s,b*c),16*d]
  print(a,lengths)
  assert len(set(round(t,2) for t in lengths))==3
  for k in [12,16,24]:
   for z in [-3,0,3]:
    for x in range(-5,6):
     for y in range(-5,6):
      sx=k*(x*c-y*s)
      sy=k*((x*s+y*c)*b-z*d)
      u=sx/k;v=(sy/k+z*d)/b
      err=max(err,m.hypot(x-u*c-v*s,y+u*s-v*c));n+=1
 print(n,err)
 assert n==4356 and err<1e-6
check()
