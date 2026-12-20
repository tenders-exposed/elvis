// End-to-end smoke test of every Elvis 2.0 flow against running servers.
// Usage: ELVIS_URL=http://localhost:5173 [ELVIS_SHOTS=/tmp/shots/] npm run e2e
// Needs the API with ELVIS_DEMO=1 (48 sample awards). Creates a throwaway account.
import {chromium,expect} from '@playwright/test'
const BASE=process.env.ELVIS_URL??'http://localhost:5173'
const OUT=process.env.ELVIS_SHOTS
const shot=(p,name,opts={})=>OUT?p.screenshot({path:OUT+name,...opts}):undefined
const log=(...a)=>console.log('✓',...a)

;(async()=>{
 const browser=await chromium.launch()
 const ctx=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true})
 const page=await ctx.newPage()
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>m.type()==='error'&&errors.push(m.text()))

 await page.goto(BASE+'/')
 await expect(page.getByText('Sample data · fictional').first()).toBeVisible()
 await expect(page.getByText(/48 awards/)).toBeVisible()
 log('explorer opens on sample data (imported is empty)')
 await shot(page,'desktop-overview.png')
 // theme switch persists across reloads and repaints the graph
 const html=page.locator('html')
 const start=await html.getAttribute('data-theme')
 await page.getByRole('button',{name:/Switch to (light|dark) mode/}).click()
 const flipped=start==='light'?'dark':'light'
 await expect(html).toHaveAttribute('data-theme',flipped)
 await page.reload()
 await expect(html).toHaveAttribute('data-theme',flipped)
 await expect(page.getByText(/48 awards/)).toBeVisible()
 await shot(page,`desktop-${flipped}.png`)
 await page.getByRole('button',{name:/Switch to (light|dark) mode/}).click()
 await expect(html).toHaveAttribute('data-theme',start)
 log('theme switch',start,'→',flipped,'persists after reload')

 // filter: keyword
 await page.getByLabel('Keywords').fill('buses')
 await page.getByRole('button',{name:'Show results'}).click()
 await expect(page.getByText(/\d+ awards/)).not.toHaveText(/48 awards/)
 const filtered=await page.getByText(/\d+ awards ·/).textContent()
 log('keyword filter →',filtered.trim())
 // invalid filter is blocked client side, reset restores
 await page.getByRole('button',{name:'Reset'}).click()
 await expect(page.getByText(/48 awards/)).toBeVisible()

 // keyboard select a node, then combine two of the same kind
 const canvas=page.locator('canvas')
 await canvas.focus()
 await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter')
 await expect(page.locator('.inspector .kicker')).toHaveText(/buyer|supplier/i)
 log('selected node →',(await page.locator('.inspector h2').textContent()))
 const combine=page.getByRole('button',{name:/^Combine \d/})
 for(let i=0;i<30&&!(await combine.isVisible());i++){
  await page.keyboard.press('ArrowRight');await page.keyboard.press('Shift+Enter')
  if(!(await combine.isVisible())) await page.keyboard.press('Shift+Enter')
 }
 await combine.click()
 await page.getByLabel('Group name').fill('Test group')
 await page.getByRole('button',{name:'Combine',exact:true}).click()
 await expect(page.getByText(/48 awards/)).toBeVisible()
 log('combined two actors into a group, totals preserved')

 // table view + award drilldown + CSV
 await page.getByRole('button',{name:'Table'}).click()
 await expect(page.locator('tbody tr')).toHaveCount(48)
 await page.locator('tbody button.link').first().click()
 await expect(page.getByText('Tender ID')).toBeVisible()
 await page.getByLabel('Close dialog').click()
 const [csv]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'CSV'}).click()])
 log('table, drilldown, CSV →',csv.suggestedFilename())
 await page.getByRole('button',{name:'Graph'}).click()

 // save requires account
 await page.getByRole('button',{name:'Save'}).click()
 await expect(page.getByText('Projects belong to an account')).toBeVisible()
 await page.getByLabel('Close dialog').click()
 log('save while signed out prompts for an account')

 // register
 const email=`e2e-${Date.now()}@example.com`
 await page.goto(BASE+'/account/new')
 await page.getByLabel(/name/i).first().fill('E2E Tester')
 await page.getByLabel(/email/i).fill(email)
 await page.getByLabel(/password/i).first().fill('correct horse battery')
 await page.locator('form button[type=submit], form button:not([type])').last().click()
 await expect(page.getByRole('link',{name:'E2E Tester'})).toBeVisible()
 log('registered and signed in')

 // save a project with a group
 await page.goto(BASE+'/')
 await page.getByLabel('Keywords').fill('road')
 await page.getByRole('button',{name:'Show results'}).click()
 await expect(page.getByText(/Updating/)).toHaveCount(0)
 await page.getByRole('button',{name:'Save'}).click()
 await page.getByLabel('Name',{exact:true}).fill('E2E roads')
 await page.getByRole('button',{name:'Save project'}).click()
 await page.waitForURL(/\/network\/[0-9a-f-]{36}$/)
 await expect(page.getByRole('heading',{name:'E2E roads'})).toBeVisible()
 await expect(page.getByRole('button',{name:'Saved'})).toBeDisabled()
 const projectUrl=page.url()
 log('saved project →',projectUrl)

 // edit & save again
 await page.getByLabel('Keywords').fill('ring road')
 await page.getByRole('button',{name:'Show results'}).click()
 await expect(page.getByText('Unsaved changes')).toBeVisible()
 await page.getByRole('button',{name:'Save',exact:true}).click()
 await expect(page.getByRole('button',{name:'Saved'})).toBeVisible()
 log('updated project criteria')

 // stale write from second tab
 const other=await ctx.newPage()
 await other.goto(projectUrl)
 await other.getByLabel('Keywords').fill('resurfacing')
 await other.getByRole('button',{name:'Show results'}).click()
 await page.getByLabel('Keywords').fill('road')
 await page.getByRole('button',{name:'Show results'}).click()
 await page.getByRole('button',{name:'Save',exact:true}).click()
 await expect(page.getByRole('button',{name:'Saved'})).toBeVisible()
 await other.getByRole('button',{name:'Save',exact:true}).click()
 await expect(other.getByText(/changed in another tab/)).toBeVisible()
 log('stale save in second tab is rejected with a reload prompt')
 await other.close()

 // share
 await page.getByRole('button',{name:'Share'}).click()
 await page.getByRole('button',{name:'Create link'}).click()
 const link=await page.getByLabel('Share link').inputValue()
 log('share link →',link)
 await page.getByLabel('Close dialog').click()

 const anon=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const guest=await anon.newPage()
 await guest.goto(link)
 await expect(guest.getByRole('heading',{name:'E2E roads'})).toBeVisible()
 await expect(guest.getByText('Read-only shared view')).toBeVisible()
 await expect(guest.getByRole('button',{name:/^Save/})).toHaveCount(0)
 await shot(guest,'mobile-shared.png')
 log('anonymous mobile visitor sees read-only shared project')
 await guest.getByLabel('Show criteria').click()
 await shot(guest,'mobile-criteria.png')
 await guest.getByLabel('Close criteria').click()

 // private project is not visible to anonymous user
 await guest.goto(projectUrl)
 await expect(guest.getByText('Sign in to open this project')).toBeVisible()
 log('private project URL blocked for anonymous visitor')

 // revoke
 await page.getByRole('button',{name:'Shared'}).click()
 await page.getByRole('button',{name:'Revoke link'}).click()
 await expect(page.getByRole('button',{name:'Create link'})).toBeVisible()
 await guest.goto(link)
 await expect(guest.getByText('Project unavailable')).toBeVisible()
 log('revoked link no longer opens')

 // projects list, then delete
 await page.goto(BASE+'/network/list')
 await expect(page.getByText('E2E roads')).toBeVisible()
 await shot(page,'desktop-projects.png')
 await page.getByLabel('Delete project').first().click()
 await page.getByRole('button',{name:'Delete',exact:true}).click()
 await expect(page.getByText('No saved projects yet')).toBeVisible()
 log('project listed and deleted')

 // narrow explorer screenshot
 await guest.goto(BASE+'/')
 await expect(guest.getByText(/48 awards/)).toBeVisible()
 await shot(guest,'mobile-explorer.png',{fullPage:true})

 console.log('page errors:',errors.length?errors:'none')
 await browser.close()
})().catch(e=>{console.error('✗',e.message.split('\n').slice(0,6).join('\n'));process.exit(1)})
