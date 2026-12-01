// SignalGarden — browser UI entry point (wired up in later steps).
const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  app.innerHTML = '<h1>SignalGarden</h1><p>Loading garden engine…</p>';
}
