import { describe, it, expect, beforeEach } from 'vitest'
import { defineComponent, ref, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import {
  applyKeypadKey,
  evaluateKeypadExpression,
  formatKeypadExpression,
  hasPendingOperator
} from '../utils/keypadMath.js'
import CurrencyInput from '../components/CurrencyInput.vue'
import NumericKeypadSheet from '../components/NumericKeypadSheet.vue'
import { useNumericKeypad } from '../composables/useNumericKeypad.js'

describe('keypadMath', () => {
  it('handles digits, 00, 000, leading zeros, backspace, clear, operators, and max digits', () => {
    let expr = ''
    expr = applyKeypadKey(expr, '000')
    expect(expr).toBe('0')
    expr = applyKeypadKey(expr, '1')
    expect(expr).toBe('1')
    expr = applyKeypadKey(expr, '5')
    expr = applyKeypadKey(expr, '000')
    expect(expr).toBe('15000')

    // Operator replacement
    expr = applyKeypadKey(expr, '+')
    expect(expr).toBe('15000+')
    expr = applyKeypadKey(expr, '-')
    expect(expr).toBe('15000-')

    // Backspace and Clear
    expr = applyKeypadKey(expr, 'BACKSPACE')
    expect(expr).toBe('15000')
    expr = applyKeypadKey(expr, 'C')
    expect(expr).toBe('')

    // Leading negative sign only when allowNegative is true
    expect(applyKeypadKey('', '-', { allowNegative: false })).toBe('')
    expect(applyKeypadKey('', '-', { allowNegative: true })).toBe('-')

    // Max 15 digits
    let longExpr = '12345678901234'
    longExpr = applyKeypadKey(longExpr, '000')
    expect(longExpr).toBe('123456789012340')
  })

  it('evaluates expressions with operator precedence, integer rounding, division by zero, and negative clamp', () => {
    expect(evaluateKeypadExpression('10000+2500*3')).toEqual({ ok: true, value: 17500 })
    expect(evaluateKeypadExpression('100000/3')).toEqual({ ok: true, value: 33333 })
    expect(evaluateKeypadExpression('50000-12500')).toEqual({ ok: true, value: 37500 })
    expect(evaluateKeypadExpression('10000/0')).toEqual({
      ok: false,
      error: 'Tidak bisa dibagi 0',
      value: null
    })
    expect(evaluateKeypadExpression('1000-5000', { allowNegative: false })).toEqual({
      ok: true,
      value: 0
    })
    expect(evaluateKeypadExpression('1000-5000', { allowNegative: true })).toEqual({
      ok: true,
      value: -4000
    })
  })

  it('formats expressions with Indonesian thousand separators and math symbols', () => {
    expect(formatKeypadExpression('15000+8000*2/4-500')).toBe('15.000 + 8.000 × 2 ÷ 4 − 500')
    expect(formatKeypadExpression('-5000')).toBe('-5.000')
    expect(hasPendingOperator('-5000')).toBe(false)
    expect(hasPendingOperator('-5000+1000')).toBe(true)
  })
})

describe('CurrencyInput + NumericKeypadSheet integration', () => {
  beforeEach(() => {
    useNumericKeypad().close()
  })

  it('opens keypad on focus, supports 000 + calculator + done, and updates v-model', async () => {
    const Host = defineComponent({
      components: { CurrencyInput, NumericKeypadSheet },
      setup() {
        const amount = ref(0)
        return { amount }
      },
      template: `
        <div>
          <CurrencyInput id="test-nominal" v-model="amount" aria-label="Nominal tes" />
          <NumericKeypadSheet />
        </div>
      `
    })

    const wrapper = mount(Host)
    const input = wrapper.find('#test-nominal')
    expect(input.attributes('inputmode')).toBe('none')
    expect(wrapper.find('[data-numeric-keypad]').exists()).toBe(false)

    await input.trigger('focus')
    expect(wrapper.find('[data-numeric-keypad]').exists()).toBe(true)

    const clickKey = async (labelOrText) => {
      const btn = wrapper
        .find('[data-numeric-keypad]')
        .findAll('button')
        .find(
          (b) =>
            b.attributes('aria-label') === labelOrText ||
            b.text().trim() === labelOrText
        )
      expect(btn).toBeDefined()
      await btn.trigger('click')
    }

    await clickKey('1')
    await clickKey('5')
    await clickKey('000')
    expect(wrapper.vm.amount).toBe(15000)

    await clickKey('Tambah')
    await clickKey('5')
    await clickKey('000')
    // Live preview & result immediately reflect 20.000
    expect(wrapper.find('[data-numeric-keypad]').text()).toContain('20.000')

    await clickKey('Hitung hasil')
    expect(wrapper.vm.amount).toBe(20000)

    await clickKey('Selesai')
    expect(wrapper.find('[data-numeric-keypad]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('stays closed after real DOM focus when clicking Selesai, Tutup keypad angka, or pressing Escape', async () => {
    const Host = defineComponent({
      components: { CurrencyInput, NumericKeypadSheet },
      setup() {
        const amount = ref(0)
        return { amount }
      },
      template: `
        <div>
          <CurrencyInput id="real-focus-nominal" v-model="amount" aria-label="Nominal fokus" />
          <NumericKeypadSheet />
        </div>
      `
    })

    const wrapper = mount(Host, { attachTo: document.body })
    try {
      const input = wrapper.find('#real-focus-nominal')

      // 1. Tutup via Selesai (✓)
      input.element.focus()
      await input.trigger('focus')
      await nextTick()
      expect(wrapper.find('[data-numeric-keypad]').exists()).toBe(true)

      await wrapper.find('button[aria-label="Selesai"]').trigger('click')
      await nextTick()
      expect(wrapper.find('[data-numeric-keypad]').exists()).toBe(false)

      // 2. Tutup via tombol ChevronDown (Tutup keypad angka)
      input.element.focus()
      await input.trigger('focus')
      await nextTick()
      expect(wrapper.find('[data-numeric-keypad]').exists()).toBe(true)

      await wrapper.find('button[aria-label="Tutup keypad angka"]').trigger('click')
      await nextTick()
      expect(wrapper.find('[data-numeric-keypad]').exists()).toBe(false)

      // 3. Tutup via tombol Escape
      input.element.focus()
      await input.trigger('focus')
      await nextTick()
      expect(wrapper.find('[data-numeric-keypad]').exists()).toBe(true)

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await nextTick()
      expect(wrapper.find('[data-numeric-keypad]').exists()).toBe(false)
    } finally {
      wrapper.unmount()
    }
  })
})
