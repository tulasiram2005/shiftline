const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try {
 for(const width of [1280,390,320]){
  const page=await browser.newPage({viewport:{width,height:950}})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(process.argv[2]||'http://127.0.0.1:8819/')
  await page.waitForSelector('#chart svg',{timeout:12000})
  const text=id=>page.locator('#'+id).innerText()
  assert.equal(await text('shift'),'16:00–19:00')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
  if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+width+'.png'})
  await page.locator('#risk').fill('50')
  assert.equal(await text('shift'),'17:00–20:00')
  assert.match(await text('changed'),/^19 of 90/)
  await page.click('#reveal')
  assert.match(await text('result'),/Gap 47 rentals/)
  await page.selectOption('#filter','1')
  assert.match(await text('coverage'),/88.4%/)
  await page.click('#next')
  assert.equal(await text('reveal'),'Reveal actuals')
  await page.selectOption('#date','2012-10-01')
  assert(await page.isDisabled('#prev'))
  await page.selectOption('#date','2012-12-31')
  assert(await page.isDisabled('#next'))
  assert.deepEqual(errors,[])
  console.log(width,'passed')
  await page.close()
 }
 } finally {await browser.close()}
})()
