import numpy as np
from scipy.ndimage import zoom, gaussian_filter
from PIL import Image,ImageDraw
np.random.seed(77)
n=1024
def noise(k, y=None):
 a=np.random.randn(y or k,k)
 return zoom(a,(n/len(a),n/k),order=1,mode='grid-wrap',grid_mode=True)
def fb(low=2):
 return sum(noise(2**i)*.78**(i-low) for i in range(low,11))
Y,X=np.mgrid[:n,:n]
def save(name,v):
 Image.fromarray(np.clip(v,0,255).astype('uint8')).save('public/'+name+'.webp',quality=91)
grit=fb(3)
cracks=abs(fb(3))<.018
stain=fb(1)
chips=(grit+stain*.45>2.7)
decay=gaussian_filter(chips*1.,3)
wall=203+grit*10+noise(1024)*10+stain*9-65*chips-38*decay-15*cracks-7*noise(150,6)-np.maximum(0,noise(90,3)+grit*.45-1.3)*34
save('paint',wall)
grid=np.minimum(X%128,Y%128)
tile=194+noise(1024)*9+fb(6)*11+grit*8+np.repeat(np.repeat(np.random.randn(8,8),128,0),128,1)*9-70*(grid<2)+25*(grid==2)-38*(grit>2.2)
save('tile',tile)
save('wood',184+17*noise(160,5)+10*noise(640,22)+grit*12+8*noise(1024)-chips*60)
save('plaster',185+12*grit+noise(n)*17-(noise(710)>1)*53-55*(grid<4)+26*(grid==4)-44*chips)
save('steel',184+11*grit+11*noise(n)-68*chips-60*(grit>3.1))
save('scratch',np.maximum(0,(noise(1024)*.8+fb(5)*.66-1.4)*130))
scratch=np.maximum(0,(noise(1024)*.86+fb(5)*.52-1.31)*121)
save('type',234-scratch-9*grit-6*noise(1024))
save('grain',127+noise(n)*65)
