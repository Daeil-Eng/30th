const $ = selector => document.querySelector(selector);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const menu = $('.menu');
menu.onclick = () => menu.setAttribute('aria-expanded', $('#nav').classList.toggle('open'));
$('#nav').onclick = () => menu.click();

const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const motion = $('.motion');
let playing = !reduced;
let frame;
let visible = false;
const stars = Array.from({length:190}, () => ({
  x:Math.random(), y:Math.random(), size:Math.random()*1.5+.3, phase:Math.random()*6
}));
function resize() {
  canvas.width = canvas.clientWidth;
  canvas.height = canvas.clientHeight;
}
resize();
addEventListener('resize', resize);
function render(ms) {
  const t = ms / 1000;
  const {width:w,height:h} = canvas;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle = '#ffdf98';
  for (const s of stars) {
    ctx.globalAlpha = .4+.36*Math.sin(t*1.5+s.phase);
    ctx.beginPath();
    ctx.arc(s.x*w+8*Math.sin(t+s.phase),((s.y+1-t*.011%1)%1)*h,s.size,0,Math.PI*2);
    ctx.fill();
  }
  for (let j=0;j<3;j++) {
    const age = (t+j*2.7)%8;
    if (age>2.8) continue;
    const x = w*[.155,.89,.08][j], y = h*[.27,.42,.6][j];
    for (let k=0;k<88;k++) {
      const angle = k*2.4;
      const radius = Math.min(w*.18,h*.2)*(.65+.35*Math.sin(k*13))*(1-Math.exp(-age*1.3));
      ctx.globalAlpha = (1-age/2.8)*(.7+.3*Math.cos(k+t*14));
      ctx.fillRect(x+Math.cos(angle)*radius,y+Math.sin(angle)*radius+age*age*12,2,2);
    }
  }
  frame = requestAnimationFrame(render);
}
function animate() {
  cancelAnimationFrame(frame);
  if (visible && playing) frame = requestAnimationFrame(render);
  $('.hero').classList.toggle('paused',!playing);
  $('.brand').classList.toggle('paused',!playing);
  motion.textContent = playing ? 'Ⅱ' : '▶';
  motion.setAttribute('aria-label',playing?'애니메이션 정지':'애니메이션 재생');
}
motion.onclick = () => { playing = !playing; animate(); };
new IntersectionObserver(([entry]) => {visible=entry.isIntersecting;animate()}).observe($('.hero'));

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
