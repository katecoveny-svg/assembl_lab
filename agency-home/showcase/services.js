// Navigation between the service descriptions, the work gallery and the
// existing enquiry. Leave drafts and the email handoff to the form itself.
const dialog = document.querySelector('#buyer')
const services = document.querySelector('#services')
if (services && dialog?.showModal) {
  const swap = document.querySelector('#switch-view')
  function view(isWork) {
    dialog.dataset.view = isWork ? 'work' : 'services'
    document.querySelector('#buyer-title').textContent = isWork ? 'Our work' : 'What we do'
    swap.textContent = isWork ? 'Services ↗' : 'Work ↗'
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
  }
  swap.addEventListener('click', () => view(dialog.dataset.view !== 'work'))
  for (const link of [services, document.querySelector('#examples')]) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return
      event.preventDefault()
      view(link !== services)
    })
  }
  dialog.querySelector('[data-open-pavilion]').addEventListener('click', event => {
    const enter = document.querySelector('#walk-focus')
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        !enter?.offsetWidth || enter.disabled || enter.getAttribute('aria-pressed') === 'true') return
    event.preventDefault()
    dialog.close()
    enter.click()
  })
  for (const action of dialog.querySelectorAll('[data-service]')) {
    action.addEventListener('click', () => {
      const topic = [...document.querySelectorAll('#ask .chip-btn')].find(node => node.textContent.trim() === action.dataset.service)
      if (topic?.getAttribute('aria-pressed') === 'false') topic.click()
      dialog.close()
      document.querySelector('.nav-cta').click()
      requestAnimationFrame(() => document.querySelector('#ask-text').focus({preventScroll:true}))
    })
  }
}
