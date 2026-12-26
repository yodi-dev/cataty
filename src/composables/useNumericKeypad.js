import { ref, computed } from 'vue'
import {
  hasPendingOperator,
  formatKeypadExpression,
  evaluateKeypadExpression,
  applyKeypadKey
} from '../utils/keypadMath.js'

const isOpen = ref(false)
const activeOwnerId = ref(null)
const expression = ref('')
const label = ref('Nominal')
const allowNegative = ref(false)
const allowZero = ref(false)
const errorMessage = ref('')
const previewResult = ref(null)

let activeOnUpdateValue = null
let activeInputEl = null
let blurCloseTimer = null

const hasOperator = computed(() => hasPendingOperator(expression.value))
const formattedExpression = computed(() => formatKeypadExpression(expression.value))

const clearBlurTimer = () => {
  if (blurCloseTimer) {
    clearTimeout(blurCloseTimer)
    blurCloseTimer = null
  }
}

const open = ({
  ownerId,
  value = 0,
  label: fieldLabel = 'Nominal',
  allowNegative: canNeg = false,
  allowZero: canZero = false,
  inputEl = null,
  onUpdateValue = null
}) => {
  clearBlurTimer()
  activeOwnerId.value = ownerId
  activeInputEl = inputEl
  activeOnUpdateValue = onUpdateValue
  label.value = fieldLabel || 'Nominal'
  allowNegative.value = Boolean(canNeg)
  allowZero.value = Boolean(canZero)
  errorMessage.value = ''

  const numeric = Number(value) || 0
  expression.value = numeric !== 0 ? String(numeric) : ''
  previewResult.value = numeric

  isOpen.value = true

  if (inputEl && typeof inputEl.scrollIntoView === 'function') {
    setTimeout(() => {
      try {
        inputEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      } catch {
        // Abaikan pada environment test tanpa layout
      }
    }, 60)
  }
}

const syncExternalValue = (ownerId, value) => {
  if (activeOwnerId.value !== ownerId) return
  if (hasPendingOperator(expression.value)) return
  const numeric = Number(value) || 0
  expression.value = numeric !== 0 ? String(numeric) : ''
  previewResult.value = numeric
  errorMessage.value = ''
}

const close = () => {
  clearBlurTimer()
  if (hasPendingOperator(expression.value)) {
    const res = evaluateKeypadExpression(expression.value, {
      allowNegative: allowNegative.value
    })
    if (res.ok && typeof activeOnUpdateValue === 'function') {
      activeOnUpdateValue(res.value)
    }
  }
  const el = activeInputEl
  isOpen.value = false
  activeOwnerId.value = null
  activeOnUpdateValue = null
  activeInputEl = null
  errorMessage.value = ''
  if (el && typeof el.blur === 'function') {
    try {
      el.blur()
    } catch {
      // Abaikan
    }
  }
}

const scheduleBlurClose = (ownerId) => {
  clearBlurTimer()
  blurCloseTimer = setTimeout(() => {
    if (activeOwnerId.value === ownerId) {
      close()
    }
  }, 40)
}

const closeIfOwner = (ownerId) => {
  if (activeOwnerId.value === ownerId) {
    clearBlurTimer()
    isOpen.value = false
    activeOwnerId.value = null
    activeOnUpdateValue = null
    activeInputEl = null
    errorMessage.value = ''
  }
}

const pressKey = (key) => {
  if (!isOpen.value) return

  if (key === 'EVAL_OR_DONE') {
    if (hasPendingOperator(expression.value)) {
      const res = evaluateKeypadExpression(expression.value, {
        allowNegative: allowNegative.value
      })
      if (res.ok) {
        expression.value = res.value !== 0 ? String(res.value) : ''
        previewResult.value = res.value
        errorMessage.value = ''
        activeOnUpdateValue?.(res.value)
      } else {
        errorMessage.value = res.error
      }
      return
    }
    close()
    return
  }

  const nextExpr = applyKeypadKey(expression.value, key, {
    allowNegative: allowNegative.value
  })
  expression.value = nextExpr

  const res = evaluateKeypadExpression(nextExpr, {
    allowNegative: allowNegative.value
  })
  if (res.ok) {
    errorMessage.value = ''
    previewResult.value = res.value
    activeOnUpdateValue?.(res.value)
  } else {
    errorMessage.value = res.error
    previewResult.value = null
  }
}

export function useNumericKeypad() {
  return {
    isOpen,
    activeOwnerId,
    expression,
    label,
    allowNegative,
    allowZero,
    errorMessage,
    previewResult,
    hasOperator,
    formattedExpression,
    open,
    syncExternalValue,
    pressKey,
    scheduleBlurClose,
    close,
    closeIfOwner
  }
}
