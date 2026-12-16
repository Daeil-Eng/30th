const $ = selector => document.querySelector(selector);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const menu = $('.menu');
menu.onclick = () => menu.setAttribute('aria-expanded', $('#nav').classList.toggle('open'));
$('#nav').onclick = () => menu.click();

const legacy = $('.legacy');
const current = $('.current');
const draft = $('.draft');
const guides = $('.guides');
const nib = $('.nib');
const wordmark = $('.wordmark');
const canvas = $('.particles');
const ctx = canvas.getContext('2d');
ctx.setTransform(1.5,0,0,1.5,300,246);

function smooth(value) {
  const t = Math.min(1,Math.max(0,value));
  return t*t*(3-2*t);
}

// Sample the actual crest so every speck lands on a stroke or a colored arch.
function sampleCrest() {
  const mask = document.createElement('canvas');
  mask.width = 200;
  mask.height = 164;
  const brush = mask.getContext('2d');
  brush.lineJoin = 'round';
  const particles = [];
  for (const path of legacy.children) {
    const style = getComputedStyle(path);
    const solid = style.fill !== 'none';
    const color = solid ? style.fill : style.stroke;
    brush.clearRect(0,0,200,164);
    brush.lineWidth = parseFloat(style.strokeWidth);
    brush[solid?'fill':'stroke'](new Path2D(path.getAttribute('d')));
    const pixels = brush.getImageData(0,0,200,164).data;
    for(let y=0;y<164;y+=1.6) {
      for(let x=0;x<200;x+=1.6) {
        if(pixels[(Math.floor(y)*200+Math.floor(x))*4+3]<95) continue;
        const angle = Math.atan2(y-82,x-100);
        particles.push({
          x:x+.5, y:y+.5, color,
          angle:angle+(Math.random()-.5)*1.6,
          radius:55+Math.random()*130,
          lag:Math.random(), size:.55+Math.random()*1.1
        });
      }
    }
  }
  return particles;
}
const particles = reduced ? [] : sampleCrest();
function drawParticles(ms) {
  ctx.clearRect(-200,-164,600,492);
  const scatter = ms>2700;
  const solid = smooth((ms-1750)/350)*(1-smooth((ms-2750)/210));
  legacy.style.opacity = solid;
  if(solid===1 || ms>4800) return;
  ctx.globalCompositeOperation = 'lighter';
  let color;
  for(const p of particles) {
    const travel = scatter
      ? smooth((ms-2790-p.lag*390-p.x*1.5)/1300)
      : 1-smooth((ms-p.lag*520)/1420);
    const alpha = (1-solid)*(1-smooth((travel-.48)/.52));
    if(alpha<.01) continue;
    const angle = p.angle+travel*(scatter?1.15:-1.85);
    const radius = p.radius*travel;
    const x = p.x+Math.cos(angle)*radius;
    const y = p.y+Math.sin(angle)*radius*.76;
    const size = 1.65+(p.size-1.65)*Math.sqrt(travel);
    if(color!==p.color) ctx.fillStyle = color = p.color;
    ctx.globalAlpha = alpha;
    ctx.fillRect(x-size/2,y-size/2,size,size);
    if(p.size>1.45 && travel>.02) {
      ctx.globalAlpha = alpha*.13;
      ctx.fillRect(x-2.5,y-2.5,5,5);
    }
  }
}

const pieces = [
  {shape:$('.blue'),trace:4210,place:5670,x:0,y:23,rotation:0},
  {shape:$('.orange'),trace:4690,place:6440,x:-31,y:-22,rotation:-22},
  {shape:$('.pink'),trace:5330,place:7210,x:24,y:-18,rotation:32}
];
for(const piece of pieces) {
  const outline = piece.shape.cloneNode();
  outline.removeAttribute('class');
  outline.setAttribute('fill','none');
  outline.setAttribute('pathLength','1');
  outline.setAttribute('stroke-width','1.1');
  draft.insertBefore(outline,nib);
  piece.outline = outline;
  piece.length = outline.getTotalLength();
}
function buildSymbol(ms) {
  current.style.opacity = 1;
  draft.style.opacity = smooth((ms-3630)/280)*(1-smooth((ms-7600)/650));
  guides.style.strokeDashoffset = 1-smooth((ms-3630)/1250);
  guides.style.opacity = .48;
  nib.style.opacity = 0;
  for(const [index,piece] of pieces.entries()) {
    const {shape,outline,length,trace,place,x,y,rotation} = piece;
    const progress = smooth((ms-trace)/[480,640,340][index]);
    outline.style.strokeDashoffset = 1-progress;
    if(progress>0 && progress<1) {
      const point = outline.getPointAtLength(length*progress);
      nib.setAttribute('cx',point.x);
      nib.setAttribute('cy',point.y);
      nib.style.opacity = 1;
    }
    const form = smooth((ms-place)/460);
    const move = smooth((ms-place-260)/520);
    const offset = 1-move;
    const scale = .12+.88*form+.05*Math.sin(move*Math.PI);
    const height = index===0 ? .55+.45*form : scale;
    shape.style.opacity = form;
    shape.style.transform = `translate(${x*offset}px,${y*offset}px) rotate(${rotation*offset}deg) scale(${scale},${height})`;
    outline.style.opacity = 1-move;
  }
  const letters = smooth((ms-7890)/670);
  wordmark.style.opacity = letters;
  wordmark.style.clipPath = 'inset(0 '+(100-letters*100)+'% 0 0)';
}
let animationFrame;
function playLogo() {
  cancelAnimationFrame(animationFrame);
  if(!particles.length) particles.push(...sampleCrest());
  const start = performance.now();
  function step(now) {
    const ms = now-start;
    drawParticles(ms);
    buildSymbol(ms);
    if(ms<8600) animationFrame = requestAnimationFrame(step);
  }
  step(start);
}
$('.motion').onclick = playLogo;
if(reduced) buildSymbol(8600);
else playLogo();


function setupVolume(video) {
  const button = $('#mute');
  const slider = $('#volume');
  const value = $('.volume output');
  let previous = 1;
  function refresh() {
    const silent = video.muted || video.volume === 0;
    if (video.volume > 0) previous = video.volume;
    slider.value = silent ? 0 : Math.round(video.volume * 100);
    value.textContent = slider.value + '%';
    button.classList.toggle('silent',silent);
    button.setAttribute('aria-label',silent ? '음소거 해제' : '음소거');
  }
  button.onclick = () => {
    if (!video.volume) {
      video.volume = previous;
      video.muted = false;
    } else video.muted = !video.muted;
  };
  slider.oninput = () => {
    video.volume = Number(slider.value) / 100;
    video.muted = video.volume === 0;
    refresh();
  };
  video.addEventListener('volumechange',refresh);
  refresh();
  $('.volume').hidden = false;
}

async function album() {
  const config = await fetch('slideshow.json').then(r=>r.json()).catch(()=>({}));
  if (config.video) {
    const video = $('video');
    video.src = config.video;
    video.hidden = false;
    setupVolume(video);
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
const gmail = $('#gmail');
function normalizeGmail() {
  const id = gmail.value.trim().replace(/@gmail\.com$/i,'');
  if (gmail.value !== id) gmail.value = id;
  const valid = /^[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+[a-z0-9._-]+)?$/i.test(id) && id.length <= 140;
  gmail.setCustomValidity(id && !valid ? 'gmail 아이디를 확인해 주세요.' : '');
}
gmail.addEventListener('input',normalizeGmail);
gmail.addEventListener('change',normalizeGmail);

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
    if (!picker) {
      normalizeGmail();
      if (!gmail.reportValidity()) return;
    }
    const fields = Object.fromEntries(Array.from(new FormData(form),([key,value])=>[key,value.trim()]));
    if (!fields.name) {
      status.textContent='이름을 입력해 주세요.';
      return;
    }
    if (!api) {status.textContent=message;return}
    const controls = Array.from(form.elements).filter(el=>el.matches('input,button'));
    controls.forEach(el=>el.disabled=true);
    status.textContent='저장 중입니다…';
    try {
      if (!picker) {
        await post({action:'contact',...fields,gmail:fields.gmail+'@gmail.com'});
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

