import { EVENT_CONFIG, GESTATION_CONFIG } from './config.js';
import { initCountdown } from './countdown.js';
import { initRouter } from './router.js';
import { initGuestView } from './guestView.js';
import { initAdminView } from './adminView.js';

function bootstrap() {
  initCountdown(EVENT_CONFIG.dateISO, GESTATION_CONFIG);

  const adminView = initAdminView();

  initGuestView({
    onRsvpSaved: () => {
      adminView.refresh(false);
    },
  });

  initRouter({
    onEnterAdmin: () => {
      adminView.refresh(false);
    },
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
