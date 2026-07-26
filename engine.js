// 《逆鳞》剧情引擎 v2 - 支持武功等级/死亡条件/旗标追踪
// store in window.NZ.store

class GameEngine {
  constructor() {
    this.state = null
    this.currentChapter = null
    this.currentNode = null
    this.isFinished = false
  }

  // ===== 初始化 =====
  newGame(chapterData, presetState) {
    this.state = window.NZ.store.newGame()
    if (presetState) {
      if (presetState.martialLevel !== undefined) this.state.martialLevel = presetState.martialLevel
      if (presetState.flags) {
        for (const [k, v] of Object.entries(presetState.flags)) {
          this.state.flags[k] = v
        }
      }
    }
    this.currentChapter = chapterData
    this.isFinished = false
    return this.goToNode(chapterData.startNode)
  }

  continueGame(chapterData, savedState) {
    this.state = savedState
    this.currentChapter = chapterData
    this.isFinished = false
    return this.goToNode(savedState.nodeId)
  }

  // ===== 核心：进入节点 =====
  goToNode(nodeId) {
    const chapter = this.currentChapter
    if (!chapter || !chapter.nodes[nodeId]) {
      return { error: '剧情节点不存在: ' + nodeId }
    }

    const node = chapter.nodes[nodeId]
    this.currentNode = node
    this.state.nodeId = nodeId
    this.isFinished = false

    // onEnter：进入节点时触发
    if (node.onEnter) {
      this.applyEffects(node.onEnter)
    }

    // 节点级 deathIf 检测（本章修复：引擎忽略节点级死亡条件）
    if (node.deathIf) {
      var deathResult = this.checkDeathCondition(node.deathIf)
      if (deathResult) {
        return this.goToDeathNode(deathResult.deathNodeId || node.deathIf.deathNodeId || 'death_default', deathResult.deathText || node.deathIf.deathText || '')
      }
    }

    // 记录历史
    if (this.state.history[this.state.history.length - 1] !== nodeId) {
      this.state.history.push(nodeId)
    }

    const needSaveHint = node.deathSaveHint === true
    const availableChoices = this.filterChoices(node.choices || [])

    const hasUsableChoice = availableChoices.some(c => c.action || c.next)
    if (!hasUsableChoice) {
      this.isFinished = true
    }

    return {
      nodeId: nodeId,
      text: node.text,
      choices: availableChoices,
      state: this.getSummary(),
      isEnding: node.type === 'ending',
      isDead: node.type === 'death',
      endingTitle: node.endingTitle,
      endingDesc: node.endingDesc,
      deathText: node.deathText || '',
      needSaveHint: needSaveHint
    }
  }

  // ===== 选择 =====
  selectChoice(index) {
    const node = this.currentNode
    const choices = node.choices || []
    const choice = choices[index]

    if (!choice) return { error: '无效选项' }

    if (choice.deathIf) {
      const deathResult = this.checkDeathCondition(choice.deathIf)
      if (deathResult) {
        this.recordChoice(index, 'death')
        return this.goToDeathNode(deathResult.deathNodeId, deathResult.deathText)
      }
    }

    if (choice.martialRequire && this.state.martialLevel < choice.martialRequire) {
      return { error: '武功不足，无法选择此选项' }
    }

    if (choice.action) {
      this.recordChoice(index, 'action')
      this.applyEffects(choice.effect)
      return { action: choice.action, choiceIndex: index, data: choice.actionData }
    }

    this.applyEffects(choice.effect)
    this.recordChoice(index, 'success')

    if (choice.next) {
      return this.goToNode(choice.next)
    }

    this.isFinished = true
    return { finished: true }
  }

  goToDeathNode(nodeId, deathText) {
    const chapter = this.currentChapter
    let node = null
    if (chapter && chapter.nodes[nodeId]) {
      node = chapter.nodes[nodeId]
    }

    this.isFinished = true
    this.state.nodeId = nodeId

    return {
      nodeId: nodeId,
      text: deathText || (node ? node.text : '你死了。'),
      choices: node ? this.filterChoices(node.choices || []) : [],
      state: this.getSummary(),
      isDead: true,
      deathText: deathText || (node ? node.deathText || '' : ''),
      isEnding: false
    }
  }

  checkDeathCondition(condition) {
    if (!condition) return null

    if (condition.always) {
      return {
        deathNodeId: condition.deathNodeId || 'death_default',
        deathText: condition.deathText || ''
      }
    }

    if (condition.flags) {
      for (const [flag, value] of Object.entries(condition.flags)) {
        const stateVal = this.state.flags[flag] || 0
        if (typeof value === 'object') {
          if (value.lt !== undefined && stateVal >= value.lt) continue
          if (value.gt !== undefined && stateVal <= value.gt) continue
          if (value.lte !== undefined && stateVal > value.lte) continue
          if (value.gte !== undefined && stateVal < value.gte) continue
          if (value.eq !== undefined && stateVal !== value.eq) continue
          return {
            deathNodeId: condition.deathNodeId || 'death_default',
            deathText: condition.deathText || ''
          }
        } else {
          if (stateVal >= value) {
            return {
              deathNodeId: condition.deathNodeId || 'death_default',
              deathText: condition.deathText || ''
            }
          }
        }
      }
    }

    if (condition.martial) {
      for (const [op, val] of Object.entries(condition.martial)) {
        if (op === 'lt' && this.state.martialLevel < val) {
          return { deathNodeId: condition.deathNodeId || 'death_default', deathText: condition.deathText || '' }
        }
        if (op === 'lte' && this.state.martialLevel <= val) {
          return { deathNodeId: condition.deathNodeId || 'death_default', deathText: condition.deathText || '' }
        }
        if (op === 'eq' && this.state.martialLevel === val) {
          return { deathNodeId: condition.deathNodeId || 'death_default', deathText: condition.deathText || '' }
        }
        if (op === 'gt' && this.state.martialLevel > val) {
          return { deathNodeId: condition.deathNodeId || 'death_default', deathText: condition.deathText || '' }
        }
        if (op === 'gte' && this.state.martialLevel >= val) {
          return { deathNodeId: condition.deathNodeId || 'death_default', deathText: condition.deathText || '' }
        }
      }
    }

    return null
  }

  filterChoices(choices) {
    return choices.map((c, i) => {
      let disabled = false
      let disabledReason = ''

      if (c.martialRequire && this.state.martialLevel < c.martialRequire) {
        disabled = true
        disabledReason = '武功未复，无法选择此选项'
      }

      if (c.requireFlags) {
        for (const [flag, val] of Object.entries(c.requireFlags)) {
          if ((this.state.flags[flag] || 0) < val) {
            disabled = true
            disabledReason = '条件不足'
            break
          }
        }
      }

      let isDangerous = false
      if (c.deathIf) {
        if (c.deathIf.martial) {
          for (const [op, val] of Object.entries(c.deathIf.martial)) {
            if (op === 'lt' && this.state.martialLevel < val) { isDangerous = true }
            if (op === 'lte' && this.state.martialLevel <= val) { isDangerous = true }
          }
        }
        if (c.deathIf.always) { isDangerous = true }
      }

      return { index: i, text: c.text, action: c.action || null, next: c.next || null, disabled, disabledReason, isDangerous }
    })
  }

  applyEffects(effects) {
    if (!effects) return
    if (effects.martialLevel) { this.state.martialLevel = effects.martialLevel }
    if (effects.flags) {
      for (const [key, val] of Object.entries(effects.flags)) {
        if (typeof val === 'boolean') { this.state.flags[key] = val ? 1 : 0 }
        else if (typeof val === 'number') { this.state.flags[key] = (this.state.flags[key] || 0) + val }
        else { this.state.flags[key] = val }
      }
    }
    if (this.state.attr) {
      for (const key of Object.keys(effects)) {
        if (key !== 'martialLevel' && key !== 'flags' && this.state.attr[key] !== undefined) {
          this.state.attr[key] += effects[key]
        }
      }
    }
  }

  recordChoice(index, status) {
    this.state.choices.push({ nodeId: this.state.nodeId, choiceIndex: index, status: status, time: Date.now() })
  }

  saveGame(slot = 1) { return window.NZ.store.save(this.state, slot) }

  getSummary() { return { martialLevel: this.state.martialLevel, flags: { ...this.state.flags }, attr: this.state.attr ? { ...this.state.attr } : {} } }

  getState() {
    return this.state ? { ...this.state, attr: this.state.attr ? { ...this.state.attr } : {}, flags: { ...this.state.flags } } : null
  }
}

window.NZ = window.NZ || {}; window.NZ.GameEngine = GameEngine
