// The original landing handles age checks, installation, language and chat.
// This control shares the same settings used by that landing and the app.
(() => {
  const buttons = [...document.querySelectorAll('.two-regions [data-region]')];
  function selectRegion(value) {
    if (value !== 'world' && value !== 'bd') return;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.region === value)));
    try {
      sessionStorage.setItem('stranger_region', value);
      const settings = JSON.parse(localStorage.getItem('stranger_settings') || '{}');
      settings.region = value;
      localStorage.setItem('stranger_settings', JSON.stringify(settings));
    } catch (_) {}
    const note = document.getElementById('regionNow');
    if (note) note.textContent = document.documentElement.lang === 'bn'
      ? 'যাদের সাথে দেখা হবে: ' + (value === 'bd' ? '🇧🇩 শুধু বাংলাদেশ' : '🌍 সারা বিশ্ব')
      : 'Who you’ll meet: ' + (value === 'bd' ? '🇧🇩 Only Bangladesh' : '🌍 Worldwide');
  }
  let initial = 'world';
  try { initial = sessionStorage.getItem('stranger_region') || 'world'; } catch (_) {}
  selectRegion(initial);
  buttons.forEach(button => button.addEventListener('click', () => selectRegion(button.dataset.region)));
})();
