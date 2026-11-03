// Edit personal content and asset paths here. Paths are relative to index.html.
const profile = {
  name: 'Austin Leach',
  biography: '',
  resume: 'assets/Resume_Austin_Leach_260902.pdf', // e.g. 'assets/Resume_Austin_Leach_260902.pdf'
  portrait: 'assets/austin-outdoors.jpg', // e.g. 'assets/austin-fog.jpg'
  youtube: '',
  letterboxd: '',
  familyPhotos: [], // { src: 'assets/family.jpg', alt: 'Describe the photograph', caption: '' }
  videos: [], // { title: 'Video title', url: 'https://www.youtube.com/watch?v=...' }
  github: 'https://github.com/Austin-Leach',
  linkedin: 'https://www.linkedin.com/in/adaleach/'
};
const sections = {
  1: ['home', 'Home'], 2: ['about', 'About me'], 3: ['resume', 'Résumé'],
  6: ['family', 'Family photos'], 7: ['videos', 'Videos'], 8: ['interests', 'Interests'],
  9: ['manga', 'Manga'], 14: ['letterboxd', 'Letterboxd'], 15: ['github', 'GitHub'],
  16: ['linkedin', 'LinkedIn'], 20: ['help', 'Controls / help']
};
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link = (url, label) => `<a class="action" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${label} <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span></a>`;
const placeholder = (title, copy) => `<div class="placeholder"><span class="eyebrow">AWAITING CONTENT</span><h3>${title}</h3><p>${copy}</p></div>`;
function page(number) {
  switch (number) {
    case 1: return `<div class="home-grid"><div><p class="eyebrow">WELCOME TO MY CORNER OF THE INTERNET</p><h1>Austin<br>Leach<span class="cursor">_</span></h1><p class="lead">The person behind the display.</p><p>A place for my résumé, the things I’m into, and the people and moments that matter.</p><a class="action" href="#resume">EXPLORE MY RÉSUMÉ <span>→</span></a></div>${profile.portrait ? `<figure class="portrait"><img src="${escapeHtml(profile.portrait)}" alt="Austin Leach outdoors with mountains and clouds behind him"><figcaption>AUSTIN / IN THE FIELD</figcaption></figure>` : '<div class="portrait-placeholder"><span class="crosshair" aria-hidden="true">+</span><span>PORTRAIT<br>COMING INTO VIEW</span><small>OUTDOORS / IN THE FOG</small></div>'}</div><div class="home-index"><a href="#about">02 / ABOUT ME</a><a href="#interests">08 / INTERESTS</a><a href="#family">06 / FAMILY</a></div>`;
    case 2: return `<h1>About me.</h1>${profile.biography ? `<p class="lead">${escapeHtml(profile.biography)}</p>` : placeholder('The story is still to come.', 'A personal biography will appear here when Austin adds it.')}<p>For now, explore my résumé, interests, and profiles using the perimeter buttons.</p>`;
    case 3: return `<h1>Résumé.</h1>${profile.resume ? `<p>Experience, education, and accomplishments.</p><div class="actions">${link(profile.resume, 'VIEW PDF')}<a class="action" href="${escapeHtml(profile.resume)}" download>DOWNLOAD PDF ↓</a></div><object class="resume-viewer" data="${escapeHtml(profile.resume)}" type="application/pdf" aria-label="Austin Leach résumé PDF"><p>Your browser can open the PDF using the View PDF link above.</p></object>` : placeholder('Résumé PDF pending.', 'Austin’s résumé will be available to view and download here once the PDF is provided.')}`;
    case 6: return `<h1>Family.</h1><p class="lead">People who make it home.</p>${profile.familyPhotos.length ? `<div class="gallery">${profile.familyPhotos.map(p => `<figure><img src="${escapeHtml(p.src)}" alt="${escapeHtml(p.alt)}" loading="lazy"><figcaption>${escapeHtml(p.caption || '')}</figcaption></figure>`).join('')}</div>` : placeholder('Room for the memories.', 'Family photographs have not been added yet.')}`;
    case 7: return `<h1>Videos.</h1>${profile.youtube ? link(profile.youtube, 'VISIT MY YOUTUBE') : placeholder('The channel is on standby.', 'A YouTube profile and selected videos will be added here when available.')}${profile.videos.map(v => `<p>${link(v.url, escapeHtml(v.title))}</p>`).join('')}`;
    case 8: return `<h1>Off the clock.</h1><p class="lead">A few things that catch my attention.</p><div class="interest-list"><a href="#manga"><span>01 / MANGA</span><h3>Dandadan <b>↗</b></h3><p>Currently on my radar.</p></a><div><span>02 / PHOTOGRAPHY</span><h3>A different perspective.</h3><p>A photo collection is planned. Images coming soon.</p></div><a href="#letterboxd"><span>03 / FILM</span><h3>Letterboxd <b>↗</b></h3><p>Profile link coming soon.</p></a></div>`;
    case 9: return `<p class="eyebrow">CURRENT INTEREST / MANGA</p><h1 class="manga-title">DANDA<br>DAN<span>↗</span></h1><p class="lead">Currently on my radar.</p><p>Dandadan is something I’m interested in right now.</p><div class="note">Personal notes and favorite moments haven’t been added yet.</div>`;
    case 14: return `<h1>Letterboxd.</h1>${profile.letterboxd ? link(profile.letterboxd, 'OPEN MY LETTERBOXD') : placeholder('Profile link coming soon.', 'This is a placeholder. Austin’s Letterboxd profile has not been provided.')}`;
    case 15: return `<h1>On GitHub.</h1><p class="lead">Explore my repositories.</p><p class="handle">@Austin-Leach</p>${link(profile.github, 'OPEN MY GITHUB')}`;
    case 16: return `<h1>Let’s connect.</h1><p class="lead">Find me on LinkedIn.</p><p class="handle">/in/adaleach</p>${link(profile.linkedin, 'OPEN MY LINKEDIN')}`;
    case 20: return `<h1>You have control.</h1><dl class="help-list"><dt>SELECT</dt><dd>Click or tap a numbered perimeter button to load its section.</dd><dt>KEYBOARD</dt><dd>Tab moves between controls. Enter or Space selects a button. Arrow keys move around the perimeter. Escape returns home.</dd><dt>EXPLORE</dt><dd>The display scrolls when a section is longer than the screen. Focus it to scroll with your keyboard.</dd><dt>NAVIGATE</dt><dd>Use browser Back and Forward to revisit sections. Copy the URL to link directly to a section.</dd><dt>STANDBY</dt><dd>Dimmed buttons marked “—” are unassigned. Profile links open in a new tab.</dd></dl>`;
  }
}
for (const [side, numbers] of Object.entries({left:[1,2,3,4,5], bottom:[6,7,8,9,10], right:[15,14,13,12,11], top:[20,19,18,17,16]})) {
  document.querySelector(`.rail-${side}`).innerHTML = numbers.map(n => `<button type="button" class="pb" data-pb="${n}" ${sections[n] ? '' : 'disabled'} aria-label="PB ${n}: ${sections[n]?.[1] || 'Unassigned'}"><span class="keycap">${n}</span><span class="pb-label">${sections[n]?.[1] || '—'}</span></button>`).join('');
}
function render() {
  const slug = location.hash.slice(1) || 'home';
  const number = Number(Object.keys(sections).find(n => sections[n][0] === slug) || 1);
  const [id, label] = sections[number];
  if (slug !== id) history.replaceState(null, '', `#${id}`);
  document.querySelector('#content').innerHTML = page(number);
  document.querySelector('#screen').scrollTop = 0;
  document.querySelector('#content').scrollTop = 0;
  document.querySelector('#page-status').textContent = `PB ${String(number).padStart(2, '0')} / ${label.toUpperCase()}`;
  document.title = `${label} | Austin Leach`;
  document.querySelectorAll('.pb').forEach(b => { b.classList.toggle('active', Number(b.dataset.pb) === number); b.setAttribute('aria-pressed', String(Number(b.dataset.pb) === number)); });
}
document.querySelectorAll('.pb:not(:disabled)').forEach(button => {
  button.addEventListener('click', () => { location.hash = sections[button.dataset.pb][0]; });
  button.addEventListener('keydown', event => {
    if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const buttons = [...document.querySelectorAll('.pb:not(:disabled)')].sort((a,b) => a.dataset.pb-b.dataset.pb);
    const offset = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1;
    buttons[(buttons.indexOf(button) + offset + buttons.length) % buttons.length].focus();
  });
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') location.hash = 'home'; });
window.addEventListener('hashchange', render);
render();


document.querySelector('.skip').addEventListener('click', event => { event.preventDefault(); document.querySelector('#content').focus(); });

