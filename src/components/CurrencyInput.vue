<script setup>
import { computed } from 'vue'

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
  }
})

const emit = defineEmits(['update:modelValue'])

const displayValue = computed(() => {
  if (props.allowZero && props.modelValue === 0) return '0'
  if (!props.modelValue || props.modelValue <= 0) return ''
  return new Intl.NumberFormat('id-ID').format(props.modelValue)
})

const handleInput = (event) => {
  const digits = String(event.target.value || '').replace(/\D+/g, '')
  const parsed = digits ? parseInt(digits, 10) : 0
  emit('update:modelValue', Number.isFinite(parsed) ? parsed : 0)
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
      type="text"
      inputmode="numeric"
      :value="displayValue"
      :placeholder="placeholder"
      :required="required"
      class="w-full min-h-11 pl-10 pr-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-semibold tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:bg-white transition-colors"
      @input="handleInput"
    />
  </div>
</template>
