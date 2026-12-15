"""Click through the grey-box's final-layout screens in headless Chrome and screenshot each one to /tmp/ui_*.png."""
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
        await pg.wait_for_timeout(1200)
        tag = f'{W}'

        async def shot(name):
            await pg.wait_for_timeout(250)
            await pg.screenshot(path=f'/tmp/ui_{tag}_{name}.png')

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
            await pg.wait_for_timeout(200)

        async def build_on(pid, cond):
            i = await pg.evaluate(f"()=>{{const h=SIM.HEX.find(h=>{cond}&&SIM.fitOf('{pid}',h.i)[0]);return h?h.i:null}}")
            await click_hex(i)
            await pg.click('#opentile')
            await pg.wait_for_timeout(200)
            btn = await pg.query_selector(f'[data-build="{pid}"]:not([disabled])')
            if btn:
                await btn.click()
            await pg.keyboard.press('Escape')
            return i

        async def end_year():
            await pg.click('#endyear')
            await pg.wait_for_timeout(500)
            kind = 'moment' if await pg.query_selector('#ovc .moment [data-choice]') else 'review'
            return kind

        async def clear_overlays():
            for _ in range(3):
                c = await pg.query_selector('#ovc [data-choice]')
                if c:
                    await c.click()
                    await pg.wait_for_timeout(300)
                    continue
                c = await pg.query_selector('#ovc [data-ov="close"]')
                if c:
                    await c.click()
                    await pg.wait_for_timeout(200)

        await shot('0_intro')
        await pg.click('[data-ov="new"]')
        await pg.wait_for_timeout(500)
        await shot('1_planet')
        await pg.click('[data-tab="board"]')
        await pg.wait_for_timeout(400)
        await shot('2_board')
        i = await pg.evaluate("()=>SIM.HEX.filter(h=>h.g==='desert'&&h.reg==='petro').map(h=>h.i)[2]")
        await click_hex(i)
        await shot('3_callout')
        await pg.click('#opentile')
        await shot('4_tile')
        btn = await pg.query_selector('[data-build]:not([disabled])')
        await btn.click()
        await shot('5_built')
        await pg.click('[data-tw="1"]')
        await shot('5b_tile2C')
        await pg.keyboard.press('Escape')
        await build_on('methcap', "h.site==='oil'")
        await build_on('protect', "h.g==='tropical'")
        await build_on('retire', "h.site==='coal'")
        await build_on('walls', "h.site==='city'&&h.coast&&h.reg")
        await pg.keyboard.press('2')
        await shot('6_lens_warm')
        await pg.keyboard.press('3')
        await shot('6b_lens_smoke')
        await pg.keyboard.press('1')
        await pg.select_option('#find', 'wind')
        await shot('7_find_wind')
        await pg.select_option('#find', '')
        x, y = await hex_xy(i)
        for _ in range(4):
            await pg.mouse.move(x, y)
            await pg.mouse.wheel(0, -300)
            await pg.wait_for_timeout(120)
        await shot('7b_zoomed')
        await pg.keyboard.press('r')
        await pg.click('[data-tech="smr"]')
        await pg.click('[data-fund="smr"]')
        await shot('8_research')
        await pg.keyboard.press('p')
        await pg.click('[data-rule="price:1"]')
        await pg.click('[data-rule="coal:1"]')
        await shot('9_policies')
        kinds = []
        for n in range(14):
            k = await end_year()
            kinds.append(k)
            if n == 0 or (k == 'moment' and 'moment' not in kinds[:-1]):
                await shot(f'10_{k}')
                if k == 'moment':
                    await (await pg.query_selector('#ovc [data-choice]')).click()
                    await shot('10b_after_moment')
            await clear_overlays()
            if n >= 3 and 'moment' in kinds:
                break
        await pg.click('[data-tab="planet"]')
        await shot('11_planet_later')
        await pg.click('[data-layer="bio"]')
        await shot('11b_planet_bio')
        await pg.click('#logbtn')
        await shot('12_log')
        print('overlays:', kinds)
        print('errors:', errs[:8])
        await b.close()

asyncio.run(main())
