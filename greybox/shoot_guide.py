"""Click through one guided year of the grey-box (welcome → rules → research → build → place → end) and screenshot each popup to /tmp/gd_*.png."""
import asyncio, sys
from playwright.async_api import async_playwright

URL = 'file:///home/claude/half-a-degree/prototype/greybox.html'
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (1440, 900)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': W, 'height': H})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto(URL)
        await pg.wait_for_timeout(1000)
        n = [0]

        async def shot(name):
            await pg.wait_for_timeout(300)
            n[0] += 1
            await pg.screenshot(path=f'/tmp/gd_{W}_{n[0]:02d}_{name}.png')

        async def g(key):
            await pg.click(f'[data-g="{key}"]')
            await pg.wait_for_timeout(250)

        async def hex_xy(i):
            box = await (await pg.query_selector('#hexboard')).bounding_box()
            vb = await pg.evaluate("()=>document.getElementById('hexboard').getAttribute('viewBox').split(' ').map(Number)")
            x, y = await pg.evaluate(f"()=>{{const h=SIM.HEX[{i}];return[(h.c+0.5*(h.r%2))*Math.sqrt(3),h.r*1.5]}}")
            k = min(box['width'] / vb[2], box['height'] / vb[3])
            ox, oy = (box['width'] - vb[2] * k) / 2, (box['height'] - vb[3] * k) / 2
            return box['x'] + ox + (x - vb[0]) * k, box['y'] + oy + (y - vb[1]) * k

        async def click_hex(i):
            x, y = await hex_xy(i)
            await pg.mouse.click(x, y)
            await pg.wait_for_timeout(250)

        await pg.click('[data-ov="new"]')
        await pg.wait_for_timeout(300)
        await pg.click('[data-ng="start"]')
        await pg.wait_for_timeout(500)
        await shot('welcome')
        await g('start')
        await shot('rules')
        await g('pickRule')
        await shot('pick_rule')
        await g('rule:price')
        await shot('rule_levels')
        await g('lvl:price:1')
        await shot('rules_after')
        await g('next:rules')
        await shot('research')
        await g('pickTech')
        await shot('pick_tech')
        await g('tech:smr')
        await shot('tech_detail')
        await g('fund:smr')
        await g('next:research')
        await shot('build')
        await g('pickSector')
        await shot('pick_sector')
        await g('sector:power')
        await shot('pick_project')
        await g('proj:solar')
        await shot('placing')
        bad = await pg.evaluate("()=>SIM.HEX.find(h=>h.land&&h.reg&&!SIM.fitOf('solar',h.i)[0]).i")
        await click_hex(bad)
        await shot('not_fit_toast')
        good = await pg.evaluate("()=>{const H=SIM.HEX.filter(h=>SIM.fitOf('solar',h.i)[0]===2);return H[Math.floor(H.length/2)].i}")
        await click_hex(good)
        await shot('confirm')
        await g('placeBuild')
        await shot('build_again')
        await g('next:build')
        await shot('end')
        await g('endyear')
        await pg.wait_for_timeout(400)
        if await pg.query_selector('#ovc [data-choice]'):
            await shot('moment')
            await pg.click('#ovc [data-choice]')
            await pg.wait_for_timeout(300)
        await shot('review')
        await g('rules')
        await shot('rules_next_year')
        await g('close')
        await pg.click('[data-view="board"]')
        await pg.wait_for_timeout(300)
        await click_hex(good)
        await shot('board_callout')
        await pg.click('#opentile')
        await shot('tile')
        await pg.click('#tback')
        await pg.click('[data-step="build"]')
        await shot('step_reopen')
        print('errors:', errs[:8])
        await b.close()

asyncio.run(main())
