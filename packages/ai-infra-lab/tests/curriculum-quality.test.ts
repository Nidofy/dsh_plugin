import assert from 'node:assert/strict'
import { it } from 'node:test'
import { loadCatalog } from '../src/catalog.ts'

const catalog = await loadCatalog()
const locales = ['zh', 'en'] as const
const headings = {
  zh: ['为什么学这一节', '直觉类比与图解', '一步步算一个例子', '动手前先预测', '本节小结'],
  en: ['Why Learn This', 'Intuition & Diagram', 'Step-by-Step Worked Example', 'Predict Before You Run', 'Key Takeaways'],
}

it('checks five ordered sections, a real diagram or table, prediction, takeaways and substantive prose in both languages', () => {
  assert.equal(catalog.lessons.length, 130)
  for (const lesson of catalog.lessons) for (const locale of locales) {
    const body = lesson.body[locale]
    const label = lesson.id + '/' + locale
    const titles = [...body.matchAll(/^### (.+)$/gm)].map(match => match[1]!)
    assert.equal(titles.length, 5, label)
    headings[locale].forEach((title, index) => assert.ok(titles[index]!.startsWith(title), label + ' ' + title))
    const diagrams = [...body.matchAll(/^\x60{3}[^\n]*\n([\s\S]*?)^\x60{3}/gm)]
    const visual = diagrams.some(match => match[1]!.split('\n').filter(line => line.trim()).length >= 2) ||
      /^\|.+\|\s*\n\|[\s:|\-]+\|\s*\n\|.+\|/m.test(body)
    assert.ok(visual, label + ' missing visual')
    const prose = body.replace(/^###.*$/gm, '').replace(/\x60{3}[\s\S]*?\x60{3}/g, '')
    assert.ok(prose.trim().length >= (locale === 'zh' ? 550 : 1200), label + ' insufficient prose')
    const takeaways = body.slice(body.lastIndexOf('### '))
    assert.ok((takeaways.match(/^[-*] /gm) ?? []).length >= 2, label + ' missing takeaways')
  }
})


it('requires independent summaries, takeaways, analogies and locally meaningful fourth-level code hints', () => {
  const bannedEnglish = /means the following in this lab\.|reproduce the calculation in [^\n.]{1,30} steps\.|it is worth noting|in conclusion|let[’\x27]s explore|\b(?:imagine|crucially|unlocks?|delve|leverage|seamlessly|game-changing|crucial|seamless|empower|game-changer|moreover|furthermore)\b/i
  const bannedChinese = /在练习中分两步复现。|战情室|灵魂拷问|核心铁律|放之四海皆准|杀手锏|完美|彻底|灾难|惨案|革命|欢迎来到|深入探讨|至关重要|无缝衔接|赋能|显而易见|总而言之|不仅如此|让我们一起|值得注意的是|扮演着.{0,20}角色|。 /
  for (const locale of locales) {
    const analogies = catalog.glossary.map(entry => entry.analogy[locale].trim())
    assert.equal(new Set(analogies).size,250,locale+' analogy reuse')
    for (const lesson of catalog.lessons) {
      const body = lesson.body[locale]
      assert.doesNotMatch(body, locale==='zh'?bannedChinese:bannedEnglish, lesson.id+'/'+locale)
      if(['T','U','V','W','Y','Z','AA','AB','AC','AD','AE','AF'].includes(lesson.stage)){
        const text=[lesson.summary,...lesson.objectives,...lesson.exercises.flatMap(ex=>[ex.title,ex.prompt,...ex.hints,...ex.commonErrors,
          ...(ex.steps??[]).map(step=>step.title),...(ex.incident?[ex.incident.symptoms,...ex.incident.telemetry.map(t=>t.label)]:[])])]
        for(const entry of text)assert.doesNotMatch(entry[locale],locale==='zh'?bannedChinese:bannedEnglish,lesson.id+'/'+locale)
      }
      const closing = body.slice(body.lastIndexOf('### '))
      const first = /^[-*] (.+)$/m.exec(closing)?.[1]?.trim()
      assert.equal(new Set([first,lesson.summary[locale].trim(),lesson.objectives[0]![locale].trim()]).size,3,lesson.id+' repeated learning text in '+locale)
      const opening = new Set<string>()
      const prediction = body.split('### ')[4]!
      for(const ex of lesson.exercises){
        const firstHint=ex.hints[0]![locale].trim()
        assert.ok(!opening.has(firstHint),ex.id+' repeated opening clue in '+locale)
        opening.add(firstHint)
        for(const hint of ex.hints)assert.ok(!prediction.includes(hint[locale].trim()),ex.id+' predicts by copying a hint')
        if(ex.kind!=='code')continue
        const lines=ex.hints[3]![locale].trim().split('\n')
        assert.ok(lines.length>=3&&lines.length<=7,ex.id+' pseudocode lines in '+locale)
        assert.ok(lines.some(l=>/[=([{]|^\s*(?:for|if|while|return)\b/.test(l)),ex.id+' missing operational detail')
        for(let j=0;j<lines.length-1;j++)if(/^\s*(?:if |else:|for |while |with ).*:$/.test(lines[j]!))
          assert.ok(lines[j+1]!.search(/\S/)>lines[j]!.search(/\S/),ex.id+' lost pseudocode indentation')
      }
    }
  }
  assert.equal(catalog.lessons.flatMap(l=>l.exercises).filter(e=>e.kind==='code').length,126)
})

// Coverage of the shorter text catches a copied prompt embedded inside a longer hint too.
function overlap(a: string, b: string): number {
  const grams = (s: string) => {
    const normalized = s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, '')
    return new Set(Array.from({length: Math.max(1, normalized.length - 3)}, (_, i) => normalized.slice(i, i+4)))
  }
  const first = grams(a), second = grams(b)
  return [...first].filter(part => second.has(part)).length / Math.min(first.size, second.size)
}

it('rejects repeated levels and more than 70 percent overlap with the question for every exercise', () => {
  const all = catalog.lessons.flatMap(lesson => lesson.exercises)
  assert.equal(all.length, 261)
  for (const ex of all) for (const locale of locales) {
    assert.equal(ex.hints.length, 4, ex.id)
    const previous = [ex.prompt[locale]]
    for (const hint of ex.hints) {
      const value = hint[locale].trim()
      assert.ok(value.length >= (locale === 'zh' ? 12 : 30), ex.id)
      assert.ok(previous.every(text => overlap(text, value) <= 0.70), ex.id + '/' + locale)
      previous.push(value)
    }
  }
})

it('checks each compiler and earlier microsteps for an unchanged signature and bilingual input, boundary and recurrence scaffolding', () => {
  const labs = catalog.lessons.filter(l => l.stage !== 'A').flatMap(l => l.exercises.filter(e => e.kind === 'code'))
  assert.equal(labs.length, 118)
  let total = 0
  for (const ex of labs) {
    const signatures = (code: string) => [...code.matchAll(/^def (\w+\([^\n]*\)):/gm)].map(m => m[1])
    for (const file of ex.projectFiles?.filter(f=>f.editable) ?? [ex]) {
      assert.deepEqual(signatures(file.starter), signatures(file.reference), ex.id)
      for (const section of file.starter.split(/^def /m).slice(1)) {
      total++
      for (const label of ['输入','边界','思路','Input','Edge','Guide']) {
        assert.ok(section.includes('# '+label+' · '), ex.id+' '+label)
      }
      }
    }
  }
  assert.equal(total, 250)
})

it('covers every exercise concept with a unique, bilingual, reachable glossary entry',()=>{
  const terms=new Set<string>(),keys=new Set<string>()
  for(const entry of catalog.glossary){
    assert.ok(!keys.has(entry.term),entry.term)
    keys.add(entry.term)
    for(const alias of [entry.term,...(entry.aliases??[]),entry.title.zh,entry.title.en])terms.add(alias.toLowerCase())
    for(const language of locales)for(const field of ['title','short','analogy'] as const)
      assert.ok(entry[field][language].trim().length>1,entry.term+' '+field+'/'+language)
    assert.ok(catalog.lessons.some(l=>l.id===entry.firstLessonId))
  }
  assert.equal(keys.size,250)
  const projects=catalog.lessons.flatMap(l=>l.exercises).filter(e=>e.projectFiles)
  assert.equal(projects.length,20)
  for(const ex of projects){
    const af=ex.id.startsWith('AF')
    const z=ex.id.startsWith('Z')
    assert.equal(ex.projectFiles!.length,af?5:z?4:3)
    assert.equal(ex.projectFiles!.filter(f=>f.editable).length,af?4:z?3:2)
    if(af||z)assert.equal(ex.projectFiles!.filter(f=>f.readOnly).length,1)
  }
  for(const lesson of catalog.lessons)for(const ex of lesson.exercises)for(const concept of ex.concepts)
    assert.ok(terms.has(concept.toLowerCase()),ex.id+' missing '+concept)
})
