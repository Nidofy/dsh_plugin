import type { BilingualText, DataSourceKind, EstimateSpec, Exercise, GlossaryEntry, Incident, Lesson, ProjectFile, QuizSpec, ResourceProfile, SimulatorTargetSpec } from '../types.ts'

import { canonicalProject } from '../projects.ts'
import { stageOf } from '../stage-id.ts'

export type Pair = readonly [zh: string, en: string]
export const bilingual = ([zh, en]: Pair): BilingualText => ({zh, en})

type Paragraphs = readonly [opening: Pair, intuition: Pair, example: Pair, prediction: Pair, firstTakeaway: Pair, secondTakeaway: Pair]
type Term = readonly [key: string, title: Pair, meaning: Pair, analogy: Pair]
type Clues = readonly [Pair, Pair, Pair, Pair]
export interface Microstep {
  signature: string
  input: Pair
  edge: Pair
  guide: Pair
  implementation: string
  initial?: string
}
interface Activity {
  title: Pair
  prompt: Pair
  hints: Clues
  estimate?: EstimateSpec
  quiz?: QuizSpec
  simulator?: SimulatorTargetSpec
}
export interface UnitSource {
  id: string
  prerequisites: string[]
  title: Pair
  objective: Pair
  summary: Pair
  paragraphs: Paragraphs
  diagram: string | Pair
  terms: Term[]
  activity: Activity
  code: {
    key: string
    dataSource: DataSourceKind
    profile?: ResourceProfile
    prediction?: boolean
    title: Pair
    prompt: Pair
    hints: Clues
    imports?: string
    steps: Microstep[]
  }
  project?: {
    modules: {name:string; imports?:string}[]
    driver: {name:string; source:string}
    incident: Incident
  }
  widget?: Lesson['simulatorWidget']
}

const headings = [
  ['为什么学这一节', 'Why Learn This'], ['直觉类比与图解', 'Intuition & Diagram'],
  ['一步步算一个例子', 'Step-by-Step Worked Example'], ['动手前先预测', 'Predict Before You Run'],
  ['本节小结', 'Key Takeaways'],
] as const

function lecture(unit: UnitSource, lang: 0 | 1) {
  const [opening, intuition, example, prediction, first, second] = unit.paragraphs
  const diagram = typeof unit.diagram === 'string' ? unit.diagram : unit.diagram[lang]
  const blocks = [opening[lang], intuition[lang] + '\n\n' + diagram, example[lang], prediction[lang],
    '- ' + first[lang] + '\n- ' + second[lang]]
  return blocks.map((p,i) => '### ' + headings[i]![lang] + '\n\n' + p).join('\n\n')
}

export function pythonFile(steps: Microstep[], imports = '', initial = false) {
  const functions = steps.map(s => {
    const guidance = [['输入', s.input[0]], ['边界', s.edge[0]], ['思路', s.guide[0]],
      ['Input', s.input[1]], ['Edge', s.edge[1]], ['Guide', s.guide[1]]]
    const body = initial ? guidance.map(([k,v]) => '# ' + k + ' · ' + v).join('\n') + '\n' + (s.initial ?? 'return None') : s.implementation
    return 'def ' + s.signature + ':\n' + body.split('\n').map(line => line ? '    ' + line : '').join('\n')
  })
  return [...(imports ? [imports] : []), ...functions].join('\n\n\n') + '\n'
}

export function defineUnit(unit: UnitSource): {lesson: Lesson; glossary: GlossaryEntry[]} {
  const {id, activity, code} = unit
  const base = {lessonId:id, concepts:unit.terms.map(([key]) => key), testVersion:'1',
    commonErrors:code.steps.map(s => bilingual(s.edge))}
  let project: Pick<Exercise,'projectFiles'|'incident'|'starter'|'reference'> | undefined
  if (unit.project) {
    const {modules,driver,incident} = unit.project
    const files:ProjectFile[] = modules.map(({name,imports},i) => ({
      name, editable:true, readOnly:false, starter:pythonFile([code.steps[i]!],imports,true), reference:pythonFile([code.steps[i]!],imports),
    }))
    files.push({name:driver.name,editable:false,readOnly:true,starter:driver.source,reference:driver.source})
    const snapshot = (field:'starter'|'reference') => canonicalProject({projectFiles:files},JSON.stringify(
      Object.fromEntries(files.filter(f=>f.editable).map(f=>[f.name,f[field]]))))
    project = {projectFiles:files,incident,starter:snapshot('starter'),reference:snapshot('reference')}
  }
  const kind = activity.simulator ? 'simulator' : activity.quiz ? 'quiz' : 'estimate'
  const exercise: Exercise = {...base, id:id+'-'+(kind === 'simulator' ? 'sim' : kind), kind,
    title:bilingual(activity.title), prompt:bilingual(activity.prompt), hints:activity.hints.map(bilingual),
    starter:'', reference:'', dataSource:kind === 'simulator' ? 'simulated' : 'formula',
    ...(activity.simulator && {simulator:activity.simulator}), ...(activity.quiz && {quiz:activity.quiz}),
    ...(activity.estimate && {estimate:activity.estimate})}
  return {
    lesson:{id, stage:stageOf(id) as Lesson['stage'], prerequisites:unit.prerequisites, title:bilingual(unit.title),
      objectives:[bilingual(unit.objective)], summary:bilingual(unit.summary), body:{zh:lecture(unit,0), en:lecture(unit,1)},
      ...(unit.widget && {simulatorWidget:unit.widget}), exercises:[exercise,{
        ...base,id:id+'-code',kind:'code',title:bilingual(code.title),prompt:bilingual(code.prompt),hints:code.hints.map(bilingual),
        dataSource:code.dataSource, resourceProfile:code.profile ?? 'scalar-cpu', runtimeKey:code.key,
        requiresPrediction:code.prediction ?? false, steps:code.steps.map(s => ({name:s.signature.split('(')[0]!,title:bilingual(s.guide)})),
        ...(project ?? {starter:pythonFile(code.steps,code.imports,true), reference:pythonFile(code.steps,code.imports)}),
      }]},
    glossary:unit.terms.map(([term,title,short,analogy]) => ({term,firstLessonId:id,title:bilingual(title),short:bilingual(short),analogy:bilingual(analogy)})),
  }
}
