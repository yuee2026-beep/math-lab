import {prepare} from './platform.js';
const bridge=await prepare();
const localStorage=bridge.store;

const engine="// All coordinates in m. Linear electrode segments align with both supported grids.\nfunction boundary(x,ctrl,shape){\n if(shape==='up'||shape==='down')return 1+(shape==='up'?.2:-.2)*Math.sin(Math.PI*x/2)\n if(shape==='asym')return 1+.16*Math.sin(Math.PI*x)\n let t=x*(ctrl.length-1)/2,i=Math.min(ctrl.length-2,Math.floor(t)),s=t-i\n return 1+(ctrl[i]*(1-s)+ctrl[i+1]*s)/100\n}\nfunction solve(n=10,kind='flat',tol=1e-10,limit=50000,ctrl=[],shape=\"\"){\n const w=2*n+1,h=kind==='curve'?Math.ceil(1.4*n)+1:n+1,N=w*h,mid=n/2*w+n\n const g=x=>kind==='curve'?boundary(x,ctrl,shape):1\n function distance(x,y,step){\n   let lo=0,hi=1/n\n   for(let i=0;i<48;i++){let m=(lo+hi)/2;if(g(x+step*m)>y)lo=m;else hi=m}\n   return hi\n }\n let u=new Float64Array(N).fill(NaN),v,active=[],history=[],updates=[],frames=[],k=0,r\n let ex=u.slice(),ey=u.slice(),err=u.slice(),maxErr=0\n for(let j=0;j<h;j++)for(let i=0;i<w;i++){\n   let y=j/n,x=i/n,p=j*w+i,d=g(x)-y\n   if(d < -1e-10)continue\n   u[p]=0\n   if(kind==='free'){u[p]=100*y;ex[p]=0;ey[p]=-100;continue}\n   if(!i||i===w-1||!j)continue\n   if(d<1e-10)u[p]=kind==='sine'?100*Math.sin(Math.PI*x/2):100\n   else active.push(p)\n }\n const dx=[-1,1,-w,w]\n const rows=active.map(p=>{\n   let x=(p%w)/n,y=Math.floor(p/w)/n\n   const D=dx.map((step,j)=>Number.isFinite(u[p+step])?1/n:j===3?g(x)-y:distance(x,y,step))\n   let a=D.map((d,j)=>2/d/(d+D[j^1])),sum=a.reduce((s,t)=>s+t)\n   return {p,D,W:a.map(z=>z/sum)}\n })\n // Only sites with shortened edges need special weights.\n const ordinary=[],edge=[]\n for(const row of rows){\n   if(kind==='curve'&&row.D.some(d=>Math.abs(d-1/n)>1e-12))edge.push(row)\n   else ordinary.push(row.p)\n }\n v=u.slice()\n function val(p){return isNaN(u[p])?100:u[p]}\n for(;;){\n   history.push(u[mid])\n   if(kind==='flat'&&n===10&&[0,1,5,20,100].includes(k))frames.push({k,u:u.slice()})\n   r=0\n   for(let b=0;b<ordinary.length;b++){\n     const p=ordinary[b],z=(u[p-1]+u[p+1]+u[p-w]+u[p+w])/4\n     v[p]=z;r=Math.max(r,Math.abs(z-u[p]))\n   }\n   for(let b=0;b<edge.length;b++){\n     const {p,W:a}=edge[b]\n     const z=a[0]*val(p-1)+a[1]*val(p+1)+a[2]*val(p-w)+a[3]*val(p+w)\n     v[p]=z;r=Math.max(r,Math.abs(z-u[p]))\n   }\n   if(kind==='flat'&&n===10)updates.push(r)\n   if(r<tol||k>=limit)break\n   let temp=u;u=v;v=temp;k++\n }\n for(let {p,D} of rows){\n   for(let j of [0,2]){\n     let l=D[j],t=D[j+1]\n     ;(j?ey:ex)[p]=-((u[p]-val(p+dx[j]))*t/l+(val(p+dx[j+1])-u[p])*l/t)/(l+t)\n   }\n   if(kind==='sine'){\n     const exact=100*Math.sin(Math.PI*(p%w)/n/2)*Math.sinh(Math.PI*Math.floor(p/w)/n/2)/Math.sinh(Math.PI/2)\n     maxErr=Math.max(maxErr,err[p]=Math.abs(u[p]-exact))\n   }\n }\n return {n,w,h,u,ex,ey,mid,B:u[mid],k,r,history,updates,frames,maxErr,err,kind,ctrl,shape,ok:r<tol}\n}\nfunction series(M){let B=0;for(let m=0;m<M;m++)B+=200/Math.PI*(-1)**m/(2*m+1)/Math.cosh((2*m+1)*Math.PI/4);return B}\nlet rectangularReference,coarseReference\nfunction compute({i,n,tol,k,ctrl,shape,free,depth=.2,all=false}){\n if(i===0)return solve(20,free?'free':'flat')\n if(i===3)return solve(10,'flat',tol,k)\n if(i===4)return solve(n)\n if(i===5)return [10,20,40].map(m=>solve(m,'sine'))\n if(i===6)return experiment7(n,depth,all)\n}\nfunction steps7(n,depth){\n return Array.from({length:2*n},(_,i)=>{\n  let x=(i+.5)/n\n  return Math.floor(n*(1-depth*x*(2-x))+.5+1e-10)\n })\n}\nfunction stairSolve(n,depth){\n const w=2*n+1,h=n+1,mid=n/2*w+n,H=steps7(n,depth),P=[]\n let u=new Float64Array(w*h).fill(NaN),ex=u.slice(),ey=u.slice()\n for(let i=0;i<w;i++){\n  let l=H[Math.max(0,i-1)],r=H[Math.min(i,w-2)]\n  for(let j=0;j<=Math.max(l,r);j++){\n   let p=j*w+i\n   u[p]=0\n   if(!j||!i||i===w-1)continue\n   if(j>=Math.min(l,r))u[p]=100\n   else P.push(p)\n  }\n }\n let v=u.slice(),k=0,r\n do{\n  r=0\n  for(let j=0;j<P.length;j++){\n   const p=P[j],z=(u[p-1]+u[p+1]+u[p-w]+u[p+w])/4\n   v[p]=z;r=Math.max(r,Math.abs(z-u[p]))\n  }\n  let temp=v;v=u;u=temp;k++\n }while(r>=1e-7&&k<50000)\n for(let p of P){\n  ex[p]=-(u[p+1]-u[p-1])*n/2\n  ey[p]=-(u[p+w]-u[p-w])*n/2\n }\n return {n,w,h,mid,H,u,ex,ey,k,r,ok:r<1e-7,B:u[mid],E:Math.hypot(ex[mid],ey[mid]),depth,kind:'curve',ctrl:[],shape:'stairs'}\n}\nlet stairCache=new Map(),lastDepth\nfunction experiment7(n,depth,all){\n if(lastDepth!==depth){stairCache.clear();lastDepth=depth}\n for(let m of all?[10,20,40,80]:[n])if(!stairCache.has(m))stairCache.set(m,stairSolve(m,depth))\n let result=stairCache.get(n)\n return {...result,coarse:coarseReference??=solve(20).B,ref:rectangularReference??=solve(40).B,\n rows:[10,20,40,80].map(m=>{\n  const v=stairCache.get(m)\n  return [2*m+' \u00d7 '+m,1/m,...(v?[v.B.toFixed(6),v.E.toFixed(6),v.ok?v.k:'\u672a\u6536\u655b']:['\u2014','\u2014','\u2014'])]\n })}\n}\n", scripts={"lab3_curved.m": "% \u629b\u7269\u7ebf\u7535\u6781\uff1a\u9636\u68af\u8fb9\u754c + Jacobi \u540c\u6b65\u8fed\u4ee3\u3002\u957f\u5ea6\u5355\u4f4d m\uff0c\u7535\u52bf\u5355\u4f4d V\u3002\nclear; clc\na = 0.20;                       % \u4e0b\u51f9\u6df1\u5ea6\uff0c\u8303\u56f4 0 \u81f3 0.40 m\nassert(a>=0 && a<=0.4)\ntol = 1e-7;\nfprintf('  \u7f51\u683c         h(m)       B(V)       |E_B|(V/m)     \u8fed\u4ee3\u6b21\u6570\\n')\nfor n = [10 20 40 80]\n    h = 1/n;\n    x = (0:2*n)*h; y = (0:n)'*h;\n    xm = ((0:2*n-1)+0.5)/n;\n    % \u6bcf\u5217\u5c0f\u65b9\u683c\u6309\u4e2d\u5fc3\u662f\u5426\u5728\u66f2\u7ebf\u4e0b\u65b9\u53d6\u820d\uff0c\u6070\u5728\u66f2\u7ebf\u4e0a\u65f6\u4fdd\u7559\n    H = floor(n*(1-a*xm.*(2-xm))+0.5+1e-10);\n    left = [H(1) H]; right = [H H(end)];\n    lo = min(left,right); hi = max(left,right);\n    row = (0:n)';\n    inside = row>0 & row<lo;\n    inside(:,[1 end]) = false;\n    top = row>=lo & row<=hi;     % \u53f0\u9636\u7684\u6c34\u5e73\u6bb5\u548c\u7ad6\u76f4\u6bb5\n    top(:,[1 end]) = false;      % \u4e24\u7aef\u89d2\u70b9\u6309\u4fa7\u8fb9\u63a5\u5730\n    V = zeros(n+1,2*n+1); V(top) = 100;\n    p = find(inside); stride = n+1;\n    for k = 1:50000\n        next = (V(p-stride)+V(p+stride)+V(p-1)+V(p+1))/4;\n        delta = max(abs(next-V(p)));\n        V(p) = next;\n        if delta < tol, break; end\n    end\n    assert(delta<tol,'\u8fed\u4ee3\u672a\u6536\u655b')\n    i = n+1; j = n/2+1;\n    Ex = -(V(j,i+1)-V(j,i-1))/(2*h);\n    Ey = -(V(j+1,i)-V(j-1,i))/(2*h);\n    fprintf('%3d x %2d    %.4f    %10.6f    %10.6f     %6d\\n',2*n,n,h,V(j,i),hypot(Ex,Ey),k)\nend\n% \u7ed8\u5236\u6700\u7ec6\u7f51\u683c\u3002\u5916\u90e8\u70b9\u4e0d\u53c2\u4e0e\u8ba1\u7b97\u3002\nV(row>hi) = NaN;\nfigure; contourf(x,y,V,0:10:100); colorbar; hold on\nplot(x,1-a*x.*(2-x),'r-','LineWidth',2)\nstairs(x,[H H(end)]*h,'g-','LineWidth',1.3)\nplot(1,0.5,'wo','MarkerFaceColor','k'); text(1.03,0.5,'B')\naxis equal tight; xlabel('x (m)'); ylabel('y (m)'); title('Potential (V)')\n", "lab3_field.m": "% lab3_field.m | MATLAB R2022a | reproduce Fig. 5-1 to 5-3\nclear; close all; clc\nxp = [0.5 1 1.5]; labels = 'ABC';\nsizes = [2 40];\nfor p = 1:2\n    ny = sizes(p); nx = 2*ny;\n    x = linspace(0,2,nx+1); y = linspace(0,1,ny+1);\n    [X,Y] = meshgrid(x,y);\n    U = zeros(ny+1,nx+1); U(end,2:nx) = 100;\n    I = 2:ny; J = 2:nx;\n    for k = 0:50000\n        W = (U(I,J-1)+U(I,J+1)+U(I-1,J)+U(I+1,J))/4;\n        if max(abs(W-U(I,J)),[],'all') < 1e-10, break; end\n        U(I,J) = W;\n    end\n    assert(k<50000)\n    hx = x(2)-x(1); hy = y(2)-y(1);\n    [dVdx,dVdy] = gradient(U,hx,hy);\n    Ex = -dVdx; Ey = -dVdy;\n    row = ny/2+1; cols = round(xp/hx)+1;\n    Fx(p,:) = Ex(row,cols); Fy(p,:) = Ey(row,cols);\n    fprintf('%d x %d, k=%d, center=%.8f\\n',nx,ny,k,U(row,cols(2)))\n    disp([xp' Fx(p,:)' Fy(p,:)' hypot(Fx(p,:),Fy(p,:))'])\n    assert(max(abs(Fx(p,:)+fliplr(Fx(p,:))))<1e-7)\n    assert(max(abs(Fy(p,:)-fliplr(Fy(p,:))))<1e-7)\nend\nassert(max(abs(Fy(1,:)+100))<1e-7 && abs(Fx(1,1)+300/7)<1e-7)\nlev = 10:10:90; blue = [0.06 0.25 0.40]; red = [0.76 0.22 0.07];\nfigure('Color','w','Position',[20 20 1080 770])\nT = tiledlayout(2,2,'TileSpacing','compact','Padding','compact');\nnexttile\nsurf(X,Y,U,'EdgeColor','none'); view(2); axis equal tight\nclim([0 100]); colorbar; title('(a)  V (V)')\nxlabel('x (m)'); ylabel('y (m)')\nnexttile\n[C,h] = contour(X,Y,U,lev,'Color',blue,'LineWidth',1.4);\nclabel(C,h,'FontSize',10,'LabelSpacing',280); axis equal tight\nxlabel('x (m)'); ylabel('y (m)'); title('(b)  V = 10, 20, ..., 90 V')\nnexttile([1 2])\nsurf(X,Y,U,'EdgeColor','none'); hold on\ncontour3(X,Y,U,lev,'k','LineWidth',0.8)\nview(-30,27); axis tight; pbaspect([2 1 0.85])\nxlabel('x (m)'); ylabel('y (m)'); zlabel('V (V)')\ntitle('(c)  V(x,y)'); clim([0 100]); colormap(parula)\nset(findall(gcf,'Type','axes'),'FontSize',14)\nexportgraphics(gcf,'field_views.png','Resolution',200)\nfigure('Color','w','Position',[20 20 1050 560])\n[C,h] = contour(X,Y,U,lev,'Color',blue,'LineWidth',1.45);\nhold on; axis equal tight\nclabel(C,h,'FontSize',11,'LabelSpacing',380)\ni = 5:4:77; j = 5:4:37;\nM = hypot(Ex,Ey);\nquiver(X(j,i),Y(j,i),0.064*Ex(j,i)./M(j,i), ...\n       0.064*Ey(j,i)./M(j,i),0,'Color',red,'LineWidth',1.35)\nfor q = 1:3\n    plot(xp(q),0.5,'o','MarkerFaceColor',red,'MarkerEdgeColor','w')\n    text(xp(q)+0.016,0.525,labels(q),'Color',red,'FontWeight','bold', ...\n        'BackgroundColor','w','Margin',1,'FontSize',13)\nend\nxlabel('x (m)'); ylabel('y (m)'); set(gca,'FontSize',14)\nexportgraphics(gcf,'field_vectors.png','Resolution',200)\nfigure('Color','w','Position',[20 20 1080 400])\nT = tiledlayout(1,2,'TileSpacing','compact','Padding','compact');\nfor p = 1:2\n    nexttile; hold on\n    plot([0 2],[0.5 0.5],':','Color',[.5 .5 .5])\n    quiver(xp,[.5 .5 .5],Fx(p,:)*.0035,Fy(p,:)*.0035,0, ...\n        'Color',blue,'LineWidth',2.5,'MaxHeadSize',.45)\n    for q = 1:3\n        plot(xp(q),.5,'o','MarkerFaceColor',red,'MarkerEdgeColor',red)\n        text(xp(q),.60,labels(q),'HorizontalAlignment','center','FontSize',14)\n    end\n    axis equal; xlim([0 2]); ylim([0 1]); box on\n    title(sprintf('%d x %d',2*sizes(p),sizes(p)))\n    xlabel('x (m)'); ylabel('y (m)'); set(gca,'FontSize',13)\nend\nexportgraphics(gcf,'field_compare.png','Resolution',200)\n", "lab3_grid.m": "% lab3_grid.m | MATLAB R2022a | run in a writable folder\n% 1. Solve the constant-top and sine-top problems separately.\nclear; close all; clc\nN = [2 10 20 40]; h = 1./N; tol = 1e-10;\nfor q = 1:numel(N)\n    ny = N(q); nx = 2*ny;\n    x = linspace(0,2,nx+1); y = linspace(0,1,ny+1);\n    [X,Y] = meshgrid(x,y);\n    [F,trace{q}] = solveTop(100*ones(1,nx-1),ny,tol);\n    K(q) = numel(trace{q})-1;\n    B(q) = trace{q}(end);\n    [S,~] = solveTop(100*sin(pi*x(2:nx)/2),ny,tol);\n    exact = 100*sin(pi*X/2).*sinh(pi*Y/2)/sinh(pi/2);\n    D{q} = abs(S-exact);\n    e(q) = max(D{q},[],'all');\nend\nratio = [NaN e(1:end-1)./e(2:end)];\np = log(ratio)./log([NaN h(1:end-1)./h(2:end)]);\nwork = (2*N-1).*(N-1).*K;\ndisp(table(2*N',N',h',B',K',work',e',ratio',p','VariableNames',...\n    {'Nx','Ny','h','Bflat','updates','pointUpdates','errSin','ratio','order'}))\nfor q=1:4\n    fprintf('%d x %d: %.9f V, k=%d, e=%.9f, ratio=%.6f, p=%.6f\\n',...\n        2*N(q),N(q),B(q),K(q),e(q),ratio(q),p(q))\nend\nd = diff(B(2:4));\nfprintf('Flat top: p=%.5f, extrapolated B=%.8f V\\n',...\n    log2(abs(d(1)/d(2))),B(4)+d(2)/3)\nassert(abs(e(1)-((200+50*sqrt(2))/7-50/cosh(pi/4)))<1e-8)\nassert(abs(p(end)-2)<0.01)\n% 2. Convergence histories and a magnified view of the plateaus\nfigure('Color','w','Position',[40 40 1100 410])\ntiledlayout(1,2,'TileSpacing','compact','Padding','compact')\nfor a=1:2\n    nexttile; hold on\n    for q=1:4\n        semilogx(1:K(q)+1,trace{q},'LineWidth',2,...\n            'DisplayName',sprintf('%d x %d',2*N(q),N(q)))\n        plot(K(q)+1,B(q),'o','HandleVisibility','off')\n    end\n    set(gca,'XScale','log','FontSize',13); grid on\n    xlabel('Iteration k + 1'); ylabel('V_B (V)')\n    if a==1\n        title('(a) Constant top'); legend('Location','southeast')\n    else\n        title('(b) Near convergence'); ylim([44.38 44.53]); xlim([100 16000])\n    end\nend\nsavePlot('grid_history')\n% 3. Same geometry, different boundary data\nfigure('Color','w','Position',[40 40 1050 570])\nT=tiledlayout(2,2,'TileSpacing','compact','Padding','compact');\nmaps={F,S}; labels={'(a) Constant top','(b) Sine top'};\nfor a=1:2\n    nexttile(a); plot(x,maps{a}(end,:),'.-','LineWidth',2)\n    ylim([-5 110]); grid on; ylabel('Top (V)'); title(labels{a})\n    set(gca,'FontSize',13)\n    nexttile(a+2); imagesc(x,y,maps{a}); axis xy equal tight\n    clim([0 100]); xlabel('x (m)'); ylabel('y (m)'); set(gca,'FontSize',13)\nend\ncb=colorbar; cb.Layout.Tile='east'; cb.Label.String='V (V)';\nsavePlot('grid_top')\n% 4. Absolute errors on a common scale\nfigure('Color','w','Position',[40 40 1280 315])\ntiledlayout(1,3,'TileSpacing','compact','Padding','compact')\nfor q=2:4\n    nexttile; imagesc([0 2],[0 1],D{q}); axis xy equal tight\n    clim([0 e(2)]); xlabel('x (m)'); ylabel('y (m)')\n    title(sprintf('%d x %d  |  %.5f V',2*N(q),N(q),e(q)))\n    set(gca,'FontSize',14)\nend\ncb=colorbar; cb.Layout.Tile='east'; cb.Label.String='Error (V)';\nsavePlot('grid_error')\n% 5. Compare measured errors to a slope-2 reference\nfigure('Color','w','Position',[40 40 870 390])\nloglog(h(2:4),e(2:4),'o-','LineWidth',2,'MarkerSize',9); hold on\nloglog(h(2:4),2*h(2:4).^2,'--','LineWidth',2)\nxticks([.025 .05 .1]); xticklabels({'0.025','0.05','0.10'})\nxlim([.02 .125]); ylim([.001 .07]); grid on\nxlabel('h (m)'); ylabel('Max error (V)'); set(gca,'FontSize',13)\nlegend('Sine top','Slope 2','Location','northwest')\nsavePlot('grid_order')\n\nfunction [U,b] = solveTop(top,ny,tol)\nnx = 2*ny; U=zeros(ny+1,nx+1); U(end,2:nx)=top;\nI=2:ny; J=2:nx; b=zeros(1,50001);\nfor k=0:50000\n    b(k+1)=U(ny/2+1,nx/2+1);\n    W=U;\n    W(I,J)=(U(I,J-1)+U(I,J+1)+U(I-1,J)+U(I+1,J))/4;\n    if max(abs(W-U),[],'all')<tol\n        b=b(1:k+1); return\n    end\n    U=W;\nend\nerror('Iteration limit reached')\nend\n\nfunction savePlot(name)\nexportgraphics(gcf,[name '.png'],'Resolution',180)\nend\n", "lab3_jacobi.m": "% lab3_jacobi.m | MATLAB R2022a | no input files required\nclear; close all; clc\n% 1. Three interior points\nK = [4 -1 0; -1 4 -1; 0 -1 4];\nref = K \\ [100;100;100];\nP = zeros(3,11);\nfor k = 1:10\n    u = P(:,k);\n    P(:,k+1) = [u(2)+100; u(1)+u(3)+100; u(2)+100]/4;\nend\ndisp([(0:10)' P'])\nfigure('Color','w','Position',[50 50 990 390])\nplot(0:10,P(1,:),'-o','LineWidth',2); hold on\nplot(0:10,P(2,:),'-s','LineWidth',2)\nplot(0:10,P(3,:),'k.','MarkerSize',10)\nyline(ref(1),'--','35.7143 V','LabelHorizontalAlignment','left')\nyline(ref(2),'--','42.8571 V','LabelHorizontalAlignment','left')\ngrid on; ylim([0 50]); xticks(0:10)\nxlabel('Iteration k'); ylabel('Potential (V)')\nlegend('A','B','C','Location','southeast','Orientation','horizontal')\nset(gca,'FontSize',12)\nexportgraphics(gcf,'jacobi_curve.png','Resolution',220)\n\n% 2. Equal spacings. Row 1 is the bottom edge.\nnx = 20; ny = 10;\nx = linspace(0,2,nx+1); y = linspace(0,1,ny+1);\nassert(nx == 2*ny && mod(ny,2)==0)\nframes = [0 1 5 20 100];\nS = zeros(ny+1,nx+1,6);\ntol = 1e-10; maxIter = 50000;\nU = zeros(ny+1,nx+1);\nU(end,2:nx) = 100;\nS(:,:,1) = U;\nk = 0;\nwhile k < maxIter\n    W = U;\n    for j = 2:ny\n        for i = 2:nx\n            W(j,i) = (U(j,i-1)+U(j,i+1) ...\n                    + U(j-1,i)+U(j+1,i))/4;\n        end\n    end\n    r = max(abs(W-U),[],'all');\n    if r < tol, break; end\n    U = W;\n    k = k+1;\n    p = find(frames==k);\n    if ~isempty(p), S(:,:,p) = U; end\nend\nassert(r < tol && k >= 100)\nS(:,:,6) = U;\nsteps = [frames k];\nmid = squeeze(S(ny/2+1,nx/2+1,:));\ndisp([steps' mid])\nfprintf('k=%d, center=%.8f V, r=%.3e V\\n',k,mid(end),r)\n\n% 3. Six snapshots with a shared color scale\nfigure('Color','w','Position',[50 50 1080 870])\nT = tiledlayout(3,2,'TileSpacing','compact','Padding','compact');\nfor p = 1:6\n    nexttile\n    imagesc(x,y,S(:,:,p)); axis xy equal tight\n    clim([0 100]); set(gca,'FontSize',12)\n    title(sprintf('k = %d     |     %.4f V',steps(p),mid(p)))\nend\ncolormap(parula(256))\ncb = colorbar; cb.Layout.Tile = 'east';\ncb.Label.String = 'Potential (V)';\nxlabel(T,'x (m)'); ylabel(T,'y (m)')\nexportgraphics(gcf,'jacobi_maps.png','Resolution',220)\n", "lab3_series.m": "% lab3_series.m | MATLAB R2022a | Fourier solution in a 2 m x 1 m box\nclear; close all; clc\nx=linspace(0,2,2001); top=zeros(size(x)); keep=[1 3 10 50];\nfigure('Color','w','Position',[20 20 1050 565])\ntiledlayout(2,2,'Padding','compact','TileSpacing','compact')\nfor j=1:50\n    n=2*j-1; k=n*pi/2;\n    top=top+400/(n*pi)*sin(k*x);\n    if ismember(j,keep)\n        nexttile; plot(x,top,'LineWidth',1.8); hold on\n        yline(100,'r--','LineWidth',1.5); axis([0 2 0 135])\n        title(sprintf('M = %d',j)); grid on\n        xlabel('x (m)'); ylabel('V (V)'); set(gca,'FontSize',13)\n    end\nend\nexportgraphics(gcf,'series_top.png','Resolution',180)\n[X,Y]=meshgrid(linspace(0,2,401),linspace(0,1,201));\nU=zeros(size(X)); B=0;\nfigure('Color','w','Position',[20 20 1090 580])\ntiledlayout(2,2,'Padding','compact','TileSpacing','compact')\nfor j=1:50\n    n=2*j-1; k=n*pi/2;\n    H=400/(n*pi)*sin(k*X).*sinh(k*Y)/sinh(k);\n    U=U+H;\n    B=B+200/pi*(-1)^(j-1)/(n*cosh(k/2));\n    if ismember(j,[1:6 8 12 50]), fprintf('M=%d B=%.10f V\\n',j,B); end\n    if j<=3 || j==50\n        nexttile\n        if j==50\n            imagesc([0 2],[0 1],U); title('Sum | M = 50')\n        else\n            imagesc([0 2],[0 1],H); title(sprintf('n = %d',n))\n            if j>1, clim(400/(n*pi)*[-1 1]); end\n        end\n        axis xy equal tight; colorbar; xlabel('x (m)'); ylabel('y (m)')\n        set(gca,'FontSize',13)\n    end\nend\nassert(abs(U(101,201)-B)<1e-10)\nexportgraphics(gcf,'series_modes.png','Resolution',180)\n% Compare with the rounded outputs from Sections 3 and 6.\nfd=[42.857142857 44.418975699 44.488086692 44.505635992];\nfd(end+1)=fd(end)+(fd(end)-fd(end-1))/3;\ndisp('Approximation and absolute error (V)'); disp([fd' abs(fd'-B)])\n", "lab3_direct.m": "% lab3_direct.m | Three interior nodes, in the order A, B, C\nclear; clc\nK = [ 4 -1  0;\n     -1  4 -1;\n      0 -1  4];\nb = [100; 100; 100];\nU = K\\b;\nfprintf('A = %.6f V, B = %.6f V, C = %.6f V\\n', U);\nr = K*U - b;\nfprintf('Maximum absolute residual = %.3e V\\n', norm(r,inf));\n% Compare with the hand calculation and the symmetry of the geometry.\nassert(norm(U - [250;300;250]/7,inf) < 1e-10);\nassert(abs(U(1)-U(3)) < 1e-10 && norm(r,inf) < 1e-10);\n"};
// All coordinates in m. Linear electrode segments align with both supported grids.
function boundary(x,ctrl,shape){
 if(shape==='up'||shape==='down')return 1+(shape==='up'?.2:-.2)*Math.sin(Math.PI*x/2)
 if(shape==='asym')return 1+.16*Math.sin(Math.PI*x)
 let t=x*(ctrl.length-1)/2,i=Math.min(ctrl.length-2,Math.floor(t)),s=t-i
 return 1+(ctrl[i]*(1-s)+ctrl[i+1]*s)/100
}
function solve(n=10,kind='flat',tol=1e-10,limit=50000,ctrl=[],shape=""){
 const w=2*n+1,h=kind==='curve'?Math.ceil(1.4*n)+1:n+1,N=w*h,mid=n/2*w+n
 const g=x=>kind==='curve'?boundary(x,ctrl,shape):1
 function distance(x,y,step){
   let lo=0,hi=1/n
   for(let i=0;i<48;i++){let m=(lo+hi)/2;if(g(x+step*m)>y)lo=m;else hi=m}
   return hi
 }
 let u=new Float64Array(N).fill(NaN),v,active=[],history=[],updates=[],frames=[],k=0,r
 let ex=u.slice(),ey=u.slice(),err=u.slice(),maxErr=0
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   let y=j/n,x=i/n,p=j*w+i,d=g(x)-y
   if(d < -1e-10)continue
   u[p]=0
   if(kind==='free'){u[p]=100*y;ex[p]=0;ey[p]=-100;continue}
   if(!i||i===w-1||!j)continue
   if(d<1e-10)u[p]=kind==='sine'?100*Math.sin(Math.PI*x/2):100
   else active.push(p)
 }
 const dx=[-1,1,-w,w]
 const rows=active.map(p=>{
   let x=(p%w)/n,y=Math.floor(p/w)/n
   const D=dx.map((step,j)=>Number.isFinite(u[p+step])?1/n:j===3?g(x)-y:distance(x,y,step))
   let a=D.map((d,j)=>2/d/(d+D[j^1])),sum=a.reduce((s,t)=>s+t)
   return {p,D,W:a.map(z=>z/sum)}
 })
 // Only sites with shortened edges need special weights.
 const ordinary=[],edge=[]
 for(const row of rows){
   if(kind==='curve'&&row.D.some(d=>Math.abs(d-1/n)>1e-12))edge.push(row)
   else ordinary.push(row.p)
 }
 v=u.slice()
 function val(p){return isNaN(u[p])?100:u[p]}
 for(;;){
   history.push(u[mid])
   if(kind==='flat'&&n===10&&[0,1,5,20,100].includes(k))frames.push({k,u:u.slice()})
   r=0
   for(let b=0;b<ordinary.length;b++){
     const p=ordinary[b],z=(u[p-1]+u[p+1]+u[p-w]+u[p+w])/4
     v[p]=z;r=Math.max(r,Math.abs(z-u[p]))
   }
   for(let b=0;b<edge.length;b++){
     const {p,W:a}=edge[b]
     const z=a[0]*val(p-1)+a[1]*val(p+1)+a[2]*val(p-w)+a[3]*val(p+w)
     v[p]=z;r=Math.max(r,Math.abs(z-u[p]))
   }
   if(kind==='flat'&&n===10)updates.push(r)
   if(r<tol||k>=limit)break
   let temp=u;u=v;v=temp;k++
 }
 for(let {p,D} of rows){
   for(let j of [0,2]){
     let l=D[j],t=D[j+1]
     ;(j?ey:ex)[p]=-((u[p]-val(p+dx[j]))*t/l+(val(p+dx[j+1])-u[p])*l/t)/(l+t)
   }
   if(kind==='sine'){
     const exact=100*Math.sin(Math.PI*(p%w)/n/2)*Math.sinh(Math.PI*Math.floor(p/w)/n/2)/Math.sinh(Math.PI/2)
     maxErr=Math.max(maxErr,err[p]=Math.abs(u[p]-exact))
   }
 }
 return {n,w,h,u,ex,ey,mid,B:u[mid],k,r,history,updates,frames,maxErr,err,kind,ctrl,shape,ok:r<tol}
}
function series(M){let B=0;for(let m=0;m<M;m++)B+=200/Math.PI*(-1)**m/(2*m+1)/Math.cosh((2*m+1)*Math.PI/4);return B}
let rectangularReference,coarseReference
function compute({i,n,tol,k,ctrl,shape,free,depth=.2,all=false}){
 if(i===0)return solve(20,free?'free':'flat')
 if(i===3)return solve(10,'flat',tol,k)
 if(i===4)return solve(n)
 if(i===5)return [10,20,40].map(m=>solve(m,'sine'))
 if(i===6)return experiment7(n,depth,all)
}
function steps7(n,depth){
 return Array.from({length:2*n},(_,i)=>{
  let x=(i+.5)/n
  return Math.floor(n*(1-depth*x*(2-x))+.5+1e-10)
 })
}
function stairSolve(n,depth){
 const w=2*n+1,h=n+1,mid=n/2*w+n,H=steps7(n,depth),P=[]
 let u=new Float64Array(w*h).fill(NaN),ex=u.slice(),ey=u.slice()
 for(let i=0;i<w;i++){
  let l=H[Math.max(0,i-1)],r=H[Math.min(i,w-2)]
  for(let j=0;j<=Math.max(l,r);j++){
   let p=j*w+i
   u[p]=0
   if(!j||!i||i===w-1)continue
   if(j>=Math.min(l,r))u[p]=100
   else P.push(p)
  }
 }
 let v=u.slice(),k=0,r
 do{
  r=0
  for(let j=0;j<P.length;j++){
   const p=P[j],z=(u[p-1]+u[p+1]+u[p-w]+u[p+w])/4
   v[p]=z;r=Math.max(r,Math.abs(z-u[p]))
  }
  let temp=v;v=u;u=temp;k++
 }while(r>=1e-7&&k<50000)
 for(let p of P){
  ex[p]=-(u[p+1]-u[p-1])*n/2
  ey[p]=-(u[p+w]-u[p-w])*n/2
 }
 return {n,w,h,mid,H,u,ex,ey,k,r,ok:r<1e-7,B:u[mid],E:Math.hypot(ex[mid],ey[mid]),depth,kind:'curve',ctrl:[],shape:'stairs'}
}
let stairCache=new Map(),lastDepth
function experiment7(n,depth,all){
 if(lastDepth!==depth){stairCache.clear();lastDepth=depth}
 for(let m of all?[10,20,40,80]:[n])if(!stairCache.has(m))stairCache.set(m,stairSolve(m,depth))
 let result=stairCache.get(n)
 return {...result,coarse:coarseReference??=solve(20).B,ref:rectangularReference??=solve(40).B,
 rows:[10,20,40,80].map(m=>{
  const v=stairCache.get(m)
  return [2*m+' × '+m,1/m,...(v?[v.B.toFixed(6),v.E.toFixed(6),v.ok?v.k:'未收敛']:['—','—','—'])]
 })}
}

const green='#205942',gold='#dc722c',ink='#244637'
function pen(c,H=420){
 c.width=1520;c.height=H*2;let a=c.getContext('2d');a.scale(2,2);a.lineJoin='round';a.lineCap='round'
 function line(x,y,X,Y,color=ink,b=1){a.strokeStyle=color;a.lineWidth=b;a.beginPath();a.moveTo(x,y);a.lineTo(X,Y);a.stroke()}
 function label(t,x,y,size=15,color=ink,align='center'){a.fillStyle=color;a.font=size+'px "Microsoft YaHei", sans-serif';a.textAlign=align;a.fillText(t,x,y)}
 function dot(x,y,r=5,color=gold){a.beginPath();a.arc(x,y,r,0,Math.PI*2);a.fillStyle=color;a.fill();a.strokeStyle='white';a.lineWidth=2;a.stroke()}
 return {a,line,label,dot}
}
const ramp=[[22,53,83],[25,96,127],[28,153,146],[135,200,144],[238,223,122],[245,146,64]]
function color(z){let p=Math.min(4.999,Math.max(0,z/20)),i=Math.floor(p);return 'rgb('+ramp[i].map((v,j)=>Math.round(v+(p-i)*(ramp[i+1][j]-v)))+')'}
function field(c,f,mode,p,opts={}){
 let {a,line,label,dot}=pen(c),{n,w,h,u,ex,ey,ctrl}=f,curve=f.kind==='curve',error=mode==='error',z=error?f.err:u
 let s=curve?250:301,X=x=>340+(x-1)*s,Y=y=>358-y*s
 let x=i=>X(i/n),y=j=>Y(j/n),max=error?.042:100
 if(f.H){s=300}
 if(mode==='3d'){
   let {angle,zoom}=opts,C=Math.cos(angle),S=Math.sin(angle)
   function proj(i,j){let r=i/n-1,t=j/n-.5;return [373+zoom*212*(r*C-t*S),275+zoom*(80*(r*S+t*C)-150*u[j*w+i]/100)]}
   let quads=[]
   for(let j=0;j<n;j++)for(let i=0;i<2*n;i++)quads.push([i,j,i*S+j*C])
   for(let [i,j] of quads.sort((a,b)=>a[2]-b[2])){
     let k=j*w+i;a.beginPath();a.moveTo(...proj(i,j));for(let xy of [[i+1,j],[i+1,j+1],[i,j+1]])a.lineTo(...proj(...xy));a.closePath()
     a.fillStyle=color((u[k]+u[k+1]+u[k+w]+u[k+w+1])/4);a.fill();a.strokeStyle='#17394765';a.lineWidth=.7;a.stroke()
   }
   dot(...proj(p%w,Math.floor(p/w)),6);label('V (V)',40,34,17)
 }else{
   
   let path=f.H?f.H.flatMap((j,i)=>[[x(i),y(j)],[x(i+1),y(j)]]):curve?Array.from({length:201},(_,m)=>[X(m/100),Y(boundary(m/100,ctrl,f.shape))]):[]
   if(curve){a.save();a.beginPath();a.moveTo(X(0),Y(0));path.forEach(t=>a.lineTo(...t));a.lineTo(X(2),Y(0));a.closePath();a.clip()}
   for(let j=0;j<h-1;j++)for(let i=0;i<w-1;i++){
     let k=j*w+i,ids=[k,k+1,k+1+w,k+w],v=ids.map(q=>isFinite(z[q])?z[q]:curve?100:0)
     if(mode!=='lines'){
       a.fillStyle=color(v.reduce((m,b)=>m+b)/4*100/max);a.fillRect(x(i),y(j+1),s/n+.6,s/n+.6)
     }
     if(mode==='arrows'||mode==='lines'||curve){
       for(let l=10;l<=90;l+=10){
        let cross=[]
        for(let q=0;q<4;q++){
         let b=(q+1)%4
         if((v[q]<l)!==(v[b]<l)){
           let r=(l-v[q])/(v[b]-v[q])
           cross.push([x(i+[r,1,1-r,0][q]),y(j+[0,r,1,1-r][q])])
         }
        }
        for(let q=1;q<cross.length;q+=2)line(...cross[q-1],...cross[q],mode==='lines'?green:'#ffffffb5',1.6)
       }
     }
   }
   if(curve)a.restore()
   if(opts.grid)for(let j=0;j<h;j++){line(x(0),y(j),x(w-1),y(j),'#ffffff44');if(j===0)for(let i=0;i<w;i++)line(x(i),y(0),x(i),y(h-1),'#ffffff44')}
   if(opts.grid&&f.k>0&&f.k<n){
    a.strokeStyle='white';a.lineWidth=1.6
    for(let j=1;j<w-1;j++){a.beginPath();a.arc(x(j),y(n-f.k),9,0,2*Math.PI);a.stroke()}
   }
   if(mode==='lines'){
     for(let level=10;level<=90;level+=10)for(let j=0;j<n;j++){
       let lo=u[j*w+n],hi=u[(j+1)*w+n]
       if(lo<=level&&hi>level){let yy=y(j+(level-lo)/(hi-lo));a.fillStyle='#f6f9f3';a.fillRect(X(1.1)-12,yy-8,24,16);label(level,X(1.1),yy+5,14)}
     }
   }
   if(curve){a.save();a.beginPath();a.moveTo(X(0),Y(0));path.forEach(t=>a.lineTo(...t));a.lineTo(X(2),Y(0));a.closePath();a.clip();curveLines(f,line,X,Y);a.restore()}
   else if(mode==='arrows'){
     let step=Math.max(1,Math.round(n/8))
     for(let j=step;j<h-1;j+=step)for(let i=step;i<w-1;i+=step){
      let k=j*w+i,m=Math.hypot(ex[k],ey[k]);if(!(m>1e-8))continue
      let dx=ex[k]/m,dy=-ey[k]/m,X1=x(i),Y1=y(j),b=X1+dx*15,d=Y1+dy*15
      line(X1,Y1,b,d,'#142d38',2.2);for(let r of [-4,4])line(b,d,b-6*dx+r*dy,d-6*dy-r*dx,'#142d38',2)
     }
   }
   if(f.H){
    path.forEach((t,i)=>{if(i)line(...path[i-1],...t,'#144b36',2.5)})
    for(let j=0;j<200;j++){let t=j/100,z=t+.01;line(X(t),Y(1-f.depth*t*(2-t)),X(z),Y(1-f.depth*z*(2-z)),gold,2)}
    label('a = '+f.depth.toFixed(2)+' m     h = '+1/n+' m',340,30,17)
   }else if(curve){path.forEach((t,i)=>{if(i)line(...path[i-1],...t,'#9f4c24',3)})}
   else {label(error?'正弦顶边 · 绝对误差 (V)':'上电极   100 V',340,32,18);line(X(0),Y(1),X(2),Y(1),gold,3)}
   for(let i=0;i<=4;i++)label(i/2,X(i/2),382,16)
   for(let j=0;j<=2;j++)label(j/2,X(0)-13,Y(j/2)+5,15,ink,'right')
   label('x (m)',340,407,16);label('y (m)',X(0)-14,32,14)
   if(!error){dot(x(p%w),y(Math.floor(p/w)),6,'#e06828');if(p===f.mid)label('B',x(n)+15,y(n/2)-9,18,mode==='lines'?ink:'white')}
 }
 if(mode!=='lines'){
   for(let i=0;i<200;i++){a.fillStyle=color(i/2);a.fillRect(675,310-i,14,2)}
   for(let i=0;i<=4;i++)label(+(max*i/4).toFixed(4),696,316-50*i,14,ink,'left')
   label('V',682,95)
 }else label('ΔV = 10 V',697,203,14)
}
function chart(c,sets,title,xt,log=false){
 let {line,label,dot}=pen(c,235),all=sets.flatMap(z=>z[1]),L=Math.min(...all),H=Math.max(...all)
 if(L===H){H++;L--}
 let Y=v=>184-(v-L)/(H-L)*129
 label(title,80,26,17,ink,'left')
 for(let i=0;i<=3;i++){let t=L+(H-L)*i/3;line(82,Y(t),730,Y(t),'#d6e2d6');label(+t.toPrecision(4),75,Y(t)+5,14,ink,'right')}
 sets.forEach(([name,ys],k)=>{
   let col=[green,gold,'#4766ab'][k],X=i=>82+642*i/Math.max(1,ys.length-1)
   label(name,713-125*k,26,15,col,'right')
   ys.forEach((v,i)=>{if(i)line(X(i-1),Y(ys[i-1]),X(i),Y(v),col,2.4);if(ys.length<15)dot(X(i),Y(v),4,col);if(!k&&(ys.length<6||!i||i===ys.length-1))label(xt?.[i]??i,X(i),210,15)})
 })
}
function stencil(c,values,center){
 const {label,line,dot}=pen(c),o=380,b=200
 for(let [j,[dx,dy]] of [[-1,0],[1,0],[0,1],[0,-1]].entries()){
  const x=o+dx*128,y=b+dy*128
  line(o,b,x,y,'#81ad99',4);dot(x,y,32,dx?green:'#265b9b')
  label(values[j],x,y+6,18,'white');label(['西 W','东 E','南 S','北 N'][j],x+dx*63,y+dy*52+6,16)
 }
 dot(o,b,41,gold);label(center,o,b+6,20,'white')
 label('中心电势 = ('+values.join(' + ')+') / 4 = '+center+' V',o,414,18)
}
function three(c){
 let {label,line,dot}=pen(c)
 for(let i=0;i<=4;i++)line(80+i*150,60,80+i*150,360,i===0||i===4?green:'#bbccc2',2)
 for(let j=0;j<=2;j++)line(80,60+j*150,680,60+j*150,[gold,'#bbccc2',green][j],3)
 label('100 V',380,37,18);label('0 V',380,391,18);label('0 V',45,215);label('0 V',715,215)
 for(let i=1;i<=3;i++){dot(80+i*150,210,24,green);label('ABC'[i-1],80+i*150,216,18,'white');dot(80+i*150,60,6);dot(80+i*150,360,6,green)}
}

const intro3="<section class=\"panel scene3\" aria-label=\"从金属槽到二维模型\">\n<div class=\"kicker\">实验三　/　01　物理建模</div>\n<h2>只知道边界，为什么能求出内部电势？</h2>\n<p>在一条长金属槽内安装静电探头，探头的位置固定在截面中心 B。槽底和两侧金属壁都接地，槽口上方装有一块与槽壁绝缘的平板电极，保持 <b>100 V</b>。如果要估算放入探头前 B 点的电势，能直接取上下电极电势的平均值吗？</p>\n<div class=\"models3\">\n<figure><figcaption><b>01</b> 长金属槽</figcaption>\n<svg viewBox=\"0 0 320 205\" role=\"img\" aria-label=\"三维长金属槽，铜色上电极与接地槽体绝缘，虚线标出中部截面\">\n<defs>\n<linearGradient id=\"top3\" x2=\"1\" y2=\"1\"><stop stop-color=\"#bd6839\"/><stop offset=\".48\" stop-color=\"#ffdfa0\"/><stop offset=\"1\" stop-color=\"#d68943\"/></linearGradient>\n<linearGradient id=\"metal3\" x2=\"1\" y2=\".4\"><stop stop-color=\"#507576\"/><stop offset=\".46\" stop-color=\"#c6dcd4\"/><stop offset=\"1\" stop-color=\"#5a8681\"/></linearGradient>\n</defs>\n<path d=\"M16 170L140 104H307L180 181H16Z\" fill=\"#dfe9e1\"/>\n<path d=\"M30 103L145 39V102L30 166Z\" fill=\"url(#metal3)\"/>\n<path d=\"M30 166L145 102H280L165 166Z\" fill=\"#7fa59a\"/>\n<path d=\"M165 103L280 39V102L165 166Z\" fill=\"#38655e\"/>\n<path d=\"M175 103L290 39V112L175 176Z\" fill=\"url(#metal3)\"/>\n<path d=\"M20 103H30V166H165V103H175V176H20Z\" fill=\"#234f48\"/>\n<path d=\"M20 103L135 39H145L30 103ZM165 103L280 39H290L175 103Z\" fill=\"#99b7ae\"/>\n<path d=\"M22 87L137 23H288L173 87Z\" fill=\"url(#top3)\"/>\n<path d=\"M22 87H173V94H22Z\" fill=\"#b76632\"/><path d=\"M173 87L288 23V30L173 94Z\" fill=\"#924621\"/>\n<path d=\"M80 55H230V144H80Z\" fill=\"#287a6c\" fill-opacity=\".09\" stroke=\"#126652\" stroke-width=\"2\" stroke-dasharray=\"5 4\"/>\n<path d=\"M235 52L263 68H308M178 32L153 11H105\" stroke=\"#506b60\" fill=\"none\"/>\n<text x=\"98\" y=\"17\" text-anchor=\"end\" fill=\"#954816\">100 V</text><text x=\"285\" y=\"85\">截面</text>\n<path d=\"M194 177L282 128l-11 1m11-1l-6 10\" fill=\"none\" stroke=\"#346a60\" stroke-width=\"1.6\"/>\n<text x=\"295\" y=\"136\">z</text><text x=\"100\" y=\"197\">接地金属槽</text>\n</svg><p>橙色上电极与槽壁之间留有绝缘间隙。沿长度方向 z，截面形状保持不变。</p></figure>\n<figure><figcaption><b>02</b> 取中部横截面</figcaption>\n<svg viewBox=\"0 0 320 205\" role=\"img\" aria-label=\"长槽横截面，内部为空气，两处绝缘间隙，探头位置 B\">\n<rect x=\"49\" y=\"63\" width=\"222\" height=\"102\" fill=\"#e3f0ed\"/>\n<path d=\"M43 63V170H277V63\" stroke=\"#34665e\" stroke-width=\"13\" fill=\"none\"/>\n<rect x=\"37\" y=\"35\" width=\"246\" height=\"12\" rx=\"2\" fill=\"#dc8d48\"/>\n<path d=\"M43 47V63M277 47V63\" stroke=\"#abbbab\" stroke-width=\"10\" stroke-dasharray=\"2 2\"/>\n<path d=\"M52 55H100L120 76\" stroke=\"#7d806e\" fill=\"none\"/>\n<text x=\"160\" y=\"27\" fill=\"#914b1a\">上电极 100 V</text><text x=\"142\" y=\"84\">绝缘间隙</text>\n<circle cx=\"160\" cy=\"106\" r=\"5\" fill=\"#be5b27\"/><text x=\"177\" y=\"111\">B</text>\n<text x=\"160\" y=\"147\">空气</text><text x=\"160\" y=\"198\">槽壁与槽底 0 V</text>\n</svg><p>远离两端时，忽略端部效应。假设空气均匀、内部无自由电荷，电势近似只随 x、y 变化。</p></figure>\n<figure><figcaption><b>03</b> 建立二维模型</figcaption>\n<svg viewBox=\"0 0 320 205\" role=\"img\" aria-label=\"矩形宽二米高一米，上边界一百伏，其余三边零伏，中心电势待求\">\n<path d=\"M55 47H265V152H55Z\" fill=\"#eff6f3\"/>\n<path d=\"M55 47V152H265V47\" fill=\"none\" stroke=\"#276255\" stroke-width=\"4\"/>\n<path d=\"M58 47H262\" stroke=\"#cd7430\" stroke-width=\"5\"/>\n<path d=\"M160 47V152M55 99.5H265\" stroke=\"#94ada1\" stroke-dasharray=\"4 4\"/>\n<circle cx=\"160\" cy=\"99.5\" r=\"5\" fill=\"#bc5924\"/>\n<text x=\"160\" y=\"32\" fill=\"#995021\">100 V</text><text x=\"160\" y=\"87\">B (1, 0.5)</text>\n<text x=\"80\" y=\"125\">0 V</text><text x=\"240\" y=\"125\">0 V</text><text x=\"160\" y=\"144\">0 V</text>\n<path d=\"M55 17V152H296M50 24L55 17L60 24M288 147L296 152L288 157M55 183H265M55 179V187M265 179V187M27 47V152M23 47H31M23 152H31\" fill=\"none\" stroke=\"#41655c\"/>\n<text x=\"40\" y=\"20\">y</text><text x=\"307\" y=\"156\">x</text><text x=\"46\" y=\"168\">O</text><text x=\"160\" y=\"177\">2 m</text><text transform=\"translate(18 100) rotate(-90)\">1 m</text>\n</svg><p>忽略间隙宽度，取左下角为原点。顶边内部为 100 V，其余三边接地。角点按接地处理。</p></figure>\n</div>\n<div class=\"math3\"><div><b>从三维到二维</b><p>槽足够长，且电极电势沿 z 方向不变。取中部截面，近似有 ∂V/∂z = 0。</p></div><div><b>截面内的拉普拉斯方程</b><div class=\"eq3\">∂²V/∂x² + ∂²V/∂y² = 0</div></div></div>\n<details><summary>借助 AI 检查建模假设</summary><p>可以问 AI：“如果金属槽的长度只有 2 m，和槽宽相同，靠近端口的探头还能用中部截面代表吗？”请对照图中的 z 方向，指出二维方程省略了哪一项。</p></details>\n</section>\n";
// Coordinates are in mesh intervals. Trace the normalized negative gradient.
function trace3({n,w,u},start){
 const clamp=(x,b)=>Math.min(b,Math.max(0,x))
 function dir(x,y){
  x=clamp(x,2*n);y=clamp(y,n)
  let i=Math.min(2*n-1,Math.floor(x)),j=Math.min(n-1,Math.floor(y)),dx=0,dy=0
  for(let a of [i,i+1])for(let b of [j,j+1]){
   let p=b*w+a,r=(1-Math.abs(x-a))*(1-Math.abs(y-b))
   dx+=r*(u[p-(a>0)]-u[p+(a<2*n)])/(a&&a<2*n?2:1)
   dy+=r*(u[p-(b>0)*w]-u[p+(b<n)*w])/(b&&b<n?2:1)
  }
  let m=Math.hypot(dx,dy)||1
  return [dx/m,dy/m]
 }
 let x=start*n,y=n,points=[[x,y]]
 for(let k=0;k<20*n;k++){
  let [a,b]=dir(x,y),[c,d]=dir(x+.125*a,y+.125*b)
  x=clamp(x+.25*c,2*n);y=clamp(y+.25*d,n)
  points.push([x,y])
  if(x===0||x===2*n||y===0)break
 }
 return points
}
function diagram3(f){
 const {n,w,u,B}=f,free=f.kind==='free'
 const pt=([x,y])=>[(160*x/n).toFixed(2),(160-160*y/n).toFixed(2)]
 let rays='',tips='',levels=''
 for(let k=1;k<=13;k++){
  let points=trace3(f,k/7),m=Math.floor(points.length*.58)
  let [x,y]=pt(points[m]),[a,b]=pt(points[m+1])
  rays+='<path pathLength="1" d="M'+points.map(pt).join('L')+'"/>'
  tips+='<path transform="translate('+x+' '+y+') rotate('+Math.atan2(b-y,a-x)*180/Math.PI+')" d="M5 0L-4 -3.4V3.4Z"/>'
 }
 // Marching squares on the same potential grid as the numerical readout.
 for(let v=10;v<100;v+=10){
  let path=''
  for(let y=0;y<n;y++)for(let x=0;x<2*n;x++){
   let p=y*w+x,z=[u[p],u[p+1],u[p+w+1],u[p+w]],xs=[0,1,1,0],ys=[0,0,1,1],cuts=[]
   for(let a=0;a<4;a++){
    let b=(a+1)%4
    if((z[a]<v)===(z[b]<v))continue
    let r=(v-z[a])/(z[b]-z[a])
    cuts.push(pt([x+xs[a]+r*(xs[b]-xs[a]),y+ys[a]+r*(ys[b]-ys[a])]))
   }
   if(cuts.length===2)path+='M'+cuts.join('L')
  }
  levels+='<path stroke="'+(v===50?'#c05212':'#7096be')+'" stroke-width="'+(v===50?2.6:1.2)+'" d="'+path+'"/>'
 }
 const title=free?'A　侧边法向电场为零':'B　侧壁接地'
 return `<figure><strong>${title}</strong>
 <svg viewBox="-12 -29 344 217" role="img" aria-label="${title}，${free?'电场线竖直向下':'部分电场线弯向接地侧壁'}">
 <rect width="320" height="160" fill="#f5faf8"/>
 <g fill="none" stroke-linecap="round" class="iso3">${levels}</g>
 <g fill="none" stroke="#14604f" stroke-width="1.6" class="rays3">${rays}</g>
 <g fill="#14604f" class="tips3">${tips}</g>
 <path d="M0 0V160M320 0V160" stroke="#315046" stroke-width="3" ${free?'stroke-dasharray="5 5"':''}/>
 <path d="M0 160H320" stroke="#315046" stroke-width="4"/>
 <path d="M3 0H317" stroke="#c8782c" stroke-width="4"/>
 <circle cx="160" cy="80" r="4.7" fill="#182d41" stroke="white" stroke-width="1.8"/>
 <text x="172" y="95" stroke="white" stroke-width="3" paint-order="stroke">B</text>
 <text x="160" y="-10">100 V</text><text x="160" y="180">0 V</text></svg>
 <figcaption>中心 B　<b>${B.toFixed(2)} V</b></figcaption></figure>`
}
function compare3(f){
 const box=$('compare3')
 if(!box||(box.innerHTML&&d.bound?.flat!=null))return
 const A=f.kind==='free'?f:solve(20,'free'),B=f.kind==='flat'?f:solve(20,'flat')
 d.bound={free:A.B,flat:B.B}
 box.innerHTML=`<h3>电场线会在哪里终止？</h3>
 <div class="legend3"><span>↓ 电场线</span><span>━ 等势线（间隔 10 V）</span><span>━ 50 V</span></div>
 <div class="pair3">${diagram3(A)}${diagram3(B)}</div>
 <div class="actions"><button type="button" id="pauseField3">暂停</button><button type="button" id="againField3">重播</button><button type="button" id="endField3">显示完整图</button></div>
 <p>沿绿色箭头看，哪些线到达底边，哪些线到达侧壁？再看橙色的 50 V 等势线，它在右图中经过 B 点的上方还是下方？</p>
 <small>动画只展示静电场的绘图顺序。电场方向由 −∇V 决定，线条的绘制速度不代表场强。</small>`
 const pause=$('pauseField3'),again=$('againField3'),end=$('endField3')
 box.onclick=e=>e.stopPropagation()
 const animations=box.getAnimations?.({subtree:true})||[]
 function finish(){pause.disabled=true;pause.textContent='已播完'}
 function replay(){
  pause.disabled=false;pause.textContent='暂停'
  for(const a of animations){a.currentTime=0;a.play()}
 }
 if(!animations.length){finish();again.disabled=end.disabled=true;return}
 animations.find(a=>a.animationName==='isoLevels3').onfinish=finish
 pause.onclick=()=>{
  let stop=pause.textContent==='暂停'
  for(const a of animations)if(a.playState!=='finished')stop?a.pause():a.play()
  pause.textContent=stop?'继续':'暂停'
 }
 again.onclick=replay
 end.onclick=()=>{for(const a of animations)a.finish();finish()}
 if(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)end.onclick()
}

let revealField3=false
const choices3=['高于 50 V','等于 50 V','低于 50 V']
function verified3(t){return !!(t.pred?.trim()&&(t.verified||d.bound?.flat!=null||t.done))}
function predict3(t){
 if(verified3(t))return '<div class="prediction3"><p class="locked3"><b>我的初始预测</b><br>'+esc(t.pred)+'</p>'+
 buttons([['free','理想平行板'],['earth','两侧接地']],d.free===false?'earth':'free')+
 '<div class="hint">平行板采用解析解，接地金属槽采用 40 × 20 网格。切换两种情形，比较等势线和中心读数。</div></div>'
 return '<div class="prediction3"><p>保持上下电极不动，增加两块接地侧壁。想象从上电极出发的电场线。它们还能在哪里终止？试着画出 50 V 等势线，再判断中心 B 的电势会怎样变化。</p><div class="actions">'+choices3.map((s,j)=>'<button aria-pressed="'+(t.guess===j)+'" data-act="guess'+j+'">'+s+'</button>').join('')+
 '</div><label for="why3">写下理由，预测对错不计分</label><textarea id="why3" data-text="reason" placeholder="我认为……因为……">'+esc(t.reason??t.pred)+'</textarea><button class="verify3" data-act="earth">保存预测，观看对比动画</button><div class="hint" role="status" id="warn3">保存后，报告会保留你的初始判断。</div></div>'
}
function action3(a,t){
 if(a.startsWith('guess')){
  if(!locked()&&!verified3(t)){t.guess=Number(a.slice(5));$('controls').innerHTML=predict3(t);save()}
  return true
 }
 if(!verified3(t)){
  if(a==='earth'){
   if(locked())return true
   let reason=(t.reason??t.pred??'').trim()
   if(!choices3[t.guess]||!reason){
    $('warn3').textContent=choices3[t.guess]?'请先写一句预测理由。':'请先选择高于、等于或低于 50 V。'
    return true
   }
   if(reason.length>49000){$('warn3').textContent='请缩短预测理由。';return true}
   t.pred=choices3[t.guess]+'。'+reason;t.verified=true
   d.bound??={};d.bound.free=50
   d.free=false;revealField3=true;save()
   $('controls').innerHTML=predict3(t)
   $('stat').textContent='正在求解接地金属槽…'
   request();return true
  }
  if(a==='done'||a==='grade'||a.startsWith('ans')){
   $('feedback').textContent='先写下预测并查看接地结果，再回答检验题。';return true
  }
 }
 return false
}

function mountFD(){
 const svg=(body,title,h=240)=>`<svg viewBox="0 0 480 ${h}" role="img" aria-label="${title}">${body}</svg>`
 const txt=(x,y,t)=>`<text x="${x}" y="${y}">${t}</text>`
 const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="#24604e"/>`
 const fieldFD=solve(20,'flat')
 function mesh(k){
  let n=[4,10,20][k],step=200/n,bg='',lines='',nodes=''
  for(let j=0;j<20;j++)for(let i=0;i<40;i++){
   let p=j*41+i,u=fieldFD.u
   bg+=`<rect x="${40+10*i}" y="${206-10*j}" width="10.3" height="10.3" fill="${color((u[p]+u[p+1]+u[p+41]+u[p+42])/4)}"/>`
  }
  for(let j=0;j<=n;j++){
   lines+='M40 '+(16+j*step)+'h400'
   for(let i=0;i<=2*n;i++){
    if(!j)lines+='M'+(40+i*step)+' 16v200'
    let edge=!i||i===2*n||j===n
    nodes+=dot(40+i*step,16+j*step,n===4?6:n===10?4:2.4,edge?'#245744':!j?'#f69e42':'white')
   }
  }
  $('gridFD').innerHTML=svg('<g class="fadeFD">'+bg+'</g><path d="'+lines+'" stroke="#799c91" fill="none"/><g class="enterFD">'+nodes+'</g>'+txt(240,237,'2 m × 1 m'),'电势场与网格')
  $('countFD').textContent=2*n+' × '+n+' 格，'+(2*n-1)*(n-1)+' 个未知数'
 }
 $('meshFD').value=0
 $('meshFD').oninput=e=>mesh(+e.target.value)
 $('regridFD').onclick=()=>mesh(+$('meshFD').value)
 mesh(0)
 function terms(add){
  let t=['V<sub>P</sub>','hV<sub>x</sub>','h²V<sub>xx</sub> / 2!','h³V<sub>xxx</sub> / 3!','h⁴V<sub>xxxx</sub> / 4!','h⁵V<sub>xxxxx</sub> / 5!','O(h⁶)']
  let s=['2V<sub>P</sub>','0','h²V<sub>xx</sub>','0','h⁴V<sub>xxxx</sub> / 12','0','O(h⁶)']
  $('termsFD').innerHTML='<table class="'+(add?'sumFD':'')+'"><thead><tr><th>阶次</th><th>E（+h）</th><th>W（−h）</th><th>相加</th></tr></thead><tbody>'+t.map((v,j)=>`<tr style="--delay:${j*.28}s" class="${j%2?'oddFD':'evenFD'}"><td>${j===6?'余项':j}</td><td>${j?'+':''}${v}</td><td>${j%2?'−':j?'+':''}${v}</td><td>${add?s[j]:'·'}</td></tr>`).join('')+'</tbody></table>'
  $('whyFD').textContent=add?'奇次幂变号，正负相消。偶次幂同号，系数加倍，例如 2/4! = 1/12。':'先比较两列中的符号。把 h 换成 −h，哪些幂次会变号？'
 }
 $('addFD').onclick=()=>terms(true);$('resetFD').onclick=()=>terms(false);terms(false)
 function curve(k){
  let h=2**(-k),v=((1+h)**4-2+(1-h)**4)/h**2
  $('stepFD').value=k;$('halveFD').disabled=k>=5;$('hFD').textContent=h
  $('numFD').innerHTML='[(1+h)⁴ − 2 + (1−h)⁴] / h²<br>差分值 <b>'+v+'</b>　绝对误差 <em>'+Math.abs(v-12)+'</em>'+(k>1?'<br>步长为 '+(2*h)+' 时的误差为 '+(8*h*h):'')
  let X=x=>240+340*(x-1),Y=x=>206-35*x**4
  let pts=Array.from({length:111},(_,i)=>.45+i*.01)
  let body='<path d="M42 10V206H445" fill="none" stroke="#80978e"/><path stroke="#175e49" fill="none" stroke-width="3" d="M'+pts.map(x=>[X(x),Y(x)]).join('L')+'"/>'+txt(120,39,'f(x) = x⁴')
  for(let j of [-1,0,1]){
   let x=1+j*h,a=X(x),b=Y(x)
   body+=`<path d="M${a} ${b}V206L${240+170*j} 219" fill="none" stroke="#9c7453" stroke-dasharray="4 3"/>`+dot(a,b,4.5,j?'#ee9c45':'#205942')+txt(240+170*j,236,x)
  }
  $('curveFD').innerHTML=svg(body,'四次函数的三个采样点')
 }
 $('stepFD').oninput=e=>curve(+e.target.value);$('halveFD').onclick=()=>curve(Math.min(5,+$('stepFD').value+1));$('startFD').onclick=()=>curve(1);curve(1)
 deriveFD()
}

let derivationTimerFD
function deriveFD(){
 const tag=(k,s)=>'<span class="tone'+k+'">'+s+'</span>'
 const term=k=>tag(k==='P'?'P':'WE'.includes(k)?'X':'Y','U<sub>'+k+'</sub>')
 const [W,E,S,N,P]=[...'WESNP'].map(term)
 const frac=(a,b)=>'<span class="fracFD"><span>'+a+'</span><span>'+b+'</span></span>'
 const total=W+' + '+E+' + '+S+' + '+N
 const axis=(dir,a,b)=>tag(dir,'V<sub>'+(dir==='X'?'xx':'yy')+'</sub>')+' ≈ '+frac(tag(dir,'V<sub>'+a+'</sub>')+' − 2'+tag('P','V<sub>P</sub>')+' + '+tag(dir,'V<sub>'+b+'</sub>'),'h²')
 const frames=[
  [tag('X','V<sub>xx</sub>')+' + '+tag('Y','V<sub>yy</sub>')+' = 0','绿色表示水平方向，蓝色表示竖直方向。两个方向的二阶偏导数在同一个橙色节点 P 处相加。'],
  [axis('X','W','E'),'固定 y，沿水平方向取 W、P、E。中心差分的三个系数依次为 +1、−2、+1。'],
  [axis('Y','S','N'),'固定 x，改取 S、P、N。中心 P 再次贡献 −2。对足够光滑的电势，两个方向的截断误差都是 O(h²)。'],
  [frac(W+' − 2'+P+' + '+E,'h²')+' + '+frac(S+' − 2'+P+' + '+N,'h²')+' = 0','用中心差分近似两个二阶偏导数，忽略截断误差。用 U 表示待求的数值电势。注意中心项出现了两次。'],
  [total+' − 4'+P+' = 0','两边同乘 h²。横向和竖向各有一个 −2Uₚ，合并后中心系数为 −4。'],
  [P+' = '+frac(total,'4'),'将中心项移到等号另一边，再除以 4。四个邻点的权重各为 1/4。']
 ]
 const last=frames.length-1
 function map(labels,phase){
  let body=''
  for(const [j,[x,y,k]] of [[120,112,'X'],[280,112,'X'],[200,192,'Y'],[200,32,'Y'],[200,112,'P']].entries()){
   const muted=(phase===1&&k==='Y')||(phase===2&&k==='X')
   const c=muted?'#bdcac6':{X:'#166348',Y:'#265b9b',P:'#aa490d'}[k]
   body+='<g class="nodeFD'+(phase<0?' fixedFD':'')+'" style="--lag:'+(phase===3&&k==='Y'?0.32:0)+'s"><path d="M200 112L'+x+' '+y+'" stroke="'+c+'" stroke-width="3"/><circle cx="'+x+'" cy="'+y+'" r="29" fill="'+c+'"/><text x="'+x+'" y="'+(y+5)+'" fill="white">'+labels[j]+'</text><text x="'+(x+(j===0?-42:43))+'" y="'+(y+5)+'" fill="'+c+'">'+(phase===0||muted?'':'WESNP'[j])+'</text></g>'
  }
  return '<svg viewBox="0 0 400 224" role="img" aria-label="西、东、南、北、中心依次为 '+labels.join('、')+'">'+body+'</svg>'
 }
 let stage=0,playingFD=false
 function stop(){
  clearTimeout(derivationTimerFD);playingFD=false
  $('playFD').textContent=stage===last?'重播推导':stage?'继续播放':'播放推导'
 }
 function show(n){
  stage=n
  $('mapFD').innerHTML=map([['W','E','S','N','P'],['+1','+1','S','N','−2'],['W','E','+1','+1','−2'],['+1','+1','+1','+1','−2−2'],['+1','+1','+1','+1','−4'],['¼','¼','¼','¼','均值']][n],n)
  $('exprFD').innerHTML='<div class="revealFD">'+frames[n][0]+'</div>'
  $('explainFD').textContent=frames[n][1]
  for(let j=0;j<frames.length;j++)$('derive'+j).setAttribute?.('aria-pressed',j===n)
  $('backFD').disabled=n===0;$('nextFD').disabled=n===last
  if(playingFD&&n<last)derivationTimerFD=setTimeout(()=>show(n+1),3400)
  else stop()
 }
 function jump(n){stop();show(n)}
 for(let j=0;j<frames.length;j++)$('derive'+j).onclick=()=>jump(j)
 $('backFD').onclick=()=>jump(Math.max(0,stage-1))
 $('nextFD').onclick=()=>jump(Math.min(last,stage+1))
 $('playFD').onclick=()=>{
  if(playingFD)return stop()
  playingFD=true;$('playFD').textContent='暂停';show(stage===last?0:stage)
 }
 show(0)
 const defaults=[30,30,20,80],values=d.vals
 $('meanInputsFD').innerHTML=values.map((v,j)=>'<label>'+'西东南北'[j]+'邻点　<output id="readFD'+j+'"></output> V<input type="range" min="0" max="100" value="'+v+'" id="localFD'+j+'"></label>').join('')+'<button id="restoreFD">恢复初值</button>'
 function average(){
  let z=values.reduce((a,b)=>a+b,0)/4
  $('meanFD').textContent='('+values.join(' + ')+') / 4 = '+z+' V'
  boundsFD(values,z)
  draw()
  $('meanPlotFD').innerHTML=map([...values,z],-1)
  values.forEach((v,j)=>{$('readFD'+j).textContent=v;$('localFD'+j).value=v})
 }
 values.forEach((v,j)=>$('localFD'+j).oninput=e=>{values[j]=+e.target.value;average();save()})
 $('restoreFD').onclick=()=>{values.splice(0,4,...defaults);average();save()}
 average()
 mountPeakFD()
}


let peakTimerFD
function boundsFD(values,z){
 const lo=Math.min(...values),hi=Math.max(...values),x=v=>30+4.2*v
 const sign=lo===hi?' = ':' ≤ '
 $('limitsFD').textContent=lo+' V'+sign+z+' V'+sign+hi+' V'
 $('axisBoundsFD').innerHTML=`<svg viewBox="0 0 480 86" role="img" aria-label="从零到一百伏，最小值 ${lo}，中心 ${z}，最大值 ${hi}">
 <path d="M30 44H450" stroke="#baccc5" stroke-width="3"/>
 <path d="M${x(lo)} 44H${x(hi)}" stroke="#338272" stroke-width="7"/>
 <path d="M${x(lo)} 31v26M${x(hi)} 31v26" stroke="#174e40" stroke-width="3"/>
 <circle cx="${x(z)}" cy="44" r="7" fill="#b95014" stroke="white" stroke-width="2"/>
 <text x="${Math.max(52,Math.min(428,x(z)))}" y="23" fill="#a74710">P = ${z} V</text>
 <text x="30" y="79">0 V</text><text x="450" y="79">100 V</text></svg>`
 $('boundHintFD').textContent=lo===hi?'四个邻点完全相等，中心也只能与它们相等。':'绿色区间表示四个邻点的取值范围。试着让橙色的 P 越过右端点，再试试让四个邻点完全相等。'
}
function mountPeakFD(){
 const nx=16,ny=8,w=nx+1,mid=4*w+8
 let u=new Float64Array(w*(ny+1)),v=u.slice(),k=0,running=false
 function pause(){
  clearTimeout(peakTimerFD);running=false
  $('runPeakFD').textContent=k===200?'重播':k?'继续迭代':'播放迭代'
 }
 function drawPeak(){
  let cells='',max=0
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   let a=u[j*w+i]
   if(j&&i&&j<ny&&i<nx)max=Math.max(max,a)
   let fill=a>100?'#ad393d':color(a)
   cells+='<rect x="'+(36+i*24)+'" y="'+(29+j*24)+'" width="23" height="23" rx="2" fill="'+fill+'"><title>'+a.toFixed(2)+' V</title></rect>'
  }
  $('peakMapFD').innerHTML=`<svg viewBox="0 0 480 273" role="img" aria-label="第 ${k} 轮，中心 ${u[mid].toFixed(2)} 伏，内部最高 ${max.toFixed(2)} 伏"><text x="240" y="20">100 V</text>${cells}<circle cx="239.5" cy="136.5" r="8" fill="none" stroke="white" stroke-width="2"/><text x="240" y="265">0 V</text><text x="16" y="141">0 V</text><text x="464" y="141">0 V</text></svg>`
  $('peakDataFD').textContent='第 '+k+' 轮　中心 '+u[mid].toFixed(2)+' V　内部最高 '+max.toFixed(2)+' V'
  $('peakHintFD').textContent=max>100?'红色节点超过了顶边的 100 V。此时的网格还不满足离散方程。':k<200?'红色已消失。即使所有读数都在范围内，继续迭代时电势仍可能改变。':'第 200 轮结束。要进一步判断是否收敛，还需检查各点与四邻平均值的差。'
  $('onePeakFD').disabled=running||k===200
 }
 function reset(){
  k=0;pause()
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)
   u[j*w+i]=!i||i===nx||j===ny?0:!j?100:150*Math.exp(-((i-8)**2+(j-4)**2)/6)
  v.set(u);drawPeak()
 }
 function advance(){
  for(let j=1;j<ny;j++)for(let i=1;i<nx;i++){
   const q=j*w+i
   v[q]=(u[q-1]+u[q+1]+u[q-w]+u[q+w])/4
  }
  ;[u,v]=[v,u];k++
  if(k>=200)pause()
  drawPeak()
  if(running)peakTimerFD=setTimeout(advance,k<5?850:k<20?220:50)
 }
 $('runPeakFD').onclick=()=>{
  if(running){pause();drawPeak();return}
  if(k===200)reset()
  running=true;$('runPeakFD').textContent='暂停';$('onePeakFD').disabled=true
  peakTimerFD=setTimeout(advance,550)
 }
 $('onePeakFD').onclick=()=>{if(!running&&k<200)advance()}
 $('resetPeakFD').onclick=reset
 reset()
}

const fdIntro="<div class=\"fd3\">\n<section class=\"panel\"><div class=\"kicker\">实验三　/　02　方程离散</div>\n<h2>一个网格点和周围四个点有什么关系？</h2>\n<div class=\"duo\"><div><h3>01　把金属槽截面划成网格</h3>\n<p>上一环节的电势图看起来是连续的。计算机只保存有限个数，怎样用这些数表示整个截面上的电势？</p>\n<p>把 2 m × 1 m 的截面划成正方形小格。边界节点的电势已知，每个内部节点都对应一个未知数。</p>\n<label for=\"meshFD\">网格密度　<output id=\"countFD\"></output></label>\n<input type=\"range\" id=\"meshFD\" min=\"0\" max=\"2\" value=\"0\" step=\"1\">\n<button id=\"regridFD\">重播网格生成</button></div>\n<div><div id=\"gridFD\"></div><p class=\"hint\">橙色为上电极，深绿为接地边界，空心圆为待求节点。角点按接地处理。</p></div></div>\n<p class=\"math\">V<sub>xx</sub> + V<sub>yy</sub> = 0　　→　　只有节点电势，怎样计算二阶偏导数？</p></section>\n<section class=\"panel\"><div class=\"kicker\">02　基础　/　中心差分</div>\n<h3>从拉普拉斯方程到四点平均公式</h3>\n<p>以内部节点 P 为中心，沿水平方向和竖直方向各取两个相邻节点。四个邻点到 P 的距离都是 h。观察两个方向的差分如何共同决定中心电势。</p>\n<div class=\"actions stepsFD\"><button id=\"derive0\">1　连续方程</button><button id=\"derive1\">2　水平差分</button><button id=\"derive2\">3　竖直差分</button><button id=\"derive3\">4　代入方程</button><button id=\"derive4\">5　合并同类项</button><button id=\"derive5\">6　四点平均</button></div>\n<div class=\"duo\"><div id=\"mapFD\"></div><div><div id=\"exprFD\" class=\"math\" aria-live=\"polite\"></div><p id=\"explainFD\"></p>\n<div class=\"actions\"><button id=\"playFD\">播放推导</button><button id=\"backFD\">上一步</button><button id=\"nextFD\">下一步</button></div></div></div><details class=\"foldFD\" id=\"taylorFD\"><summary>深入理解　用泰勒级数推导二阶中心差分公式</summary><p>固定 y，取中心 P = (x, y)，向西、向东各走 h 到达 W 和 E。假设电势在 P 附近有六阶连续偏导数。以 P 为展开点，分别对 −h 和 +h 作泰勒展开。下列偏导数都取在 P 点。</p>\n<svg viewBox=\"0 0 500 78\" class=\"axisFD\" aria-label=\"三个等间距节点\"><path d=\"M55 36H445\" stroke=\"#779f91\" stroke-width=\"2\"/><circle cx=\"55\" cy=\"36\" r=\"6\"/><circle cx=\"250\" cy=\"36\" r=\"7\" fill=\"#c06b26\"/><circle cx=\"445\" cy=\"36\" r=\"6\"/><text x=\"55\" y=\"20\">W</text><text x=\"250\" y=\"20\">P</text><text x=\"445\" y=\"20\">E</text><text x=\"55\" y=\"65\">x − h</text><text x=\"250\" y=\"65\">x</text><text x=\"445\" y=\"65\">x + h</text><text x=\"152\" y=\"28\">h</text><text x=\"348\" y=\"28\">h</text></svg>\n<h4>先回顾一元函数的泰勒级数</h4>\n<p>已知函数在 a 处的值和各阶导数，怎样估计离它 Δx 的位置上的函数值？当函数在 a 附近可以用泰勒级数表示时，有</p>\n<div class=\"math taylorFD\"><math display=\"block\"><mrow><mi>f</mi><mo>(</mo><mi>a</mi><mo>+</mo><mi>Δx</mi><mo>)</mo><mo>=</mo><munderover><mo>∑</mo><mrow><mi>k</mi><mo>=</mo><mn>0</mn></mrow><mo>∞</mo></munderover><mfrac><mrow><msup><mi>f</mi><mrow><mo>(</mo><mi>k</mi><mo>)</mo></mrow></msup><mo>(</mo><mi>a</mi><mo>)</mo></mrow><mrow><mi>k</mi><mo>!</mo></mrow></mfrac><msup><mrow><mo>(</mo><mi>Δx</mi><mo>)</mo></mrow><mi>k</mi></msup></mrow></math>\n<div> = f(a) + f′(a) Δx + f″(a) (Δx)² / 2! + f‴(a) (Δx)³ / 3! + ⋯</div></div>\n<p>这里 k 表示求导次数，f<sup>(0)</sup>(a) = f(a)，0! = 1。例如，二阶项由二阶导数乘以位移的平方，再除以 2! 得到。</p>\n<h4>从 P 向右、向左各走一步，比较两个展开式</h4>\n<p>固定 y，把电势看成一元函数 f(t) = V(t, y)。取展开点 a = x，向右到 E 时 Δx = +h，向左到 W 时 Δx = −h。两次展开都用同一个中心点，因此 f(a) = V<sub>P</sub>，f′(a) = V<sub>x</sub>(P)，f″(a) = V<sub>xx</sub>(P)。</p>\n<p>用有限阶泰勒公式保留到五阶，余项记作 O(h⁶)。下列偏导数都在 P 点取值。</p>\n<div class=\"alignedFD\" tabindex=\"0\" role=\"region\" aria-label=\"左右泰勒展开式，同阶项上下对齐\"><table><tbody>\n<tr><td>向右</td><td>V<sub>E</sub> = V(x + h, y)</td><td>= V<sub>P</sub></td><td><b>+</b> hV<sub>x</sub></td><td><b>+</b> <span class=\"fracFD\"><span>h²</span><span>2!</span></span>V<sub>xx</sub></td><td><b>+</b> <span class=\"fracFD\"><span>h³</span><span>3!</span></span>V<sub>xxx</sub></td><td><b>+</b> <span class=\"fracFD\"><span>h⁴</span><span>4!</span></span>V<sub>xxxx</sub></td><td><b>+</b> <span class=\"fracFD\"><span>h⁵</span><span>5!</span></span>V<sub>xxxxx</sub></td><td>+ O(h⁶)</td></tr>\n<tr><td>向左</td><td>V<sub>W</sub> = V(x − h, y)</td><td>= V<sub>P</sub></td><td><b>−</b> hV<sub>x</sub></td><td><b>+</b> <span class=\"fracFD\"><span>h²</span><span>2!</span></span>V<sub>xx</sub></td><td><b>−</b> <span class=\"fracFD\"><span>h³</span><span>3!</span></span>V<sub>xxx</sub></td><td><b>+</b> <span class=\"fracFD\"><span>h⁴</span><span>4!</span></span>V<sub>xxxx</sub></td><td><b>−</b> <span class=\"fracFD\"><span>h⁵</span><span>5!</span></span>V<sub>xxxxx</sub></td><td>+ O(h⁶)</td></tr>\n</tbody></table></div>\n<p>上下对照每一列。向左展开时，(−h)³ = −h³，而 (−h)⁴ = h⁴。两式相加后，橙色列中的一阶、三阶和五阶项会怎样变化？二阶项会留下多少？</p>\n<div class=\"actions\"><button id=\"addFD\">两式相加，逐项消去</button><button id=\"resetFD\">还原展开式</button></div>\n<div id=\"termsFD\"></div>\n<p id=\"whyFD\" aria-live=\"polite\"></p>\n<div class=\"math\">V<sub>E</sub> + V<sub>W</sub> = 2V<sub>P</sub> + h²V<sub>xx</sub> + (h⁴/12)V<sub>xxxx</sub> + O(h⁶)</div>\n<p>减去 2V<sub>P</sub>，再除以 h²。四阶项中的 h⁴ 变为 h²，余项也从 O(h⁶) 变为 O(h⁴)。</p>\n<div class=\"math\"><b>(V<sub>E</sub> − 2V<sub>P</sub> + V<sub>W</sub>) / h²</b> = V<sub>xx</sub> <em>+ (h²/12)V<sub>xxxx</sub></em> + O(h⁴)</div>\n<p>左边是二阶中心差分。它与真实导数之差的首项取决于步长和四阶导数。只知道 h，可以判断误差的阶，却不能直接给出误差的数值。</p><p>把 x 换成 y，把东西两点换成南北两点，同样得到</p><div class=\"math\">D<sub>yy</sub>V = V<sub>yy</sub> + (h²/12)V<sub>yyyy</sub> + O(h⁴)</div><p>记 ΔₕV = D<sub>xx</sub>V + D<sub>yy</sub>V。对连续方程的精确解，两个差分相加得到</p>\n<div class=\"math\">ΔₕV = <s>V<sub>xx</sub> + V<sub>yy</sub></s> + (h²/12)(V<sub>xxxx</sub> + V<sub>yyyy</sub>) + O(h⁴)</div>\n<p>划线部分由拉普拉斯方程等于零。忽略截断误差，用 U 表示待求的数值电势，令 ΔₕU = 0。</p></details></section>\n<section class=\"panel\"><div class=\"kicker\">03　基础　/　离散最大值原理</div><h3>无电荷区域内部能出现电势峰值吗？</h3>\n<p><b>挑战一</b>　拖动四个邻点的电势，让中心 P 严格高于所有邻点。若做不到，能否让它严格低于所有邻点？</p>\n<div class=\"duo\"><div><div id=\"meanPlotFD\"></div><div class=\"math\" id=\"meanFD\"></div></div><div id=\"meanInputsFD\"></div></div>\n<div class=\"duo boundsFD\"><div id=\"axisBoundsFD\"></div><div><small>邻点最小值　／　中心电势　／　邻点最大值</small><div id=\"limitsFD\" aria-live=\"polite\"></div><p id=\"boundHintFD\"></p></div></div>\n<details class=\"foldFD\"><summary>为什么中心电势无法越过两个端点？</summary>\n<p>四个邻点各占 1/4。只要有一个邻点低于最大值，四点平均值就会低于最大值。对最小值也可以作同样的推理。</p>\n<div class=\"math\">min(U<sub>W</sub>, U<sub>E</sub>, U<sub>S</sub>, U<sub>N</sub>) ≤ U<sub>P</sub> ≤ max(U<sub>W</sub>, U<sub>E</sub>, U<sub>S</sub>, U<sub>N</sub>)</div>\n<p>再考虑一整张连通网格。假如某个内部节点取得全网格最大值，它的四个邻点必须都等于这个值。沿网格逐点推下去，直到边界也必须取这个值。对于这里的矩形网格，边界既有 0 V 又有 100 V，因此内部不可能取得全局最大值或最小值。</p></details>\n<h4>挑战二　人为放入一个 150 V 的峰值，它能保持多久？</h4>\n<p>回到金属槽，顶边保持 100 V，另外三边和角点保持 0 V。在 16 × 8 个网格单元中，给中心附近设置一个高峰。先猜一猜，做一次四点平均后，所有红色节点都会消失吗？</p>\n<div class=\"duo\"><div><div id=\"peakMapFD\"></div><div class=\"peakKeyFD\">0 V <i></i> 100 V　<span>■ 超过 100 V</span></div></div>\n<div><p>白圈标出中心。每一轮都用上一轮的四邻电势，同时更新全部内部节点。轮数表示计算进度，不代表物理时间。</p>\n<div class=\"math\" id=\"peakDataFD\"></div><div class=\"actions\"><button id=\"onePeakFD\">单步更新</button><button id=\"runPeakFD\">播放迭代</button><button id=\"resetPeakFD\">恢复峰值</button></div><p id=\"peakHintFD\"></p></div></div>\n<h4>怎样用边界电势检查 MATLAB 结果？</h4>\n<p>在这个均匀、无自由电荷的金属槽中，最大值原理给出了内部电势的范围。</p>\n<div class=\"math\"><b>0 V &lt; V(x, y) &lt; 100 V</b>　（仅限内部点）</div>\n<p>如果最终结果中出现 105 V 或 −3 V，请检查边界赋值、差分公式和迭代是否收敛。所有值都在范围内，也只能说明通过了这一项检查。第四环节会继续讨论如何判断迭代何时可以停止。</p>\n</section>\n</div>\n\n<div class=\"fd3\"><section class=\"panel lower\"><details class=\"foldFD\" id=\"errorFD\"><summary>04　选读　步长减半，二阶差分误差如何变化？</summary><h3>步长减半，近似值离 12 还有多远？</h3>\n<div class=\"duo\"><div><p>用 f(x) = x⁴ 做一次独立检验。因为 f″(x) = 12x²，在 x = 1 处精确值是 12。改变 h，观察三个采样点。</p>\n<label for=\"stepFD\">步长 h　<output id=\"hFD\"></output></label><input type=\"range\" min=\"1\" max=\"5\" value=\"1\" id=\"stepFD\" step=\"1\">\n<div class=\"actions\"><button id=\"halveFD\">步长减半</button><button id=\"startFD\">恢复 0.5</button></div>\n<div id=\"numFD\" class=\"math\" aria-live=\"polite\"></div></div><div id=\"curveFD\"></div></div>\n<details><summary>用代数展开核对误差</summary><p>两式相加，(1+h)⁴ + (1−h)⁴ = 2 + 12h² + 2h⁴。减去 2，再除以 h²，得到 12 + 2h²。由于四阶导数为 24，泰勒公式给出的误差也恰好是 24h²/12 = 2h²。这个例子中步长每减半，误差就变为上一次的 1/4。</p></details></details></section></div>\n";
function threeLesson(t){
 const entry=(key,label,hint)=>'<input type="number" step="any" id="tri'+key+'" data-text="'+key+'" aria-label="'+label+'" placeholder="'+hint+'" value="'+esc(t[key])+'">'
 return `<div class="fd3 tri3">
<section class="panel"><div class="kicker">实验三　/　03　直接求解</div><h2>只留三个未知数，能手算吗？</h2><div class="kicker">01　基础　/　简化网格</div>
<div class="duo"><div><p>上一环节中，四个邻点的电势都已知。回到金属槽，我们只知道边界电势。如果中心点的邻居也是未知数，四点平均公式还能用吗？</p>
<p>先把 2 m × 1 m 的截面划成 4 × 2 个正方形小格。顶边内部为 100 V，底边、左右侧壁及四角为 0 V。</p>
<div class="math">h = 2/4 m = 1/2 m = 0.5 m<br>内部节点数 = (4 − 1) × (2 − 1) = 3</div>
<button id="triReduce">重播网格简化</button></div>
<div><div id="triMesh"></div><p class="hint">沿中间一行从左到右记作 A、B、C。下文用 A、B、C 也表示相应的节点电势，单位为 V。</p></div></div></section>
<section class="panel"><div class="kicker">02　基础　/　建立方程组</div><h3>一个节点对应一个方程</h3>
<p>选择一个节点，沿着高亮的连线按西、东、南、北读出四个邻点。已知数移到右边，未知数留在左边。</p>
<div class="actions stepsFD">${['节点 A','节点 B','节点 C','联立方程'].map((s,j)=>'<button id="triPick'+j+'">'+s+'</button>').join('')}</div>
<div class="duo"><div id="triGrid"></div><div><div class="math" id="triEq" aria-live="polite"></div><p id="triWhy"></p><button id="triNext">下一个节点</button></div></div></section>
<section class="panel"><div class="kicker">03　基础　/　对称性与手算</div><h3>把金属槽左右翻转，哪些量会改变？</h3><div class="duo"><div><div id="triMirror"></div><button id="triFlip">沿中心线翻转</button></div>
<div><p>翻转后 A 与 C 交换位置，B 保持不动。几何和边界电势都没有改变。由解的唯一性，A = C。</p>
<div class="math">4A − B = 100<br>−2A + 4B = 100</div>
<p>从第一式解出 B，再代入第二式。先填入手算结果，保留两位小数即可。</p>
<div class="triaInputs">${[...'ABC'].map(k=>'<label>'+k+' (V)'+entry(k,k+' 点电势','待求')+'</label>').join('')}</div>
<button id="triCheck">检查手算结果</button><p id="triFeedback" role="status"></p></div></div>
<details class="foldFD"><summary>查看消元过程与代回检验</summary>
<div class="math">B = 4A − 100<br>−2A + 4(4A − 100) = 100<br>14A = 500<br>A = C = 250/7 ≈ 35.71 V，B = 300/7 ≈ 42.86 V</div>
<p>代回中间一式，4B − A − C = (1200 − 250 − 250)/7 = 100。三个电势都在 0 V 与 100 V 之间，也符合最大值原理。</p></details></section>
<section class="panel"><div class="kicker">04　基础　/　矩阵表示</div><h3>怎样把三个方程写成 K U = b？</h3>
<p>每一行对应一个中心节点，每一列对应一个未知数。按 A、B、C 的顺序写系数，没有出现的未知数补 0。顶边贡献 100 V，其他已知邻点贡献 0 V。</p>
<div class="duo"><div><div id="triPair"></div><p id="triExplain" aria-live="polite"></p></div>
<div><div id="triSource" class="math"></div><button id="triAssemble">演示系数入矩阵</button><div id="triDemo"></div></div></div>
<p>把系数填到下方矩阵中。悬停或点选任意格，观察它对应的方程和节点。</p>
<div class="triSystem" id="controls"><div class="triK">${Array.from({length:9},(_,j)=>entry('a'+j,'第'+(1+Math.floor(j/3))+'行第'+(1+j%3)+'列','k'+(1+Math.floor(j/3))+(1+j%3))).join('')}</div><span>×</span><div class="triVector">A<br>B<br>C</div><span>=</span><div class="triVector">100<br>100<br>100</div></div>
<p class="hint">矩阵和三个电势会自动保存。完成下方随堂检验后，点击“提交批阅”一起检查。</p></section>
<section class="panel"><div class="kicker">05　实践　/　MATLAB 直接求解</div><h3>把求得的电势代回去，等式还成立吗？</h3>
<p>用反斜杠求解线性方程组，再计算残差 r = K U − b。请比较手算值和 MATLAB 结果，尤其注意保留两位小数对残差的影响。</p>
<div class="duo"><div><details class="foldFD"><summary>查看 MATLAB 程序</summary><pre>${esc(scripts['lab3_direct.m'])}</pre></details><div class="actions">${btn('file:direct','下载 lab3_direct.m')}</div></div>
<div><button id="triResidual">用我填写的电势检验原方程</button><div id="triResult" class="math" role="status">请先在 03 填入 A、B、C。</div></div></div>
<p>最大绝对残差很小，说明这三个数很好地满足了当前网格上的方程。它们与连续问题的精确解仍可能有差距。第六环节会检验网格误差。</p></section>
<section class="panel"><div class="kicker">06　探索　/　网格与矩阵规模</div><h3>网格越来越密，矩阵会有多大？</h3>
<div class="duo"><div><label for="triSize">网格划分　<output id="triDims"></output></label><input id="triSize" type="range" min="0" max="4" step="1" value="0">
<div class="math" id="triCounts" aria-live="polite"></div>
<p>从左到右逐行给内部节点编号。每个方程只涉及自身和最多四个内部邻点，所以矩阵的每一行至多有五个非零元素。这样的矩阵叫作稀疏矩阵。</p></div>
<div><canvas id="triSparse" width="520" height="520" aria-label="系数矩阵非零元素位置"></canvas><p class="hint">橙色为主对角线，绿色为相邻节点的系数。大矩阵缩小显示时，相邻的点可能重叠。</p></div></div>
<p><b>能否直接用四点平均公式，让所有内部节点同时更新，逐渐逼近方程组的解？</b> 下一环节用 Jacobi 迭代试一试。</p></section></div>`
}
function triPicture(row=-1,col=-1,mirror=false){
 let body='<rect x="40" y="32" width="400" height="200" fill="#f4faf6" stroke="#225844" stroke-width="3"/>'
 for(let x=140;x<=340;x+=100)body+='<path stroke="#aec5bb" d="M'+x+' 32v200"/>'
 body+='<path stroke="#aec5bb" d="M40 132h400"/><path stroke="#c26b24" stroke-width="4" d="M43 32h394"/>'
 if(mirror)body+='<path stroke="#bb6821" stroke-dasharray="5 4" stroke-width="2" d="M240 4V255"/>'
 if(row>=0&&col<0)body+='<path stroke="#378c77" stroke-width="5" d="M'+(40+100*row)+' 132h200M'+(140+100*row)+' 32v200"/>'
 const names='ABC'
 for(let y=0;y<3;y++)for(let x=0;x<5;x++){
  let X=40+100*x,Y=32+100*y,j=x-1,inside=y===1&&x>0&&x<4,top=!y&&x>0&&x<4
  let selected=j===row&&inside,neighbor=col>=0?inside&&j===col:row>=0&&Math.abs(j-row)+Math.abs(1-y)===1
  let c=selected?'#ad4e16':neighbor?'#226799':inside?'#185945':top?'#c9752d':'#44655b'
  let cls=inside&&mirror&&j!==1?(j?'swapRight':'swapLeft'):''
  body+=`<g class="${cls}" opacity="${row<0||selected||neighbor?1:.38}"><circle cx="${X}" cy="${Y}" r="${inside?23:6}" fill="${c}"/><text x="${X}" y="${Y+(inside?6:y===0?-14:y===2?22:-14)}" fill="${inside?'white':c}">${inside?names[j]:top?'100':'0'}</text></g>`
 }
 return '<svg viewBox="0 0 480 262" role="img" aria-label="三个内部节点 A、B、C，顶边内部为100伏，其他边界为0伏">'+body+'</svg>'
}
function sparseTri(index){
 const ny=[2,4,10,20,50][index],nx=2*ny,w=nx-1,N=w*(ny-1)
 const ctx=$('triSparse').getContext('2d'),scale=520/N,r=Math.max(2,scale*.28)
 ctx.fillStyle='#f3f8f5';ctx.fillRect(0,0,520,520)
 let nnz=0
 function mark(i,j){ctx.fillStyle=i===j?'#c67530':'#22735e';ctx.fillRect((j+.5)*scale-r/2,(i+.5)*scale-r/2,r,r);nnz++}
 for(let i=0;i<N;i++){
  if(i%w)mark(i,i-1)
  if(i%w<w-1)mark(i,i+1)
  if(i>=w)mark(i,i-w)
  if(i+w<N)mark(i,i+w)
 }
 for(let i=0;i<N;i++)mark(i,i)
 $('triDims').textContent=nx+' × '+ny
 $('triCounts').innerHTML='未知数　('+nx+' − 1) × ('+ny+' − 1) = '+N+'<br>矩阵规模　'+N+' × '+N+'<br>非零元素　'+nnz+' 个，占 '+(nnz*100/N/N).toFixed(3)+'%'
}
function mountThree(t){
 const names='ABC',K=[[4,-1,0],[-1,4,-1],[0,-1,4]]
 const reduce=()=>{
  let layers=''
  for(let [j,n] of [10,4].entries()){
   let path=''
   for(let k=1;k<2*n;k++)path+='M'+(40+200*k/n)+' 32v200'
   for(let k=1;k<n;k++)path+='M40 '+(32+200*k/n)+'h400'
   layers+='<path class="shrinkTri" style="animation-delay:'+j+'s" d="'+path+'" stroke="#a4bcb2" fill="none"/>'
  }
  $('triMesh').innerHTML=triPicture().replace('<g class=',layers+'<g class=')
 }
 $('triReduce').onclick=reduce;reduce()
 const eq=['4A − B = 100','−A + 4B − C = 100','−B + 4C = 100']
 const raw=['A = (0 + B + 0 + 100) / 4','B = (A + C + 0 + 100) / 4','C = (B + 0 + 0 + 100) / 4']
 let stage=0
 function pick(j){
  stage=j
  $('triGrid').innerHTML=triPicture(j===3?-1:j)
  $('triEq').innerHTML='<div class="revealFD">'+(j===3?eq.join('<br>'):raw[j]+'<br>↓<br><b>'+eq[j]+'</b>')+'</div>'
  $('triWhy').textContent=['A 只有一个未知邻点 B，西侧和南侧都接地。','B 左右两边都是未知数。移项后 A 和 C 的系数都是 −1。','C 的西侧是 B，东侧和南侧接地。','一个内部节点对应一个方程。三个未知数出现在彼此的方程里，需要联立求解。'][j]
  $('triNext').textContent=['查看 B','查看 C','联立三个方程','重新推导'][j]
  for(let k=0;k<4;k++)$('triPick'+k).setAttribute?.('aria-pressed',k===j)
 }
 for(let j=0;j<4;j++)$('triPick'+j).onclick=()=>pick(j)
 $('triNext').onclick=()=>pick((stage+1)%4);pick(0)
 $('triMirror').innerHTML=triPicture()
 $('triFlip').onclick=()=>{$('triMirror').innerHTML=triPicture(-1,-1,true)}
 function check(residual){
  const out=$(residual?'triResult':'triFeedback')
  if([...names].some(k=>!t[k]?.trim()||!Number.isFinite(+t[k])))return out.textContent='请先填写三个节点的电势。'
  const u=[...names].map(k=>+t[k])
  if(!residual){
   let j=[250/7,300/7,250/7].findIndex((v,k)=>Math.abs(u[k]-v)>.005)
   out.textContent=j<0?'三个电势都正确。试着用下方的残差检验检查舍入误差。':'请检查 '+names[j]+' 点。先利用 A = C 消去一个未知数。'
   return
  }
  const r=K.map(row=>row.reduce((a,b,k)=>a+b*u[k],0)-100)
  out.textContent='三个残差 (V)　'+r.map(v=>+v.toPrecision(6)).join('，')+'。最大绝对残差 '+Math.max(...r.map(Math.abs)).toPrecision(4)+' V'
 }
 $('triCheck').onclick=()=>check(false);$('triResidual').onclick=()=>check(true)
 function highlight(j){
  const a=Math.floor(j/3),b=j%3
  $('triPair').innerHTML=triPicture(a,b)
  $('triSource').innerHTML=K.map((row,k)=>'<div class="'+(a===k?'selectedTri':'')+'">'+row.map((v,l)=>'<span class="'+(k===a&&l===b?'matchTri':'')+'">'+(l&&v>=0?'+ ':'')+v+names[l]+'</span>').join(' ')+' = 100</div>').join('')
  $('triExplain').textContent='第 '+(a+1)+' 行看 '+names[a]+' 的方程，第 '+(b+1)+' 列取 '+names[b]+' 的系数。'+(a===b?'中心点自身的系数是 4。':K[a][b]?'两个节点直接相邻，移项后系数是 −1。':'两个节点不直接相邻，系数是 0。')
 }
 for(let j=0;j<9;j++){
  const el=$('tria'+j)
  el.onfocus=el.onmouseenter=()=>highlight(j)
 }
 highlight(0)
 $('triAssemble').onclick=()=>{
  $('triDemo').innerHTML='<div class="triSystem"><div class="triK">'+K.flat().map((v,j)=>'<b style="--delay:'+j*.24+'s">'+v+'</b>').join('')+'</div> × <div class="triVector">A<br>B<br>C</div> = <div class="triVector">100<br>100<br>100</div></div>'
  const terms=$('triSource').querySelectorAll('span')
  const cells=$('triDemo').querySelectorAll('b')
  const offsets=Array.from(cells,(cell,j)=>{
   const start=terms[j].getBoundingClientRect(),end=cell.getBoundingClientRect()
   return [start.left+start.width/2-end.left-end.width/2,start.top+start.height/2-end.top-end.height/2]
  })
  cells.forEach((cell,j)=>{
   cell.style.setProperty('--fromX',offsets[j][0]+'px')
   cell.style.setProperty('--fromY',offsets[j][1]+'px')
   cell.classList.add('flyFromTri')
  })
 }
 $('triSize').oninput=e=>sparseTri(+e.target.value)
 $('triSize').value=0;sparseTri(0)
}

function jacobiRows(){
 const rows=[[0,0,0]]
 for(let n=0;n<10;n++){
  const [a,b,c]=rows[n]
  rows.push([(b+100)/4,(a+c+100)/4,(b+100)/4])
 }
 return rows
}
function gaussSeidelRows(count){
 const rows=[[0,0,0]]
 for(let k=1;k<=count;k++){
  const [,oldB,oldC]=rows[k-1]
  const a=(oldB+100)/4
  const b=(a+oldC+100)/4
  rows.push([a,b,(b+100)/4])
 }
 return rows
}
let smallTimerJ,compareTimerJ
function jacobiPage(){
 return `<div class="fd3 jacLab">
<section class="panel"><div class="kicker">实验三　/　04　迭代求解</div><h2>当未知数越来越多，怎样高效求解？</h2><div class="kicker">01　三点迭代</div>
<p>先用上一环节的三个未知数练习 Jacobi 迭代，再把同样的方法用到更密的网格上。顶边为 100 V，其余三边接地。把 A、B、C 都设为 0 V，先试算第一轮。</p>
<details class="foldFD"><summary>回顾三点方程，看看怎样移项</summary><div class="duo"><div id="jBase">${triPicture()}</div><div><div class="math" id="jEquations"></div><button id="jMove">移项并除以 4</button></div></div></details>
<p><strong>Jacobi 迭代每轮只用上一轮的值。</strong>第一轮算 B 时，取 A 和 C 的初值 0 V。等三个新值都算好，再一起替换旧值。</p>
<div class="duo"><div><div id="jNodes"></div><div class="actions stepsFD">${[...'ABC'].map((a,j)=>'<button id="jPick'+j+'">算 '+a+'</button>').join('')}</div></div>
<div><div class="math" id="jCalc"></div><div class="actions"><button id="jAdvance">同步更新一轮</button><button id="jAuto">连续播放</button><button id="jReset">回到首轮</button></div>
<p class="hint">第三环节中，我们联立方程求出了三个节点的电势。现在从零开始，看看每一轮的结果怎样接近手算解。高亮行对应当前动画。</p>
<div id="jRows"></div></div></div><div id="jLine"></div>
<p class="hint">虚线表示第三环节的手算解。它精确满足这张 4 × 2 网格上的离散方程组，表中保留四位小数。用它近似连续区域的电势时，仍有网格误差。A 和 C 的曲线因对称而重合。试着解释为什么第一轮三个点相等，第二轮 B 却比 A 高。</p>
<details class="foldFD" id="jCompare"><summary>选读 · 如果立即使用新值，会怎样？</summary><div class="duo"><div><h4>Jacobi　全部读取旧值</h4><div id="jSync"></div></div><div><h4>Gauss–Seidel　按 A → B → C 原地更新</h4><div id="jInplace"></div></div></div>
<div class="actions"><button id="jReplay">重播对比</button><button id="jCompareEnd">查看完整一轮</button></div>
<div id="jConclusion" hidden>
<p>第一轮，Gauss–Seidel 算 A 时用的是 B 的旧值，算 C 时用的是 B 的新值，所以 A 和 C 暂时不相等。</p>
<h4>哪种方法能让 B 与手算解的差先小于 0.01 V？</h4>
<p>两种方法都从 0 V 出发，最终都收敛到 B = 300/7 V。</p>
<div class="raceJ">
<div id="jRacePlot"></div>
<div class="actions"><button id="jRacePlay">播放对比</button><label>第 <b id="jRound">0</b> 轮 <input id="jScrub" type="range" min="0" max="10" value="0" step="1"></label></div>
<div id="jReadout"></div>
<p id="jRaceResult" role="status"></p>
</div>
<p><strong>轮数少，运行时间就一定短吗？</strong>在本题中，Gauss–Seidel 能在同一轮内利用刚更新的邻点，因而更早达到目标。Jacobi 的各点只读旧值，可以同时计算。实际耗时还取决于每轮的计算成本和硬件的并行能力。</p>
</div>
</details>
<div class="math"><span class="newJ">U<sub>i,j</sub><sup>(k+1)</sup></span> = ¼ [<span class="oldJ">U<sub>i−1,j</sub><sup>(k)</sup> + U<sub>i+1,j</sub><sup>(k)</sup> + U<sub>i,j−1</sub><sup>(k)</sup> + U<sub>i,j+1</sub><sup>(k)</sup></span>]</div>
<p class="hint">绿色上标 k 表示同一轮旧值，橙色上标 k+1 表示下一轮新值。</p></section>
<section class="panel"><div class="kicker">02　全网格迭代</div><h3>换成 171 个未知数，中心 B 第几轮才会变化？</h3>
<p>把矩形划成 20 × 10 个小格，内部有 19 × 9 个未知数。初值全部为零。先预测，再点「单步」观察中心 B。白圈标出这一轮首次变为非零的内部节点。</p>
<div class="grid3"><div><div class="plot"><canvas id="cv" aria-label="二维 Jacobi 电势分布"></canvas></div><figcaption id="cap"></figcaption></div><aside><div id="controls">${controls()}</div><div id="stat" class="stat">正在计算…</div><div id="extra"></div></aside></div>
<p class="hint">每次只读取相邻一层的旧值。迭代轮数记录计算进度，不表示静电场在真实时间中的传播。</p></section>
<section class="panel"><div class="kicker">03　停止准则</div><h3>迭代到什么时候可以停止？</h3>
<p>随着迭代不断进行，各节点的电势逐渐趋于稳定。我们可以通过比较相邻两轮的电势变化量，判断是否需要继续迭代。</p>
<p>先计算每个内部节点的电势变化量。</p>
<div class="math">ΔU<sub>i,j</sub> = |U<sub>i,j</sub><sup>(k+1)</sup> − U<sub>i,j</sub><sup>(k)</sup>|</div>
<p>再从 171 个内部节点中找出最大的变化量。</p>
<div class="math">δ<sub>k</sub> = max<sub>i,j</sub> ΔU<sub>i,j</sub></div>
<p>如果连最大的变化量都小于预先设定的<strong>停止阈值 ε</strong>，即 <strong>δ<sub>k</sub> &lt; ε</strong>，就停止迭代，保留第 k 轮结果。否则，所有内部节点一起更新，继续下一轮。</p>
<p class="hint">ε 限制的是单次更新量，不能直接用它估计计算结果与真实电势之间的误差。</p>
<div class="actions">${btn('finish','算到收敛')}${btn('compareTol','比较三种精度')}</div>
<p id="jStatus" role="status"></p><div id="records"></div>
<details class="foldFD"><summary>查看中心电势、最大更新量曲线与网格快照</summary><p>右图纵坐标每下降 1，最大更新量缩小到原来的十分之一。收敛后显示网格快照。</p><div id="plots"></div></details></section>
<details class="panel foldFD"><summary>选做 · MATLAB 实现与程序下载</summary>
<p>复制 U 到 W 保留四条边。只从 U 读取旧值，把结果写入 W 的内部。程序中的 r 就是最大更新量 δ<sub>k</sub>。若 r &lt; tol，保留 U 并停止迭代，否则用 W 整体替换 U。</p>
<div class="actions">${btn('file:jacobi','下载 lab3_jacobi.m')}</div><pre>${esc(scripts['lab3_jacobi.m'])}</pre>
<details class="foldFD"><summary>进阶 · 用矩阵切片代替双重循环</summary>
<p>沿用程序的坐标约定，第一行对应底边，行号增大表示向北。点选方向，看看矩阵中哪些元素为内部节点提供旧值。</p>
<div class="duo"><div><div id="jSlice"></div><div class="actions stepsFD">${['西','东','南','北'].map((v,j)=>'<button id="jDir'+j+'">'+v+'</button>').join('')}</div></div>
<div><p id="jSliceInfo"></p><pre id="jCore"></pre></div></div>
</details></details><p><b>下一步</b>　电势分布已经算出。怎样从等势线判断电场的方向和强弱？</p></div>`
}
function mountJacobi(){
 const ids='ABC',old=v=>'<b class="oldJ">'+v+'</b>',fresh=v=>'<b class="newJ">'+v+'</b>'
 let moved=false
 function move(){
  $('jEquations').innerHTML='<div class="jEnter">'+(moved?'A = (B + 100) / 4<br>B = (A + C + 100) / 4<br>C = (B + 100) / 4':'4A − B = 100<br>−A + 4B − C = 100<br>−B + 4C = 100')+'</div>'
  $('jMove').textContent=moved?'查看原方程':'移项并除以 4'
 }
 $('jMove').onclick=()=>{moved=!moved;move()};move()
 let rows=jacobiRows(),k=1,pick=1,auto=false
 const fmt=v=>Number(v.toFixed(4))
 function renderSmall(){
  const deps=[[1],[0,2],[1]],target=k,source=target-1
  const y=j=>72+76*j
  let body='<defs><marker id="jArrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path fill="#397863" d="M0 0L6 3L0 6Z"/></marker></defs>'
  for(let side=0;side<2;side++){
   const x=side?362:118,n=side?target:source
   body+='<text x="'+x+'" y="24">第 '+n+' 轮 · '+(side?'新值':'旧值')+'</text>'
   rows[n].forEach((v,j)=>{
    const active=side?pick===j:deps[pick].includes(j)
    body+=`<g opacity="${active?1:.56}"><rect x="${x-87}" y="${y(j)-24}" width="174" height="48" rx="10" fill="${side?'#a34f19':'#1d614c'}"/><text x="${x}" y="${y(j)+6}" fill="white">${ids[j]} = ${fmt(v)} V</text></g>`
   })
  }
  deps[pick].forEach(j=>body+=`<path class="jLink" d="M208 ${y(j)} L271 ${y(pick)}" fill="none" stroke="#397863" stroke-width="2.5" marker-end="url(#jArrow)"/>`)
  $('jNodes').innerHTML='<svg viewBox="0 0 480 260" role="img" aria-label="从第 '+source+' 轮更新到第 '+target+' 轮">'+body+'</svg>'
  const exact=v=>Number(v.toFixed(7))
  $('jCalc').innerHTML=fresh(ids[pick])+' = ('+deps[pick].map(j=>old(exact(rows[source][j]))).join(' + ')+' + 100) / 4 '+(target>2?'≈':'=')+' '+fresh(fmt(rows[target][pick])+' V')
  for(let j=0;j<3;j++)$('jPick'+j).setAttribute?.('aria-pressed',pick===j)
  const visibleRows=rows.slice(0,Math.max(5,k)+1).map((r,j)=>[
   j===k?'<span aria-current="step">'+j+'</span>':j,...r.map(fmt)
  ])
  const hand=[250/7,300/7,250/7]
  $('jRows').innerHTML=table(['轮次','A (V)','B (V)','C (V)'],[...visibleRows,['第三环节手算解',...hand.map(fmt)]])
  $('jAdvance').disabled=k===10||auto
  $('jAuto').textContent=auto?'暂停':k===10?'重播':'连续播放'
  let graph='',X=j=>64+j*57,Y=v=>195-v*3.4
  for(let m=0;m<=50;m+=10)graph+=`<path d="M64 ${Y(m)}h570" stroke="#dce7e0"/><text x="38" y="${Y(m)+5}">${m}</text>`
  for(let j=0;j<=10;j++)graph+=`<text x="${X(j)}" y="218">${j}</text>`
  for(let j of [0,1]){
   const col=j?'#ad5419':'#21624e',ref=hand[j]
   graph+=`<path d="M64 ${Y(ref)}h570" stroke="${col}" stroke-dasharray="6 5"/><text fill="${col}" x="705" y="${Y(ref)+5}">${j?'B':'A、C'} ${fmt(ref)}</text>`
   const points=rows.slice(0,k+1).map((r,i)=>X(i)+','+Y(r[j]))
   graph+='<polyline fill="none" stroke="'+col+'" stroke-width="3" points="'+points.join(' ')+'"/>'+rows.slice(0,k+1).map((r,i)=>'<circle fill="'+col+'" cx="'+X(i)+'" cy="'+Y(r[j])+'" r="'+(j?3:5)+'"/>').join('')
  }
  $('jLine').innerHTML='<svg viewBox="0 0 780 252" role="img" aria-label="三点电势随迭代轮数变化"><text x="37" y="15">V</text>'+graph+'<text x="345" y="244">迭代轮数 k</text></svg>'
 }
 function stop(){auto=false;clearTimeout(smallTimerJ)}
 function advance(){k=Math.min(10,k+1);if(k===10)stop();renderSmall();if(auto)smallTimerJ=setTimeout(advance,1350)}
 for(let j=0;j<3;j++)$('jPick'+j).onclick=()=>{pick=j;renderSmall()}
 $('jAdvance').onclick=advance;$('jReset').onclick=()=>{stop();k=1;renderSmall()}
 $('jAuto').onclick=()=>{if(auto){stop();renderSmall()}else{if(k===10)k=0;auto=true;advance()}}
 renderSmall()
 const methods=[rows,gaussSeidelRows(rows.length-1)]
 const goal=300/7, errors=methods.map(data=>data.map(r=>Math.abs(r[1]-goal)))
 const hits=errors.map(data=>data.findIndex(e=>e<0.01))
 const last=rows.length-1
 let round=0,runningRace=false
 function race(j,play=false){
  clearTimeout(compareTimerJ)
  round=j
  runningRace=play&&j<last
  $('jRacePlay').textContent=runningRace?'暂停':j===last?'重播对比':j?'继续播放':'播放对比'
  $('jRound').textContent=j
  $('jScrub').value=j
  const x=k=>52+54*k,y=v=>250-4.5*v
  let svg='<text x="49" y="17">B (V)</text>'
  for(let v=0;v<=50;v+=10)svg+='<path d="M52 '+y(v)+'h540" stroke="#d8e5de"/><text x="28" y="'+(y(v)+5)+'">'+v+'</text>'
  for(let k=0;k<=last;k++)svg+='<text x="'+x(k)+'" y="272">'+k+'</text>'
  svg+='<text x="322" y="296">迭代轮数 k</text><path d="M52 '+y(goal)+'h540" stroke="#465950" stroke-dasharray="5 4"/><text x="493" y="45">手算解 ≈ 42.8571 V</text>'
  const labels=['Jacobi','Gauss–Seidel']
  const values=methods.map((data,m)=>{
   const color=m?'#a34f19':'#185944',shown=data.slice(0,j+1)
   svg+='<g fill="'+color+'"><polyline fill="none" stroke="'+color+'" stroke-width="2.6" points="'+shown.map((r,k)=>x(k)+','+y(r[1])).join(' ')+'"/>'
   shown.forEach((r,k)=>{
    const size=k===j?6:4
    svg+=m?'<rect x="'+(x(k)-size/1.5)+'" y="'+(y(r[1])-size/1.5)+'" width="'+size*1.33+'" height="'+size*1.33+'"/>':'<circle cx="'+x(k)+'" cy="'+y(r[1])+'" r="'+size+'"/>'
   })
   svg+='</g>'
   return ['<b style="color:'+color+'">'+(m?'■ ':'● ')+labels[m]+'</b>',data[j][1].toFixed(5),errors[m][j].toPrecision(4),j>=hits[m]?'第 '+hits[m]+' 轮':'尚未达到']
  })
  $('jRacePlot').innerHTML='<svg viewBox="0 0 630 310" role="img" aria-label="两种方法的中心电势随迭代轮数变化">'+svg+'</svg>'
  $('jReadout').innerHTML=table(['方法','B (V)','绝对差 (V)','首次达标'],values)
  $('jRaceResult').textContent=j>=Math.max(...hits)?'Gauss–Seidel 用了 '+hits[1]+' 轮，Jacobi 用了 '+hits[0]+' 轮。立即使用新值，少算了 '+(hits[0]-hits[1])+' 轮。':'拖动滑块逐轮比较。曲线接近重合时，看表中的绝对差。'
  if(runningRace)compareTimerJ=setTimeout(()=>race(j+1,true),850)
 }
 $('jRacePlay').onclick=()=>race(round===last?0:round,!runningRace)
 $('jScrub').oninput=e=>race(+e.target.value)
 function compare(n){
  clearTimeout(compareTimerJ)
  $('jConclusion').hidden=n<3
  if(n===3)race(0)
  const line=(id,args,z)=>'<div class="jEnter">'+id+' = ('+args+' + 100) / 4 = '+fresh(z)+'</div>'
  const a=line('A',old(0),25)
  $('jSync').innerHTML=[a,line('B',old(0)+' + '+old(0),25),line('C',old(0),25)].slice(0,n).join('')
  $('jInplace').innerHTML=[a,line('B',fresh(25)+' + '+old(0),31.25),line('C',fresh(31.25),32.8125)].slice(0,n).join('')
  if(n<3)compareTimerJ=setTimeout(()=>compare(n+1),1150)
 }
 $('jCompare').ontoggle=()=>{if($('jCompare').open)compare(1);else clearTimeout(compareTimerJ)}
 $('jReplay').onclick=()=>compare(1);$('jCompareEnd').onclick=()=>compare(3)
 const slices=['2:end-1,1:end-2','2:end-1,3:end','1:end-2,2:end-1','3:end,2:end-1']
 function slice(j){
  const [dx,dy]=[[-1,0],[1,0],[0,-1],[0,1]][j]
  let svg=''
  for(let r=1;r<=5;r++)for(let c=1;c<=7;c++){
   let on=r>=2+dy&&r<=4+dy&&c>=2+dx&&c<=6+dx
   svg+=`<rect x="${c*57-29}" y="${(5-r)*43+28}" width="54" height="39" rx="4" fill="${on?'#20644f':'#e6eee9'}"/><text x="${c*57-2}" y="${(5-r)*43+53}" fill="${on?'white':'#53685f'}">${r},${c}</text>`
  }
  $('jSlice').innerHTML='<svg viewBox="0 0 450 260" aria-label="5 行 7 列的示例矩阵"><text x="224" y="19">北 · 第 5 行</text>'+svg+'<rect x="83" y="69" width="286" height="131" rx="4" fill="none" stroke="#d97d27" stroke-width="3"/></svg>'
  $('jSliceInfo').textContent='示意矩阵按物理位置排列，底边是第 1 行。橙框是写入区，绿色是它的'+'西东南北'[j]+'邻点。格内数字为行号、列号。'
  $('jCore').innerHTML='W = U;\nW(2:end-1,2:end-1) = 0.25 * ( ...\n'+slices.map((s,k)=>(k===j?'<mark>':'')+'    U('+s+')'+(k===j?'</mark>':'')+(k===3?');':' + ...')).join('\n')+"\nr = max(abs(W-U),[],'all');\nif r &lt; tol, break; end\nU = W;"
  for(let k=0;k<4;k++)$('jDir'+k).setAttribute?.('aria-pressed',j===k)
 }
 for(let j=0;j<4;j++)$('jDir'+j).onclick=()=>slice(j)
 slice(0)
}

let gridTimer,gridChoice=null
const gridNames=['20 × 10','40 × 20','80 × 40']
function gridLesson(t){
 return `<div class="fd3 gridLesson">
<section class="panel"><div class="kicker">实验三　/　06　精度检验</div><h2>网格步长减半，误差怎么变化？</h2>
<h3>01　迭代收敛了，为什么还有误差？</h3>
<p>第四环节中，最大更新量已经小于 10⁻¹⁰ V。再多算几轮，结果几乎不变。可是，把网格画得更密，结果还会一样吗？</p>
<div class="duo"><div><div id="meshView"></div><div class="actions">${buttonsMesh()}</div></div>
<div><p><b>迭代误差</b>　有限次迭代的结果与这张网格上方程组的精确解之间仍有差距。收紧停止阈值，通常可以减小这部分误差。</p>
<p><b>离散误差</b>　用差分代替微分，就算把方程组解得完全准确，网格解也可能偏离原方程的解。试着减小步长 h。</p>
<div id="meshRead" class="math"></div></div></div></section>
<section class="panel"><div class="kicker">02　选择参照</div><h3>怎样知道计算结果与真实值相差多少？</h3>
<p>选一个已知解析解的问题，就能在每个网格点直接比较。保留 2 m × 1 m 的矩形，底边和两侧仍接地，只改变顶边电势。</p>
<div class="duo"><div><div id="boundaryView"></div><div class="actions"><button id="flatGrid">恒压顶边</button><button id="sineGrid">正弦顶边</button></div></div>
<div><p id="boundaryNote" role="status"></p><p>以下实验采用正弦顶边。两端的电势平滑降至 0 V，和接地的侧边相接，便于检验光滑解的差分精度。</p></div></div>
<p>对正弦顶边，矩形内的解析解为</p>
<div class="math gridFormula"><math><mstyle displaystyle="true"><mi>V</mi><mo>(</mo><mi>x</mi><mo>,</mo><mi>y</mi><mo>)</mo><mo>=</mo><mn>100</mn><mi>sin</mi><mo>(</mo><mfrac><mrow><mi>π</mi><mi>x</mi></mrow><mn>2</mn></mfrac><mo>)</mo><mfrac><mrow><mi>sinh</mi><mo>(</mo><mi>π</mi><mi>y</mi><mo>/</mo><mn>2</mn><mo>)</mo></mrow><mrow><mi>sinh</mi><mo>(</mo><mi>π</mi><mo>/</mo><mn>2</mn><mo>)</mo></mrow></mfrac></mstyle></math></div>
<details class="foldFD"><summary>选读 · 用分离变量法得到解析解</summary><p>顶边沿 x 方向正好是半个正弦波。取 V(x,y) = sin(πx/2) Y(y)，两侧的电势就自动为零。代入拉普拉斯方程，得到</p>
<div class="math">Y″ − (π/2)² Y = 0，　Y(0) = 0，　Y(1) = 100。</div>
<p>通解为 Y(y) = A sinh(πy/2) + B cosh(πy/2)。由底边条件得到 B = 0，再由顶边条件得到 A = 100 / sinh(π/2)。代回即可。</p></details>
<p>把数值解 U 与解析解 V 在同一位置相减，取绝对值。所有节点中最大的差值就是这张网格的<strong>最大误差</strong>。</p>
<div class="math gridFormula">e<sub>h</sub> = max<sub>i,j</sub> |U<sub>i,j</sub> − V(x<sub>i</sub>, y<sub>j</sub>)|</div></section>
<section class="panel"><div class="kicker">03　加密网格</div><h3>步长减半，最大误差会减半吗？</h3>
<p>三次计算都用正弦顶边，停止阈值均为 10⁻¹⁰ V。先猜一猜，步长从 0.1 m 减到 0.05 m，最大误差约为原来的多少？</p>
<div class="actions">${['1/2','1/4','1/8','先看结果'].map((x,j)=>'<button id="gridGuess'+j+'">'+x+'</button>').join('')}</div>
<p id="gridFeedback" role="status"></p>
<div id="gridResults" hidden><div class="grid3"><div style="min-width:0"><div class="plot"><canvas id="cv" aria-label="正弦顶边下各节点的绝对误差"></canvas></div><figcaption id="cap"></figcaption></div>
<aside><div id="controls">${controls()}</div><div class="stat" id="stat"></div><div id="extra"></div><p>三幅图共用色标。切换网格，看看误差较大的区域在哪里，颜色怎样变化。</p></aside></div>
<div id="records"></div><p id="gridRatio" class="math"></p></div></section>
<section class="panel" id="gridWhy" hidden><div class="kicker">04　回到中心差分</div><h3>为什么误差约为原来的四分之一？</h3>
<p>第二环节用泰勒展开得到了二阶中心差分。对这个光滑算例，当网格足够细、迭代误差足够小时，最大误差近似满足 e<sub>h</sub> ≈ Ch²，其中 C 与步长无关。</p>
<div class="math gridFormula">e<sub>h/2</sub> ≈ C(h/2)² = Ch² / 4 ≈ e<sub>h</sub> / 4</div>
<p>步长减半，最大误差约缩小到原来的四分之一。对原来恒压顶边的两个角点，边界电势有跳变，不能直接套用这个结论。</p>
<details class="foldFD"><summary>选读 · 怎样用计算结果估计收敛阶？</summary>
<p>先假设 e<sub>h</sub> ≈ Ch<sup>p</sup>。将粗、细两张网格的误差相除，常数 C 消去，误差比约为 2<sup>p</sup>。两边取对数即可估计 p。</p>
<div class="math">p ≈ ln(e<sub>h</sub> / e<sub>h/2</sub>) / ln 2</div><div id="gridOrder"></div><div id="plots"></div>
<p>在双对数图上，实测曲线的斜率接近 2，对应二阶收敛。</p></details></section></div>`
}
function buttonsMesh(){
 return gridNames.map((name,j)=>'<button id="mesh'+j+'">'+name+'</button>').join('')+'<button id="meshPlay">播放加密</button>'
}
function mountGrid(t){
 idx=0
 gridChoice=t.done?3:null
 function mesh(j){
  const n=10*(2**j),step=220/n
  let path=''
  for(let a=1;a<2*n;a++)path+='M'+(30+a*step)+' 28v220'
  for(let b=1;b<n;b++)path+='M30 '+(28+b*step)+'h440'
  $('meshView').innerHTML=`<svg viewBox="0 0 500 286" role="img" aria-label="${gridNames[j]} 网格"><rect x="30" y="28" width="440" height="220" fill="#edf6f0" stroke="#24624e" stroke-width="2"/><path class="gridIn" d="${path}" stroke="#558676" stroke-width="${1-j*.18}"/><path d="M30 28h440" stroke="#b75e25" stroke-width="4"/><circle cx="250" cy="138" r="6" fill="#b75e25" stroke="white"/><text x="250" y="274">2 m</text><text x="250" y="18">顶边 100 V</text></svg>`
  $('meshRead').innerHTML=gridNames[j]+'　h = '+1/n+' m<br>内部未知数　'+(2*n-1)+' × '+(n-1)+' = '+(2*n-1)*(n-1)
  for(let k=0;k<3;k++)$('mesh'+k).setAttribute?.('aria-pressed',j===k)
 }
 function stopMesh(){clearTimeout(gridTimer);gridTimer=null;$('meshPlay').textContent='播放加密'}
 for(let k=0;k<3;k++)$('mesh'+k).onclick=()=>{stopMesh();mesh(k)}
 $('meshPlay').onclick=()=>{
  if(gridTimer){stopMesh();return}
  $('meshPlay').textContent='暂停'
  function frame(k){mesh(k);if(k<2)gridTimer=setTimeout(()=>frame(k+1),1300);else stopMesh()}
  frame(0)
 }
 mesh(0)
 function boundaryPlot(sine){
  let path=Array.from({length:101},(_,j)=>(j?'L':'M')+(62+3.98*j)+' '+(208-156*(sine?Math.sin(Math.PI*j/100):1))).join(' ')
  $('boundaryView').innerHTML=`<svg viewBox="0 0 510 270" role="img" aria-label="顶边电势随横坐标变化"><path d="M62 52H460M62 130H460" stroke="#cfdfd7" stroke-dasharray="5 4"/><path d="M62 36V208H477" fill="none" stroke="#648679" stroke-width="2"/><text x="46" y="22">V (V)</text><text x="32" y="58">100</text><text x="35" y="136">50</text><text x="62" y="231">0</text><text x="261" y="231">1</text><text x="460" y="231">2</text><text x="261" y="259">x (m)</text><path class="gridCurve" d="${path}" pathLength="1" fill="none" stroke="#b45923" stroke-width="4"/>${[62,460].map(x=>'<circle cx="'+x+'" cy="208" r="5" fill="#22644f"/>').join('')}</svg>`
  $('boundaryNote').innerHTML=sine?'<b>V(x, 1) = 100 sin(πx/2) V</b><br>顶边中点为 100 V，两端为 0 V。':'<b>原问题　顶边恒为 100 V</b><br>绿色点表示接地侧边的电势。顶边与侧边在两个上角相差 100 V。'
  $('sineGrid').setAttribute?.('aria-pressed',sine);$('flatGrid').setAttribute?.('aria-pressed',!sine)
 }
 $('flatGrid').onclick=()=>boundaryPlot(false);$('sineGrid').onclick=()=>boundaryPlot(true);boundaryPlot(true)
 for(let j=0;j<4;j++)$('gridGuess'+j).onclick=()=>{gridChoice=j;showGridResults()}
 showGridResults()
}
function showGridResults(){
 const visible=gridChoice!==null&&!!f
 $('gridResults').hidden=$('gridWhy').hidden=!visible
 for(let j=0;j<4;j++)$('gridGuess'+j).setAttribute?.('aria-pressed',gridChoice===j)
 $('gridFeedback').textContent=gridChoice===null?'':!f?'正在计算三组网格…':gridChoice===3?'比较相邻两行的最大误差。':(gridChoice===1?'预测正确。':'再看一下粗、细两张网格的误差比。')+'细网格的最大误差约为粗网格的 1/4。'
}

function curveLesson(title){
 return `<section class="panel">
 <div class="kicker">实验三　/　07　拓展应用</div><h2>${title}</h2>
 <p>上一环节把顶边电势设为正弦函数来检验误差。现在回到最初的金属槽，整条上电极保持 100 V，底边和两侧接地。</p>
 <div class="kicker">01　/　同一个问题，两种解法</div><h3>矩形槽中心的电势，两种方法算得一样吗？</h3>
 <div id="records"></div>
 <p>网格越细，B 点电势越接近级数参考值。既然分离变量法能解这个问题，如果把上电极弯成弧形，还能沿用原来的解吗？</p>
 <details><summary>选读 · 矩形区域的级数解从哪里来？</summary>
 <p>左右两侧接地，水平方向选用 sin(kπx/2)。底边接地，竖直方向选用 sinh(kπy/2)。把顶边的 100 V 展成正弦级数，得到</p>
 <div class="formula">V(x,y) = (400/π) ∑<sub>k=1,3,5,…</sub> sin(kπx/2) · sinh(kπy/2) / [k sinh(kπ/2)]</div>
 <p>在 y = 1 处，两个双曲正弦相除得 1。拖动滑块，观察有限项之和如何逼近顶边电势。两端与接地侧边相接，端点处正弦项始终为零。</p>
 <label>非零项数 M = <b id="mv">${d.M}</b>${range('M',1,50,d.M)}</label><div id="seriesB"></div><div id="plots"></div></details></section>
 <section class="panel lower"><div class="kicker">02　/　只改变电极形状</div><h3>上电极弯曲，电场会怎样变化？</h3>
 <p>三幅图中，上电极均为 100 V，其余三边接地。先看 B 点附近的白色等势线，哪幅图的线更密？再沿深色箭头看，哪幅图的电场在 B 点偏离了竖直方向？</p>
 <div class="views7">${['水平','向下弯曲','左右不对称'].map((s,j)=>`<div><canvas id="view7${j}" aria-label="${s}电极下的电势与电场"></canvas><b>${s}</b></div>`).join('')}</div>
 <p>相邻白线相差 10 V。沿电场方向，线越密，场越强。左右对称时，B 点的水平电场分量为零。右图打破了这种对称性。</p>
 <p class="hint">上边界从 y = 1 变为 y = g(x)，原来的矩形级数解一般无法让整条曲线保持 100 V。槽内仍满足拉普拉斯方程，我们怎样在方格上表示这条曲线？</p></section>
 <section class="panel lower"><div class="kicker">03　/　阶梯边界</div><h3>怎样用方格逼近一条曲线？</h3>
 <p>看每个小方格的中心。中心在电极上或下方，就保留这一格。把保留区域的上沿连起来，得到计算时使用的阶梯边界。</p>
 <div class="grid3"><div><canvas id="stair7" aria-label="真实曲线与逐步加密的阶梯边界"></canvas>
 <figcaption><b style="color:#aa5020">橙线 · 真实电极</b>　<b style="color:#146046">绿线 · 阶梯边界</b>　浅橙色 · 两者之间的区域</figcaption></div>
 <div><div class="stat" id="mesh7" aria-live="polite"></div>
 <label>网格密度<input type="range" min="0" max="4" value="0" id="level7" style="width:100%"></label>
 <div class="actions"><button id="next7">逐步加密</button><button id="auto7">自动播放</button><button id="reset7">重新开始</button></div>
 <p>每次把步长减半，观察台阶的高度和宽度。哪条线始终没有移动？</p></div></div>
 <p>阶梯上沿的节点固定为 100 V，底边和两侧接地，外部点不参加计算。内部点仍然取上一轮四个邻点的平均值。</p>
 <div class="formula">V<sub>P</sub>⁽ᵏ⁺¹⁾ = (V<sub>W</sub>⁽ᵏ⁾ + V<sub>E</sub>⁽ᵏ⁾ + V<sub>S</sub>⁽ᵏ⁾ + V<sub>N</sub>⁽ᵏ⁾) / 4</div>
 <p class="hint">阶梯会改变边界的位置。加密网格通常能减小这种几何误差，但第六环节观察到的二阶精度不一定能保持。</p></section>
 <section class="panel lower"><div class="kicker">04　/　综合实验</div><h3>抛物线电极下凹，B 点的电场会增强吗？</h3>
 <p>在静电装置中，可以通过改变电极形状调节局部场强。现在固定 B 在 (1, 0.5) m，让上电极的中央逐渐靠近它。所有长度都以米计。</p>
 <div class="formula">y = 1 − a x(2 − x)　　0 ≤ x ≤ 2</div>
 <p>当 a = 0 时，上电极水平。增大 a，电极中央的高度降至 1 − a。先预测 B 点电势、等势线间距和场强的变化，再保持网格不变，调节下凹深度验证。</p>
 <div class="grid3"><div><div class="plot"><canvas id="cv" aria-label="抛物线电极的电势云图、等势线及电场线"></canvas></div><figcaption id="cap"></figcaption></div>
 <div><label>下凹深度　<b id="depth7"></b><input id="depthSlider7" style="width:100%" type="range" min="0" max="40" step="5" value="${Math.round(d.depth*100)}"></label>
 <div id="height7"></div><p>网格划分</p><div id="controls">${controls()}</div><div id="stat" class="stat" aria-live="polite"></div><div id="extra"></div></div></div>
 <h3>固定电极形状，加密网格后读数稳定吗？</h3>
 <p>先用 a = 0.20 m 做一组比较。计算从内部点 0 V 开始，直到所有内部点的单轮最大变化小于 10⁻⁷ V。改变深度时，表格重新记录。</p>
 <div class="actions"><button id="default7">恢复 a = 0.20 m</button><button id="all7">计算四组网格</button></div>
 <div id="data7"></div><p>比较最后两行，B 点电势和场强各变化了多少？步长减半后，迭代次数又增加了多少？</p>
 <details><summary>MATLAB 复现 · 查看完整程序</summary><p>将开头的 a 改为当前深度，运行程序，对照上表的四行数据。程序用中心差分求 B 点场强，最后绘制最细网格的电势分布。</p><pre style="overflow:auto;max-height:420px;line-height:1.7">${esc(scripts['lab3_curved.m'])}</pre></details>
 <div class="actions">${btn('file:curved','下载 lab3_curved.m')}</div></section>
 <section class="panel lower"><div class="kicker">05　/　实验回顾</div><h3>从物理模型到数值检验</h3>
 <div class="formula">确定边界条件 → 写出拉普拉斯方程 → 划分网格 → 四点平均与 Jacobi 迭代 → 由电势求电场 → 加密网格检验结果</div>
 <p>电极形状改变后，我们重新确定哪些点属于边界，哪些点需要迭代。这样就能把在矩形槽中学到的方法用到弯曲的电极上。</p></section>`
}
let stairTimer7,all7=false
function paintSteps7(level){
 const n=5*2**level,H=steps7(n,.2),{a,line,label,dot}=pen($('stair7'),320)
 const X=x=>40+340*x,Y=y=>270-340*(y-.4),g=x=>1-.2*x*(2-x)
 for(let i=0;i<=2*n;i++)line(X(i/n),Y(.4),X(i/n),Y(1.1),'#d7e2dd')
 for(let j=.4*n;j<=1.1*n;j++)line(X(0),Y(j/n),X(2),Y(j/n),'#d7e2dd')
 for(let i=0;i<H.length;i++){
  let l=X(i/n),r=X((i+1)/n),t=Y(H[i]/n)
  a.fillStyle='#e9a15c80'
  for(let k=0;k<12;k++){
   let x=(i+k/12)/n
   a.fillRect(X(x),t,(r-l)/12+.3,Y(g(x))-t)
  }
  line(l,t,r,t,green,3)
  if(i)line(l,t,l,Y(H[i-1]/n),green,3)
  if(n<=10)for(let j=.4*n;j<n;j++)dot((l+r)/2,Y((j+.5)/n),3.3,j<H[i]?green:'#bfc8c3')
 }
 for(let j=0;j<680;j++)line(X(j/340),Y(g(j/340)),X((j+1)/340),Y(g((j+1)/340)),'#d86620',2)
 label('上部局部放大　·　a = 0.20 m',380,303,17)
 $('mesh7').innerHTML='<strong>'+2*n+' × '+n+'</strong>步长 h = '+1/n+' m'
 $('level7').value=level;$('next7').disabled=level===4
}
function mountCurve(){
 all7=false
 ;['flat','down','asym'].forEach((shape,j)=>{
  const v=solve(20,'curve',1e-8,50000,Array(9).fill(0),shape)
  field($('view7'+j),v,'arrows',v.mid)
 })
 let level=0
 const stop=()=>{clearTimeout(stairTimer7);stairTimer7=null;$('auto7').textContent='自动播放'}
 function set(z){level=z;paintSteps7(z);if(z===4)stop()}
 $('next7').onclick=()=>{stop();set(Math.min(4,level+1))}
 $('reset7').onclick=()=>{stop();set(0)}
 $('level7').oninput=e=>{stop();set(+e.target.value)}
 $('auto7').onclick=()=>{
  if(stairTimer7)return stop()
  if(level===4)set(0)
  $('auto7').textContent='暂停'
  function tick(){set(level+1);if(level<4)stairTimer7=setTimeout(tick,1350)}
  stairTimer7=setTimeout(tick,900)
 }
 set(0)
 function depthLabel(){
  $('depth7').textContent='a = '+d.depth.toFixed(2)+' m'
  $('height7').textContent='电极中央高度 '+(1-d.depth).toFixed(2)+' m'
 }
 function update(cm){
  d.depth=cm/100;all7=false;depthLabel();$('data7').innerHTML=''
  save();request()
 }
 depthLabel()
 $('depthSlider7').oninput=e=>update(+e.target.value)
 $('default7').onclick=()=>{$('depthSlider7').value=20;update(20)}
 $('all7').onclick=()=>{all7=true;request()}
}
function curveLines(f,line,X,Y){
 // Trace against E from the grounded walls using interpolated directions.
 const {n,w,ex,ey}=f
 for(let side=0;side<3;side++)for(let j=0;j<(side?5:9);j++){
  let x=side?(side===1?.02:1.98):(j+1)/5,y=side?.12+j*.18:.02
  for(let k=0;k<230;k++){
   const i=Math.floor(x*n),l=Math.floor(y*n),a=x*n-i,b=y*n-l
   let dx=0,dy=0
   for(let r=0;r<2;r++)for(let t=0;t<2;t++){
    let p=(l+t)*w+i+r,s=(r?a:1-a)*(t?b:1-b)
    if(isFinite(ex[p])){dx+=s*ex[p];dy+=s*ey[p]}
   }
   const m=Math.hypot(dx,dy)
   if(!(m>1e-7))break
   dx/=m;dy/=m
   let u=x-.01*dx,v=y-.01*dy
   if(u<=0||u>=2||v<=0||v>=(f.H?f.H[Math.floor(u*n)]/n:boundary(u,f.ctrl,f.shape)))break
   line(X(x),Y(y),X(u),Y(v),'#102f40',1.7)
   if(k%32===10)for(let s of [-4,4])line(X(x),Y(y),X(x)-7*dx+s*dy,Y(y)+7*dy+s*dx,'#102f40',2)
   x=u;y=v
  }
 }
}


const $=id=>document.getElementById(id),key='mojing.lab3.v1',esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let d={}
try{d=JSON.parse(localStorage.getItem(key))||{}}catch{}
function init(){
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)
 const valid=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max
 if(!obj(d))d={}
 d.tasks=Array.from({length:7},(_,j)=>{
  const t=obj(d.tasks?.[j])?d.tasks[j]:{}
  for(const k of ['pred','reason','note','data','code','img','A','B','C',...Array.from({length:9},(_,m)=>'a'+m)]){
   if(t[k]!=null&&typeof t[k]!=='string')t[k]=Number.isFinite(t[k])?String(t[k]):''
  }
  return t
 })
 if(!valid(d.last,0,7))d.last=0
 if(typeof d.summary!=='string')d.summary=''
 if(typeof d.six!=='string')delete d.six
 if(!obj(d.bound))delete d.bound
 if(d.bound)for(const k of ['flat','free'])if(!Number.isFinite(d.bound[k]))delete d.bound[k]
 const runs={}
 for(const tol of [1e-3,1e-6,1e-10]){
  const row=d.runs?.[tol]
  if(Array.isArray(row)&&row.length===3&&row.every(Number.isFinite))runs[tol]=row
 }
 d.runs=runs
 if(![20,40].includes(d.n))d.n=20
 if(![10,20,40,80].includes(d.cn))d.cn=20
 if(!Number.isFinite(d.depth)||d.depth<0||d.depth>.4)d.depth=.2
 d.vals=[30,30,20,80].map((v,k)=>valid(d.vals?.[k],0,100)?d.vals[k]:v)
 d.tol=1e-10
 if(!valid(d.k,0,50000))d.k=0
 if(!valid(d.M,1,50))d.M=12
 if(!valid(d.speed,1,20))d.speed=1
}
init()
const titles=['物理建模','方程离散','直接求解','迭代求解','电场分析','精度检验','拓展应用','实验报告']
const lessons=[
['只知道边界，为什么能求出内部电势？','先去掉两块侧壁，考虑理想平行板。忽略边缘效应，左右截面的法向电场为零，电势沿高度均匀增加。','均匀介质内没有自由电荷，∇·E = 0。用 E = −∇V 并忽略 z 方向变化，可得 V<sub>xx</sub> + V<sub>yy</sub> = 0。侧边法向电场为零时 V = 100y；侧壁接地则固定 V = 0，允许电场垂直指向金属表面。','两种侧边条件下，中心电势为什么不同？请写出拉普拉斯方程的适用条件。','用电场线解释侧边法向电场为零和侧边电势为零有什么不同。先引导我判断，不要直接给出中心电势。'],
['一个网格点和周围四个点有什么关系？','等步长网格','四个邻点各占四分之一。','写出四点平均公式。为什么中心电势不能高于四个邻点中的最大值？','我想检查四点平均的计算。请设计一组邻点电势，先让我预测中心电势，再引导我用最大值原理检查结果。'],
['只留三个未知数，能手算吗？','将矩形分成 4 × 2 个小格。只有 A、B、C 三个内部点未知，四角按接地处理。','每个内点乘 4，减去相邻未知数，右端填已知邻点电势之和。A 与 C 关于中心线对称。用 MATLAB 的反斜杠运算符核对结果。','写下消元过程，说明 A、C 等势的原因，并把一个解代回原方程检查。','请检查我列出的三个方程，解释矩阵中两个零的来源。为什么手算值保留两位小数时，代回后的残差可能不为零？'],
['当未知数越来越多，怎样高效求解？','20 × 10 网格，内部初值为零。先单步观察，再自动播放或直接算到收敛。','每轮用旧矩阵计算所有新值，再整体替换。δₖ 是下一轮候选矩阵与当前矩阵的最大绝对差。δₖ 小于阈值时保留第 k 轮。','为什么不能只看中心电势判断收敛？请引用一轮的中心电势和最大更新量说明。','请用 MATLAB 双重 for 循环和矩阵切片分别实现 Jacobi 更新。固定 20 × 10 网格、内部初值为零，核对相同轮次下两组电势的最大差异，再比较运行时间。'],
['知道了电势，怎样确定电场的方向和大小？','切换显示方式。点击二维图内的网格点，读出电势与电场。三维图可拖动旋转和缩放。','E = −∇V。内部点用负中心差分求导。箭头只表示方向，相邻等势线相差 10 V。中心线斜率的负值就是 Eᵧ。','选取两个等势线疏密不同的内部点，记录场强。读数与你的判断一致吗？','从全微分出发证明电场与等势线正交，并说明零电场点的例外。'],
['网格步长减半，误差怎么变化？','将顶边改为 100 sin(πx/2) V。三组网格都与同一解析解逐点比较，误差图共用色标。','精确解为 100 sin(πx/2) sinh(πy/2) / sinh(π/2)。eₕ 为所有节点绝对误差的最大值。p = ln(e₂ₕ/eₕ) / ln 2。','用两组最大误差说明步长减半的效果。收紧停止阈值和加密网格分别减小哪一种误差？','说明何时能用 Richardson 外推，以及上角边界跳变为何会影响全域误差分析。'],
['当电极发生弯曲，有限差分法还能用吗？','','','记录下凹深度，比较两组网格的 B 点电势、场强及迭代次数，说明加密网格的收益和代价。','对 g(x)=1−ax(2−x) 采用方格中心取舍法，设计一个检验阶梯边界差分程序的方案，包括矩形退化、左右对称性与网格加密。']]
const quiz=[
['左右接地后，中心电势与 50 V 相比？',['更高','相等','更低'],2],
['正方形网格中，只把北侧邻点的电势提高 20 V，其余三个不变，中心电势提高多少？',['4 V','5 V','20 V'],1],
['把每个解都代回方程后，残差应接近多少？',['0','1','100'],0],
['20 × 10 网格的中心首次非零在哪一轮？',['第 1 轮','第 5 轮','第 10 轮'],1],
['矩形中心的电场指向哪里？',['向上','向左','向下'],2],
['光滑算例中，步长减半后最大误差约为原来的多少？',['1/2','1/4','1/8'],1],
['把曲线近似成阶梯边界后，内部点怎样更新？',['所有内部点都固定为 100 V','把槽外点也加入迭代','继续取四个邻点的平均值'],2]]
const tips=['比较两种边界的 B 点读数。','四个邻点的总和增加了 20 V，平均值会增加多少？','残差是等式两端之差。','数一数顶边和中心之间的步数。','向上电势升高，电场指向电势降低的方向。','用粗网格误差除以细网格误差。','边界电势已固定，内部的网格步长没有改变。']
let i=d.last||0,f,worker,seq=0,playing=false,timer,mode='arrows',pick,angle=-.48,zoom=1,idx=0,drag=null,busy=false
const wk=URL.createObjectURL(new Blob([engine+'\nonmessage=e=>postMessage({id:e.data.id,data:compute(e.data)})'],{type:'text/javascript'}))
function task(){return d.tasks[i]}
function locked(){return $('main').hasAttribute?.('data-submitted')}
function sectionIssue(t,j){
 const label='第 '+(j+1)+' 节「'+titles[j]+'」'
 if(j===0&&!t.pred?.trim())return '请先填写第一节的初始预测。'
 if([t.pred,t.data,t.note].filter(Boolean).join('\n').length>50000)return label+'的预测、计算结果和观察合计超过 50000 个字符，请缩短后重新确认。'
 if((t.code||'').length>200000)return label+'的程序超过 200000 个字符，请缩短后重新确认。'
 return ''
}
function reportIssue(){
 for(const [j,t] of d.tasks.entries()){
   const issue=sectionIssue(t,j)
   if(issue)return issue
   if(!t.done||!t.pass||t.ans!==quiz[j][2])return '请先完成并确认第 '+(j+1)+' 节「'+titles[j]+'」。'
 }
 if(!d.summary?.trim())return '请填写实验结论后再提交。'
 if(($('body')?.innerText||'').length>500000)return '实验报告超过 500000 个字符，请缩短后再提交。'
 return ''
}
function save(){d.last=i;try{localStorage.setItem(key,JSON.stringify(d));$('save').textContent='已保存到本机'}catch{$('save').textContent='本机存储不可用，请导出报告'}}
function nav(){
 $('tabs').innerHTML=titles.map((t,j)=>`<a href="#step${j+1}" class="chapter ${j===i?'current':''} ${d.tasks[j]?.done?'done':''}" ${j===i?'aria-current="step"':''}><span>${j<7?d.tasks[j].done?'✓':'0'+(j+1):''}</span>${t}</a>`).join('')
 let n=d.tasks.filter(x=>x.done).length
 $('progress').innerHTML='已完成 <strong>'+n+' / 7</strong><div class="track"><b style="width:'+n/7*100+'%"></b></div>'
 let t=$('tabs').querySelector('.current');$('tabs').scrollLeft=t.offsetLeft-$('tabs').offsetLeft-20
 $('end').innerHTML=(i?'<a href="#step'+i+'">← '+titles[i-1]+'</a>':'<span></span>')+'<a class="btn primary" href="#step'+(i===7?1:i+2)+'">'+(i===7?'返回第一节':titles[i+1])+' →</a>'
}
const btn=(act,t,on=false)=>'<button data-act="'+act+'" class="'+(on?'sel':'')+'">'+t+'</button>'
const range=(id,min,max,v,step=1)=>`<input type="range" aria-label="${id}" data-slider="${id}" min="${min}" max="${max}" value="${v}" step="${step}">`
const table=(head,rows)=>'<div class="scroll"><table><tr>'+head.map(t=>'<th>'+t+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</table></div>'
const buttons=(list,cur)=>'<div class="actions">'+list.map(([a,b])=>btn(a,b,cur===a)).join('')+'</div>'
const grids=n=>buttons([['n20','40 × 20'],['n40','80 × 40']],'n'+n)
function controls(){
 let t=task()
 switch(i){
 case 0:return predict3(t)
 case 1:return ''
 case 2:return ''
 case 3:return buttons([['step','单步'],['play',playing?'暂停':'播放'],['zero','归零']])+'<label>逐层播放后，每帧更新 <b id="speed">'+(d.speed||1)+'</b> 轮'+range('speed',1,20,d.speed||1)+'</label>'
 case 4:return buttons([['lines','等势线'],['arrows','电场叠加'],['heat','电势云图'],['3d','三维曲面']],mode)+grids(d.n)+(mode==='3d'?'<label>旋转角度'+range('angle',-3.14,3.14,angle,.01)+'</label><label>缩放'+range('zoom',.6,1.1,zoom,.01)+'</label>':'')+btn('center','回到中心 B')
 case 5:return buttons([['e0','20 × 10'],['e1','40 × 20'],['e2','80 × 40']],'e'+idx)
 case 6:return buttons([10,20,40,80].map(n=>['n'+n,2*n+' × '+n]),'n'+d.cn)
 }
}
const filesMap=[[],[],[],[],['field'],['grid'],['series']]
function aiStudy3(step){
 const tips=[
  "试着请 AI 扮演一位静电学老师，只问你三个问题，帮你判断长金属槽能否简化成二维模型。哪些答案能从题目中找到，哪些还要靠你作出假设？",
  "请 AI 设计两组电势不同、但中心点电势相同的四邻点数据。先别看它的解释，自己算一算，再用四点平均公式说明其中的规律。",
  "把你为 A、B、C 列出的方程交给 AI，请它只追问每一项来自哪个邻点。你能对着网格图解释，为什么 A 的方程里没有 C 吗？",
  "让 AI 从 A、B、C 都为 0 V 开始，按顺序计算一轮，每算出一个新值就立即使用。对照 Jacobi 动画，你能找出第一个结果不同的点吗？",
  "如果 AI 说“电势越高，电场就越强”，你能在图上找到反例吗？挑两个点，先看等势线的疏密，再打开电场叠加核对读数。",
  "只把前两组网格的步长和最大误差告诉 AI，让它预测第三组误差。与实测值相差多少？它的预测用到了什么假设？",
  "把网格设为 20 × 10，将下凹深度从 0 调到 0.05 m。电极动了，读数为什么没变？请 AI 猜一个原因，再换成更细的网格检验。",
  "试着请 AI 扮演实验报告的审阅人，找出一句缺少数据支持的结论。回到实验记录，你会补上哪两组数据来说明它？"
]
 const notice=step===tips.length-1?'<div class="ai-use-notice" style="border-top:1px solid #cbded3;margin-top:10px;padding-top:10px"><strong>本次实验的 AI 使用声明</strong><br>善用 AI 辅助学习、分析问题和完成任务，是一项必备技能。请在使用 AI 的过程中保持独立思考，主动验证其给出的结果。<br>请如实记录使用的工具、用途和核验过程。未使用 AI 时，使用次数填 0。</div>':''
 return `<div class="ai-study noprint" style="margin:14px 0 18px;padding:12px 16px;border-left:3px solid #659980;border-radius:0 10px 10px 0;background:#f0f6f2;color:#344e46;font-size:15px;line-height:1.8"><span>${tips[step]}</span>${notice}<button type="button" data-aid="ask" class="aid-btn">使用本节提示提问 ↗</button></div>`
}
function fieldLesson(title){
 const sub=(v,i)=>`<msub><mi>${v}</mi><mi>${i}</mi></msub>`
 function component(axis,plus,minus){
  return `<math style="font-size:1.1em"><mstyle displaystyle="true">${sub('E',axis)}<mo>=</mo><mo>−</mo><mfrac><mrow><mo>∂</mo><mi>V</mi></mrow><mrow><mo>∂</mo><mi>${axis}</mi></mrow></mfrac><mo>≈</mo><mo>−</mo><mfrac><mrow>${sub('V',plus)}<mo>−</mo>${sub('V',minus)}</mrow><mrow><mn>2</mn><mi>h</mi></mrow></mfrac></mstyle></math>`
 }
 return `<div class="fd3">
 <section class="panel"><div class="kicker">实验三　/　05　电场分析</div><h2>${title}</h2>
 <p>通过 Jacobi 迭代，我们已经求出了各个网格点的电势。怎样利用这些数据确定电场的方向和大小？</p>
 <h3>01　从等势线看方向和强弱</h3>
 <div class="math" style="text-align:center"><span style="display:inline-block;border:1.5px solid currentColor;padding:2px 18px;border-radius:5px;font-size:1.25em"><b>E</b> = −∇<i>V</i></span></div>
 <p>梯度指向电势增加最快的方向。负号告诉我们，电场指向电势降低最快的方向。</p>
 <p><strong>看方向。</strong>沿等势线移动，电势不变。因此在电场非零处，电场垂直于等势线，从高电势指向低电势。</p>
 <p><strong>看强弱。</strong>图中相邻等势线相差 10 V。沿法线方向，间距越小，单位距离内电势变化越大，电场越强。</p></section>
 <section class="panel"><div class="kicker">02　中心差分</div><h3>怎样利用网格点的电势计算电场？</h3>
 <p>回到第二环节的四个邻点。要求中心点 P 的电场，先比较右、左两点的电势，再比较上、下两点的电势。每对邻点都相隔两个步长，所以分母是 2h。</p>
 <div class="math" style="display:flex;align-items:center;justify-content:space-evenly;flex-wrap:wrap;gap:22px;padding:20px 8px">
 <div style="text-align:center"><small>水平方向　东 E、西 W</small><br>${component('x','E','W')}</div>
 <div style="text-align:center"><small>竖直方向　北 N、南 S</small><br>${component('y','N','S')}</div></div>
 <p>将两个相互垂直的分量合成，就得到电场的大小。</p>
 <div class="math" style="text-align:center"><math><mo>|</mo><mi mathvariant="bold">E</mi><mo>|</mo><mo>=</mo><msqrt><msubsup><mi>E</mi><mi>x</mi><mn>2</mn></msubsup><mo>+</mo><msubsup><mi>E</mi><mi>y</mi><mn>2</mn></msubsup></msqrt></math></div></section>
 <section class="panel"><div class="kicker">03　读图验证</div><h3>中心 B 的电场指向哪里？</h3>
 <p>观察 B 附近的等势线。哪一侧电势更低？沿哪个方向移动，电势下降最快？</p>
 <div class="grid3"><div style="min-width:0"><div class="plot"><canvas id="cv" aria-label="矩形区域等势线与电场"></canvas></div><figcaption id="cap"></figcaption></div>
 <aside><div id="controls">${controls()}</div><div id="stat" class="stat">正在计算…</div><div id="extra"></div></aside></div>
 <div id="records"></div>
 <details class="foldFD"><summary>用中心线上的电势曲线检验 B 点的电场</summary><p>沿 x = 1 m 的竖直中心线，取 B 上下两个相邻点。两点连线的斜率取负值，就是 B 点的 E<sub>y</sub> 近似值。</p><div id="plots"></div></details></section></div>`
}
function fieldSample(f,p){
 const h=1/f.n, span=2*h, fmt=v=>Number(v.toFixed(3)), value=offset=>f.u[p+offset].toFixed(6)
 const line=(axis,offset,component)=>`<div>E<sub>${axis}</sub> ≈ −(${value(offset)} − ${value(-offset)}) / ${span} ≈ <b>${fmt(component)} V/m</b></div>`
 return `<h4>${p===f.mid?'中心 B':'所选网格点'}的计算过程　h = ${h} m</h4>
 <div class="math" style="font-variant-numeric:tabular-nums">${line('x',1,f.ex[p])}${line('y',f.w,f.ey[p])}
 <div>|<b>E</b>| ≈ √[(${fmt(f.ex[p])})² + (${fmt(f.ey[p])})²] ≈ <b>${fmt(Math.hypot(f.ex[p],f.ey[p]))} V/m</b></div></div>
 <p class="hint">${p===f.mid?'左右对称，东西两点电势相等，所以 Eₓ = 0。北侧电势更高，所以 Eᵧ 为负，电场竖直向下。':'算式按东减西、北减南的顺序代入邻点电势，计算时保留完整精度。'}</p>`
}
function render(){
 clearTimeout(stairTimer7);stairTimer7=null;drag=null;clearTimeout(gridTimer);gridTimer=null;clearTimeout(smallTimerJ);clearTimeout(compareTimerJ);clearTimeout(peakTimerFD);clearTimeout(derivationTimerFD);clearTimeout(timer);playing=false;seq++;busy=false;f=null;pick=null;nav();$('err').textContent=''
 if(i===7)return report()
 const [q,s,h,n,ai]=lessons[i],t=task()
 $('main').innerHTML=`${i===6?curveLesson(q):i===5?gridLesson(t):i===4?fieldLesson(q):i===3?jacobiPage():(i===1||i===2)?(i===1?fdIntro:threeLesson(t))+'<div hidden><canvas id="cv"></canvas><div id="plots"></div><div id="records"></div><div id="stat"></div><div id="cap"></div><div id="extra"></div></div>':`${i===0?intro3:""}<div class="grid3"><section class="panel"><div class="kicker">${i===0?"对照实验　/　先预测，再验证":"实验三　/　0"+(i+1)+"　"+titles[i]}</div><h2>${q}</h2><p class="sub">${s}</p>${i===0?'<div class="introTrial3">底边为 0 V，顶边为 100 V，高度为 1 m。以米为单位，V(x,y) = 100y。中心 B 位于半高处，所以 <b>V<sub>B</sub> = 100 × 0.5 = 50 V</b>。</div>':''} ${i===0?'<div id="compare3"></div>':''}<div class="plot"><canvas id="cv" aria-label="${q}"></canvas></div><figcaption id="cap"></figcaption><div id="plots"></div><div id="records"></div></section>
 <aside class="panel"><h3 id="phase3">${[verified3(t)?'比较两种边界':'你的预测','调节邻点','方程组与手算值','控制迭代','观察方式','选择误差图','上电极形状'][i]}</h3><div id="controls">${controls()}</div><div id="stat" class="stat">正在计算…</div><div id="extra"></div><details><summary>原理与提示</summary><div class="formula">${guide[i]}</div><p>${h}</p></details></aside></div>`}
 ${i===1?'<section class="panel lower"><h3>从一个点到一组未知数</h3><p>刚才我们给定四个邻点的电势，用它们的平均值求出中心电势。回到金属槽，只有边界上的电势已知。</p><p><b>如果四个邻点中也有未知数，该怎样求出中心电势？</b>下一环节只保留三个未知数，试着联立求解。</p></section>':''}
 <section class="panel lower"><div class="pair"><div id="check3" ${i===0&&!verified3(t)?"hidden":""}><div class="kicker">随堂检验</div><h3>${quiz[i][0]}</h3><div id="answers">${buttons(quiz[i][1].map((x,j)=>['ans'+j,x]),'ans'+t.ans)}</div><div class="actions">${btn('grade','提交批阅')}${btn('done',t.done?'更新本节记录':'确认完成')}</div><div class="feedback" id="feedback" role="status">${t.done?'已完成，报告中已保存本节记录。':t.pass?'回答正确，请确认完成。':''}</div></div>
 <div><label for="note">实验记录 · ${n}</label><textarea id="note" data-text="note" placeholder="写下推导、观察与解释，自动汇入实验报告。">${esc(t.note)}</textarea></div></div>
 <details><summary>选做 · AI 辅助编程与推导</summary><p>复制下面的问题到你使用的 AI 工具，运行并核对回答。</p><textarea readonly id="prompt">${ai} ${i===5?'区域为 [0,2] × [0,1]，顶边为 100 sin(πx/2) V，其余三边接地。':i===6?'区域为 0 ≤ x ≤ 2、0 ≤ y ≤ g(x)，曲线上电极为 100 V，其余三边接地。':i===0?'顶边 100 V，底边接地，请分别考虑两侧绝缘和两侧接地。':'矩形基准区域为 [0,2] × [0,1]，顶边 100 V，其余三边接地。'}请给出推导、MATLAB 示例和一项独立检验。</textarea><div class="actions"><button type="button" class="aid-btn" data-aid="ask" data-source="custom">使用此问题提问 ↗</button></div><textarea data-text="code" placeholder="粘贴 MATLAB 代码或记录 AI 建议、修改和验证结果">${esc(t.code)}</textarea></details>
 <div class="actions">${filesMap[i].map(k=>btn('file:'+k,'下载 lab3_'+k+'.m')).join('')}${btn('png','保存当前图像')}</div></section>`.replace('</h2>',()=>'</h2>'+aiStudy3(i))
 if(i===1)mountFD()
 if(i===2)mountThree(t)
 if(i===3)mountJacobi()
 if(i===6)mountCurve()
 if(i===5)mountGrid(t)
 bindCanvas();request()
}
function request(){
 if(i===1||i===2){draw();return}
 if(i===4){pick=null;drag=null;$('stat').textContent='正在计算新网格，请稍候…'}
 const msg={i,n:i===6?d.cn:d.n,k:d.k,tol:d.tol,free:d.free!==false||(i===0&&!verified3(task())),id:++seq};busy=true
 if(i===6){msg.depth=d.depth;msg.all=all7;$('stat').textContent='正在计算…';$('extra').textContent='';$('cv').style?.setProperty('opacity','.45')}
 if(!worker&&!fallback){
   try{worker=new Worker(wk);worker.onmessage=e=>{running=false;if(queued){if(queued.id===seq){running=true;worker.postMessage(queued)}queued=null}receive(e.data)};worker.onerror=()=>{worker.terminate();worker=null;running=false;queued=null;fallback=true;if(!busy)return;busy=false;$('err').textContent='当前环境不支持后台计算，使用本机同步计算。';request()}}catch{fallback=true}
 }
 if(fallback)receive({id:msg.id,data:compute(msg)});else if(running)queued=msg;else {running=true;worker.postMessage(msg)}
}
let fallback=false,running=false,queued=null
function receive({id,data}){
 if(id!==seq)return
 busy=false;f=data

 if(i===3){d.k=f.k;if(f.ok){playing=false;d.runs[d.tol]=[f.k,f.B,f.r];$('controls').innerHTML=controls()}save()}
 draw()
 if(i===3&&playing){clearTimeout(timer);timer=setTimeout(()=>{d.k+=d.k<5?1:(d.speed||1);request()},d.k<5?850:95)}
}
const guide=[
 '∇ · (εE) = 0　→　∇²V = 0',
 '中心电势等于四个邻点电势的平均值。',
 '4A − B = 100　　4B − A − C = 100　　4C − B = 100',
 'U⁽ᵏ⁺¹⁾ = (W⁽ᵏ⁾ + E⁽ᵏ⁾ + S⁽ᵏ⁾ + N⁽ᵏ⁾) / 4',
 'Eₓ ≈ −(V右 − V左) / (2h)　　Eᵧ ≈ −(V上 − V下) / (2h)',
 'eₕ = max |U − V精确|　　eₕ ≈ Chᵖ',
 'U = (a西 W + a东 E + a南 S + a北 N) / Σ a'
]
let record='',snap='',resultRows=[]
function runTable(){return table(['阈值 (V)','次数','B (V)','最终 δₖ'],[1e-3,1e-6,1e-10].map(z=>{let v=d.runs[z];return [z.toExponential(),...(v?[v[0],v[1].toFixed(7),v[2].toExponential(2)]:['—','—','—'])]}))}
function draw(){
 if(![1,2].includes(i)&&!f)return
 let c=$('cv'),stat='',cap='',extra='',plots=$('plots'),rec=$('records')
 plots.innerHTML='';rec.innerHTML='';resultRows=[];snap=''
 function mini(){let v=document.createElement('canvas');plots.append(v);return v}
 function summary(a,b){stat='<strong>'+a+'</strong>'+b}
 if(i===0){
   field(c,f,'arrows',f.mid);summary(f.B.toFixed(5)+' V','中心 B · '+(f.kind==='free'?'侧边绝缘':'两侧接地'));cap=(f.kind==='free'?'理想平行板':'接地金属槽')+' · 白线为等势线，深色箭头表示电场方向。B 在 (1, 0.5) m。'
   d.bound??={};d.bound[f.kind]=f.B
   if(verified3(task())){compare3(f);if(revealField3){$('compare3').scrollIntoView?.({block:'center'});revealField3=false}$('check3').hidden=false;$('phase3').textContent='比较两种边界'}
   record=(verified3(task())?'平行板 50 V，接地金属槽 '+d.bound.flat.toFixed(5)+' V。当前图为':'')+(f.kind==='free'?'侧边绝缘':'两侧接地')+'，中心 '+f.B.toFixed(5)+' V'
   save()
   extra=table(['侧边','中心电势 (V)'],[['理想平行板',d.bound.free?.toFixed(5)??'待切换'],['接地金属槽',verified3(task())?d.bound.flat?.toFixed(5)??'计算中':'待预测']])
 }else if(i===1){
   let z=d.vals.reduce((sum,v)=>sum+v,0)/4
   stencil(c,d.vals,z)
   record='西、东、南、北 (V) = '+d.vals.join('，')+'，中心 '+z+' V，邻点范围 '+Math.min(...d.vals)+' 至 '+Math.max(...d.vals)+' V'

 }else if(i===2){
   three(c);summary('4 × 2','步长 0.5 m · 3 个内部点');cap='相邻两点距离为 0.5 m。上方三个橙点均为 100 V。';record='系数矩阵（按行） '+Array.from({length:9},(_,j)=>task()['a'+j]??'?').join(' ')+'；A、B、C (V) = '+['A','B','C'].map(s=>task()[s]??'?').join('，')
 }else if(i===3){
   field(c,f,'heat',f.mid,{grid:true});summary(f.B.toFixed(7)+' V','第 '+f.k+' 轮 · δₖ = '+f.r.toExponential(3)+' V'+(f.ok?' · 已收敛':''))
   cap='恒压顶边 · 20 × 10 网格 · 第 '+f.k+' 轮'
   chart(mini(),[['中心 B',f.history]],'中心电势 (V) / 更新次数')
   const compared=[.001,1e-6,1e-10].every(z=>d.runs[z])
   $('jStatus').textContent=f.ok?'阈值 10⁻¹⁰ V，第 '+f.k+' 轮收敛，中心 B = '+f.B.toFixed(7)+' V。'+(compared?'比较各行，精度提高时，多算了多少轮？':'点击「比较三种精度」查看其他阈值的结果。'):'第 '+f.k+' 轮，δₖ = '+f.r.toExponential(3)+' V。先按 ε = 10⁻¹⁰ V 算到收敛，再比较三种精度。'
   rec.innerHTML=compared?runTable():''
   record=cap+'，阈值 '+d.tol+' V，B = '+f.B.toFixed(8)+' V'
   const logs=f.updates.map(z=>Math.log10(z))
   chart(mini(),[['更新量',logs],['阈值',logs.map(()=>Math.log10(d.tol))]],'log₁₀(δₖ / V) / 更新次数')
   extra=f.k===0?'内部节点全为零。先单步更新，观察顶边下方的第一层。':f.k<=9?'第 '+f.k+' 层首次变为非零。'+(f.k<5?'中心 B 仍为零，其他位置正在变化。':f.k===5?'这一轮首次到达中心 B。':'边界的影响还在向下传递。'):'所有内部节点都已受顶边影响。请比较下方两条曲线。'
   if(f.ok){
     let cv=mini(),ctx=cv.getContext('2d');cv.width=1520;cv.height=755
     ;[...f.frames,f].forEach((v,j)=>{let tmp=document.createElement('canvas');field(tmp,{...f,u:v.u},'heat',f.mid);let x=j%3*505,y=Math.floor(j/3)*372;ctx.drawImage(tmp,x,y,505,279);ctx.font='28px sans-serif';ctx.fillStyle=ink;ctx.fillText('k = '+v.k+'   '+v.u[f.mid].toFixed(4)+' V',x+65,y+320)})
     if(d.tol===1e-10&&!locked()){d.six=cv.toDataURL('image/jpeg',.85);save()}
   }
 }else if(i===4||i===6){
   let p=pick??f.mid
   field(c,f,i===4?mode:'arrows',p,{angle,zoom})
   c.className=i===4&&mode==='3d'?'drag':''
   let pos='('+((p%f.w)/f.n).toFixed(3)+', '+(Math.floor(p/f.w)/f.n).toFixed(3)+') m'
   summary(f.u[p].toFixed(5)+' V',pos+'<br>Eₓ = '+f.ex[p].toFixed(3)+' V/m　Eᵧ = '+f.ey[p].toFixed(3)+' V/m<br>|E| = '+Math.hypot(f.ex[p],f.ey[p]).toFixed(3)+' V/m')
   cap=i===6?'白线为等势线（相隔 10 V），深色带箭头曲线为电场线。橙线为抛物线，绿线为计算边界。':mode==='3d'?'拖动曲面旋转，使用缩放滑块调整大小。':mode==='heat'?'颜色表示电势，点击内部网格点取样。':mode==='lines'?'等势线标值的单位为 V，相邻两条线相差 10 V。':'箭头只表示方向。点击内部网格点，下方算式会随之更新。'
   record=(f.w-1)+' × '+f.n+'（每米 '+f.n+' 格），B = '+f.B.toFixed(6)+' V；取样 '+pos+'，V = '+f.u[p].toFixed(6)+' V，E = ('+f.ex[p].toFixed(4)+', '+f.ey[p].toFixed(4)+') V/m'
   if(i===4){
     if(mode==='lines'||mode==='heat'){
       summary(f.u[p].toFixed(5)+' V',pos)
       extra='先判断这个点的电场方向，再点「电场叠加」查看分量和计算过程。'
     }else rec.innerHTML=fieldSample(f,p)
     let yy=Array.from({length:f.h},(_,j)=>f.u[j*f.w+f.n]);chart(mini(),[['x = 1 m',yy]],'中心线电势 (V) / y (m)',yy.map((_,j)=>j/f.n))
   }else{
     let ref=series(50),b=f.ref
     $('seriesB').textContent='取 '+d.M+' 项，矩形中心电势约为 '+series(d.M).toFixed(7)+' V'
     rec.innerHTML=table(['矩形区域','B 点电势 (V)','与级数参考值之差的绝对值 (V)'],[['手算 · 4 × 2',300/7],['差分 · 40 × 20',f.coarse],['差分 · 80 × 40',b],['级数 · 50 项',ref]].map(([s,v])=>[s,v.toFixed(6),v===ref?'—':Math.abs(v-ref).toFixed(6)]))
     $('cv').style?.setProperty('opacity','1')
     stat='<strong>'+f.B.toFixed(5)+' V</strong>B 点电势<br>场强 '+f.E.toFixed(5)+' V/m<br>迭代 '+f.k+' 次'
     extra=f.ok?'步长 h = '+1/f.n+' m'+(f.n===10?'<p class="hint">试着把 a 从 0 调到 0.05 m。橙线移动了，绿色台阶却没变，所以读数相同。换细网格再试。</p>':''):'未达到停止条件'
     $('data7').innerHTML=table(['网格','h (m)','B 点电势 (V)','场强 (V/m)','迭代次数'],f.rows)
     record='抛物线电极 a = '+f.depth.toFixed(2)+' m，阶梯近似，阈值 10⁻⁷ V。图示网格 '+2*f.n+' × '+f.n+'。\n网格 / h (m) / B (V) / 场强 (V/m) / 迭代次数\n'+f.rows.filter(r=>r[2]!=='—').map(r=>r.join('   ')).join('\n')
     let V=Array.from({length:401},(_,j)=>{let v=0;for(let k=1;k<2*d.M;k+=2)v+=400/(k*Math.PI)*Math.sin(k*Math.PI*j/400);return v})
     chart(mini(),[[d.M+' 项',V],['目标值',V.map(()=>100)]],'水平顶边 · 傅里叶逼近 (V) / x (m)',V.map((_,j)=>j/200))
   }
 }else{
   let a=f[idx];field(c,a,'error',a.mid);summary(a.maxErr.toFixed(7)+' V','全网格最大误差 · h = '+1/a.n+' m')
   cap='统一色标 0 至 0.042 V · '+2*a.n+' × '+a.n+' 网格'
   resultRows=f.map((v,j)=>{let r=j?f[j-1].maxErr/v.maxErr:0;return [2*v.n+' × '+v.n,1/v.n,v.maxErr.toFixed(8),j?r.toFixed(4):'—',j?Math.log2(r).toFixed(4):'—']})
   const baseRows=resultRows.map(r=>r.slice(0,4))
   rec.innerHTML=table(['网格','h (m)','最大误差 (V)','误差比'],baseRows)
   rec.querySelectorAll('tr')[idx+1]?.classList.add('gridActive')
   $('gridRatio').innerHTML='误差比 = 粗网格误差 ÷ 细网格误差<br>'+[1,2].map(j=>resultRows[j-1][2]+' ÷ '+resultRows[j][2]+' ≈ '+resultRows[j][3]).join('<br>')
   $('gridOrder').innerHTML=table(['步长变化 (m)','误差比','观测阶 p'],[1,2].map(j=>[resultRows[j-1][1]+' → '+resultRows[j][1],resultRows[j][3],resultRows[j][4]]))
   showGridResults()
   chart(mini(),[['实测',f.map(v=>Math.log2(v.maxErr))],['斜率 2',f.map(v=>Math.log2(2/v.n**2))]],'log₂ eₕ / log₂ h',f.map(v=>Math.log2(1/v.n).toFixed(2)))
   record='正弦顶边，阈值 1e-10 V。网格 / h (m) / 最大误差 (V) / 误差比\n'+baseRows.map(r=>r.join('   ')).join('\n')
 }
 $('stat').innerHTML=stat;$('cap').textContent=cap;$('extra').innerHTML=extra
}
function bindCanvas(){
 let c=$('cv'),xy=e=>{let b=c.getBoundingClientRect();return [(e.clientX-b.left)*760/b.width,(e.clientY-b.top)*420/b.height]}
 c.onpointerdown=e=>{
   if(busy||!f)return
   let [x,y]=xy(e)
   if(i===4&&mode==='3d')drag={x,angle}
   else if(i===4){
    let a=Math.round((x-39)*f.n/301),b=Math.round((358-y)*f.n/301)
    if(a>0&&a<2*f.n&&b>0&&b<f.n){pick=b*f.w+a;draw()}return
   }else return
   c.setPointerCapture(e.pointerId)
 }
 c.onpointermove=e=>{if(!drag)return;let [x,y]=xy(e)

   if(i===4){angle=drag.angle+(x-drag.x)/100;draw()}
 }
 c.onlostpointercapture=c.onpointercancel=c.onpointerup=()=>{drag=null;save()}
}
function download(name,body,type='text/plain;charset=utf-8'){
 const url=URL.createObjectURL(new Blob([body],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
function capture(separateFrames=false){
 let a=[...document.querySelectorAll('#cv,#plots canvas')],c=document.createElement('canvas')
 if(i===6)a=[$('cv')]
 if(separateFrames)a.pop()
 c.width=900;c.height=a.reduce((s,z)=>s+Math.ceil(z.height*900/z.width),0)
 let ctx=c.getContext('2d');ctx.fillStyle='#f6f9f3';ctx.fillRect(0,0,c.width,c.height)
 let y=0;for(let z of a){let h=Math.ceil(z.height*900/z.width);ctx.drawImage(z,0,y,900,h);y+=h}
 return c
}
function report(){
 $('main').innerHTML='<article class="panel"><div class="bar"><h2>我的实验报告</h2><div class="actions noprint">'+btn('export','导出网页报告')+btn('print','打印 / 存为 PDF')+'</div></div>'+aiStudy3(i)+'<p class="noprint">已确认的数值与图像按确认时的状态保存。调整参数后请点「更新本节记录」。草稿可随时导出。'+(globalThis.courseAPI?.student?'填写结论后，通过页面上方的教学平台提交图文报告。':'本地练习仅保存在当前浏览器。')+'</p><div class="pair noprint"><label>姓名 / 学号（选填）<input data-meta="name" value="'+esc(d.name)+'"></label><label>结论 · 回答最初的预测<textarea data-meta="summary">'+esc(d.summary)+'</textarea></label></div><div id="body" class="report"></div></article>'
 updateReport()
}
function updateReport(){
 $('body').innerHTML='<h2>实验三　有限差分法求解二维静电场</h2>'+esc(d.name)+'　已确认 '+d.tasks.filter(t=>t.done).length+' / 7 项\n'+d.tasks.map((t,j)=>'<section><h3><a href="#step'+(j+1)+'">0'+(j+1)+'　'+titles[j]+' · '+(t.done?'已确认':'草稿')+'</a></h3>'+(!j?'初始预测：'+esc(t.pred)+'\n'+(d.bound?'侧边绝缘 / 接地 (V)：'+(d.bound.free??'未计算')+' / '+(d.bound.flat??'未计算')+'\n':''):'')+esc(t.data||'尚未确认实验数据')+'\n'+(j===3?((t.done?'三点迭代'+table(['轮次','A (V)','B (V)','C (V)'],jacobiRows().slice(0,3).map((r,k)=>[k,...r])):'')+'停止阈值对比'+runTable()):'')+(t.img?.startsWith('data:image/')?'<img alt="实验图" src="'+esc(t.img)+'">':'')+(j===3&&d.six?.startsWith('data:image/')?'<p>10⁻¹⁰ V 阈值下的六个时刻</p><img alt="迭代快照" src="'+esc(d.six)+'">':'')+esc(lessons[j][3])+'\n'+esc(t.note||'待填写')+(t.code?'\n选做记录：'+esc(t.code):'')+'</section>').join('')+'<h3>实验结论</h3>'+esc(d.summary||'待填写')
}
function go(){let a=Number(location.hash.match(/^#step([1-8])$/)?.[1]);if(a)i=a-1;drag=null;mode=i===4?'lines':'arrows';render();save();scrollTo(0,0)}
onhashchange=go
$('restart').onclick=()=>$('reset').showModal()
$('cancel').onclick=()=>$('reset').close()
$('erase').onclick=()=>{;bridge.reset(3);
 if(worker){worker.onmessage=worker.onerror=null;worker.terminate();worker=null}
 queued=null;running=false;stairCache.clear();lastDepth=undefined;all7=false;revealField3=false
 d={};init();idx=0;angle=-.48;zoom=1;$('reset').close();history.replaceState(null,'','#step1');go()}
$('main').oninput=e=>{
 let a=e.target,{text,slider,meta}=a.dataset
 if(locked()&&(meta||text))return
 if(meta){
   d[meta]=a.value
   const confirmed=document.querySelector('.course-link input[type=checkbox]')
   if(confirmed)confirmed.checked=false
   save();updateReport();return
 }
 if(text){
   const t=task()
   t[text]=a.value
   if(text==='reason'){save();return}
   if(text==='pred'||text==='note'||text==='code'){
     const issue=sectionIssue(t,i)
     if(t.done||issue){
       t.done=false;nav()
       $('feedback').className='feedback'
       $('feedback').textContent=issue||'内容已修改，请重新确认本节记录。'
       document.querySelector('[data-act=done]').textContent='确认完成'
     }
   }
   if(i===2&&text!=='note'&&text!=='code'){if(['A','B','C'].includes(text)){$('triFeedback').textContent='';$('triResult').textContent='电势已修改，请重新检验。'}task().done=false;task().pass=false;$('feedback').textContent='请重新提交批阅';nav();draw()}save();return}
 if(!slider)return
 let v=+a.value

 if(slider==='M'){d.M=v;$('mv').textContent=v;if(i===6&&busy){save();return}}
 if(slider==='speed'){d.speed=v;$('speed').textContent=v}
 if(slider==='angle')angle=v
 if(slider==='zoom')zoom=v
 draw();save()
}

$('main').onclick=async e=>{
 const el=e.target.closest('button[data-act]');if(!el)return
 let a=el.dataset.act,t=task(),msg=$('feedback')

 if(a==='print')return print()
 if(a==='export')return download('实验三报告.html','<!doctype html><meta charset="utf-8"><title>实验三报告</title><style>body{margin:auto;max-width:860px;padding:30px;white-space:pre-wrap;font:16px/1.8 sans-serif;color:#234637}img{display:block;max-width:100%;max-height:540px}section{break-inside:avoid;border-top:1px solid #ccc}a{color:inherit;text-decoration:none}td,th{padding:5px 12px;border-bottom:1px solid #bbb}</style>'+$('body').innerHTML.replace(/ href="#step\d"/g,''),'text/html;charset=utf-8')
 if(i===5&&gridChoice===null&&['grade','done','png'].includes(a)){msg.textContent='请先在第 03 部分预测或点击「先看结果」，查看三组网格的误差。';return}
 if(a==='png'){if(busy)return msg.textContent='请等待本轮计算结束。';const filename='实验三-'+titles[i]+'.png'
   return capture().toBlob(b=>{
     if(b)download(filename,b,'image/png')
     else $('err').textContent=filename+' 生成失败，请重新保存。'
   },'image/png')}
 if(a.startsWith('file:')){let name='lab3_'+a.slice(5)+'.m';return download(name,scripts[name])}
 if(a==='copy'){let z=$('prompt');try{await navigator.clipboard.writeText(z.value);el.textContent='已复制'}catch{z.select();el.textContent='已选中，请手动复制'}return}
 if(locked()&&(a.startsWith('ans')||a==='grade'||a==='done'))return
 if(i===0&&action3(a,t))return
 if(a.startsWith('ans')){
   t.ans=+a[3];t.pass=t.done=false;msg.textContent='点击提交批阅，检查你的选择。';msg.className='feedback'
   for(let b of $('answers').querySelectorAll('button'))b.classList.toggle('sel',b===el)
   nav();save();return
 }
 if(a==='grade'||a==='done'){
   let hint=''
   if(i===2){
     const vals=[4,-1,0,-1,4,-1,0,-1,4,250/7,300/7,250/7]
     let j=vals.findIndex((v,j)=>{let s=t[j<9?'a'+j:'ABC'[j-9]];return !s?.trim()||!Number.isFinite(+s)||Math.abs(+s-v)>(j<9?0:.005)})
     if(j>=0)hint=j<9?'检查第 '+(Math.floor(j/3)+1)+' 行、第 '+(j%3+1)+' 列的系数。':'请检查 '+'ABC'[j-9]+' 点的电势。'
   }
   if(!hint&&t.ans!==quiz[i][2])hint=t.ans==null?'请先选择一个答案。':'再试一次。'+tips[i]
   if(!hint&&a==='done'){
     if(!t.pass)hint='请先提交批阅。'
     else if(busy||playing)hint='请暂停并等待计算完成。'
     else if(i===0&&(!t.pred?.trim()||d.bound?.flat==null))hint='请填写预测并切换两侧接地。'
     else if(i===3&&Object.keys(d.runs).length<3)hint='请在停止准则处先算到收敛，再点击「比较三种精度」。'
     else if(i===3&&!f.ok)hint='请先算到收敛。'
     else if(sectionIssue({...t,data:record},i))hint=sectionIssue({...t,data:record},i)
     else {
       t.data=record;t.done=true;el.textContent='更新本节记录';t.img=capture(i===3&&d.tol===1e-10).toDataURL('image/jpeg',.86)
       if(i===4&&mode!=='arrows'){let tmp=mode;mode='arrows';draw();t.img=capture().toDataURL('image/jpeg',.86);mode=tmp;draw()}
       nav()
     }
   }
   if(a==='grade')t.pass=!hint
   msg.className='feedback '+(hint?'':'success');msg.textContent=hint||(a==='grade'?i===3&&(!f?.ok||Object.keys(d.runs).length<3)?'回答正确。请先算到收敛并比较三种精度。':'回答正确。点击「确认完成」将实验结果写入报告。':'已记录，可前往下一节。');save();return
 }
 if(i===3&&a==='compareTol'){
   if(busy||!f?.ok){$('jStatus').textContent='请先点击「算到收敛」，等待计算完成。';return}
   for(const tol of [1e-3,1e-6,1e-10]){
     const k=f.updates.findIndex(r=>r<tol)
     d.runs[tol]=[k,f.history[k],f.updates[k]]
   }
   save();draw();return
 }
 if(a==='play'){playing=!playing;clearTimeout(timer);if(playing&&f?.ok)d.k=0}
 if(['step','zero','finish'].includes(a)){playing=false;clearTimeout(timer);d.k=a==='zero'?0:a==='finish'?50000:d.k+1}
 if(a==='earth'||a==='free')d.free=a==='free'



 if(/^n(10|20|40|80)$/.test(a)){d[i===6?'cn':'n']=+a.slice(1);pick=null}
 if(['heat','lines','arrows','3d'].includes(a))mode=a
 if(a==='center')pick=null
 if(/^e[0-2]$/.test(a))idx=+a[1]

 $('controls').innerHTML=controls()
 if(i===4&&!busy&&f&&f.n===d.n||i===5&&f)draw();else request()
 save()
}
go()


bridge.readers[3]=(full=true)=>!full?{i,key}:({i,key,d,ready:d.tasks.length===7&&d.tasks.every(t=>t.done)&&!!d.summary?.trim(),issue:reportIssue(),report:document.getElementById('body')?.innerText||''});
bridge.attach(bridge.config,bridge.student,3);