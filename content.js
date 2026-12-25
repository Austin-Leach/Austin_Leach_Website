// Edit these trusted local strings to update the page.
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
    ['Jan 2027 – Present','L3Harris','Senior Specialist, Systems Engineer','I recently accepted a position as a Systems Engineer at L3Harris in Fort Wayne, Indiana, where I’ll support the development of space-based remote sensing systems for missile warning and missile defense missions.'],
    ['Jun 2024 – Jan 2027','Boeing','F-15 Mission Systems Integration Engineer',[
      'At Boeing, I worked to develop and integrate new capabilities into the F-15’s mission computer, from initial capability definition through software development, integration, testing, and eventual fielding. My primary focus was weapons integration, specifically how the F-15’s mission computer interfaced with and supported various weapon systems. I also contributed to the redesign of the HSI/ADI display.',
      'I had the opportunity to work directly with F-15 test pilots, United States Air Force personnel, and senior leadership to understand customer needs and translate them into software requirements. I then worked alongside the software engineers on my team to implement those requirements.',
      'Once the software was integrated, I worked with our test engineers during internal lab testing to walk through how each capability should function, monitor regression testing, investigate discrepancies, work through problem reports, and communicate issues back to our software engineers.',
      'I also served as the onboarding lead for the F-15 Mission Systems team, developing onboarding materials and defining the training process for new engineers. I helped them become familiar with the aircraft’s functionality, understand their roles within the program, and build connections with the broader engineering team.'
    ]],
    ['Jun 2021 – May 2024','Lockheed Martin','Integrated Program Planner / Production Operations Lead',[
      { heading: 'Integrated Program Planner' },
      "At Lockheed Martin, I started as an Integrated Program Planner supporting the Software Integrated Product Team on the Next Generation Interceptor (NGI) program. I was fortunate enough to join near the beginning of an entirely new program and had a hand in developing the software team’s portion of the Integrated Master Schedule.",
      'As a planner, I appreciated getting to see the program as a whole. I worked closely with control account managers, senior engineers, and program leadership to break down the work into control accounts and work packages, understand how that work was funded and scheduled, and track the interdependencies between teams. I regularly presented schedule updates to senior management and gained firsthand experience with the financial and business side of running a program of that size.',
      { heading: 'Production Operations Lead' },
      'I then became a Production Operations Lead for the NGI program at Lockheed Martin’s in-house manufacturing facilities. I was responsible for cost, schedule, and technical execution across three areas: mechanical booster structures, flight cables, and electrical ground support equipment. I served as the link between the NGI program and our manufacturing facilities, advocating for both sides and balancing program expectations with the realities of manufacturing. I led a cross-functional team that included a control account manager, design, manufacturing, and quality engineers, as well as program and manufacturing schedulers.',
      'I worked to ensure funding was in place and engineering was released in time for our manufacturing teams to procure materials, machine and process parts, and complete assembly of ground test units and flight-ready units in time to meet key program milestones.'
    ]],
    ['Feb 2019 – Apr 2021','Heizer Aerospace','Project Engineer / Program Manager',[
      'Heizer Aerospace was my first job out of college. I started as a project engineer and eventually worked my way up to program manager, managing accounts for eight to ten customers at a time. I worked with leadership to pursue new business and followed parts through every stage of manufacturing, from receiving the initial purchase order and ordering material to engineering release, machining, outside processing, quality inspection, and final delivery.',
      'Working for a smaller aerospace company meant I got to wear a lot of different hats. Most days, I was on the shop floor figuring out how we were going to get parts out the door. Sometimes, getting parts out the door meant literally taking them there myself, whether that was to an outside processor or the post office.',
      'It was a great introduction to the aerospace industry, and my favorite part of the job was being on the shop floor with the people I worked with.'
    ]]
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
  skills: [
    ['Engineering','Systems integration','Requirements development','Weapons integration','Software development'],
    ['Operations','Program planning','Production operations','Earned value management','Technical coordination','Agile Methodology'],
    ['Tools','MATLAB / Simulink','DOORS','MS Project','Jira','Python','C++']
  ]
}

function aboutHTML(){
  const degrees = profile.education.map(([date,degree,school,note]) =>
    `<div><span class="date">${date}</span><div><strong>${degree}</strong><span class="school">${school}</span>${note ? `<span class="study">${note}</span>` : ''}</div></div>`
  ).join('')
  return `<div class="bio"><div class="intro-text"><h3>${profile.about}</h3>${profile.bio.map(p=>`<p>${p}</p>`).join('')}</div>
<section id="education" class="degrees" aria-label="Education">${degrees}</section></div>
<figure><img width="1122" height="1402" loading="lazy" src="${profile.photo}" alt="Portrait of Austin Leach"></figure>`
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
    const copy = Array.isArray(body)
      ? `<div class="job-copy">${body.map(item=>item.heading ? `<h3>${item.heading}</h3>` : `<p>${item}</p>`).join('')}</div>`
      : `<p>${body}</p>`
    const description = photos
      ? `<div class="job-story story-${photos[0][0]}">${jobImage(photos[0],'lead')}${copy}${jobImage(photos[1],'detail')}</div>`
      : copy
    return `<details><summary>${heading}<span class="toggle" aria-hidden="true"></span></summary>${description}</details>`
  })
  return `<p class="tenure">${years} years in the aerospace industry</p>` + jobs.join('\n')
}

function newTabLink(label,url,style=''){
  return `<a${style ? ` class="${style}"` : ''} href="${url}" target="_blank" rel="noopener">${label}<span class="sr-only"> (opens in a new tab)</span><span aria-hidden="true">↗</span></a>`
}

function resumeHTML(){
  return newTabLink('View résumé',profile.resume,'solid') + `<a href="${profile.resume}" download>Download PDF <span aria-hidden="true">↓</span></a>`
}

function pageSections(){
  const buttons = profile.contacts.map(([label,text,url])=>url.startsWith('mailto:')
    ? `<a href="${url}" aria-label="${label} Austin Leach at ${text}">${label}<span aria-hidden="true">↗</span></a>`
    : newTabLink(label,url)).join('')
  return [
    ['about','About',aboutHTML()],
    ['experience','Experience',experienceHTML()],
    ['skills','Skills',profile.skills.map(([group,...skills])=>`<div class="bus"><h3>${group}</h3><ul>${skills.map(skill=>`<li>${skill}</li>`).join('')}</ul></div>`).join('')],
    ['contact','Contact',`<div class="actions">${buttons}</div>`]
  ]
}

function sectionHTML([id,title,html]){
  const heading = id === 'contact' ? '' : `<h2>${title}</h2>`
  return `<section id="${id}" class="block" aria-label="${title}" tabindex="-1">${heading}<div class="body">${html}</div></section>`
}
