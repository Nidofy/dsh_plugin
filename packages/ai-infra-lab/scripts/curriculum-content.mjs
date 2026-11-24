import {readFile, writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {lessonsT} from '../src/curriculum/lessons-t.ts'

import {lessonsU} from '../src/curriculum/lessons-u.ts'

import {lessonsV} from '../src/curriculum/lessons-v.ts'

import {lessonsW} from '../src/curriculum/lessons-w.ts'

import {lessonsY} from '../src/curriculum/lessons-y.ts'

import {lessonsZ} from '../src/curriculum/lessons-z.ts'
import {lessonsAA} from '../src/curriculum/lessons-aa.ts'
import {lessonsAB} from '../src/curriculum/lessons-ab.ts'
import {lessonsAC} from '../src/curriculum/lessons-ac.ts'
import {lessonsAD} from '../src/curriculum/lessons-ad.ts'
import {lessonsAE} from '../src/curriculum/lessons-ae.ts'
import {lessonsAF} from '../src/curriculum/lessons-af.ts'

const units = [
  ...lessonsT, ...lessonsU, ...lessonsV, ...lessonsW, ...lessonsY, ...lessonsZ,
  ...lessonsAA, ...lessonsAB, ...lessonsAC, ...lessonsAD, ...lessonsAE, ...lessonsAF,
]

/** Emit the same three JSON resources used by older installed hosts and offline renderers. */
export async function writeCurriculumContent(base, version) {
  const dir = join(base,'content')
  const names = ['catalog','lectures','glossary']
  const sources = await Promise.all(names.map(name => readFile(join(dir,name+'.json'),'utf8')))
  const [catalog, lectures, glossary] = sources.map(s => JSON.parse(s))
  const ids = new Set(units.map(u => u.lesson.id))
  const lessons = catalog.lessons.filter(l => !ids.has(l.id))
  const terms = glossary.filter(g => !ids.has(g.firstLessonId))
  for (const unit of units) {
    const {summary, body, ...lesson} = unit.lesson
    lessons.push(lesson)
    lectures[lesson.id] = {summary,body}
    terms.push(...unit.glossary)
  }
  const docs = [{...catalog,version,stage:units.at(-1).lesson.stage,lessons}, lectures, terms]
  for (const [i,doc] of docs.entries()) {
    const encoded = JSON.stringify(doc,null,2)+'\n'
    if (encoded !== sources[i]) await writeFile(join(dir,names[i]+'.json'),encoded)
  }
}
