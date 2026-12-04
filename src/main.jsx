import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

try {
  const obsoleteKeys = [
    'bmr_admin_refunds',
    'bmr_owner_cancellation_approvals',
    'goonstay_admin_staff_phase1',
    'goonstay_deleted_hotels_meta',
    'gos_session_temp_pass',
    'gos_staff_password_flags',
    'pending_cancellations',
    'bmr_customer_refund_bank_details',
  ];
  obsoleteKeys.forEach((k) => localStorage.removeItem(k));
  Object.keys(localStorage)
    .filter((k) => k.startsWith('goonstay_host_sub_'))
    .forEach((k) => localStorage.removeItem(k));
  sessionStorage.removeItem('gos_session_temp_pass');
} catch {
  // ignore storage errors
}

createRoot(document.getElementById('root')).render(
  <App />
)

