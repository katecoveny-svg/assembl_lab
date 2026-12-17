// Navigation between the service descriptions, the work gallery and the
// existing enquiry. Leave drafts and the email handoff to the form itself.
const dialog = document.querySelector('#buyer')
const services = document.querySelector('#services')
if (services && dialog?.showModal) {
  services.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    dialog.showModal()
    dialog.scrollTop = 0
  })
  document.querySelector('#examples').addEventListener('click', () => {
    if (!dialog.open) return
    const heading = dialog.querySelector('.dialog-head')
    dialog.scrollTop = Math.max(0, dialog.querySelector('.paths').offsetTop - heading.offsetHeight - 56)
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
