(function () {
  var map = {
    samudra: '#F2F7FB',
    sakura: '#FDF3F7',
    rimba: '#F1F8F6',
    lavender: '#F5F3FC',
    grafit: '#F4F5F7',
    malam: '#0B1420'
  }
  try {
    var t = localStorage.getItem('cataty_theme') || 'samudra'
    if (!map[t]) t = 'samudra'
    document.documentElement.setAttribute('data-theme', t)
    var m = document.querySelector('meta[name="theme-color"]')
    if (m) m.setAttribute('content', map[t])
  } catch (e) {
    // Abaikan jika penyimpanan lokal diblokir
  }
})()
