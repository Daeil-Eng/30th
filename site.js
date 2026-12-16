const $ = selector => document.querySelector(selector);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const menu = $('.menu');
menu.onclick = () => menu.setAttribute('aria-expanded', $('#nav').classList.toggle('open'));
$('#nav').onclick = () => menu.click();

// Each old arch and its destination share a clockwise perimeter.
const legacy = $('.legacy');
const wordmark = $('.wordmark');
const replay = $('.motion');
function sampleShape(d) {
  const path = document.createElementNS('http://www.w3.org/2000/svg','path');
  path.setAttribute('d',d);
  const length = path.getTotalLength();
  return Array.from({length:160},(_,i)=>path.getPointAtLength(length*i/160));
}
const shapes = [
  ['blue',94,[87,173,251],[0,103,179],21],
  ['orange',61,[255,155,55],[245,130,32],-12],
  ['pink',28,[139,208,98],[175,40,122],-54]
].map(([name,x,from,to,arc])=>{
  const element = $('.'+name);
  const final = element.getAttribute('d');
  const arch = 'M'+x+' 68a15 16 0 0 1 30 0v32q-15-17-30 0Z';
  return {element,final,from,to,arc,start:sampleShape(arch),end:sampleShape(final)};
});
function ease(value) {
  const t = Math.min(1,Math.max(0,value));
  return t*t*(3-2*t);
}
function pose(ms) {
  const t = ease((ms-1580)/1500);
  legacy.style.opacity = 1-ease((ms-1500)/650);
  legacy.style.strokeDasharray = '1';
  legacy.style.strokeDashoffset = 1-ease(ms/850);
  wordmark.style.opacity = ease((ms-2780)/650);
  wordmark.style.transform = 'translateY('+(1-ease((ms-2780)/650))*10+'px)';
  for(const [i,shape] of shapes.entries()) {
    const {element,start,end,final,from,to,arc} = shape;
    const reveal = ease((ms-100-i*110)/600);
    element.style.opacity = reveal;
    const bend = Math.sin(t*Math.PI);
    const dx = -arc*bend*.38;
    const dy = arc*bend+14*(1-reveal);
    element.setAttribute('fill','rgb('+from.map((c,k)=>Math.round(c+(to[k]-c)*t)).join(',')+')');
    element.setAttribute('d',t===1 ? final : 'M'+start.map((p,k)=>{
      const x = p.x+(end[k].x-p.x)*t+dx;
      const y = p.y+(end[k].y-p.y)*t+dy;
      return x.toFixed(2)+' '+y.toFixed(2);
    }).join('L')+'Z');
  }
}
let animationFrame;
function playLogo() {
  cancelAnimationFrame(animationFrame);
  const start = performance.now();
  function step(now) {
    const elapsed = now-start;
    pose(elapsed);
    if(elapsed<3500) animationFrame=requestAnimationFrame(step);
  }
  step(start);
}
replay.onclick=playLogo;
if(reduced) pose(3500);
else playLogo();


async function album() {
  const config = await fetch('slideshow.json').then(r=>r.json()).catch(()=>({}));
  if (config.video) {
    const video = $('video');
    video.src = config.video;
    video.hidden = false;
    $('.controls').remove();
    $('#caption').textContent = config.caption || '';
    return;
  }
  const images = config.photos?.length ? config.photos : ['class.webp','tape.webp'];
  if (config.photos?.length) $('#caption').textContent = config.caption || '';
  const slides = images.map((src,i)=>{
    const photo = new Image();
    photo.src = src;
    photo.alt = '추억 앨범 사진 '+(i+1);
    $('#slides').append(photo);
    return photo;
  });
  const [prev,next,toggle] = document.querySelectorAll('.controls button');
  let index = 0, timer, auto = !reduced;
  function show(step) {
    index = (index+step+slides.length)%slides.length;
    slides.forEach((item,i)=>item.classList.toggle('active',i===index));
    $('.controls span').textContent = (index+1)+' / '+slides.length;
    clearTimeout(timer);
    if(auto) timer = setTimeout(()=>show(1),6000);
    toggle.textContent = auto?'Ⅱ':'▶';
    toggle.setAttribute('aria-label',auto?'자동 재생 정지':'자동 재생 시작');
  }
  prev.onclick = ()=>show(-1);
  next.onclick = ()=>show(1);
  toggle.onclick = ()=>{auto=!auto;show(0)};
  show(0);
}
album();

const api = $('meta[name=intake-api]').content;
async function post(data) {
  const response = await fetch(api,{method:'POST',body:JSON.stringify(data),credentials:'omit'});
  const result = await response.json();
  if (!response.ok || !result.ok) throw Error(result.message || '저장되지 않았습니다. 다시 시도해 주세요.');
  return result;
}
function encode(blob) {
  return new Promise((resolve,reject)=>{
    const reader = new FileReader();
    reader.onload = ()=>resolve(reader.result.split(',')[1]);
    reader.onerror = ()=>reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
async function upload(file, fields, progress) {
  const session = await post({action:'begin',...fields,file:file.name,size:file.size});
  for (let start=0; start<file.size; start+=limits.partBytes) {
    const part = file.slice(start,start+limits.partBytes);
    const data = await encode(part);
    const result = await post({action:'part',id:session.id,start,data});
    if (result.next!==start+part.size) throw Error('저장을 확인하지 못했습니다.');
    progress.value = result.next/file.size*100;
  }
}
for (const form of document.forms) {
  const kind = form.dataset.kind;
  const picker = form.querySelector('[type=file]');
  const status = form.querySelector('output');
  const button = form.querySelector('button');
  const progress = form.querySelector('progress');
  const message = api?'':'접수 준비 중입니다. 아직 저장되지 않습니다.';
  status.textContent = message;
  let completed = 0;
  if (picker) picker.onchange = ()=>{
    completed=0;
    const files = Array.from(picker.files);
    const invalid = files.some(file=>mediaType(file.name)?.kind!==kind || !file.size || file.size>limits[kind+'Bytes']);
    picker.setCustomValidity(invalid?'파일 형식과 용량을 확인해 주세요.':'');
    form.querySelector('.selection').textContent = files.map(f=>f.name).join(' · ');
    status.textContent = invalid?picker.validationMessage:message;
  };
  form.onsubmit = async e=>{
    e.preventDefault();
    const fields = Object.fromEntries(Array.from(new FormData(form),([key,value])=>[key,value.trim()]));
    if (Object.entries(fields).some(([key,value])=>key!=='memo'&&!value)) {
      status.textContent='빈 항목을 채워 주세요.';
      return;
    }
    if (!api) {status.textContent=message;return}
    const controls = Array.from(form.elements).filter(el=>el.matches('input,button'));
    controls.forEach(el=>el.disabled=true);
    status.textContent='저장 중입니다…';
    try {
      if (!picker) {
        await post({action:'contact',...fields});
        for(const input of document.querySelectorAll('.upload input[name=name]')) if(!input.value) input.value=fields.name;
        status.textContent='주소록에 등록했습니다. 모임에서 만나요!';
      } else {
        progress.hidden=false;
        while(completed<picker.files.length) {
          progress.value=0;
          status.textContent='파일 전송 중 '+(completed+1)+' / '+picker.files.length;
          await upload(picker.files[completed],fields,progress);
          completed++;
        }
        status.textContent=completed+'개 파일을 저장했습니다. 고맙습니다!';
        form.querySelector('.selection').textContent='';
        completed=0;
      }
      form.reset();
    } catch(error) {
      status.textContent=(completed?completed+'개 저장 완료. ':'')+'접수를 마치지 못했습니다. 파일과 입력 내용을 확인하고 다시 시도해 주세요.';
    } finally {
      controls.forEach(el=>el.disabled=false);
      if(progress) progress.hidden=true;
    }
  };
}
