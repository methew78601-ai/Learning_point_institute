/* Global init */
document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("lp-grid");
  const courses = window.LP_COURSES || [];
  if (grid){
    grid.innerHTML = courses.map(c => `
      <article class="lp-card" data-slug="${c.slug}" data-category="${(c.category || '').toLowerCase()}">
        <div class="icon" aria-hidden="true">${c.emoji}</div>
        <h3>${c.name}</h3>
        <p>${c.category}</p>
        <div class="actions">
          <a class="btn primary" href="/learning-point/course/${c.slug}">Learn More</a>
        </div>
      </article>
    `).join("");
  }

  /* GSAP hero intro */
  if (window.gsap){
    gsap.set(".lp-hero .lp-brand", { opacity:0, y:20, filter:"blur(4px)" });
    gsap.set(".lp-hero .lp-tagline", { opacity:0, y:10 });
    gsap.set(".lp-hero .lp-cta", { opacity:0, y:10 });
    gsap.timeline({ defaults:{ ease:"power3.out", duration:.8 } })
      .to(".lp-hero .lp-brand", { opacity:1, y:0, filter:"blur(0px)" })
      .to(".lp-hero .lp-tagline", { opacity:1, y:0 }, "-=0.4")
      .to(".lp-hero .lp-cta", { opacity:1, y:0 }, "-=0.5");
  }

  /* Train animation: scroll-synced + subtle loop */
  const train = document.querySelector(".rail-train");
  const wrapper = document.querySelector(".rail-wrapper");
  if (train && wrapper && window.gsap){
    const width = wrapper.clientWidth - train.clientWidth;
    gsap.timeline({ repeat:-1, yoyo:true })
      .to(train, { x: width, duration: 12, ease: "sine.inOut" })
      .to(train, { x: 0, duration: 12, ease: "sine.inOut" });
    gsap.to(train, { y: "+=3", yoyo: true, repeat: -1, duration: 1.8, ease: "sine.inOut" });
    if (ScrollTrigger){
      ScrollTrigger.create({
        trigger: ".lp-rail",
        start: "top bottom",
        end: "bottom top",
        onUpdate: self => {
          const factor = 0.8 + self.progress * 0.6;
          gsap.globalTimeline.timeScale(factor);
        }
      });
    }
  }

  /* Intersection-based reveal for cards */
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting){
        e.target.style.transform = "translateY(0)";
        e.target.style.opacity = "1";
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.15 });
  document.querySelectorAll(".lp-card").forEach((el, i) => {
    el.style.opacity = "0";
    el.style.transform = "translateY(12px)";
    el.style.transition = "transform .4s ease, opacity .4s ease";
    setTimeout(() => io.observe(el), 80 * i);
  });

  /* Filters */
  const pills = Array.from(document.querySelectorAll(".lp-pill"));
  if (pills.length){
    let current = "all";
    function applyFilter(){
      const cards = Array.from(document.querySelectorAll(".lp-card"));
      cards.forEach(card=>{
        const cat = card.getAttribute("data-category") || "";
        const show = current === "all" ||
          (current === "programming" && cat === "programming") ||
          (current === "fundamentals" && cat === "fundamentals") ||
          (current === "accounting" && cat === "accounting") ||
          (current === "design" && cat.includes("design"));
        card.style.display = show ? "" : "none";
      });
    }
    pills.forEach(p=>{
      p.addEventListener("click", ()=>{
        pills.forEach(x=> x.classList.remove("active"));
        p.classList.add("active");
        current = p.getAttribute("data-filter") || "all";
        applyFilter();
      });
    });
    applyFilter();
  }
});
