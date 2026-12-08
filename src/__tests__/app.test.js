import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import App from '../App.vue'

describe('Cataty App Shell (Fase 0)', () => {
  it('merender identitas Cataty, Available Balance, dan navigasi utama', () => {
    const wrapper = mount(App)

    expect(wrapper.text()).toContain('Cataty')
    expect(wrapper.text()).toContain('Available Balance')
    expect(wrapper.text()).toContain('Total Aset')
    expect(wrapper.text()).toContain('Net Worth')
    expect(wrapper.find('button[aria-label="Catat transaksi baru"]').exists()).toBe(true)
  })

  it('dapat berpindah tab navigasi bawah', async () => {
    const wrapper = mount(App)
    const riwayatBtn = wrapper.findAll('nav button').find((btn) => btn.text().includes('Riwayat'))

    expect(riwayatBtn).toBeDefined()
    await riwayatBtn.trigger('click')

    expect(wrapper.text()).toContain('Halaman Riwayat')
  })
})
