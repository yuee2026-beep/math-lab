// RCWA: propagate admittance and transmission from substrate to air.
// Complex matrices use interleaved row-major storage.
export function liveSolve(x,m=9,wave=1548,angle=51.05,slices=50){
 const [w,a,b,c,beta]=x,L=1063.8,H=a+b+c,tan=Math.tan(beta*Math.PI/180),s=1.4484
 if(w-2*H/tan<100)throw Error('顶宽需达到 100 nm')
 const n=2*m+1,N=2*n*n,z=()=>new Float64Array(N),I=z()
 const k=Array.from({length:n},(_,i)=>Math.sin(angle*Math.PI/180)-(i-m)*wave/L)
 for(let i=0;i<n;i++)I[2*i*(n+1)]=1
 function add(A,B,f=1){let R=z();for(let i=0;i<N;i++)R[i]=A[i]+f*B[i];return R}
 function mul(A,B,f=1){
  let R=z()
  for(let i=0;i<N;i+=2*n)for(let l=0;l<n;l++){
   let u=A[i+2*l]*f,v=A[i+2*l+1]*f,h=2*n*l
   if(!u&&!v)continue
   for(let j=0;j<2*n;j+=2){let r=B[h+j],q=B[h+j+1];R[i+j]+=u*r-v*q;R[i+j+1]+=u*q+v*r}
  }return R
 }
 function inv(M){
  const A=M.slice(),R=I.slice()
  for(let i=0;i<n;i++){
   let t=i*2*n,p=t,best=0
   for(let j=t;j<N;j+=2*n){let r=j+2*i,u=A[r]**2+A[r+1]**2;if(u>best){best=u;p=j}}
   if(best<1e-26)throw Error('矩阵奇异')
   if(t!==p)for(let B of [A,R])for(let j=0;j<2*n;j++){let u=B[t+j];B[t+j]=B[p+j];B[p+j]=u}
   let u=A[t+2*i]/best,v=-A[t+2*i+1]/best
   for(let B of [A,R])for(let j=t;j<t+2*n;j+=2){let r=B[j],q=B[j+1];B[j]=r*u-q*v;B[j+1]=r*v+q*u}
   for(let j=0;j<N;j+=2*n)if(j!==t){
    let r=A[j+2*i],q=A[j+2*i+1]
    for(let B of [A,R])for(let l=0;l<2*n;l+=2){let h=B[t+l],g=B[t+l+1];B[j+l]-=r*h-q*g;B[j+l+1]-=r*g+q*h}
   }
  }return R
 }
 let result=[wave,angle]
 for(let tm of [false,true]){
  function adm(index){let A=z();k.forEach((v,i)=>{let d=index*index-v*v;A[2*i*(n+1)+(d>0?1:0)]=Math.sqrt(Math.abs(d))/(tm?index**2:1)});return A}
  let sub=adm(s),air=adm(1),Y=sub,T=I,h=0
  for(let [height,index] of [[a,s],[b,2.085],[c,s]]){
   let q=slices*height/H,count=Math.max(1,q%1===.5?2*Math.round(q/2):Math.round(q)),dz=height/count
   for(let l=0;l<count;l++){
    let f=(w-2*(h+(l+.5)*dz)/tan)/L,P=z()
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){let d=(i-j)*Math.PI;P[2*(i*n+j)]=d?Math.sin(d*f)/d:f}
    let E=add(I,P,index**2-1),B=tm?inv(add(I,P,1/index**2-1)):I,C=tm?inv(E):E
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){let r=2*(i*n+j);C[r]=tm?k[i]*C[r]*k[j]-I[r]:I[r]*k[i]**2-C[r]}
    // Short-step exponential in even and odd powers of BC.
    let reps=Math.max(1,Math.ceil(dz*(m+1)/500)),u=2*Math.PI*dz/wave/reps,D=mul(B,C,u*u)
    let A=I,S=I,F=I
    for(let j=1;j<=14;j++){F=mul(F,D,1/(2*j*(2*j-1)));A=add(A,F);S=add(S,F,1/(2*j+1))}
    let U=mul(S,B,u),V=mul(C,S,u),J=z()
    for(let i=0;i<n;i++)for(let j=0;j<n;j++)J[2*(i*n+j)]=A[2*(j*n+i)]
    for(let r=0;r<reps;r++){let W=inv(add(A,mul(U,Y)));Y=mul(add(V,mul(J,Y)),W);T=mul(T,W)}
   }h+=height
  }
  let inc=air[2*(m*n+m)+1],R=mul(inv(add(Y,air)),air,2),T0=mul(T,R)
  R=add(R,I,-1)
  let refl=0,power=0,first,zero
  for(let i=0;i<n;i++){
   let r=2*(i*n+m),j=2*(i*n+i)+1
   refl+=(R[r]**2+R[r+1]**2)*air[j]/inc
   let p=(T0[r]**2+T0[r+1]**2)*sub[j]/inc
   power+=p;if(i===m+1)first=p;if(i===m)zero=p
  }
  let err=Math.abs(power+refl-1)
  if(!(err<1e-6))throw Error('请检查能量守恒')
  result.push(first,zero,refl,err)
 }
 return result
}