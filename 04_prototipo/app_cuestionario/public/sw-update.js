// The version published on 2026-12-30 shows an "Actualizar ahora" button that waits for this message.
// New versions take over by themselves, so by then the only thing left is to reopen that page.
addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(clients.claim().then(() => event.source.navigate(event.source.url)))
})
