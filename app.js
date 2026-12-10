"use strict";
const D=window.ENERGY_DATA, R=D.results, rows=D.rows, B=R.ols.extended.coefficients;
const names=["Температура","Влажность","Ветер","Давление","sin часа","cos часа","Выходной"];
const inputNames=["Температура наружного воздуха","Относительная влажность","Скорость ветра","Атмосферное давление"];
const fields=["temperature_c","humidity_pct","wind_speed_ms","pressure_hpa"];
const unit=["°C","%","м/с","гПа"], digits=[2,2,2,2];
const nf=(x,n=3)=>Number(x).toLocaleString("ru-RU",{minimumFractionDigits:n,maximumFractionDigits:n});
const q=id=>document.getElementById(id);
const train=rows.filter(v=>v[2]==="train");
const weekendFlag=weekday=>Number(weekday===6||weekday===7);
function vec(row){return [...row.slice(4,8),Math.sin(2*Math.PI*row[9]/24),Math.cos(2*Math.PI*row[9]/24),weekendFlag(row[8])];}
const means=names.map((_,j)=>train.reduce((s,v)=>s+vec(v)[j],0)/train.length);
const fs=R.ols.extended.features;
const metrics=[["Наблюдения",(R.n_train+R.n_test).toLocaleString("ru-RU")],["Корреляция с температурой",nf(R.pairs[0].r)],["R² обучения",nf(R.ols.extended.r2)],["R² февраля",nf(R.ols.extended.test_r2)]];
q("baseline").textContent=nf(train.reduce((s,v)=>s+v[3],0)/train.length,2);
q("metrics").innerHTML=metrics.map(([k,v])=>`<div class="metric"><span>${k}</span><strong>${v}</strong></div>`).join("");
const select=q("observation");rows.forEach((v,i)=>{const o=document.createElement("option");o.value=i;o.textContent=v[0].replace("T"," ").slice(0,16)+" МСК"+(v[2]==="train"?"":" · контроль");select.append(o);});
for(let i=0;i<24;i++){const o=document.createElement("option");o.value=i;o.textContent=String(i).padStart(2,"0")+":00";q("hour").append(o);}
const inputs=fields.map((f,j)=>{const a=R.descriptive[f];const div=document.createElement("div");div.className="field";div.innerHTML=`<label for="x${j}">${inputNames[j]} <span id="v${j}"></span></label><input id="x${j}" type="range" min="${a.minimum}" max="${a.maximum}" step="any">`;q("inputs").append(div);return q("x"+j);});
function table(id,headers,data){q(id).innerHTML="<thead><tr>"+headers.map(x=>`<th>${x}</th>`).join("")+"</tr></thead><tbody>"+data.map(r=>"<tr>"+r.map(x=>`<td>${x}</td>`).join("")+"</tr>").join("")+"</tbody>";}
table("factor-table",["Фактор","r","Характер связи","t (класс.)","D, %","A","B","Эластичность"],R.pairs.map((v,i)=>[names[i],nf(v.r),Math.abs(v.r)<.1?"Очень слабая":(Math.abs(v.r)<.3?"Слабая":Math.abs(v.r)<.7?"Умеренная":"Сильная")+(v.r<0?", обратная":", прямая"),nf(v.t),nf(v.D_pct,2),nf(v.a),nf(v.b),v.elasticity===null?"—":nf(v.elasticity)]));
table("models",["Модель","R² обучения","R² февраля","MAE февраля","CV R²","CV MAE"],R.models.map(v=>[v.name,nf(v.train.r2),nf(v.test.r2),nf(v.test.mae),nf(v.cv_r2),nf(v.cv_mae)]));
table("sim",["ΔT, °C","МНК, кВт·ч","Среднее МК","P5","P95"],R.simulation.scenarios.map((v,i)=>[v.delta,nf(R.experiment.scenarios[i].energy,1),nf(v.mean,1),nf(v.p05,1),nf(v.p95,1)]));
const ns="http://www.w3.org/2000/svg";
function element(tag,attributes={},text){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attributes))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;}

function drawHistogram(){
 const svg=q("histogram"),{edges,counts}=R.histogram;
 const left=57,right=501,top=18,bottom=456,total=counts.reduce((s,n)=>s+n,0);
 const min=edges[0],max=edges[edges.length-1],peak=Math.max(...counts);
 const step=Math.max(1,Math.ceil(peak/500)*100),limit=Math.ceil(peak/step)*step;
 const sx=x=>left+(x-min)/(max-min)*(right-left),sy=y=>bottom-y/limit*(bottom-top);
 svg.append(element("title",{id:"histogram-title"},"Интервальный ряд по Стерджесу"),element("desc",{id:"histogram-desc"},counts.length+" интервалов, "+total+" наблюдения"));
 for(let y=0;y<=limit;y+=step)svg.append(element("line",{x1:left,x2:right,y1:sy(y),y2:sy(y),stroke:"#e5ebf1"}),element("text",{x:left-9,y:sy(y)+4,"text-anchor":"end","font-size":13,fill:"#536a80"},String(y)));
 counts.forEach((n,i)=>{
  const x=sx(edges[i]),w=sx(edges[i+1])-x,bar=element("rect",{x:x+.7,y:sy(n),width:w-1.4,height:bottom-sy(n),fill:"#326b92"});
  bar.append(element("title",{},nf(edges[i],3)+"–"+nf(edges[i+1],3)+" кВт·ч: "+n+" ч ("+nf(n/total*100,2)+"%)"));
  svg.append(bar);if(n>0)svg.append(element("text",{x:x+w/2,y:sy(n)-5,"text-anchor":"middle","font-size":11,fill:"#40566d"},String(n)));
 });
 edges.forEach((x,i)=>{if(i%2!==0&&i!==edges.length-1)return;svg.append(element("line",{x1:sx(x),x2:sx(x),y1:bottom,y2:bottom+5,stroke:"#98aaba"}),element("text",{x:sx(x),y:bottom+22,"text-anchor":i===0?"start":i===edges.length-1?"end":"middle","font-size":12,fill:"#536a80"},nf(x,2)));});
 svg.append(element("path",{d:"M"+left+" "+top+" V"+bottom+" H"+right,fill:"none",stroke:"#98aaba"}),element("text",{x:(left+right)/2,y:507,"text-anchor":"middle","font-size":14,fill:"#40566d"},"Расход, кВт·ч"),element("text",{x:15,y:(top+bottom)/2,transform:"rotate(-90 15 "+(top+bottom)/2+")","text-anchor":"middle","font-size":14,fill:"#40566d"},"Число часов"));
}
drawHistogram();
const marker=[];
for(let j=0;j<4;j++){
 const svg=element("svg",{viewBox:"0 0 440 270",role:"img","aria-label":`Корреляционное поле: ${names[j]}`});
 const p=R.pairs[j],ell=R.ellipses[fields[j]],xs=train.map(v=>v[4+j]),ys=train.map(v=>v[3]);
 let xmin=Math.min(...xs,...ell.map(v=>v[0])),xmax=Math.max(...xs,...ell.map(v=>v[0])),ymin=Math.min(0,...ell.map(v=>v[1])),ymax=Math.max(...ys,...ell.map(v=>v[1]));
 const dx=(xmax-xmin)*.025,dy=(ymax-ymin)*.025; xmin-=dx;xmax+=dx;ymin-=dy;ymax+=dy;
 let sx=x=>50+(x-xmin)/(xmax-xmin)*370,sy=y=>228-(y-ymin)/(ymax-ymin)*190;
 svg.append(element("text",{x:220,y:18,"text-anchor":"middle","font-size":13,"font-weight":700,fill:"#17283c"},names[j]+" · r="+nf(p.r)));
 for(let i=0;i<5;i++){let x=xmin+(xmax-xmin)*i/4,y=ymin+(ymax-ymin)*i/4;svg.append(element("line",{x1:sx(x),x2:sx(x),y1:38,y2:228,stroke:"#e0e7ee"}),element("text",{x:sx(x),y:243,"text-anchor":"middle","font-size":10,fill:"#536a80"},nf(x,1)),element("line",{x1:50,x2:420,y1:sy(y),y2:sy(y),stroke:"#e0e7ee"}),element("text",{x:43,y:sy(y)+3,"text-anchor":"end","font-size":10,fill:"#536a80"},nf(y,1)));}
 const group=element("g");train.forEach(v=>group.append(element("circle",{cx:sx(v[4+j]),cy:sy(v[3]),r:1.7,fill:"#326b92",opacity:.28})));svg.append(group);
 svg.append(element("polyline",{points:ell.map(v=>`${sx(v[0])},${sy(v[1])}`).join(" "),fill:"none",stroke:"#47885a","stroke-width":1.5}));
 const lo=Math.min(...xs),hi=Math.max(...xs);svg.append(element("line",{x1:sx(lo),y1:sy(p.a+p.b*lo),x2:sx(hi),y2:sy(p.a+p.b*hi),stroke:"#b6473d","stroke-width":2}));
 let m=element("circle",{r:5,fill:"#c98244",stroke:"#fff","stroke-width":1.5});svg.append(m,element("text",{x:235,y:260,"text-anchor":"middle","font-size":11,fill:"#536a80"},unit[j]),element("text",{x:13,y:126,transform:"rotate(-90 13 126)","text-anchor":"middle","font-size":11,fill:"#536a80"},"кВт·ч"));
 q("scatter").append(svg);marker.push({m,sx,sy,xmin,xmax,ymin,ymax});
}
function recalc(){
 let v=inputs.map(i=>+i.value), h=+q("hour").value, weekend=+q("weekend").value;
 v.push(Math.sin(2*Math.PI*h/24),Math.cos(2*Math.PI*h/24),weekend);
 v.slice(0,4).forEach((x,j)=>q("v"+j).textContent=nf(x,digits[j])+" "+unit[j]);
 const predicted=B.const+fs.reduce((s,f,j)=>s+B[f]*v[j],0);
 const obs=rows[+select.value];q("prediction").textContent=nf(predicted,2);q("actual").textContent=nf(obs[3],2);
 const modified=vec(obs).some((x,j)=>Math.abs(x-v[j])>1e-7);
 q("difference").textContent=(predicted<0?"Отрицательный прогноз: физически неприменим. ":"")+(modified?"Разница (факт − сценарий): ":"Остаток (факт − прогноз): ")+nf(obs[3]-predicted,2)+" кВт·ч";
 const contrib=fs.map((f,j)=>B[f]*(v[j]-means[j]));
 const mx=Math.max(.01,...contrib.map(Math.abs));q("contributions").innerHTML=contrib.map((x,j)=>`<div class="bar-row"><span>${names[j]}</span><div class="bar-bg"><div class="bar-fill ${x<0?"neg":""}" style="width:${Math.abs(x)/mx*100}%"></div></div><span class="num">${x>=0?"+":""}${nf(x,2)}</span></div>`).join("");
}
function load(){const o=rows[+select.value];q("sample-label").textContent=o[2]==="train"?"Обучающая выборка · 2021":"Контрольная выборка · февраль 2022";inputs.forEach((el,j)=>{const a=R.descriptive[fields[j]];el.min=Math.min(a.minimum,o[4+j]);el.max=Math.max(a.maximum,o[4+j]);el.value=o[4+j];});q("hour").value=o[9];q("weekend").value=weekendFlag(o[8]);marker.forEach((m,j)=>{let x=o[4+j],y=o[3];m.m.setAttribute("cx",m.sx(x));m.m.setAttribute("cy",m.sy(y));m.m.setAttribute("visibility",x>=m.xmin&&x<=m.xmax&&y>=m.ymin&&y<=m.ymax?"visible":"hidden");});recalc();}
select.addEventListener("change",load);q("reset").addEventListener("click",load);inputs.forEach(e=>e.addEventListener("input",recalc));q("hour").addEventListener("change",recalc);q("weekend").addEventListener("change",recalc);
select.value=R.n_train;load();
