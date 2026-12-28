import {prepare} from './platform.js';
const bridge=await prepare();
const localStorage=bridge.store;

const engine="// All coordinates in m. Linear electrode segments align with both supported grids.\nfunction boundary(x,ctrl,shape){\n if(shape==='up'||shape==='down')return 1+(shape==='up'?.2:-.2)*Math.sin(Math.PI*x/2)\n if(shape==='asym')return 1+.16*Math.sin(Math.PI*x)\n let t=x*(ctrl.length-1)/2,i=Math.min(ctrl.length-2,Math.floor(t)),s=t-i\n return 1+(ctrl[i]*(1-s)+ctrl[i+1]*s)/100\n}\nfunction solve(n=10,kind='flat',tol=1e-10,limit=50000,ctrl=[],shape=\"\"){\n const w=2*n+1,h=kind==='curve'?Math.ceil(1.4*n)+1:n+1,N=w*h,mid=n/2*w+n\n const g=x=>kind==='curve'?boundary(x,ctrl,shape):1\n function distance(x,y,step){\n   let lo=0,hi=1/n\n   for(let i=0;i<48;i++){let m=(lo+hi)/2;if(g(x+step*m)>y)lo=m;else hi=m}\n   return hi\n }\n let u=new Float64Array(N).fill(NaN),v,active=[],history=[],frames=[],k=0,r\n let ex=u.slice(),ey=u.slice(),err=u.slice(),maxErr=0\n for(let j=0;j<h;j++)for(let i=0;i<w;i++){\n   let y=j/n,x=i/n,p=j*w+i,d=g(x)-y\n   if(d < -1e-10)continue\n   u[p]=0\n   if(kind==='free'){u[p]=100*y;ex[p]=0;ey[p]=-100;continue}\n   if(!i||i===w-1||!j)continue\n   if(d<1e-10)u[p]=kind==='sine'?100*Math.sin(Math.PI*x/2):100\n   else active.push(p)\n }\n const dx=[-1,1,-w,w]\n const rows=active.map(p=>{\n   let x=(p%w)/n,y=Math.floor(p/w)/n\n   const D=dx.map((step,j)=>Number.isFinite(u[p+step])?1/n:j===3?g(x)-y:distance(x,y,step))\n   let a=D.map((d,j)=>2/d/(d+D[j^1])),sum=a.reduce((s,t)=>s+t)\n   return {p,D,W:a.map(z=>z/sum)}\n })\n // Only sites with shortened edges need special weights.\n const ordinary=[],edge=[]\n for(const row of rows){\n   if(kind==='curve'&&row.D.some(d=>Math.abs(d-1/n)>1e-12))edge.push(row)\n   else ordinary.push(row.p)\n }\n v=u.slice()\n function val(p){return isNaN(u[p])?100:u[p]}\n for(;;){\n   history.push(u[mid])\n   if(kind==='flat'&&n===10&&[0,1,5,20,100].includes(k))frames.push({k,u:u.slice()})\n   r=0\n   for(let b=0;b<ordinary.length;b++){\n     const p=ordinary[b],z=(u[p-1]+u[p+1]+u[p-w]+u[p+w])/4\n     v[p]=z;r=Math.max(r,Math.abs(z-u[p]))\n   }\n   for(let b=0;b<edge.length;b++){\n     const {p,W:a}=edge[b]\n     const z=a[0]*val(p-1)+a[1]*val(p+1)+a[2]*val(p-w)+a[3]*val(p+w)\n     v[p]=z;r=Math.max(r,Math.abs(z-u[p]))\n   }\n   if(r<tol||k>=limit)break\n   let temp=u;u=v;v=temp;k++\n }\n for(let {p,D} of rows){\n   for(let j of [0,2]){\n     let l=D[j],t=D[j+1]\n     ;(j?ey:ex)[p]=-((u[p]-val(p+dx[j]))*t/l+(val(p+dx[j+1])-u[p])*l/t)/(l+t)\n   }\n   if(kind==='sine'){\n     const exact=100*Math.sin(Math.PI*(p%w)/n/2)*Math.sinh(Math.PI*Math.floor(p/w)/n/2)/Math.sinh(Math.PI/2)\n     maxErr=Math.max(maxErr,err[p]=Math.abs(u[p]-exact))\n   }\n }\n return {n,w,h,u,ex,ey,mid,B:u[mid],k,r,history,frames,maxErr,err,kind,ctrl,shape,ok:r<tol}\n}\nfunction series(M){let B=0;for(let m=0;m<M;m++)B+=200/Math.PI*(-1)**m/(2*m+1)/Math.cosh((2*m+1)*Math.PI/4);return B}\nlet rectangularReference\nfunction compute({i,n,tol,k,ctrl,shape,free}){\n if(i===0)return solve(20,free?'free':'flat')\n if(i===3)return solve(10,'flat',tol,k)\n if(i===4)return solve(n)\n if(i===5)return [10,20,40].map(m=>solve(m,'sine'))\n if(i===6){let result=solve(n,'curve',1e-10,50000,ctrl,shape);result.ref=rectangularReference??=solve(40).B;return result}\n}\n", scripts={"lab3_curved.m": "% lab3_curved.m | MATLAB R2022a | metres and volts\n% Edit A for the second geometry, or replace the last smooth profile.\nclear; close all; clc\nA = 0.2;\nG = {@(x) 1+0*x, @(x) 1+A*sin(pi*x/2), ...\n     @(x) 1-0.2*sin(pi*x/2), @(x) 1+.16*sin(pi*x)};\nnames={'Flat','Raised','Lowered','Asymmetric'};\nxx=linspace(0,2,801);\nfor a=1:4\n    g=G{a};\n    assert(min(g(xx))>.5 && max(g(xx))<1.4)\n    for n=[20 40]\n        [x,y,U,Ex,Ey,k]=fieldSolve(g,n);\n        j=n/2+1; i=n+1;\n        fprintf('%s h=%.3f: B=%.8f Ex=%.6f Ey=%.6f k=%d\\n',...\n            names{a},1/n,U(j,i),Ex(j,i),Ey(j,i),k)\n        if a==1\n            ref=[44.488086692 44.505635992];\n            assert(abs(U(j,i)-ref(n/20))<1e-6)\n        end\n        if a<=3, assert(abs(Ex(j,i))<1e-6); end\n\n    end\n    F{a}=struct('x',x,'y',y,'U',U,'Ex',Ex,'Ey',Ey);\nend\n% Geometry and the mesh (show every second line).\nfigure('Color','w','Position',[20 20 1040 620])\ntiledlayout(2,2,'Padding','compact','TileSpacing','compact')\nfor a=1:4\n    nexttile; g=G{a}; hold on\n    for z=0:.1:2\n        plot([z z],[0 g(z)],'Color',[.8 .85 .89])\n    end\n    for z=0:.1:1.3\n        v=z+0*xx; v(v>g(xx)+1e-10)=NaN;\n        plot(xx,v,'Color',[.8 .85 .89])\n    end\n    plot([0 0 2 2],[g(0) 0 0 g(2)],'k','LineWidth',1.5)\n    plot(xx,1+0*xx,'k--'); plot(xx,g(xx),'r','LineWidth',2)\n    plot(1,.5,'ko','MarkerFaceColor','k'); text(1.05,.5,'B')\n    axis equal; axis([0 2 0 1.32]); title(names{a})\n    xlabel('x (m)'); ylabel('y (m)'); set(gca,'FontSize',13)\nend\nexportgraphics(gcf,'curve_shapes.png','Resolution',180)\n% Potential maps and equipotentials with unit direction arrows.\nfigure('Color','w','Position',[20 20 1080 1330])\nT=tiledlayout(4,2,'Padding','compact','TileSpacing','compact');\nfor a=1:4\n    f=F{a}; g=G{a}; [X,Y]=meshgrid(f.x,f.y);\n    for col=1:2\n        nexttile; hold on\n        if col==1\n            im=imagesc(f.x,f.y,f.U); im.AlphaData=isfinite(f.U); if a==1, ax1=gca; end\n            clim([0 100]); title([names{a} '   |   V (V)'])\n        else\n            contour(X,Y,f.U,10:10:90,'Color',[0 .32 .66])\n            M=hypot(f.Ex,f.Ey);\n            L=isfinite(M)&M>0&mod(round(X*40),5)==0&mod(round(Y*40),5)==0;\n            quiver(X(L),Y(L),.083*f.Ex(L)./M(L),.083*f.Ey(L)./M(L),...\n                0,'Color',[.8 .2 .06],'LineWidth',1.2)\n            title([names{a} '   |   E direction'])\n        end\n        plot(xx,g(xx),'k','LineWidth',1.6); plot(1,.5,'ko','MarkerFaceColor','w')\n        axis xy equal; axis([0 2 0 1.27]); box on\n        set(gca,'FontSize',14)\n    end\nend\ncb=colorbar(ax1); cb.Layout.Tile='east'; cb.Label.String='V (V)';\nxlabel(T,'x (m)'); ylabel(T,'y (m)')\nexportgraphics(gcf,'curve_fields.png','Resolution',180)\n\nfunction [x,y,U,Ex,Ey,k]=fieldSolve(g,n)\n% Smooth top graph, grounded sides and bottom. Resolve all crossings.\nh=1/n; x=(0:2*n)*h; y=(0:ceil(1.4*n))*h;\n[X,Y]=meshgrid(x,y); gap=g(X)-Y;\ninside=X>0 & X<2 & Y>0 & gap>1e-10;\nP=find(inside); m=numel(P); id=zeros(size(X)); id(P)=1:m;\n% Columns: west, east, south, north. Boundary data stored in V.\nQ=P+[-numel(y) numel(y) -1 1];\nD=h*ones(m,4); V=zeros(m,4); J=id(Q);\nfor dir=1:4\n    for r=find(J(:,dir)==0)'\n        p=P(r); q=Q(r,dir);\n        if gap(q)<-1e-10\n            V(r,dir)=100;\n            if dir==4\n                D(r,dir)=gap(p);\n            else\n                root=fzero(@(z) g(z)-Y(p),sort([X(p),X(q)]));\n                D(r,dir)=abs(root-X(p));\n            end\n        elseif abs(gap(q))<=1e-10 && X(q)>0 && X(q)<2\n            V(r,dir)=100;\n        end\n    end\nend\nassert(all(D>0 & D<=h+1e-9,'all'))\nW=2./(D.*(D+D(:,[2 1 4 3]))); W=W./sum(W,2);\nR=repmat((1:m)',1,4); L=J>0;\nT=sparse(R(L),J(L),W(L),m,m); b=sum(W.*V,2);\nu=zeros(m,1);\nfor k=0:50000\n    w=T*u+b;\n    if max(abs(w-u))<1e-10, break; end\n    u=w;\nend\nassert(k<50000 && min(u)>=0 && max(u)<=100)\nU=nan(size(X)); U(gap>=-1e-10)=0;\nU(abs(gap)<=1e-10 & X>0 & X<2)=100; U(P)=u;\n% Nonuniform three-point derivatives using actual boundary values.\nV(L)=u(J(L)); Ex=nan(size(X)); Ey=Ex;\nfor d=[1 3]\n    l=D(:,d); r=D(:,d+1);\n    E=-(r.*(u-V(:,d))./l+l.*(V(:,d+1)-u)./r)./(l+r);\n    if d==1, Ex(P)=E; else, Ey(P)=E; end\nend\nend\n", "lab3_field.m": "% lab3_field.m | MATLAB R2022a | reproduce Fig. 5-1 to 5-3\nclear; close all; clc\nxp = [0.5 1 1.5]; labels = 'ABC';\nsizes = [2 40];\nfor p = 1:2\n    ny = sizes(p); nx = 2*ny;\n    x = linspace(0,2,nx+1); y = linspace(0,1,ny+1);\n    [X,Y] = meshgrid(x,y);\n    U = zeros(ny+1,nx+1); U(end,2:nx) = 100;\n    I = 2:ny; J = 2:nx;\n    for k = 0:50000\n        W = (U(I,J-1)+U(I,J+1)+U(I-1,J)+U(I+1,J))/4;\n        if max(abs(W-U(I,J)),[],'all') < 1e-10, break; end\n        U(I,J) = W;\n    end\n    assert(k<50000)\n    hx = x(2)-x(1); hy = y(2)-y(1);\n    [dVdx,dVdy] = gradient(U,hx,hy);\n    Ex = -dVdx; Ey = -dVdy;\n    row = ny/2+1; cols = round(xp/hx)+1;\n    Fx(p,:) = Ex(row,cols); Fy(p,:) = Ey(row,cols);\n    fprintf('%d x %d, k=%d, center=%.8f\\n',nx,ny,k,U(row,cols(2)))\n    disp([xp' Fx(p,:)' Fy(p,:)' hypot(Fx(p,:),Fy(p,:))'])\n    assert(max(abs(Fx(p,:)+fliplr(Fx(p,:))))<1e-7)\n    assert(max(abs(Fy(p,:)-fliplr(Fy(p,:))))<1e-7)\nend\nassert(max(abs(Fy(1,:)+100))<1e-7 && abs(Fx(1,1)+300/7)<1e-7)\nlev = 10:10:90; blue = [0.06 0.25 0.40]; red = [0.76 0.22 0.07];\nfigure('Color','w','Position',[20 20 1080 770])\nT = tiledlayout(2,2,'TileSpacing','compact','Padding','compact');\nnexttile\nsurf(X,Y,U,'EdgeColor','none'); view(2); axis equal tight\nclim([0 100]); colorbar; title('(a)  V (V)')\nxlabel('x (m)'); ylabel('y (m)')\nnexttile\n[C,h] = contour(X,Y,U,lev,'Color',blue,'LineWidth',1.4);\nclabel(C,h,'FontSize',10,'LabelSpacing',280); axis equal tight\nxlabel('x (m)'); ylabel('y (m)'); title('(b)  V = 10, 20, ..., 90 V')\nnexttile([1 2])\nsurf(X,Y,U,'EdgeColor','none'); hold on\ncontour3(X,Y,U,lev,'k','LineWidth',0.8)\nview(-30,27); axis tight; pbaspect([2 1 0.85])\nxlabel('x (m)'); ylabel('y (m)'); zlabel('V (V)')\ntitle('(c)  V(x,y)'); clim([0 100]); colormap(parula)\nset(findall(gcf,'Type','axes'),'FontSize',14)\nexportgraphics(gcf,'field_views.png','Resolution',200)\nfigure('Color','w','Position',[20 20 1050 560])\n[C,h] = contour(X,Y,U,lev,'Color',blue,'LineWidth',1.45);\nhold on; axis equal tight\nclabel(C,h,'FontSize',11,'LabelSpacing',380)\ni = 5:4:77; j = 5:4:37;\nM = hypot(Ex,Ey);\nquiver(X(j,i),Y(j,i),0.064*Ex(j,i)./M(j,i), ...\n       0.064*Ey(j,i)./M(j,i),0,'Color',red,'LineWidth',1.35)\nfor q = 1:3\n    plot(xp(q),0.5,'o','MarkerFaceColor',red,'MarkerEdgeColor','w')\n    text(xp(q)+0.016,0.525,labels(q),'Color',red,'FontWeight','bold', ...\n        'BackgroundColor','w','Margin',1,'FontSize',13)\nend\nxlabel('x (m)'); ylabel('y (m)'); set(gca,'FontSize',14)\nexportgraphics(gcf,'field_vectors.png','Resolution',200)\nfigure('Color','w','Position',[20 20 1080 400])\nT = tiledlayout(1,2,'TileSpacing','compact','Padding','compact');\nfor p = 1:2\n    nexttile; hold on\n    plot([0 2],[0.5 0.5],':','Color',[.5 .5 .5])\n    quiver(xp,[.5 .5 .5],Fx(p,:)*.0035,Fy(p,:)*.0035,0, ...\n        'Color',blue,'LineWidth',2.5,'MaxHeadSize',.45)\n    for q = 1:3\n        plot(xp(q),.5,'o','MarkerFaceColor',red,'MarkerEdgeColor',red)\n        text(xp(q),.60,labels(q),'HorizontalAlignment','center','FontSize',14)\n    end\n    axis equal; xlim([0 2]); ylim([0 1]); box on\n    title(sprintf('%d x %d',2*sizes(p),sizes(p)))\n    xlabel('x (m)'); ylabel('y (m)'); set(gca,'FontSize',13)\nend\nexportgraphics(gcf,'field_compare.png','Resolution',200)\n", "lab3_grid.m": "% lab3_grid.m | MATLAB R2022a | run in a writable folder\n% 1. Solve the constant-top and sine-top problems separately.\nclear; close all; clc\nN = [2 10 20 40]; h = 1./N; tol = 1e-10;\nfor q = 1:numel(N)\n    ny = N(q); nx = 2*ny;\n    x = linspace(0,2,nx+1); y = linspace(0,1,ny+1);\n    [X,Y] = meshgrid(x,y);\n    [F,trace{q}] = solveTop(100*ones(1,nx-1),ny,tol);\n    K(q) = numel(trace{q})-1;\n    B(q) = trace{q}(end);\n    [S,~] = solveTop(100*sin(pi*x(2:nx)/2),ny,tol);\n    exact = 100*sin(pi*X/2).*sinh(pi*Y/2)/sinh(pi/2);\n    D{q} = abs(S-exact);\n    e(q) = max(D{q},[],'all');\nend\nratio = [NaN e(1:end-1)./e(2:end)];\np = log(ratio)./log([NaN h(1:end-1)./h(2:end)]);\nwork = (2*N-1).*(N-1).*K;\ndisp(table(2*N',N',h',B',K',work',e',ratio',p','VariableNames',...\n    {'Nx','Ny','h','Bflat','updates','pointUpdates','errSin','ratio','order'}))\nfor q=1:4\n    fprintf('%d x %d: %.9f V, k=%d, e=%.9f, ratio=%.6f, p=%.6f\\n',...\n        2*N(q),N(q),B(q),K(q),e(q),ratio(q),p(q))\nend\nd = diff(B(2:4));\nfprintf('Flat top: p=%.5f, extrapolated B=%.8f V\\n',...\n    log2(abs(d(1)/d(2))),B(4)+d(2)/3)\nassert(abs(e(1)-((200+50*sqrt(2))/7-50/cosh(pi/4)))<1e-8)\nassert(abs(p(end)-2)<0.01)\n% 2. Convergence histories and a magnified view of the plateaus\nfigure('Color','w','Position',[40 40 1100 410])\ntiledlayout(1,2,'TileSpacing','compact','Padding','compact')\nfor a=1:2\n    nexttile; hold on\n    for q=1:4\n        semilogx(1:K(q)+1,trace{q},'LineWidth',2,...\n            'DisplayName',sprintf('%d x %d',2*N(q),N(q)))\n        plot(K(q)+1,B(q),'o','HandleVisibility','off')\n    end\n    set(gca,'XScale','log','FontSize',13); grid on\n    xlabel('Iteration k + 1'); ylabel('V_B (V)')\n    if a==1\n        title('(a) Constant top'); legend('Location','southeast')\n    else\n        title('(b) Near convergence'); ylim([44.38 44.53]); xlim([100 16000])\n    end\nend\nsavePlot('grid_history')\n% 3. Same geometry, different boundary data\nfigure('Color','w','Position',[40 40 1050 570])\nT=tiledlayout(2,2,'TileSpacing','compact','Padding','compact');\nmaps={F,S}; labels={'(a) Constant top','(b) Sine top'};\nfor a=1:2\n    nexttile(a); plot(x,maps{a}(end,:),'.-','LineWidth',2)\n    ylim([-5 110]); grid on; ylabel('Top (V)'); title(labels{a})\n    set(gca,'FontSize',13)\n    nexttile(a+2); imagesc(x,y,maps{a}); axis xy equal tight\n    clim([0 100]); xlabel('x (m)'); ylabel('y (m)'); set(gca,'FontSize',13)\nend\ncb=colorbar; cb.Layout.Tile='east'; cb.Label.String='V (V)';\nsavePlot('grid_top')\n% 4. Absolute errors on a common scale\nfigure('Color','w','Position',[40 40 1280 315])\ntiledlayout(1,3,'TileSpacing','compact','Padding','compact')\nfor q=2:4\n    nexttile; imagesc([0 2],[0 1],D{q}); axis xy equal tight\n    clim([0 e(2)]); xlabel('x (m)'); ylabel('y (m)')\n    title(sprintf('%d x %d  |  %.5f V',2*N(q),N(q),e(q)))\n    set(gca,'FontSize',14)\nend\ncb=colorbar; cb.Layout.Tile='east'; cb.Label.String='Error (V)';\nsavePlot('grid_error')\n% 5. Compare measured errors to a slope-2 reference\nfigure('Color','w','Position',[40 40 870 390])\nloglog(h(2:4),e(2:4),'o-','LineWidth',2,'MarkerSize',9); hold on\nloglog(h(2:4),2*h(2:4).^2,'--','LineWidth',2)\nxticks([.025 .05 .1]); xticklabels({'0.025','0.05','0.10'})\nxlim([.02 .125]); ylim([.001 .07]); grid on\nxlabel('h (m)'); ylabel('Max error (V)'); set(gca,'FontSize',13)\nlegend('Sine top','Slope 2','Location','northwest')\nsavePlot('grid_order')\n\nfunction [U,b] = solveTop(top,ny,tol)\nnx = 2*ny; U=zeros(ny+1,nx+1); U(end,2:nx)=top;\nI=2:ny; J=2:nx; b=zeros(1,50001);\nfor k=0:50000\n    b(k+1)=U(ny/2+1,nx/2+1);\n    W=U;\n    W(I,J)=(U(I,J-1)+U(I,J+1)+U(I-1,J)+U(I+1,J))/4;\n    if max(abs(W-U),[],'all')<tol\n        b=b(1:k+1); return\n    end\n    U=W;\nend\nerror('Iteration limit reached')\nend\n\nfunction savePlot(name)\nexportgraphics(gcf,[name '.png'],'Resolution',180)\nend\n", "lab3_jacobi.m": "% lab3_jacobi.m | MATLAB R2022a | no input files required\nclear; close all; clc\n% 1. Three interior points\nK = [4 -1 0; -1 4 -1; 0 -1 4];\nref = K \\ [100;100;100];\nP = zeros(3,11);\nfor k = 1:10\n    u = P(:,k);\n    P(:,k+1) = [u(2)+100; u(1)+u(3)+100; u(2)+100]/4;\nend\ndisp([(0:10)' P'])\nfigure('Color','w','Position',[50 50 990 390])\nplot(0:10,P(1,:),'-o','LineWidth',2); hold on\nplot(0:10,P(2,:),'-s','LineWidth',2)\nplot(0:10,P(3,:),'k.','MarkerSize',10)\nyline(ref(1),'--','35.7143 V','LabelHorizontalAlignment','left')\nyline(ref(2),'--','42.8571 V','LabelHorizontalAlignment','left')\ngrid on; ylim([0 50]); xticks(0:10)\nxlabel('Iteration k'); ylabel('Potential (V)')\nlegend('A','B','C','Location','southeast','Orientation','horizontal')\nset(gca,'FontSize',12)\nexportgraphics(gcf,'jacobi_curve.png','Resolution',220)\n\n% 2. Equal spacings. Row 1 is the bottom edge.\nnx = 20; ny = 10;\nx = linspace(0,2,nx+1); y = linspace(0,1,ny+1);\nassert(nx == 2*ny && mod(ny,2)==0)\nframes = [0 1 5 20 100];\nS = zeros(ny+1,nx+1,6);\ntol = 1e-10; maxIter = 50000;\nU = zeros(ny+1,nx+1);\nU(end,2:nx) = 100;\nS(:,:,1) = U;\nk = 0;\nwhile k < maxIter\n    W = U;\n    for j = 2:ny\n        for i = 2:nx\n            W(j,i) = (U(j,i-1)+U(j,i+1) ...\n                    + U(j-1,i)+U(j+1,i))/4;\n        end\n    end\n    r = max(abs(W-U),[],'all');\n    if r < tol, break; end\n    U = W;\n    k = k+1;\n    p = find(frames==k);\n    if ~isempty(p), S(:,:,p) = U; end\nend\nassert(r < tol && k >= 100)\nS(:,:,6) = U;\nsteps = [frames k];\nmid = squeeze(S(ny/2+1,nx/2+1,:));\ndisp([steps' mid])\nfprintf('k=%d, center=%.8f V, r=%.3e V\\n',k,mid(end),r)\n\n% 3. Six snapshots with a shared color scale\nfigure('Color','w','Position',[50 50 1080 870])\nT = tiledlayout(3,2,'TileSpacing','compact','Padding','compact');\nfor p = 1:6\n    nexttile\n    imagesc(x,y,S(:,:,p)); axis xy equal tight\n    clim([0 100]); set(gca,'FontSize',12)\n    title(sprintf('k = %d     |     %.4f V',steps(p),mid(p)))\nend\ncolormap(parula(256))\ncb = colorbar; cb.Layout.Tile = 'east';\ncb.Label.String = 'Potential (V)';\nxlabel(T,'x (m)'); ylabel(T,'y (m)')\nexportgraphics(gcf,'jacobi_maps.png','Resolution',220)\n", "lab3_series.m": "% lab3_series.m | MATLAB R2022a | Fourier solution in a 2 m x 1 m box\nclear; close all; clc\nx=linspace(0,2,2001); top=zeros(size(x)); keep=[1 3 10 50];\nfigure('Color','w','Position',[20 20 1050 565])\ntiledlayout(2,2,'Padding','compact','TileSpacing','compact')\nfor j=1:50\n    n=2*j-1; k=n*pi/2;\n    top=top+400/(n*pi)*sin(k*x);\n    if ismember(j,keep)\n        nexttile; plot(x,top,'LineWidth',1.8); hold on\n        yline(100,'r--','LineWidth',1.5); axis([0 2 0 135])\n        title(sprintf('M = %d',j)); grid on\n        xlabel('x (m)'); ylabel('V (V)'); set(gca,'FontSize',13)\n    end\nend\nexportgraphics(gcf,'series_top.png','Resolution',180)\n[X,Y]=meshgrid(linspace(0,2,401),linspace(0,1,201));\nU=zeros(size(X)); B=0;\nfigure('Color','w','Position',[20 20 1090 580])\ntiledlayout(2,2,'Padding','compact','TileSpacing','compact')\nfor j=1:50\n    n=2*j-1; k=n*pi/2;\n    H=400/(n*pi)*sin(k*X).*sinh(k*Y)/sinh(k);\n    U=U+H;\n    B=B+200/pi*(-1)^(j-1)/(n*cosh(k/2));\n    if ismember(j,[1:6 8 12 50]), fprintf('M=%d B=%.10f V\\n',j,B); end\n    if j<=3 || j==50\n        nexttile\n        if j==50\n            imagesc([0 2],[0 1],U); title('Sum | M = 50')\n        else\n            imagesc([0 2],[0 1],H); title(sprintf('n = %d',n))\n            if j>1, clim(400/(n*pi)*[-1 1]); end\n        end\n        axis xy equal tight; colorbar; xlabel('x (m)'); ylabel('y (m)')\n        set(gca,'FontSize',13)\n    end\nend\nassert(abs(U(101,201)-B)<1e-10)\nexportgraphics(gcf,'series_modes.png','Resolution',180)\n% Compare with the rounded outputs from Sections 3 and 6.\nfd=[42.857142857 44.418975699 44.488086692 44.505635992];\nfd(end+1)=fd(end)+(fd(end)-fd(end-1))/3;\ndisp('Approximation and absolute error (V)'); disp([fd' abs(fd'-B)])\n"};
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
 let u=new Float64Array(N).fill(NaN),v,active=[],history=[],frames=[],k=0,r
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
 return {n,w,h,u,ex,ey,mid,B:u[mid],k,r,history,frames,maxErr,err,kind,ctrl,shape,ok:r<tol}
}
function series(M){let B=0;for(let m=0;m<M;m++)B+=200/Math.PI*(-1)**m/(2*m+1)/Math.cosh((2*m+1)*Math.PI/4);return B}
let rectangularReference
function compute({i,n,tol,k,ctrl,shape,free}){
 if(i===0)return solve(20,free?'free':'flat')
 if(i===3)return solve(10,'flat',tol,k)
 if(i===4)return solve(n)
 if(i===5)return [10,20,40].map(m=>solve(m,'sine'))
 if(i===6){let result=solve(n,'curve',1e-10,50000,ctrl,shape);result.ref=rectangularReference??=solve(40).B;return result}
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
   let points=ctrl.map((t,i)=>[X(i*2/(ctrl.length-1)),Y(1+t/100)])
   let path=curve?Array.from({length:201},(_,m)=>[X(m/100),Y(boundary(m/100,ctrl,f.shape))]):[]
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
   if(mode==='lines'){
     for(let level=10;level<=90;level+=10)for(let j=0;j<n;j++){
       let lo=u[j*w+n],hi=u[(j+1)*w+n]
       if(lo<=level&&hi>level){let yy=y(j+(level-lo)/(hi-lo));a.fillStyle='#f6f9f3';a.fillRect(X(1.1)-12,yy-8,24,16);label(level,X(1.1),yy+5,14)}
     }
   }
   if(mode==='arrows'||curve){
     let step=Math.max(1,Math.round(n/8))
     for(let j=step;j<h-1;j+=step)for(let i=step;i<w-1;i+=step){
      let k=j*w+i,m=Math.hypot(ex[k],ey[k]);if(!(m>1e-8))continue
      let dx=ex[k]/m,dy=-ey[k]/m,X1=x(i),Y1=y(j),b=X1+dx*15,d=Y1+dy*15
      line(X1,Y1,b,d,'#142d38',2.2);for(let r of [-4,4])line(b,d,b-6*dx+r*dy,d-6*dy-r*dx,'#142d38',2)
     }
   }
   if(curve){path.forEach((t,i)=>{if(i)line(...path[i-1],...t,'#9f4c24',3)});points.forEach((t,i)=>{if(i>0&&i<points.length-1)dot(...t,7)})}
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
function stencil(c,values,ratio,center){
 let {label,line,dot}=pen(c),o=375,b=202
 for(let [i,[dx,dy]] of [[-1,0],[1,0],[0,1],[0,-1]].entries()){
   let x=o+dx*114*ratio,y=b+dy*127
   line(o,b,x,y,'#9abca5',3);dot(x,y,30,green);label(values[i],x,y+6,18,'white')
   label(['左','右','下','上'][i],x+dx*52,y+dy*47+5,16)
 }
 dot(o,b,39,gold);label(center.toFixed(1),o,b+6,20,'white');label('hₓ = '+ratio+' hᵧ',80,40,17)
}
function three(c){
 let {label,line,dot}=pen(c)
 for(let i=0;i<=4;i++)line(80+i*150,60,80+i*150,360,i===0||i===4?green:'#bbccc2',2)
 for(let j=0;j<=2;j++)line(80,60+j*150,680,60+j*150,[gold,'#bbccc2',green][j],3)
 label('100 V',380,37,18);label('0 V',380,391,18);label('0 V',45,215);label('0 V',715,215)
 for(let i=1;i<=3;i++){dot(80+i*150,210,24,green);label('ABC'[i-1],80+i*150,216,18,'white');dot(80+i*150,60,6);dot(80+i*150,360,6,green)}
}

const $=id=>document.getElementById(id),key='mojing.lab3.v1',esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let d={}
try{d=JSON.parse(localStorage.getItem(key))||{}}catch{}
function init(){d.tasks??=Array.from({length:7},()=>({}));d.runs??={};d.n??=20;d.cn??=20;d.ctrl??=Array(9).fill(0);d.vals??=[30,30,20,80];d.ratio??=1;d.tol??=1e-10;d.k??=0;d.M??=12}
init()
const titles=['边界条件','四点平均','三个未知数','同步迭代','读出电场','网格误差','曲线边界','实验报告']
const lessons=[
['侧边接地后，中心还是 50 V 吗？','在 2 m × 1 m 的矩形内，上电极为 100 V，底边接地。先写下预测，再切换左右侧边条件。','均匀介质内没有自由电荷，∇·E = 0。用 E = −∇V 并忽略 z 方向变化，可得 Vₓₓ + Vᵧᵧ = 0。侧边法向电场为零时 V = 100y，两侧接地会拉低内部电势。','两种侧边条件下，中心电势为什么不同？请写出拉普拉斯方程的适用条件。','用高斯定律解释无电荷区域为何仍能有电场，并举一个可检验的反例。'],
['谁对中心点的影响更大？','拖动邻点电势，再把横向步长加倍。圆点数字为电势，单位为 V。','左右各占 a/(2a+2b)，上下各占 b/(2a+2b)，其中 a = 1/hₓ²，b = 1/hᵧ²。两个方向的二阶差分相加为零。','写出两个方向的中心差分和四点平均公式。为什么横向步长增大后，左右邻点的权重减小？','用泰勒级数展开左右邻点，逐项说明奇次项如何消失，并推导截断误差。'],
['三个电势，怎样联立求解？','将矩形分成 4 × 2 个小格。只有 A、B、C 三个内部点未知，四角按接地处理。','每个内点乘 4，减去相邻未知数，右端填已知邻点电势之和。A 与 C 关于中心线对称。用 MATLAB 的反斜杠运算符核对结果。','写下消元过程，说明 A、C 等势的原因，并把一个解代回原方程检查。','把三个方程写成矩阵形式，生成 MATLAB 直接求解代码，并解释最大残差。'],
['上一轮的电势怎样传到中心？','20 × 10 网格，内部初值为零。先走五轮，再自动播放或直接算到收敛。','每轮用旧矩阵计算所有新值，再整体替换。rₖ 是下一轮候选矩阵与当前矩阵的最大绝对差。rₖ 小于阈值时保留第 k 轮。','列出三个未知数的第 0、1、2 轮结果。为什么第一轮中心没变仍要继续？比较三种阈值。','解释 Jacobi 和原地更新的区别，给出一段 MATLAB 代码核对第二轮的中心值。'],
['怎样从等势线读出电场？','切换显示方式。点击二维图内的网格点，读出电势与电场。三维图可拖动旋转和缩放。','E = −∇V。内部点用负中心差分求导。箭头只表示方向，相邻等势线相差 10 V。中心线斜率的负值就是 Eᵧ。','用中心线曲线估算 B 点的 Eᵧ，和程序值比较。为什么 Eₓ 接近零？等势线越密说明什么？','从全微分出发证明电场与等势线正交，并说明零电场点的例外。'],
['步长减半，最大误差会减半吗？','将顶边改为 100 sin(πx/2) V。三组网格都与同一解析解逐点比较，误差图共用色标。','精确解为 100 sin(πx/2) sinh(πy/2) / sinh(π/2)。eₕ 为所有节点绝对误差的最大值。p = ln(e₂ₕ/eₕ) / ln 2。','用表格最后两行手算观测阶。收紧停止阈值和减小步长分别影响哪一种误差？','说明何时能用 Richardson 外推，以及上角边界跳变为何会影响全域误差分析。'],
['电极弯曲，电场会怎样改变？','先用水平顶边核对级数解，再试正弦预设或上下拖动橙色控制点。观察点 B 始终在 (1, 0.5) m。','从内部点沿四个方向寻找最近的边界交点。左邻点系数为 2/[d西(d西+d东)]，其余方向同理，最后归一化。d = h/2 时，上电极权重为 4/9。','比较矩形手算值、80 × 40 数值解与级数解。画出 P、Q、N 并标明 h 和 d，解释直接取外点会怎样移动边界。','设计一个检验曲线边界差分程序的方案，包括矩形退化、左右对称性与网格加密。']]
const quiz=[
['左右接地后，中心电势与 50 V 相比？',['更高','相等','更低'],2],
['取原始四个电势，hₓ = 2hᵧ 时中心是多少？',['40 V','46 V','50 V'],1],
['把每个解都代回方程后，残差应接近多少？',['0','1','100'],0],
['20 × 10 网格的中心首次非零在哪一轮？',['第 1 轮','第 5 轮','第 10 轮'],1],
['矩形中心的电场指向哪里？',['向上','向左','向下'],2],
['光滑算例中，步长减半后最大误差约为原来的多少？',['1/2','1/4','1/8'],1],
['上交点距离 d = h/2，其他距离均为 h。上方权重为多少？',['1/4','1/2','4/9'],2]]
const tips=['比较两种边界的 B 点读数。','左右各占 1/10，上下各占 4/10。','残差是等式两端之差。','数一数顶边和中心之间的步数。','向上电势升高，电场指向电势降低的方向。','用粗网格误差除以细网格误差。','上方系数为 8/3，四个系数合计为 6。']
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
 case 0:return '<label>先预测两侧接地后的中心电势</label><input data-text="pred" placeholder="我的预测和理由" value="'+esc(t.pred)+'">'+buttons([['free','侧边绝缘'],['earth','两侧接地']],d.free===false?'earth':'free')+'<div class="hint">侧边绝缘模型取法向电场为零，使用解析解。接地模型用 40 × 20 网格。</div>'
 case 1:return ['左','右','下','上'].map((s,j)=>'<label>'+s+'邻点　<b id="v'+j+'">'+d.vals[j]+'</b> V'+range('v'+j,0,100,d.vals[j])+'</label>').join('')+buttons([['eq','等步长'],['dbl','横向加倍'],['defaults','恢复初值']],d.ratio===1?'eq':'dbl')
 case 2:return '<p>填写系数矩阵，每行右端均为 100 V。列顺序为 A、B、C。</p><div class="matrix">'+Array.from({length:9},(_,j)=>'<input type="number" aria-label="系数 '+(j+1)+'" placeholder="a'+(1+Math.floor(j/3))+(1+j%3)+'" data-text="a'+j+'" value="'+esc(t['a'+j])+'">').join('')+'</div><div class="matrix">'+['A','B','C'].map(s=>'<input type="number" step="any" aria-label="'+s+' 点电势" data-text="'+s+'" placeholder="'+s+' (V)" value="'+esc(t[s])+'">').join('')+'</div><small>电势保留两位小数即可。</small>'
 case 3:return '<label>最大改变量阈值（V）<select id="tol">'+[1e-3,1e-6,1e-10].map(v=>'<option '+(v===d.tol?'selected':'')+' value="'+v+'">'+v.toExponential()+'</option>').join('')+'</select></label>'+buttons([['step','单步'],['play',playing?'暂停':'播放'],['zero','归零'],['finish','算到收敛']])+'<label>每帧更新 <b id="speed">'+(d.speed||1)+'</b> 轮'+range('speed',1,20,d.speed||1)+'</label><small>切换阈值自动归零。三种阈值算到收敛后自动记录。</small>'
 case 4:return grids(d.n)+buttons([['heat','电势云图'],['lines','等势线'],['arrows','电场叠加'],['3d','三维曲面']],mode)+(mode==='3d'?'<label>旋转角度'+range('angle',-3.14,3.14,angle,.01)+'</label><label>缩放'+range('zoom',.6,1.1,zoom,.01)+'</label>':'')+btn('center','回到中心 B')
 case 5:return buttons([['e0','20 × 10'],['e1','40 × 20'],['e2','80 × 40']],'e'+idx)+'<p>停止阈值 10⁻¹⁰ V。下表和曲线使用三次独立求解的结果。</p>'
 case 6:return grids(d.cn)+buttons([['flat','水平'],['up','上凸'],['down','下凹'],['asym','不对称']],d.shape||'flat')+'<label>傅里叶非零项数 M = <b id="mv">'+d.M+'</b>'+range('M',1,50,d.M)+'</label><div class="hint">级数只适用于水平恒压顶边。拖动时用相邻控制点连线近似曲线。</div>'
 }
}
const filesMap=[[],[],['jacobi'],['jacobi'],['field'],['grid'],['series','curved']]
function aiStudy3(step){
 const tips=[
  "先画出你预想的等势线。若不确定绝缘和接地有何区别，可以请 AI 分别解释侧壁上的约束，再切换边界，看中心电势怎样变化。",
  "横向步长加倍后，四个邻点还应平分权重吗？让 AI 从二阶差分式推到权重这一步，再只改一个邻点的电势，核对中心值的变化。",
  "把你列的三个方程给 AI 看，请它只检查边界项的符号。把算出的电势代回中间那个方程，左右两边相等吗？",
  "手算一轮后若和动画不同，请 AI 帮你标出算式里每个数属于哪一轮。检查有没有提前用到刚算出的新值。",
  "挑一个内部网格点，请 AI 用一句话解释电场公式中的负号。比较箭头两端的电势，判断这个解释能否说通。",
  "把三组步长和最大误差列给 AI，请它说明如何用误差比估计收敛阶。自己用前两组预测第三组，再和实测值比较。",
  "先让 AI 根据电极间距猜测哪里电场较强。拖动一个控制点，对照等势线的疏密和电场读数，看看这个猜测在哪些位置成立。",
  "请 AI 读一遍你的误差分析，指出哪些句子混淆了迭代误差和网格误差。回到迭代记录和网格对照表，各找一条证据。"
]
 const notice=step===tips.length-1?'<div class="ai-use-notice" style="border-top:1px solid #cbded3;margin-top:10px;padding-top:10px"><strong>本次实验的 AI 使用声明</strong><br>善用 AI 辅助学习、分析问题和完成任务，是一项必备技能。请在使用 AI 的过程中保持独立思考，主动验证其给出的结果。<br>请如实记录使用的工具、用途和核验过程。未使用 AI 时，使用次数填 0。</div>':''
 return `<div class="ai-study noprint" style="margin:14px 0 18px;padding:12px 16px;border-left:3px solid #659980;border-radius:0 10px 10px 0;background:#f0f6f2;color:#344e46;font-size:15px;line-height:1.8"><span>${tips[step]}</span>${notice}</div>`
}
function render(){
 clearTimeout(timer);playing=false;seq++;busy=false;f=null;pick=null;nav();$('err').textContent=''
 if(i===7)return report()
 const [q,s,h,n,ai]=lessons[i],t=task()
 $('main').innerHTML=`<div class="grid3"><section class="panel"><div class="kicker">实验三　/　0${i+1}　${titles[i]}</div><h2>${q}</h2><p class="sub">${s}</p>${aiStudy3(i)}<div class="plot"><canvas id="cv" aria-label="${q}"></canvas></div><figcaption id="cap"></figcaption><div id="plots"></div><div id="records"></div></section>
 <aside class="panel"><h3>${['改变边界条件','调节邻点','方程组与手算值','控制迭代','观察方式','选择误差图','上电极形状'][i]}</h3><div id="controls">${controls()}</div><div id="stat" class="stat">正在计算…</div><div id="extra"></div><details><summary>原理与提示</summary><div class="formula">${guide[i]}</div><p>${h}</p></details></aside></div>
 <section class="panel lower"><div class="pair"><div><div class="kicker">随堂检验</div><h3>${quiz[i][0]}</h3><div id="answers">${buttons(quiz[i][1].map((x,j)=>['ans'+j,x]),'ans'+t.ans)}</div><div class="actions">${btn('grade','提交批阅')}${btn('done',t.done?'更新本节记录':'确认完成')}</div><div class="feedback" id="feedback" role="status">${t.done?'已完成，报告中已保存本节记录。':t.pass?'回答正确，请确认完成。':''}</div></div>
 <div><label for="note">实验记录 · ${n}</label><textarea id="note" data-text="note" placeholder="写下推导、观察与解释，自动汇入实验报告。">${esc(t.note)}</textarea></div></div>
 <details><summary>选做 · AI 辅助编程与推导</summary><p>请将下列问题复制到所使用的 AI 工具，运行并核对回答。</p><textarea readonly id="prompt">${ai} ${i===5?'区域为 [0,2] × [0,1]，顶边为 100 sin(πx/2) V，其余三边接地。':i===6?'区域为 0 ≤ x ≤ 2、0 ≤ y ≤ g(x)，曲线上电极为 100 V，其余三边接地。':i===0?'顶边 100 V，底边接地，请分别考虑两侧绝缘和两侧接地。':'矩形基准区域为 [0,2] × [0,1]，顶边 100 V，其余三边接地。'}请给出推导、MATLAB 示例和一项独立检验。</textarea><div class="actions">${btn('copy','复制问题')}</div><textarea data-text="code" placeholder="粘贴 MATLAB 代码或记录 AI 建议、修改和验证结果">${esc(t.code)}</textarea></details>
 <div class="actions">${filesMap[i].map(k=>btn('file:'+k,'下载 lab3_'+k+'.m')).join('')}${btn('png','保存当前图像')}</div></section>`
 bindCanvas();request()
}
function request(){
 if(i===1||i===2){draw();return}
 const msg={i,n:i===6?d.cn:d.n,k:d.k,tol:d.tol,ctrl:d.ctrl,shape:d.shape,free:d.free!==false,id:++seq};busy=true
 if(!worker&&!fallback){
   try{worker=new Worker(wk);worker.onmessage=e=>{running=false;if(queued){if(queued.id===seq){running=true;worker.postMessage(queued)}queued=null}receive(e.data)};worker.onerror=()=>{worker.terminate();worker=null;running=false;queued=null;busy=false;$('err').textContent='当前环境不支持后台计算，使用本机同步计算。';fallback=true;request()}}catch{fallback=true}
 }
 if(fallback)receive({id:msg.id,data:compute(msg)});else if(running)queued=msg;else {running=true;worker.postMessage(msg)}
}
let fallback=false,running=false,queued=null
function receive({id,data}){
 if(id!==seq)return
 busy=false;f=data
 if(i===3){d.k=f.k;if(f.ok){playing=false;d.runs[d.tol]=[f.k,f.B,f.r];$('controls').innerHTML=controls()}save()}
 draw()
 if(i===3&&playing){clearTimeout(timer);timer=setTimeout(()=>{d.k+=d.speed||1;request()},95)}
}
const guide=[
 '∇ · (εE) = 0　→　∇²V = 0',
 'U = (aW + aE + bS + bN) / (2a + 2b)',
 '4A − B = 100　　4B − A − C = 100　　4C − B = 100',
 'U⁽ᵏ⁺¹⁾ = (W⁽ᵏ⁾ + E⁽ᵏ⁾ + S⁽ᵏ⁾ + N⁽ᵏ⁾) / 4',
 'Eₓ ≈ −(V右 − V左) / (2h)　　Eᵧ ≈ −(V上 − V下) / (2h)',
 'eₕ = max |U − V精确|　　eₕ ≈ Chᵖ',
 'U = (a西 W + a东 E + a南 S + a北 N) / Σ a'
]
let record='',snap='',resultRows=[]
function runTable(){return table(['阈值 (V)','次数','B (V)','最终 rₖ'],[1e-3,1e-6,1e-10].map(z=>{let v=d.runs[z];return [z.toExponential(),...(v?[v[0],v[1].toFixed(7),v[2].toExponential(2)]:['—','—','—'])]}))}
function draw(){
 if(![1,2].includes(i)&&!f)return
 let c=$('cv'),stat='',cap='',extra='',plots=$('plots'),rec=$('records')
 plots.innerHTML='';rec.innerHTML='';resultRows=[];snap=''
 function mini(){let v=document.createElement('canvas');plots.append(v);return v}
 function summary(a,b){stat='<strong>'+a+'</strong>'+b}
 if(i===0){
   field(c,f,'arrows',f.mid);summary(f.B.toFixed(5)+' V','中心 B · '+(f.kind==='free'?'侧边绝缘':'两侧接地'));cap='白线为等势线，深色箭头只表示方向。中心 B 在 (1, 0.5) m。'
   record=(f.kind==='free'?'侧边绝缘':'两侧接地')+'，中心 '+f.B.toFixed(5)+' V'
   d.bound??={};d.bound[f.kind]=f.B;save()
   extra=table(['侧边','中心电势 (V)'],[['绝缘',d.bound.free?.toFixed(5)??'待切换'],['接地',d.bound.flat?.toFixed(5)??'待切换']])
 }else if(i===1){
   let [l,r,b,t]=d.vals,m=d.ratio**2,z=(l+r+m*(b+t))/(2+2*m)
   stencil(c,d.vals,d.ratio,z);summary(z.toFixed(2)+' V','左右各占 1/'+(2+2*m)+'，上下各占 '+m+'/'+(2+2*m))
   cap='中心电势 = ('+l+' + '+r+' + '+m+' × ('+b+' + '+t+')) / '+(2+2*m)
   record='左、右、下、上 (V) = '+d.vals.join('，')+'；hₓ/hᵧ = '+d.ratio+'，中心 '+z.toFixed(2)+' V'
 }else if(i===2){
   three(c);summary('4 × 2','步长 0.5 m · 3 个内部点');cap='相邻两点距离为 0.5 m。上方三个橙点均为 100 V。';record='系数矩阵（按行） '+Array.from({length:9},(_,j)=>task()['a'+j]??'?').join(' ')+'；A、B、C (V) = '+['A','B','C'].map(s=>task()[s]??'?').join('，')
 }else if(i===3){
   field(c,f,'heat',f.mid,{grid:true});summary(f.B.toFixed(7)+' V','第 '+f.k+' 轮 · rₖ = '+f.r.toExponential(3)+' V'+(f.ok?' · 已收敛':''))
   cap='恒压顶边 · 20 × 10 网格 · 第 '+f.k+' 轮'
   chart(mini(),[['中心 B',f.history]],'中心电势 (V) / 更新次数')
   rec.innerHTML=runTable()
   record=cap+'，阈值 '+d.tol+' V，B = '+f.B.toFixed(8)+' V'
   let a=[0],b=[0];for(let j=0;j<10;j++){a.push((b[j]+100)/4);b.push((2*a[j]+100)/4)}
   chart(mini(),[['A、C',a],['B',b]],'三点手算网格 · 电势 (V) / 轮次')
   if(f.ok){
     let cv=mini(),ctx=cv.getContext('2d');cv.width=1520;cv.height=755
     ;[...f.frames,f].forEach((v,j)=>{let tmp=document.createElement('canvas');field(tmp,{...f,u:v.u},'heat',f.mid);let x=j%3*505,y=Math.floor(j/3)*372;ctx.drawImage(tmp,x,y,505,279);ctx.font='28px sans-serif';ctx.fillStyle=ink;ctx.fillText('k = '+v.k+'   '+v.u[f.mid].toFixed(4)+' V',x+65,y+320)})
     if(d.tol===1e-10&&!locked()){d.six=cv.toDataURL('image/jpeg',.85);save()}
   }
 }else if(i===4||i===6){
   let p=pick??f.mid
   field(c,f,i===4?mode:'arrows',p,{angle,zoom})
   c.className=i===6||mode==='3d'?'drag':''
   let pos='('+((p%f.w)/f.n).toFixed(3)+', '+(Math.floor(p/f.w)/f.n).toFixed(3)+') m'
   summary(f.u[p].toFixed(5)+' V',pos+'<br>Eₓ = '+f.ex[p].toFixed(3)+' V/m　Eᵧ = '+f.ey[p].toFixed(3)+' V/m<br>|E| = '+Math.hypot(f.ex[p],f.ey[p]).toFixed(3)+' V/m')
   cap=i===6?'橙色控制点为上电极，箭头等长。横向拖动不会改变控制点间距。':mode==='3d'?'拖动曲面旋转，使用缩放滑块调整大小。':'点击内部网格点取样。等势线间隔 10 V，箭头长度不表示场强。'
   record=(f.w-1)+' × '+f.n+'（每米 '+f.n+' 格），B = '+f.B.toFixed(6)+' V；取样 '+pos+'，V = '+f.u[p].toFixed(6)+' V，E = ('+f.ex[p].toFixed(4)+', '+f.ey[p].toFixed(4)+') V/m'
   if(i===4){
     let yy=Array.from({length:f.h},(_,j)=>f.u[j*f.w+f.n]);chart(mini(),[['x = 1 m',yy]],'中心线电势 (V) / y (m)',yy.map((_,j)=>j/f.n))
   }else{
     let ref=series(50),b=f.ref
     extra='<div class="hint">水平顶边 · '+d.M+' 项级数 = '+series(d.M).toFixed(7)+' V</div>'+table(['水平矩形','B (V)','误差 (V)'],[['手算',300/7],['80 × 40',b],['50 项',ref]].map(([s,x])=>[s,x.toFixed(6),Math.abs(x-ref).toFixed(6)]))
     record+='；上电极 '+({flat:'水平',up:'上凸',down:'下凹',asym:'不对称',custom:'自定义'}[f.shape]||'水平')+'；控制点偏移 (cm) = '+f.ctrl.map(z=>+z.toFixed(3)).join(', ')+'；水平矩形 50 项级数 '+ref.toFixed(8)+' V，80 × 40 中心 '+b.toFixed(8)+' V'
     let V=Array.from({length:401},(_,j)=>{let v=0;for(let k=1;k<2*d.M;k+=2)v+=400/(k*Math.PI)*Math.sin(k*Math.PI*j/400);return v})
     chart(mini(),[[d.M+' 项',V],['目标值',V.map(()=>100)]],'水平顶边 · 傅里叶逼近 (V) / x (m)',V.map((_,j)=>j/200))
   }
 }else{
   let a=f[idx];field(c,a,'error',a.mid);summary(a.maxErr.toFixed(7)+' V','全网格最大误差 · h = '+1/a.n+' m')
   cap='统一色标 0 至 0.042 V · '+2*a.n+' × '+a.n+' 网格'
   resultRows=f.map((v,j)=>{let r=j?f[j-1].maxErr/v.maxErr:0;return [2*v.n+' × '+v.n,1/v.n,v.maxErr.toFixed(8),j?r.toFixed(4):'—',j?Math.log2(r).toFixed(4):'—']})
   rec.innerHTML=table(['网格','h (m)','最大误差 (V)','误差比','观测阶'],resultRows)
   chart(mini(),[['实测',f.map(v=>Math.log2(v.maxErr))],['斜率 2',f.map(v=>Math.log2(2/v.n**2))]],'log₂ eₕ / log₂ h',f.map(v=>Math.log2(1/v.n).toFixed(2)))
   record='正弦顶边，阈值 1e-10 V。网格 / h (m) / 最大误差 (V) / 误差比 / 观测阶\n'+resultRows.map(r=>r.join('   ')).join('\n')
 }
 $('stat').innerHTML=stat;$('cap').textContent=cap;$('extra').innerHTML=extra
}
function bindCanvas(){
 let c=$('cv'),xy=e=>{let b=c.getBoundingClientRect();return [(e.clientX-b.left)*760/b.width,(e.clientY-b.top)*420/b.height]}
 c.onpointerdown=e=>{
   if(!f)return
   let [x,y]=xy(e)
   if(i===6){
    let j=Math.round((x-90)/62.5)
    if(j<1||j>7||Math.hypot(x-90-j*62.5,y-108+2.5*d.ctrl[j])>26)return
    drag={j}
   }else if(i===4&&mode==='3d')drag={x,angle}
   else if(i===4){
    let a=Math.round((x-39)*f.n/301),b=Math.round((358-y)*f.n/301)
    if(a>0&&a<2*f.n&&b>0&&b<f.n){pick=b*f.w+a;draw()}return
   }else return
   c.setPointerCapture(e.pointerId)
 }
 c.onpointermove=e=>{if(!drag)return;let [x,y]=xy(e)
   if(i===6){if(d.shape!=='custom')$('controls').querySelectorAll('button').forEach(b=>{if(['flat','up','down','asym'].includes(b.dataset.act))b.classList.remove('sel')});d.shape='custom';d.ctrl[drag.j]=Math.max(-32,Math.min(32,Math.round((108-y)/2.5)));request()}
   if(i===4){angle=drag.angle+(x-drag.x)/100;draw()}
 }
 c.onlostpointercapture=c.onpointercancel=c.onpointerup=()=>{drag=null;save()}
}
function download(name,body,type='text/plain;charset=utf-8'){
 const url=URL.createObjectURL(new Blob([body],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
function capture(separateFrames=false){
 let a=[...document.querySelectorAll('#cv,#plots canvas')],c=document.createElement('canvas')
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
 $('body').innerHTML='<h2>实验三　矩形区域电势的有限差分法</h2>'+esc(d.name)+'　已确认 '+d.tasks.filter(t=>t.done).length+' / 7 项\n'+d.tasks.map((t,j)=>'<section><h3><a href="#step'+(j+1)+'">0'+(j+1)+'　'+titles[j]+' · '+(t.done?'已确认':'草稿')+'</a></h3>'+(!j?'初始预测：'+esc(t.pred)+'\n'+(d.bound?'侧边绝缘 / 接地 (V)：'+(d.bound.free??'未计算')+' / '+(d.bound.flat??'未计算')+'\n':''):'')+esc(t.data||'尚未确认实验数据')+'\n'+(j===3?runTable():'')+(t.img?.startsWith('data:image/')?'<img alt="实验图" src="'+esc(t.img)+'">':'')+(j===3&&d.six?.startsWith('data:image/')?'<p>10⁻¹⁰ V 阈值下的六个时刻</p><img alt="迭代快照" src="'+esc(d.six)+'">':'')+esc(lessons[j][3])+'\n'+esc(t.note||'待填写')+(t.code?'\n选做记录：'+esc(t.code):'')+'</section>').join('')+'<h3>实验结论</h3>'+esc(d.summary||'待填写')
}
function go(){let a=Number(location.hash.match(/^#step([1-8])$/)?.[1]);if(a)i=a-1;drag=null;mode='arrows';render();save();scrollTo(0,0)}
onhashchange=go
$('restart').onclick=()=>$('reset').showModal()
$('cancel').onclick=()=>$('reset').close()
$('erase').onclick=()=>{;bridge.reset(3);d={};init();idx=0;angle=-.48;zoom=1;$('reset').close();history.replaceState(null,'','#step1');go()}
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
   if(text==='pred'||text==='note'||text==='code'){
     const issue=sectionIssue(t,i)
     if(t.done||issue){
       t.done=false;nav()
       $('feedback').className='feedback'
       $('feedback').textContent=issue||'内容已修改，请重新确认本节记录。'
       document.querySelector('[data-act=done]').textContent='确认完成'
     }
   }
   if(i===2&&text!=='note'&&text!=='code'){task().done=false;task().pass=false;$('feedback').textContent='请重新提交批阅';nav();draw()}save();return}
 if(!slider)return
 let v=+a.value
 if(slider[0]==='v'){d.vals[+slider[1]]=v;$(slider).textContent=v}
 if(slider==='M'){d.M=v;$('mv').textContent=v}
 if(slider==='speed'){d.speed=v;$('speed').textContent=v}
 if(slider==='angle')angle=v
 if(slider==='zoom')zoom=v
 draw();save()
}
$('main').onchange=e=>{if(e.target.id==='tol'){d.tol=+e.target.value;d.k=0;render();save()}}
$('main').onclick=async e=>{
 const el=e.target.closest('button[data-act]');if(!el)return
 let a=el.dataset.act,t=task(),msg=$('feedback')
 if(a==='print')return print()
 if(a==='export')return download('实验三报告.html','<!doctype html><meta charset="utf-8"><title>实验三报告</title><style>body{margin:auto;max-width:860px;padding:30px;white-space:pre-wrap;font:16px/1.8 sans-serif;color:#234637}img{display:block;max-width:100%;max-height:540px}section{break-inside:avoid;border-top:1px solid #ccc}a{color:inherit;text-decoration:none}td,th{padding:5px 12px;border-bottom:1px solid #bbb}</style>'+$('body').innerHTML.replace(/ href="#step\d"/g,''),'text/html;charset=utf-8')
 if(a==='png'){if(busy)return msg.textContent='请等待本轮计算结束。';return capture().toBlob(b=>download('实验三-'+titles[i]+'.png',b,'image/png'))}
 if(a.startsWith('file:')){let name='lab3_'+a.slice(5)+'.m';return download(name,scripts[name])}
 if(a==='copy'){let z=$('prompt');try{await navigator.clipboard.writeText(z.value);el.textContent='已复制'}catch{z.select();el.textContent='已选中，请手动复制'}return}
 if(locked()&&(a.startsWith('ans')||a==='grade'||a==='done'))return
 if(a.startsWith('ans')){
   t.ans=+a[3];t.pass=t.done=false;msg.textContent='提交后可查看本题反馈。';msg.className='feedback'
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
     else if(i===3&&Object.keys(d.runs).length<3)hint='请依次切换三个阈值，并各点一次「算到收敛」。'
     else if(i===3&&!f.ok)hint='请先算到收敛。'
     else if(sectionIssue({...t,data:record},i))hint=sectionIssue({...t,data:record},i)
     else {
       t.data=record;t.done=true;el.textContent='更新本节记录';t.img=capture(i===3&&d.tol===1e-10).toDataURL('image/jpeg',.86)
       if(i===4&&mode!=='arrows'){let tmp=mode;mode='arrows';draw();t.img=capture().toDataURL('image/jpeg',.86);mode=tmp;draw()}
       nav()
     }
   }
   if(a==='grade')t.pass=!hint
   msg.className='feedback '+(hint?'':'success');msg.textContent=hint||(a==='grade'?'回答正确。点击「确认完成」将实验结果写入报告。':'已记录，可前往下一节。');save();return
 }
 if(a==='play'){playing=!playing;clearTimeout(timer);if(playing&&f?.ok)d.k=0}
 if(['step','zero','finish'].includes(a)){playing=false;clearTimeout(timer);d.k=a==='zero'?0:a==='finish'?50000:d.k+1}
 if(a==='earth'||a==='free')d.free=a==='free'
 if(a==='defaults'){d.vals=[30,30,20,80];d.ratio=1}
 if(a==='eq'||a==='dbl')d.ratio=a==='eq'?1:2
 if(a==='n20'||a==='n40'){d[i===6?'cn':'n']=+a.slice(1);pick=null}
 if(['heat','lines','arrows','3d'].includes(a))mode=a
 if(a==='center')pick=null
 if(/^e\d$/.test(a))idx=+a[1]
 if(['flat','up','down','asym'].includes(a))d.shape=a,d.ctrl=Array.from({length:9},(_,j)=>a==='flat'||!j||j===8?0:a==='asym'?16*Math.sin(j*Math.PI/4):(a==='up'?20:-20)*Math.sin(j*Math.PI/8))
 $('controls').innerHTML=controls()
 if(i===4&&f&&f.n===d.n||i===5&&f)draw();else request()
 save()
}
go()



bridge.readers[3]=(full=true)=>!full?{i,key}:({i,key,d,ready:d.tasks.length===7&&d.tasks.every(t=>t.done)&&!!d.summary?.trim(),issue:reportIssue(),report:document.getElementById('body')?.innerText||''});
bridge.attach(bridge.config,bridge.student,3);