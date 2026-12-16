// Deep link to the existing Garden & Quote inspector. Leave the normal
// House entry, OS embed and all other modes to the studio.
const params = new URLSearchParams(location.search)
if (params.get('stage') === 'garden' && params.get('embed') !== 'os') {
  const button = document.getElementById('stage-btn-garden')
  const cards = document.getElementById('cards-rail')
  const badge = document.getElementById('backend-badge')
  if (button && cards && badge) {
    // The bundled studio binds the stage buttons before populating its
    // composition rail. Both happen in the same task after renderer.init().
    const ready = () => {
      if (!cards.childElementCount && badge.textContent !== 'Init Error') return
      observer.disconnect()
      if (cards.childElementCount && badge.textContent !== 'Init Error' && !button.classList.contains('active')) {
        document.body.classList.add('garden-entry')
        button.click()
        button.scrollIntoView({block: 'nearest', inline: 'nearest'})
      }
    }
    const observer = new MutationObserver(ready)
    observer.observe(cards, {childList:true})
    observer.observe(badge, {childList:true})
    ready()
  }
}
