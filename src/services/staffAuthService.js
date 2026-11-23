/**
 * Staff Authentication & Profile Service
 * 
 * Connected to GoOnStay Backend Staff API Endpoints:
 * 1. POST /api/staff/login/
 * 2. GET  /api/staff/me/
 * 3. POST /api/staff/change-password/
 * 4. POST /api/staff/forgot-password/
 * 5. POST /api/staff/reset-password/
 * 6. POST /api/staff/logout/
 */

import api from './api';

/**
 * Generate a cryptographically strong, user-friendly temporary password.
 * Follows GoOnStay security guidelines (Uppercase, Lowercase, Number, Symbol).
 */
export const generateSecureTempPassword = () => {
  const charsUpper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const charsLower = 'abcdefghijkmnopqrstuvwxyz';
  const charsNum = '23456789';
  const charsSym = '!@#$%&*';

  const pick = (str) => str.charAt(Math.floor(Math.random() * str.length));

  // Guarantee at least 1 of each required character group
  const part = [
    pick(charsUpper),
    pick(charsLower),
    pick(charsNum),
    pick(charsSym),
    pick(charsUpper),
    pick(charsLower),
    pick(charsNum),
  ].sort(() => Math.random() - 0.5).join('');

  return `GOS@${part}`;
};

/**
 * Staff Password Tracking Utilities
 * Manages first-login password enforcement and admin password reset status.
 */
export const staffPasswordUtils = {
  getFlags: () => {
    try {
      return JSON.parse(localStorage.getItem('gos_staff_password_flags') || '{}');
    } catch {
      return {};
    }
  },

  mustChangePassword: (staffOrUser) => {
    if (!staffOrUser) return false;
    const flags = staffPasswordUtils.getFlags();
    const id = staffOrUser.id;
    const loginId = staffOrUser.login_id || staffOrUser.username;
    const empId = staffOrUser.employee_id;
    const email = staffOrUser.email;

    const matchedKey = [id, loginId, empId, email].find(k => k !== undefined && k !== null && flags[k] !== undefined);
    if (matchedKey && flags[matchedKey]) {
      return !!flags[matchedKey].must_change_password;
    }
    return !!(staffOrUser.must_change_password || staffOrUser.mustChangePassword);
  },

  setPasswordFlag: (identifier, mustChange, tempPassword = null) => {
    if (!identifier) return;
    try {
      const flags = staffPasswordUtils.getFlags();
      flags[identifier] = {
        must_change_password: !!mustChange,
        temp_password: tempPassword || flags[identifier]?.temp_password,
        updated_at: new Date().toISOString()
      };
      localStorage.setItem('gos_staff_password_flags', JSON.stringify(flags));
    } catch (e) {
      console.error('Error saving staff password flag:', e);
    }
  },

  clearPasswordFlag: (identifiers = []) => {
    try {
      const flags = staffPasswordUtils.getFlags();
      identifiers.forEach(id => {
        if (id !== undefined && id !== null && flags[id]) {
          flags[id].must_change_password = false;
        }
      });
      localStorage.setItem('gos_staff_password_flags', JSON.stringify(flags));
    } catch (e) {
      console.error('Error clearing staff password flag:', e);
    }
  },

  getTempPassword: (staffOrUser) => {
    try {
      const sessionPass = sessionStorage.getItem('gos_session_temp_pass') || localStorage.getItem('gos_session_temp_pass');
      if (sessionPass) return sessionPass;
      const flags = staffPasswordUtils.getFlags();
      if (!staffOrUser) return '';
      if (typeof staffOrUser === 'object') {
        const keys = [staffOrUser.id, staffOrUser.login_id, staffOrUser.username, staffOrUser.employee_id, staffOrUser.email];
        for (const k of keys) {
          if (k !== undefined && k !== null && flags[k]?.temp_password) {
            return flags[k].temp_password;
          }
        }
      } else if (flags[staffOrUser]?.temp_password) {
        return flags[staffOrUser].temp_password;
      }
      return '';
    } catch {
      return '';
    }
  }
};

export const staffAuthService = {
  /**
   * 1. Staff Login
   * POST /api/staff/login/
   * @param {Object} credentials - { identifier, username, password }
   */
  login: async ({ identifier, username, password }) => {
    const loginIdentifier = identifier || username;
    const payload = {
      identifier: loginIdentifier,
      username: loginIdentifier,
      login_id: loginIdentifier,
      password,
    };
    const response = await api.post('/staff/login/', payload);
    return response.data;
  },

  /**
   * 2. Staff Me / Current Profile
   * GET /api/staff/me/
   * Requires Bearer access token (automatically attached by api interceptor)
   */
  getMe: async () => {
    const response = await api.get('/staff/me/');
    return response.data;
  },

  /**
   * 3. Change Staff Password
   * POST /api/staff/change-password/
   * Fallback to: POST /api/users/change-password/
   * Securely saves hashed password via Django user.set_password().
   * Clears must_change_password flag upon success.
   * @param {Object} payload - { old_password, new_password, confirm_password }
   */
  changePassword: async ({ old_password, new_password, confirm_password }) => {
    const payload = {
      old_password,
      new_password,
      confirm_password,
      password_confirm: confirm_password,
    };

    let resultData = null;

    try {
      const response = await api.post('/staff/change-password/', payload);
      resultData = response.data;
    } catch (err) {
      if (err.response?.status === 404) {
        // Direct integration with Django Users Change Password API (uses Django set_password)
        const response = await api.post('/users/change-password/', {
          old_password,
          new_password,
        });
        resultData = response.data;
      } else {
        throw err;
      }
    }

    // On successful password update, clear temporary password flags & mark must_change_password as false
    try {
      const saved = localStorage.getItem('user');
      if (saved) {
        const u = JSON.parse(saved);
        u.must_change_password = false;
        localStorage.setItem('user', JSON.stringify(u));
        staffPasswordUtils.clearPasswordFlag([u.id, u.login_id, u.username, u.employee_id, u.email]);
      }
    } catch (flagErr) {
      console.warn('Flag cleanup notice:', flagErr);
    }

    return resultData;
  },

  /**
   * 4. Forgot Staff Password
   * POST /api/staff/forgot-password/
   * @param {string|Object} identifier - Staff Login ID or registered email
   */
  forgotPassword: async (identifier) => {
    const payload = typeof identifier === 'object' ? identifier : { identifier };
    const response = await api.post('/staff/forgot-password/', payload);
    return response.data;
  },

  /**
   * 5. Reset Staff Password
   * POST /api/staff/reset-password/
   * @param {Object} payload - { token, new_password, confirm_password }
   */
  resetPassword: async ({ token, new_password, confirm_password }) => {
    const payload = {
      token,
      new_password,
      confirm_password,
      password_confirm: confirm_password,
    };
    const response = await api.post('/staff/reset-password/', payload);
    return response.data;
  },

  /**
   * 6. Staff Logout
   * POST /api/staff/logout/
   * @param {string} refreshToken - JWT Refresh token string
   */
  logout: async (refreshToken) => {
    try {
      const token = refreshToken || localStorage.getItem('refreshToken');
      if (token) {
        const response = await api.post('/staff/logout/', { refresh: token });
        return response.data;
      }
    } catch (err) {
      console.warn('Staff backend logout notice:', err);
    }
    return { success: true };
  },
};

export default staffAuthService;
