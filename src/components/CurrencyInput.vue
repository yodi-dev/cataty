<script setup>
import { ref, computed, useAttrs, onUnmounted } from 'vue'
import { useNumericKeypad } from '../composables/useNumericKeypad.js'

defineOptions({ inheritAttrs: false })

const MAX_SAFE_DIGITS = 15

let nextOwnerSeq = 0

const props = defineProps({
  modelValue: {
    type: Number,
    default: 0
  },
  id: {
    type: String,
    default: undefined
  },
  placeholder: {
    type: String,
    default: '0'
  },
  required: {
    type: Boolean,
    default: false
  },
  allowZero: {
    type: Boolean,
    default: false
  },
  allowNegative: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:modelValue'])
const attrs = useAttrs()
const keypad = useNumericKeypad()
const ownerId = `currency-input-${++nextOwnerSeq}`
const inputRef = ref(null)

const isKeypadActive = computed(
  () => keypad.isOpen.value && keypad.activeOwnerId.value === ownerId
)

const formatDisplay = (val) => {
  if (props.allowZero && val === 0) return '0'
  if (!val) return ''
  if (val < 0 && !props.allowNegative) return ''
  const formatted = new Intl.NumberFormat('id-ID').format(Math.abs(val))
  return val < 0 ? `-${formatted}` : formatted
}

const displayValue = computed(() => formatDisplay(props.modelValue))

const openKeypad = () => {
  keypad.open({
    ownerId,
    value: props.modelValue,
    label: attrs['aria-label'] || 'Nominal',
    allowNegative: props.allowNegative,
    allowZero: props.allowZero,
    inputEl: inputRef.value,
    onUpdateValue: (val) => emit('update:modelValue', val)
  })
}

const handleBlur = () => {
  keypad.scheduleBlurClose(ownerId)
}

const handleKeyDown = (event) => {
  if (!isKeypadActive.value) return
  if (event.key === '+' || event.key === '*' || event.key === '/') {
    event.preventDefault()
    keypad.pressKey(event.key)
    return
  }
  if (event.key === '-') {
    const raw = String(inputRef.value?.value || '')
    if (raw.length > 0 || props.allowNegative) {
      event.preventDefault()
      keypad.pressKey('-')
    }
    return
  }
  if (event.key === 'Enter' && keypad.hasOperator.value) {
    event.preventDefault()
    keypad.pressKey('EVAL_OR_DONE')
  }
}

const handleInput = (event) => {
  const raw = String(event.target.value || '').trim()
  const isNeg = props.allowNegative && raw.startsWith('-')
  const digits = raw.replace(/\D+/g, '').slice(0, MAX_SAFE_DIGITS)
  const magnitude = digits ? parseInt(digits, 10) : 0
  const parsed = Number.isSafeInteger(magnitude) ? (isNeg && magnitude > 0 ? -magnitude : magnitude) : 0

  if (parsed === props.modelValue) {
    event.target.value = formatDisplay(parsed)
  } else {
    emit('update:modelValue', parsed)
  }
  keypad.syncExternalValue(ownerId, parsed)
}

onUnmounted(() => {
  keypad.closeIfOwner(ownerId)
})
</script>

<template>
  <div class="relative flex items-center">
    <span
      class="absolute left-3.5 text-xs font-semibold text-subtle select-none pointer-events-none"
      aria-hidden="true"
    >
      Rp
    </span>
    <input
      :id="id"
      ref="inputRef"
      v-bind="$attrs"
      type="text"
      inputmode="none"
      :value="displayValue"
      :placeholder="placeholder"
      :required="required"
      class="w-full min-h-11 pl-10 pr-3.5 py-2 rounded-xl bg-canvas border text-ink font-semibold tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent focus:bg-surface transition-colors"
      :class="isKeypadActive ? 'ring-2 ring-accent border-accent bg-surface' : 'border-line'"
      @focus="openKeypad"
      @click="openKeypad"
      @blur="handleBlur"
      @keydown="handleKeyDown"
      @input="handleInput"
    />
  </div>
</template>
