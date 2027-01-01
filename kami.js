// 写真から紙だけを切り出し、傾きを直して、読みやすい帯に分ける
const KAMI={
 cv(w,h){const c=document.createElement("canvas");c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c},
 // 明るくて色の薄い、いちばん大きいかたまり＝紙
 find(bm){const s=Math.min(1,420/Math.max(bm.width,bm.height)),c=KAMI.cv(bm.width*s,bm.height*s),w=c.width,h=c.height,x=c.getContext("2d",{willReadFrequently:true});x.drawImage(bm,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data,N=w*h,L=new Uint8Array(N),H=new Int32Array(256);for(let i=0;i<N;i++){const v=(d[i*4]*3+d[i*4+1]*6+d[i*4+2])/10|0;L[i]=v;H[v]++}
  let sum=0;for(let i=0;i<256;i++)sum+=i*H[i];let wb=0,sb=0,bv=0,T=128;for(let i=0;i<256;i++){wb+=H[i];if(!wb||wb==N)continue;sb+=i*H[i];const m=sb/wb-(sum-sb)/(N-wb),v=wb*(N-wb)*m*m;if(v>bv){bv=v;T=i}}
  let best=null;for(const t of[T,Math.min(235,T+20),Math.min(240,T+38)]){let M=new Uint8Array(N);for(let i=0;i<N;i++){const a=d[i*4],b=d[i*4+1],e=d[i*4+2];M[i]=L[i]>t&&Math.max(a,b,e)-Math.min(a,b,e)<34?1:0}
   const mor=(M,r,on)=>{const A=new Uint8Array(N),B=new Uint8Array(N);for(let y=0;y<h;y++)for(let i=0;i<w;i++){let v=on?0:1;for(let k=-r;k<=r;k++){const q=i+k;if(q<0||q>=w)continue;if(M[y*w+q]==on){v=on;break}}A[y*w+i]=v}
    for(let y=0;y<h;y++)for(let i=0;i<w;i++){let v=on?0:1;for(let k=-r;k<=r;k++){const q=y+k;if(q<0||q>=h)continue;if(A[q*w+i]==on){v=on;break}}B[y*w+i]=v}return B};
   M=mor(mor(M,2,0),2,1);M=mor(mor(M,5,1),5,0);
   const S=new Int32Array(N);let id=0;for(let i=0;i<N;i++)if(M[i]&&!S[i]){id++;const q=[i];S[i]=id;let n=0,pts=[];while(q.length){const p=q.pop();n++;pts.push(p);const X=p%w;for(const k of[X?p-1:-1,X<w-1?p+1:-1,p-w,p+w])if(k>=0&&k<N&&M[k]&&!S[k]){S[k]=id;q.push(k)}}
     if(n<N*.06)continue;let bx=null;for(let a=-20;a<=20;a+=2){const t=a*Math.PI/180,C=Math.cos(t),D=Math.sin(t);let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let j=0;j<pts.length;j+=3){const X=pts[j]%w,Y=pts[j]/w|0,u=X*C+Y*D,v=-X*D+Y*C;if(u<x0)x0=u;if(u>x1)x1=u;if(v<y0)y0=v;if(v>y1)y1=v}const A=(x1-x0)*(y1-y0);if(!bx||A<bx.A)bx={A,a,x0,x1,y0,y1}}
     const sc=n/bx.A*Math.sqrt(n/N);if(!best||sc>best.sc)best={...bx,sc,fill:n/bx.A,s}}}
  return best},
 cut(bm){const b=KAMI.find(bm);if(!b||b.fill<.5)return null;const p=3,c=KAMI.cv((b.x1-b.x0+2*p)/b.s,(b.y1-b.y0+2*p)/b.s),x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.translate(-(b.x0-p)/b.s,-(b.y0-p)/b.s);x.rotate(-b.a*Math.PI/180);x.drawImage(bm,0,0);return c},
 // 行の並びがいちばんくっきりする角度をさがす
 tilt(c){const s=Math.min(1,500/c.width),t=KAMI.cv(c.width*s,c.height*s),x=t.getContext("2d",{willReadFrequently:true});x.drawImage(c,0,0,t.width,t.height);YOMI.bw(t);const w=t.width,h=t.height,d=x.getImageData(0,0,w,h).data,P=[];for(let y=0;y<h;y++)for(let i=w*.06|0;i<w*.94;i++)if(!d[(y*w+i)*4])P.push(i-w/2,y);
  let b=0,bv=-1;for(let a=-12;a<=12;a+=.5){const q=Math.tan(a*Math.PI/180),R=new Float64Array(h*2);for(let i=0;i<P.length;i+=2){const y=Math.round(P[i+1]-P[i]*q)+(h>>1);if(y>=0&&y<h*2)R[y]++}let v=0;for(let i=1;i<h*2;i++)v+=(R[i]-R[i-1])**2;if(v>bv){bv=v;b=a}}return b},
 bands(c){const H=Math.min(c.height,Math.max(260,c.width*.42)),n=Math.max(1,Math.ceil((c.height-H)/(H*.55))+1),o=[];for(let i=0;i<n;i++){const y=n==1?0:(c.height-H)*i/(n-1),b=KAMI.cv(c.width,H);b.getContext("2d").drawImage(c,0,-y);const a=KAMI.tilt(b)*Math.PI/180,e=KAMI.cv(c.width,H),x=e.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,e.width,e.height);x.translate(c.width/2,0);x.transform(1,-Math.tan(a),0,1,0,0);x.drawImage(c,-c.width/2,-y);o.push(e)}return o}
};
