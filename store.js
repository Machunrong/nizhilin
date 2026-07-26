// Web版 - 存档系统
const SAVE_KEY = 'nizhil…aves_web'

window.NZ = window.NZ || {}

window.NZ.store = {
  newGame() {
    return {
      chapterId: 'ch0',
      nodeId: null,
      martialLevel: 0,
      flags: {
        kill_count: 0, trust_lufeng: 0, trust_ruoyun: 0, trust_aqi: 0,
        trust_shenting: 0, anger_count: 0, mercy_count: 0
      },
      attr: { wuli: 3, koucai: 5, neili: 2 },
      history: [],
      choices: [],
      lastSave: Date.now()
    }
  },

  save(state, slot = 1) {
    try {
      const saves = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')
      saves[slot] = { ...state, lastSave: Date.now() }
      localStorage.setItem(SAVE_KEY, JSON.stringify(saves))
      localStorage.setItem('save_node_' + slot, state.nodeId || '')
      localStorage.setItem('save_chapter_' + slot, state.chapterId || '')
      return true
    } catch (e) { return false }
  },

  load(slot = 1) {
    try {
      const saves = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')
      return saves[slot] || null
    } catch (e) { return null }
  },

  getSaveList() {
    try {
      const saves = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')
      const result = []
      for (let i = 1; i <= 3; i++) {
        const s = saves[i]
        result.push({
          slot: i, hasData: !!s, chapterId: s ? s.chapterId : null,
          martialLevel: s ? s.martialLevel : 0, time: s ? s.lastSave : null
        })
      }
      return result
    } catch (e) { return [] }
  },

  hasAnySave() {
    try {
      const saves = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')
      return Object.keys(saves).length > 0
    } catch (e) { return false }
  },

  deleteSave(slot) {
    const saves = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')
    delete saves[slot]
    localStorage.setItem(SAVE_KEY, JSON.stringify(saves))
  }
}
