"""Exercise the actual Web Audio graph in Chromium without changing system volume."""
import sys
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":390,"height":844})
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.add_init_script("""window.audioContexts = [];
      window.AudioContext=class extends AudioContext {
        constructor(...a){super(...a);audioContexts.push(this)}
      }""")
    page.goto(urljoin(sys.argv[1], "games/living-pixels/?mode=lite&seed=16"))
    page.locator("#auto").click()
    assert page.evaluate("audioContexts.length") == 0
    sound=page.locator("#sound")
    for state in ("running","suspended","running"):
        sound.click()
        page.wait_for_function("state => audioContexts[0]?.state===state",arg=state)
    assert page.evaluate("audioContexts.length") == 1
    page.locator("#build").click()
    page.locator("#build").click()
    page.evaluate("""() => {
        Object.defineProperty(document,'hidden',{configurable:true,value:true});
        document.dispatchEvent(new Event('visibilitychange'))
    }""")
    page.wait_for_function("audioContexts[0].state==='suspended'")
    page.evaluate("""() => {
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'))
    }""")
    page.wait_for_function("audioContexts[0].state==='running'")
    sound.click()
    page.wait_for_function("audioContexts[0].state==='suspended'")
    results=page.evaluate("""async()=>{
      const {soundscape}=await import('./sound.js');
      const results={};
      for(const event of ['wood','stone','plant','remove','lamp','found','home','festival','river','bank','mix']){
        const ctx=new OfflineAudioContext(2,48000*3,48000);
        const mix=soundscape(ctx);
        const ready=ctx.suspend(.55);
        const render=ctx.startRendering();
        await ready;
        if(event==='mix'){
          mix.ambience(0,1);
          ['wood','plant','lamp','home','festival'].forEach(e=>mix.play(e));
        }else if(event==='river'||event==='bank')mix.ambience(event==='river'?0:7,0);
        else mix.play(event);
        await ctx.resume(); const output=await render;
        let peak=0,energy=0;
        for(let i=0;i<2;i++)for(const v of output.getChannelData(i)){
          peak=Math.max(peak,Math.abs(v));energy+=v*v;
        }
        results[event]=[peak,Math.sqrt(energy/(2*output.length))];
      }
      return results;
    }""")
    for name,(peak,rms) in results.items():
        print(name,round(peak,4),round(rms,5))
        assert 0.0001 < rms < peak < 1
    assert results["river"][1]>results["bank"][1]
    assert not errors,errors
    browser.close()

