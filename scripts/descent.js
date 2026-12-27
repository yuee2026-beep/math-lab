export function run({x,y,h,n,eps},single=false){
 const rows=[]
 let status='达到步数上限'
 if(single)y=0
 for(let k=0;k<=n;k++){
   const f=x*x+y*y
   rows.push({k,x,y,f})
   if(f>1e10){status='数值过大，提前停止';break}
   if(k && eps && Math.abs(f-rows[k-1].f)<eps){status='函数值变化低于阈值';break}
   x-=h*2*x;y-=h*2*y
 }
 return {rows,status}
}
export const matlab=`% 实验二 · 保存为 lab2.m 后运行
clear; clc
fun = @(x,y) x.^2 + y.^2;
dfunx = @(x,y) 2*x;
dfuny = @(x,y) 2*y;
x0 = 2; y0 = 2; Eps1 = 1e-6; h1 = 0.3;
[x,y,n,point] = Gmethod(fun,dfunx,dfuny,x0,y0,Eps1,h1);
disp(point)
fprintf('k = %d, n = %d, f = %.8g\\n',n-1,n,point(end,3))
[X,Y] = meshgrid(-2:0.1:2);
surf(X,Y,fun(X,Y),'FaceAlpha',0.65); hold on
scatter3(point(:,1),point(:,2),point(:,3),50,'r','*')
xlabel('x'); ylabel('y'); zlabel('f(x,y)'); hold off

function [x,y,n,point] = Gmethod(fun,dfunx,dfuny,x,y,Eps,h)
n = 1;
point = [x y fun(x,y)];
for k = 1:1000
    a = fun(x,y);
    gx = dfunx(x,y); gy = dfuny(x,y);
    x = x - h*gx;
    y = y - h*gy;
    b = fun(x,y);
    n = n+1;
    point(n,:) = [x y b];
    if ~isfinite(b), error('出现非有限值，请检查步长'); end
    if abs(a-b) < Eps, return; end
end
warning('已达到更新上限')
end`
export const starter=matlab.replace('x = x - h*gx;','% TODO 用 gx 更新 x').replace('y = y - h*gy;','% TODO 用 gy 更新 y').replace('if abs(a-b) < Eps, return; end',"% TODO 比较前后函数值，满足精度后返回\n    error('请先补全更新和停止条件')")

export const extraStarter='% 自定义目标函数，核对首步和终点';
