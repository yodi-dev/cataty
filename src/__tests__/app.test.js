import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import App from '../App.vue'

describe('Cataty App Shell & Fase 2 Flows', () => {
  it('merender identitas Cataty, Available Balance, dan navigasi utama', () => {
    const wrapper = mount(App)

    expect(wrapper.text()).toContain('Cataty')
    expect(wrapper.text()).toContain('Available Balance')
    expect(wrapper.text()).toContain('Total Aset')
    expect(wrapper.text()).toContain('Net Worth')
    expect(wrapper.find('button[aria-label="Catat transaksi baru"]').exists()).toBe(true)
  })

  it('dapat berpindah ke tab Riwayat dan membuka modal Catat Transaksi', async () => {
    const wrapper = mount(App)
    const riwayatBtn = wrapper.findAll('nav button').find((btn) => btn.text().includes('Riwayat'))

    expect(riwayatBtn).toBeDefined()
    await riwayatBtn.trigger('click')
    expect(wrapper.find('input[aria-label="Cari transaksi"]').exists()).toBe(true)

    const fab = wrapper.find('button[aria-label="Catat transaksi baru"]')
    await fab.trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Catat Transaksi')
  })
})
