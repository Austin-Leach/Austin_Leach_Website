// Edit these trusted local strings to update the page. Empty project titles show “to add”.
const profile = {
  statement: 'My background spans F-15 mission systems integration, space systems, program execution, and aerospace manufacturing.',
  about: 'I’m interested in a little bit of everything.',
  bio: [
    'I’m an aerospace engineer with a background in manufacturing, program planning, production operations, and systems integration.',
    'Throughout my career, I’ve been lucky to work with some really great teams. What I’m best at, and enjoy most, is bringing the right people together to figure out what actually works.',
    'Outside of work, I’m always trying out new hobbies. I make time for family and friends, and I love anime, death metal, and getting out on the water in a kayak. I’m still figuring things out as I go, and there’s still so much I want to see, learn, and experience.'
  ],
  careerStart: '2019-02',
  photo: 'assets/austin-portrait.jpg',
  resume: 'assets/Resume_Austin_Leach_260902.pdf',
  contacts: [['Email','ada.leach@gmail.com','mailto:ada.leach@gmail.com'],['LinkedIn','adaleach','https://www.linkedin.com/in/adaleach/'],['GitHub','Austin-Leach','https://github.com/Austin-Leach']],
  jobs: [
    ['Jan 2027 – Present','L3Harris','Senior Specialist, Systems Engineer','I help develop and evaluate image and video processing algorithms for space-based infrared sensors. I also help integrate the hardware and software and test whether the system meets its performance requirements.'],
    ['Jun 2024 – Jan 2027','Boeing','F-15 Mission Systems Integration Engineer','I design and test weapon integration for the Common Flexible Weapon Interface at Boeing Defense, Space & Security. I work with pilots and program teams to define capabilities. I also wrote onboarding guides and mentor incoming engineers.'],
    ['Jun 2021 – May 2024','Lockheed Martin','Program Planner / Production Operations Lead','I connected the master schedule to the program plan, supported monthly earned value reviews and recommended changes to staffing and sequencing. In August 2022, I moved into production operations for Next Generation Interceptor, leading work on booster structures, flight cables and electrical ground support equipment. I managed cost and schedule and maintained build authorization for more than 300 part numbers.'],
    ['Feb 2019 – Apr 2021','Heizer Aerospace','Project Engineer / Program Manager','I managed a $17 million C-130 contract and helped negotiate four more years of support. I also coordinated engineering reviews, quotes and purchase orders for eight to ten customers.']
  ],
  jobImages: {
    L3Harris: [
      ['satellite-tracking',937,431,'Satellites tracking flight paths above Earth','50% 0%'],
      ['coverage',1365,745,'Illustration of coverage over North America','40% 50%']
    ],
    Boeing: [
      ['f15-night',1600,1065,'F-15 on the flight line at night','50% 48%'],
      ['cockpit',1162,657,'F-15 cockpit at dusk','50% 12%']
    ],
    'Lockheed Martin': [
      ['NGI_5',655,632,'Illustration of an interceptor launching beneath the northern lights','50% 16%'],
      ['interceptors',1057,587,'Two interceptors flying above Earth','40% 67%']
    ],
    'Heizer Aerospace': [
      ['machining',1008,661,'Machining an aerospace component','59% 46%'],
      ['shop-floor',1012,661,'Heizer Aerospace shop floor','40% 50%']
    ]
  },
  education: [
    ['May 2025','M.S. in Space Systems','Florida Institute of Technology'],
    ['Dec 2018','B.S. in Aerospace Engineering','Embry-Riddle Aeronautical University','Study abroad in Dubai, United Arab Emirates · Winter 2017']
  ],
  projects: [
    ['Airfoil','C-130 program','I managed the manufacturing contract and worked with our leadership team on the follow-on award. The extension covered four more years of support.'],
    ['Systems engineering V','F-15 integration','I work with pilots and engineers to define mission system capabilities, then test how the integrated systems perform.'],
    ['Commit graph','Personal website','I’m building this site as a place to share my work and try ideas. I drew the Pacific globe, aircraft and satellite links on a canvas using Natural Earth coastline data.'],
    ['Step response','',''],
    ['Feedback loop','',''],
    ['Chip','',''],
    ['Stacked plates','Next Generation Interceptor','I coordinated manufacturing readiness ahead of design reviews and briefed the Missile Defense Agency on our progress toward manufacturing readiness level 6.']
  ],
  skills: [
    ['Engineering','Systems integration','Requirements','MBSE','MATLAB / Simulink','DOORS'],
    ['Operations','Program planning','Production','Earned value','Agile','MS Project'],
    ['Familiar tools','Python','JavaScript','C++','CATIA V5','STK','FreeFlyer']
  ],
  interests: ['Aerospace and defense technology','Travel','Adventures with friends','Family','Self-improvement','Anime']
}

function aboutHTML(){
  const degrees = profile.education.map(([date,degree,school,note]) =>
    `<div><span class="date">${date}</span><div><strong>${degree}</strong><span class="school">${school}</span>${note ? `<span class="study">${note}</span>` : ''}</div></div>`
  ).join('')
  return `<div class="bio"><div class="intro-text"><h3>${profile.about}</h3>${profile.bio.map(p=>`<p>${p}</p>`).join('')}</div>
<section id="education" class="degrees" aria-label="Education">${degrees}</section></div>
<figure><img loading="lazy" src="${profile.photo}" alt="Portrait of Austin Leach"></figure>`
}

function jobImage([name,width,height,alt,position],slot){
  return `<img class="${slot} ${name}" src="assets/experience/${name}.webp" width="${width}" height="${height}" loading="lazy" alt="${alt}" style="object-position:${position}">`
}

function experienceHTML(today = new Date()){
  const [year, month] = profile.careerStart.split('-').map(Number)
  const years = today.getFullYear() - year - (today.getMonth() + 1 < month ? 1 : 0)
  const jobs = profile.jobs.map(([date,company,title,body])=>{
    const heading = `<span class="date">${date}</span><strong>${company}</strong>${title ? '<span>'+title+'</span>' : ''}`
    if(!body)return `<div class="job">${heading}</div>`
    const photos = profile.jobImages[company]
    const description = photos
      ? `<div class="job-story">${jobImage(photos[0],'lead')}<p>${body}</p>${jobImage(photos[1],'detail')}</div>`
      : `<p>${body}</p>`
    return `<details><summary>${heading}</summary>${description}</details>`
  })
  return `<p class="tenure">${years} years in the aerospace industry</p>` + jobs.join('\n')
}
