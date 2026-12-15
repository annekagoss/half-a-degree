"""Open the grey-box page in headless Chrome, build on hexes by clicking, end two years, and screenshot the board."""
import asyncio
from playwright.async_api import async_playwright

URL = 'file:///home/claude/half-a-degree/prototype/greybox.html'


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 1000})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL)
        await pg.wait_for_timeout(1500)

        async def hex_xy(i):
            box = await (await pg.query_selector('#hexboard')).bounding_box()
            vb = await pg.evaluate("()=>document.getElementById('hexboard').getAttribute('viewBox').split(' ').map(Number)")
            x, y = await pg.evaluate(f"()=>{{const h=SIM.HEX[{i}];return[(h.c+0.5*(h.r%2))*Math.sqrt(3),h.r*1.5]}}")
            k = min(box['width'] / vb[2], box['height'] / vb[3])
            ox, oy = (box['width'] - vb[2] * k) / 2, (box['height'] - vb[3] * k) / 2
            return box['x'] + ox + (x - vb[0]) * k, box['y'] + oy + (y - vb[1]) * k

        async def place(pid, cond, n):
            await pg.click(f'[data-pick="{pid}"]')
            await pg.wait_for_timeout(150)
            idx = await pg.evaluate(f"()=>SIM.HEX.filter(h=>{cond}&&SIM.fitOf('{pid}',h.i)[0]).map(h=>h.i)")
            for i in idx[:n]:
                await (await pg.query_selector('#hexboard')).scroll_into_view_if_needed()
                x, y = await hex_xy(i)
                await pg.mouse.click(x, y)
                await pg.wait_for_timeout(120)
            await pg.keyboard.press('Escape')

        async def end_year():
            await pg.click('#endyear')
            await pg.wait_for_timeout(400)
            for sel in ('#revclose', '#event button'):
                el = await pg.query_selector(sel)
                if el and await el.is_visible():
                    await el.click()
                    await pg.wait_for_timeout(200)

        await pg.click('#t-build')
        await pg.wait_for_timeout(400)
        await place('methcap', "h.site==='oil'", 2)
        await place('solar', "h.g==='desert'", 2)
        await place('protect', "h.g==='tropical'", 1)
        await place('wind', "h.coast&&h.g==='prairie'", 1)
        await end_year()
        await end_year()
        await pg.click('#t-build')
        await pg.wait_for_timeout(300)
        mine = await pg.inner_text('#mine')
        await pg.click('[data-pick="solar"]')
        await pg.wait_for_timeout(300)
        el = await pg.query_selector('.boardwrap')
        await el.scroll_into_view_if_needed()
        i = await pg.evaluate("()=>SIM.HEX.filter(h=>h.g==='desert'&&h.reg==='petro').map(h=>h.i)[3]")
        x, y = await hex_xy(i)
        await pg.mouse.move(x, y)
        await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/gb_board.png', clip=await el.bounding_box())
        tip = await pg.inner_text('#tip')
        await pg.mouse.move(5, 5)
        await pg.click('[data-bv="petro"]')
        await pg.wait_for_timeout(300)
        await el.screenshot(path='/tmp/gb_petro.png')
        print('errors:', errs[:5])
        print('projects table:\n', mine[:900])
        print('tooltip:', tip)
        await b.close()

asyncio.run(main())
