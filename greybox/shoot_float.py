"""Click through the new game screen, a co-op year (step 0 to the year in review), climate finance, the floating panels,
the planet view, the research sheet and a tile, screenshotting each to /tmp/fl_<width>_NN_<name>.png."""
import asyncio, sys
from playwright.async_api import async_playwright
import json
GEO = json.load(open('/home/claude/greybox/board_geo.json'))

URL = 'file:///home/claude/half-a-degree/prototype/greybox.html'
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (1440, 900)
ME = sys.argv[3] if len(sys.argv) > 3 else 'rising'


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': W, 'height': H})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.add_init_script("setInterval(()=>{const c=document.querySelector('#ovc [data-g=card]');if(c)c.click()},200)"); await pg.goto(URL)
        await pg.wait_for_timeout(900)
        n = [0]

        async def shot(name):
            await pg.wait_for_timeout(300)
            n[0] += 1
            await pg.screenshot(path=f'/tmp/fl_{W}_{n[0]:02d}_{name}.png')

        async def click(sel):
            await pg.click(sel)
        async def settle():
            # decisions, tipping moments (11 Dec plan) and their responses, in whatever order they come
            for _ in range(8):
                c = await pg.query_selector('#ovc [data-choice]')
                if c: await c.click(); await pg.wait_for_timeout(400); continue
                g = await pg.query_selector('#ovc [data-tipgo]')
                if g: await g.click(); await pg.wait_for_timeout(1600); continue
                r = await pg.query_selector('#ovc [data-tipr$=":none"]')
                if r: await r.click(); await pg.wait_for_timeout(500); continue
                break
            await pg.wait_for_timeout(250)

        async def hex_xy(i):
            box = await (await pg.query_selector('#hexboard')).bounding_box()
            vb = await pg.evaluate("()=>document.getElementById('hexboard').getAttribute('viewBox').split(' ').map(Number)")
            x, y = GEO['c'][i][0] / GEO['R'], GEO['c'][i][1] / GEO['R']
            k = min(box['width'] / vb[2], box['height'] / vb[3])
            ox, oy = (box['width'] - vb[2] * k) / 2, (box['height'] - vb[3] * k) / 2
            return box['x'] + ox + (x - vb[0]) * k, box['y'] + oy + (y - vb[1]) * k

        async def click_hex(i):
            x, y = await hex_xy(i)
            await pg.mouse.click(x, y)
            await pg.wait_for_timeout(300)

        await click('[data-ov="new"]')
        await shot('newgame_solo')
        await click('[data-ng="mode:coop"]')
        await click(f'[data-ng="reg:{ME}"]')
        await shot('newgame_coop')
        await click('[data-ng="start"]')
        await shot('welcome')
        await click('[data-g="start"]')
        await shot('their_plans')
        await click('[data-g="close"]')
        await shot('board_regions_ghosts')
        await click('[data-step="rules"]')
        await shot('rules')
        await click('.sstrip [data-g="next:rules"]')
        await shot('research_sheet')
        await click('[data-sheet="close"]')
        await click('[data-step="build"]')
        await click('[data-g="pickSector"]')
        await shot('pick_sector')
        await click('[data-g="sector:land"]')
        await shot('pick_project')
        await click('[data-g="proj:protect"]')
        await shot('placing')
        other = await pg.evaluate(f"()=>{{const h=SIM.HEX.find(h=>h.reg&&h.reg!=='{ME}'&&SIM.fitOf('protect',h.i)[0]);return h?h.i:null}}")
        if other is not None:
            await click_hex(other)
            await shot('confirm_finance')
            if await pg.query_selector('[data-g="placeNot"]'):
                await click('[data-g="placeNot"]')
        mine = await pg.evaluate(f"()=>SIM.HEX.find(h=>h.reg==='{ME}'&&SIM.fitOf('protect',h.i)[0]).i")
        await click_hex(mine)
        await shot('confirm_mine')
        if await pg.query_selector('[data-g="placeBuild"]'):
            await click('[data-g="placeBuild"]')
        await shot('build_again')
        await click('[data-g="next:build"]')
        await shot('end')
        await click('[data-g="endyear"]')
        await pg.wait_for_timeout(500)
        if await pg.query_selector('#ovc [data-choice]'):
            await shot('moment')
        await settle()
        await shot('review')
        await click('#fp-rv [data-g="start"]')
        await click('[data-g="close"]')
        await click('[data-view="board"]')
        await click('[data-lens="bio"]')
        await shot('board_biomes')
        await click('[data-col="lens"]')
        await click('[data-col="regs"]')
        await click('[data-col="stats"]')
        await shot('board_folded')
        await click('[data-col="lens"]')
        await click('[data-col="regs"]')
        await click('[data-col="stats"]')
        await click_hex(mine)
        await shot('callout')
        await click('#opentile')
        await shot('tile')
        await click('#tback')
        await click('[data-view="planet"]')
        await pg.wait_for_timeout(400)
        await shot('planet')
        await click('#mode')
        await shot('your_world')
        await click('[data-g="close"]')
        for _ in range(4):
            await click('#endyear')
            await click('[data-g="endyear"]')
            await pg.wait_for_timeout(300)
            await settle()
            for _ in range(3):
                c = await pg.query_selector('#ovc [data-choice]') or await pg.query_selector('#ovc [data-g="start"]')
                if c:
                    await c.click()
                    await pg.wait_for_timeout(250)
            if await pg.query_selector('#ovc [data-g="close"]'):
                await click('[data-g="close"]')
        await click('[data-view="board"]')
        await pg.keyboard.press("7")
        await shot('lens_jobs')
        await click('[data-step="rules"]')
        await shot('rules_support')
        await click('#po [data-rule="fund:1"]')
        await shot('rules_after_fund')
        await click('[data-step="build"]')
        await click('[data-g="pickSector"]')
        await click('[data-g="sector:people"]')
        await shot('pick_people_repair')
        if await pg.query_selector('[data-g="proj:repair"]:not([disabled])'):
            await click('[data-g="proj:repair"]')
            await shot('placing_repair')
        print('errors:', errs[:8])
        await b.close()

asyncio.run(main())
