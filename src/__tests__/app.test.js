import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import App from '../App.vue'
import AccountsView from '../components/AccountsView.vue'
import DebtsView from '../components/DebtsView.vue'
import ReconcileModal from '../components/ReconcileModal.vue'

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

  it('AccountsView mengurutkan akun berdasarkan tipe dan menghitung Total Available & Non-Available', () => {
    const accounts = [
      { id: '1', name: 'Tabungan Emas', type: 'savings', include_in_available_balance: false, is_active: true },
      { id: '2', name: 'Dompet Tunai', type: 'cash', include_in_available_balance: true, is_active: true },
      { id: '3', name: 'BCA Utama', type: 'bank', include_in_available_balance: true, is_active: true }
    ]
    const balances = new Map([
      ['1', 500000],
      ['2', 100000],
      ['3', 400000]
    ])

    const wrapper = mount(AccountsView, {
      props: { accounts, accountBalances: balances }
    })

    expect(wrapper.text()).toContain('Total Available')
    expect(wrapper.text()).toContain('Total Non-Available')
    const headings = wrapper.findAll('article h3').map((h) => h.text())
    expect(headings).toEqual(['Dompet Tunai', 'BCA Utama', 'Tabungan Emas'])
  })

  it('DebtsView menampilkan ringkasan Utang Saya vs Utang Orang ke Saya dan bisa berpindah tab Orang Berutang', async () => {
    const wrapper = mount(DebtsView, {
      props: {
        debts: [{ id: 'd1', lender_name: 'Koperasi', title: 'Pinjaman', principal_amount: 500000, paid_principal: 0, status: 'open' }],
        receivables: [{ id: 'r1', person_name: 'Danu', title: 'Talangan', principal_amount: 150000, paid_amount: 0, status: 'open' }],
        accounts: [{ id: 'a1', name: 'BCA', is_active: true }]
      }
    })

    expect(wrapper.text()).toContain('Utang Saya')
    expect(wrapper.text()).toContain('Utang Orang ke Saya')
    expect(wrapper.text()).toContain('Koperasi')

    const tabOrang = wrapper.findAll('button').find((b) => b.text().includes('Orang Berutang'))
    await tabOrang.trigger('click')
    expect(wrapper.text()).toContain('Danu')
    expect(wrapper.text()).toContain('Catat Utang Orang')
  })

  it('ReconcileModal dapat mencocokkan saldo menjadi Rp0 (allowZero)', async () => {
    const wrapper = mount(ReconcileModal, {
      props: {
        open: false,
        account: { id: 'a1', name: 'Dompet Tunai' },
        systemBalance: 25000
      }
    })

    await wrapper.setProps({ open: true })
    const numericInput = wrapper.find('input[inputmode="numeric"]')
    await numericInput.setValue('0')
    expect(numericInput.element.value).toBe('0')

    await wrapper.find('form').trigger('submit')
    const emitted = wrapper.emitted('submit')
    expect(emitted).toBeDefined()
    expect(emitted[0][0].payload).toMatchObject({
      account_id: 'a1',
      actual_balance: 0
    })
  })
})
