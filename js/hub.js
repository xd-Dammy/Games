const q=document.getElementById('q'),chips=[...document.querySelectorAll('.chips button')],cards=[...document.querySelectorAll('.cabinet')];let f='All';
let off=[];
function filter(){const t=q.value.trim().toLowerCase();let n=0;cards.forEach(c=>{const ok=!off.includes(c.dataset.game)&&(f==='All'||c.dataset.cat.split('|').includes(f))&&c.querySelector('.marquee-name').textContent.toLowerCase().includes(t);c.hidden=!ok;n+=ok});document.getElementById('none').hidden=n>0}
q.addEventListener('input',filter);chips.forEach(b=>b.addEventListener('click',()=>{f=b.dataset.f;chips.forEach(x=>x.setAttribute('aria-pressed',x===b));filter()}));

// Real Lagos Rush ranking; stays empty when the server has none
fetch('api/leaderboard').then(r=>r.ok?r.json():null).then(j=>(j&&j.top||[]).slice(0,5).forEach(p=>{const li=document.createElement('li');li.textContent=`${p.name}: ${p.score.toLocaleString()} (Lagos Rush)`;document.getElementById('top').append(li)})).catch(()=>{});

// Show the signed-in player in the menu
try{const me=JSON.parse(localStorage.getItem('lagosrush-acct')),a=document.querySelector('nav a[href="account.html"]');if(me&&a)a.textContent=me.name}catch(e){}

// Games an admin has hidden
fetch('api/admin?public=1').then(r=>r.ok?r.json():null).then(j=>{if(j){off=j.off;filter()}}).catch(()=>{});
