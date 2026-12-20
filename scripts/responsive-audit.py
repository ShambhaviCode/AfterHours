import asyncio, json, sys
from playwright.async_api import async_playwright
B='http://localhost:4173'
W=[320,360,375,390,414,480,600,700,768,820,1024,1280,1366,1440,1920]
H={320:568,360:740,375:667,390:844,414:896,480:800,600:900,700:900,768:1024,820:1180,1024:768,1280:800,1366:768,1440:900,1920:1080}
EXTRA=[(568,320),(844,390),(1024,600)]  # landscape / short
conv={"c1abc123":{"meta":{"id":"c1abc123","title":"Long day","createdAt":"2026-12-19T18:00:00.000Z","updatedAt":"2026-12-19T18:05:00.000Z","messageCount":2},"messages":[{"id":"m1","role":"user","text":"It gets dark so early and I stopped going out after work. I want evenings to feel lighter.","createdAt":"2026-12-19T18:00:00.000Z","source":"voice"},{"id":"m2","role":"assistant","text":"That sounds like a heavy shift. What is one small thing that used to make your evenings feel good?","createdAt":"2026-12-19T18:00:05.000Z"}]}}
db={"profile":{"name":"Alexandria-Rose","onboardingComplete":True,"ageRange":"25-34","language":"en-IN"},
 "journal":[{"id":"abc123def","title":"A very long reflection title about winter evenings and walking at sunset","body":"Took a slow walk after dinner and noticed the sky turning pink. "*6,"summary":"You took a slow walk at sunset and felt lighter afterwards.","kind":"conversation","mood":"bright","createdAt":"2026-12-19T18:00:00.000Z","updatedAt":"2026-12-19T18:00:00.000Z"},
            {"id":"cap999xyz","title":"Dear spring me","body":"secret","kind":"capsule","unlockAt":"2027-03-20T03:30:00.000Z","createdAt":"2026-12-18T18:00:00.000Z","updatedAt":"2026-12-18T18:00:00.000Z"}],
 "activities":[{"id":"a1","type":"breathing","durationSec":60,"createdAt":"2026-12-19T19:00:00.000Z"}],
 "conversations":conv,
 "quests":[{"id":"q1abcdef","title":"Morning light walks","steps":[{"text":"Put your shoes by the door tonight","done":True},{"text":"Step outside for five minutes after breakfast","done":False}],"createdAt":"2026-12-19T10:00:00.000Z"}]}
PUBLIC=['/welcome','/meet','/auth?mode=signup','/auth?mode=signin','/legal/privacy']
PRIVATE=['/onboarding/talk','/onboarding/yay','/onboarding/about/0','/onboarding/about/1','/onboarding/about/2','/onboarding/about/3','/onboarding/about/4','/onboarding/about/5','/onboarding/about/6','/onboarding/about/7','/onboarding/commit','/onboarding/ready',
 '/home','/talk/c1abc123','/journal','/journal/new','/journal/abc123def','/journal/cap999xyz','/grow','/grow/breathe','/grow/gratitude','/grow/reflect','/grow/habits','/grow/letter','/grow/reframe','/grow/quests','/grow/skills','/grow/skills/thought-traps','/grow/checks','/grow/checks/mood','/me','/settings']
JS="""() => {
 const out=[]; const vw=innerWidth, vh=innerHeight;
 if (document.documentElement.scrollWidth>vw+1) out.push('page horizontal overflow '+document.documentElement.scrollWidth+'>'+vw);
 const shell=document.querySelector('.app-shell').getBoundingClientRect();
 const L=Math.max(0,shell.left)-1, R=Math.min(vw,shell.right)+1;
 const scrollX=e=>{for(let p=e.parentElement;p;p=p.parentElement){const s=getComputedStyle(p);if(['auto','scroll'].includes(s.overflowX))return true;}return false};
 for (const e of document.querySelectorAll('.app-scroll *')) {
   const r=e.getBoundingClientRect(); if(!r.width||!r.height) continue;
   const cs=getComputedStyle(e); if(cs.position==='fixed'||cs.visibility==='hidden') continue;
   if ((r.right>R||r.left<L) && !scrollX(e) && !e.closest('.particles,.hills,canvas,[aria-hidden=true]')) out.push('outside frame: '+e.tagName+'.'+(e.className.baseVal??e.className).toString().slice(0,30)+' '+Math.round(r.left)+'-'+Math.round(r.right)+' "'+(e.textContent||'').trim().slice(0,25)+'"');
   if (['P','H1','H2','H3','SPAN','STRONG','BUTTON','A','LABEL'].includes(e.tagName) && e.scrollWidth>e.clientWidth+2 && cs.overflow!=='visible' && cs.textOverflow!=='ellipsis' && !e.style.webkitLineClamp && !e.classList.contains('sr-only')) out.push('clipped text: '+e.tagName+' "'+e.textContent.trim().slice(0,30)+'"');
 }
 const ctrls=[...document.querySelectorAll('.app-scroll button, .app-scroll a, .app-scroll input, .app-scroll textarea, .app-scroll [role=radio], .app-scroll [role=checkbox]')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&r.bottom>0&&r.top<vh});
 for (const e of ctrls){if(e.closest('label.checkbox')&&e.closest('label.checkbox').getBoundingClientRect().height>=40)continue;const r=e.getBoundingClientRect(); if((r.width<30||r.height<30) && !e.classList.contains('chip') && e.tagName!=='A') out.push('small target '+Math.round(r.width)+'x'+Math.round(r.height)+' '+e.tagName+'.'+e.className+' '+(e.getAttribute('aria-label')||e.textContent.trim()).slice(0,25));}
 const floats=[...document.querySelectorAll('.sound-dock')].map(e=>e.getBoundingClientRect());
 for (const f of floats) for (const e of ctrls){ if(e.closest('.sound-dock'))continue; const r=e.getBoundingClientRect(); const ix=Math.min(r.right,f.right)-Math.max(r.left,f.left), iy=Math.min(r.bottom,f.bottom)-Math.max(r.top,f.top); if(ix>4&&iy>4) out.push('dock overlaps control "'+(e.getAttribute('aria-label')||e.textContent.trim()).slice(0,25)+'"');}
 return [...new Set(out)];
}"""
async def main():
    only = sys.argv[1:] 
    async with async_playwright() as p:
        br=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        report={}
        sizes=[(w,H[w]) for w in W]+EXTRA
        for (w,h) in sizes:
            ctx=await br.new_context(viewport={'width':w,'height':h}, is_mobile=w<700, has_touch=w<700)
            pg=await ctx.new_page(); errs=[]
            pg.on('pageerror', lambda e: errs.append(str(e)))
            for r in PUBLIC:
                await pg.goto(B+r); await pg.wait_for_timeout(500)
                res=await pg.evaluate(JS)
                for x in res: report.setdefault(x+' @ '+r,[]).append(f'{w}x{h}')
            await pg.evaluate(f"localStorage.setItem('ah.demo.user',JSON.stringify({{id:'d',email:'alexandria.rose.longname@example.com'}}));localStorage.setItem('ah.demo.db',{json.dumps(json.dumps(db))});localStorage.setItem('ah.profile.cache',JSON.stringify({json.dumps(db['profile'])}))")
            for r in PRIVATE:
                await pg.goto(B+r); await pg.wait_for_timeout(450)
                res=await pg.evaluate(JS)
                for x in res: report.setdefault(x+' @ '+r,[]).append(f'{w}x{h}')
                if r in ('/home','/grow/breathe') and w in (320,390,1366,568):
                    b=await pg.query_selector('.sound-menu .sound-btn')
                    if b:
                        await b.click(); await pg.wait_for_timeout(250)
                        bad=await pg.evaluate("()=>{const p=document.querySelector('.sound-pop');if(!p)return 'no popover';const r=p.getBoundingClientRect();const s=document.querySelector('.app-shell').getBoundingClientRect();return (r.left<Math.max(0,s.left)||r.right>Math.min(innerWidth,s.right)||r.bottom>innerHeight)?'popover off-screen '+JSON.stringify(r):''}")
                        if bad: report.setdefault(bad+' @ '+r,[]).append(f'{w}x{h}')
                        await pg.keyboard.press('Escape')
                    else: report.setdefault('no sound button @ '+r,[]).append(f'{w}x{h}')
                if w in (320,390,1366) and r in ('/home','/journal','/me','/talk/c1abc123','/grow/quests','/settings','/onboarding/about/5','/grow/checks/mood'):
                    await pg.screenshot(path=f'/tmp/aud/{w}{r.replace("/","_")}.png')
            if errs: report.setdefault('JS errors',[]).extend(errs[:3])
            await ctx.close()
        for k,v in sorted(report.items()):
            print(f'{k}  [{len(v)} sizes: {v[0]}..{v[-1]}]')
        print('TOTAL issue types:', len(report))
        await br.close()
asyncio.run(main())
