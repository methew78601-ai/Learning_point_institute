function showSection(id){
  document.querySelectorAll('.category-content').forEach(sec => sec.classList.remove('active'));
  const target = document.getElementById(id);
  if (target) target.classList.add('active');
}

function toggleSidebar() {
  const s = document.getElementById("sidebar");
  const o = document.getElementById("sidebarOverlay");
  if(!s || !o) return;
  s.classList.toggle("active");
  o.classList.toggle("active");
}

function closeSidebar(){
  document.getElementById("sidebar").classList.remove("active");
  document.getElementById("sidebarOverlay").classList.remove("active");
}



document.addEventListener('click', function (e) {
  const btn = e.target.closest('.category-btn');
  if (!btn) return;
  document.querySelectorAll('.category-btn.active').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const id = btn.getAttribute('data-target');
  showSection(id);
});

window.addEventListener('DOMContentLoaded', function(){
  const activeBtn = document.querySelector('.category-btn.active');
  const firstBtn = document.querySelector('.category-btn');
  const id = activeBtn?.getAttribute('data-target') || firstBtn?.getAttribute('data-target');
  if (id) showSection(id);

  document.getElementById('sidebarOverlay')?.addEventListener('click', closeSidebar);
  document.getElementById('sidebarClose')?.addEventListener('click', closeSidebar);
  document.querySelectorAll('#sidebar a').forEach(a => a.addEventListener('click', closeSidebar));
  document.addEventListener('keydown', (e)=>{ if(e.key === 'Escape') closeSidebar(); });

  const currentPath = window.location.pathname.replace(/\/+$/, '') || '/home';
  document.querySelectorAll('nav .nav-link').forEach(link=>{
    const href = (link.getAttribute('href') || '').replace(/\/+$/, '');
    if (href === currentPath) { link.classList.add('active'); }
  });

  const navEl = document.querySelector('nav');
  if (navEl){
    let lastY = window.scrollY;
    function onScroll(){
      const y = window.scrollY;
      if (y > 8) { navEl.classList.add('nav-sticky'); } else { navEl.classList.remove('nav-sticky'); }
      if (y > lastY && y > 120) { navEl.classList.add('nav-hidden'); } else { navEl.classList.remove('nav-hidden'); }
      lastY = y;
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  const io = new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        entry.target.classList.add('in-view');
      }
    });
  },{ threshold: 0.2 });
  document.querySelectorAll('.testimonial-card, footer, .reveal').forEach(el=> io.observe(el));
});

// Contact page helpers
window.addEventListener('DOMContentLoaded', function(){
  const msg = document.getElementById('messageBox');
  const counter = document.getElementById('charCount');
  if(msg && counter){
    const max = 500;
    function update(){ counter.textContent = `${Math.min(msg.value.length,max)}/${max} characters`; }
    msg.addEventListener('input', update);
    update();
  }
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(item=>{
    const btn = item.querySelector('.faq-question');
    const icon = btn?.querySelector('i');
    btn?.addEventListener('click', ()=>{
      const open = item.classList.toggle('open');
      if(icon){ icon.className = `fa ${open? 'fa-minus':'fa-plus'}`; }
    });
  });
});
// slider (safe init only if elements exist)
function initSlider(){
  const sliderEl = document.querySelector('.slider');
  const slides = document.querySelectorAll('.slide');
  const dotsContainer = document.querySelector('.dots');
  if(!sliderEl || slides.length===0 || !dotsContainer) return;
  let index = 0;
  slides.forEach((_, i) => {
    const dot = document.createElement('span');
    dot.onclick = () => showSlide(i);
    dotsContainer.appendChild(dot);
  });
  const dots = document.querySelectorAll('.dots span');
  function showSlide(i){
    index = (i + slides.length) % slides.length;
    sliderEl.style.transform = `translateX(${-index * 100}%)`;
    dots.forEach(d => d.classList.remove('active'));
    dots[index]?.classList.add('active');
  }
  function changeSlide(step){ showSlide(index + step); }
  setInterval(()=> changeSlide(1), 5000);
  showSlide(index);
}

function initCourseFilters(){
  const grid = document.querySelector('.popular-grid');
  const chips = document.querySelectorAll('.chip');
  const input = document.querySelector('.search-input');
  const select = document.querySelector('.sort-select');
  const countEl = document.querySelector('.result-count');
  const noResEl = document.querySelector('.no-results');
  if(!grid || chips.length===0) return;
  let currentFilter = 'all';
  const cards = Array.from(grid.querySelectorAll('.popular-card'));

  function applyFilters(){
    const q = (input?.value || '').toLowerCase().trim();
    let visible = 0;
    cards.forEach(card=>{
      const cat = card.getAttribute('data-category');
      const title = card.querySelector('.popular-title')?.textContent.toLowerCase() || '';
      const catLabel = card.querySelector('.popular-category')?.textContent.toLowerCase() || '';
      const tags = Array.from(card.querySelectorAll('.popular-tags span')).map(s=> s.textContent.toLowerCase()).join(' ');
      const matchCat = currentFilter==='all' || cat===currentFilter;
      const matchText = !q || title.includes(q) || catLabel.includes(q);
      const show = matchCat && matchText;
      if(show){
        if(card.style.display==='none'){ card.style.display=''; card.classList.add('hide-soft'); requestAnimationFrame(()=> card.classList.remove('hide-soft')); }
        visible++;
      } else {
        if(card.style.display!=='none'){ card.classList.add('hide-soft'); setTimeout(()=>{ card.style.display='none'; }, 200); }
      }
    });
    if(countEl){ countEl.textContent = `Showing ${visible} of ${cards.length} courses`; }
    if(noResEl){ noResEl.style.display = (visible===0 && cards.length>0) ? '' : 'none'; }
    }

  function applySort(){
    const mode = select?.value || 'popular';
    const sorted = cards.slice();
    sorted.sort((a,b)=>{
      if(mode==='rating'){
        const ra = parseFloat(a.querySelector('.popular-rating span')?.textContent || '0');
        const rb = parseFloat(b.querySelector('.popular-rating span')?.textContent || '0');
        return rb - ra;
      }
      if(mode==='price_low' || mode==='price_high'){
        const pa = parseFloat((a.querySelector('.popular-price')?.textContent || '0').replace(/[^\d.]/g,''))||0;
        const pb = parseFloat((b.querySelector('.popular-price')?.textContent || '0').replace(/[^\d.]/g,''))||0;
        return mode==='price_low' ? pa - pb : pb - pa;
      }
      const sa = parseInt((a.querySelector('.popular-stats')?.textContent || '').replace(/[^\d]/g,''))||0;
      const sb = parseInt((b.querySelector('.popular-stats')?.textContent || '').replace(/[^\d]/g,''))||0;
      return sb - sa;
    });
    sorted.forEach(el=> grid.appendChild(el));
  }

  chips.forEach(chip=>{
    chip.addEventListener('click', ()=>{
      chips.forEach(c=> c.classList.remove('active'));
      chip.classList.add('active');
      currentFilter = chip.getAttribute('data-filter');
      applyFilters();
    });
  });
  input?.addEventListener('input', applyFilters);
  input?.addEventListener('keydown', (e)=>{ if(e.key==='Escape'){ input.value=''; applyFilters(); } });
  select?.addEventListener('change', ()=>{ applySort(); applyFilters(); });
  applySort();
  applyFilters();
}

window.addEventListener('DOMContentLoaded', ()=>{ initCourseFilters(); initSlider(); });

// login section studnet or adm
// Tabs
const studentTab = document.getElementById("studentTab");
const adminTab = document.getElementById("adminTab");

// Elements to update
const icon = document.querySelector(".form-icon i");
const title = document.querySelector(".form-area h2");
const subtitle = document.querySelector(".form-area .subtitle");
const emailInput = document.querySelector(".form-area input[type='email']");

// ========= LOGIN TABS (safe) ==========
