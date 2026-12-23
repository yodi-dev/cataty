<script setup>
import { computed } from 'vue'

defineOptions({ inheritAttrs: false })

const MAX_SAFE_DIGITS = 15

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

const formatDisplay = (val) => {
  if (props.allowZero && val === 0) return '0'
  if (!val) return ''
  if (val < 0 && !props.allowNegative) return ''
  const formatted = new Intl.NumberFormat('id-ID').format(Math.abs(val))
  return val < 0 ? `-${formatted}` : formatted
}

const displayValue = computed(() => formatDisplay(props.modelValue))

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
}
</script>

<template>
  <div class="relative flex items-center">
    <span
      class="absolute left-3.5 text-xs font-semibold text-slate-500 select-none pointer-events-none"
      aria-hidden="true"
    >
      Rp
    </span>
    <input
      :id="id"
      v-bind="$attrs"
      type="text"
      :inputmode="allowNegative ? 'text' : 'numeric'"
      :value="displayValue"
      :placeholder="placeholder"
      :required="required"
      class="w-full min-h-11 pl-10 pr-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-semibold tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:bg-surface transition-colors"
      @input="handleInput"
    />
  </div>
</template>
