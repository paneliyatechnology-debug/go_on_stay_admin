import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldCheck, AlertCircle, RefreshCw, Lock, Eye, EyeOff, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isAdminUser, isStaffUser } from '../utils/permissionUtils';
import staffAuthService, { staffPasswordUtils } from '../services/staffAuthService';
import { parseApiError } from '../utils/errorHandler';

const ProtectedRoute = ({ children, allowedRoles = ['ADMIN', 'SUPER_ADMIN', 'STAFF'] }) => {
  const { user, setUser, loading, logout, showToast } = useAuth();
  const location = useLocation();

  // Mandatory Change Password Form State for First-Time / Reset Staff
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-red-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-sm font-medium text-slate-400">Verifying Admin Access...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const hasAccess = 
    isAdminUser(user) || 
    isStaffUser(user) ||
    user.is_superuser || 
    user.is_staff || 
    user.isStaff ||
    user.role === 'STAFF' ||
    (allowedRoles && allowedRoles.includes(user.role));

  if (!hasAccess) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-6">
        <div className="bg-white p-8 rounded-2xl max-w-md text-center border border-slate-200 shadow-xl space-y-4">
          <div className="w-14 h-14 bg-red-50 border border-red-200 text-red-600 rounded-2xl flex items-center justify-center mx-auto text-2xl font-black">
            !
          </div>
          <h2 className="text-2xl font-black text-slate-900">Portal Privileges Required</h2>
          <p className="text-slate-600 text-xs leading-relaxed">
            Your account ({user.username || user.email}) does not have administrative or operational staff clearance.
          </p>
          <div className="pt-2">
            <button
              onClick={() => {
                localStorage.clear();
                window.location.href = '/login';
              }}
              className="w-full py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition-colors"
            >
              Sign In with Authorized Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // MANDATORY PASSWORD CHANGE ENFORCEMENT GATE
  // Staff cannot skip, close or bypass this gate until the temporary password is changed
  const mustChange = user.must_change_password || staffPasswordUtils.mustChangePassword(user);
  if (mustChange) {
    const handleMandatoryPasswordSubmit = async (e) => {
      e.preventDefault();
      setErrorMsg('');

      if (newPassword.length < 8) {
        setErrorMsg('New password must be at least 8 characters long.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setErrorMsg('New password and confirm password do not match.');
        return;
      }

      const effectiveOldPassword =
        staffPasswordUtils.getTempPassword(user) ||
        sessionStorage.getItem('gos_session_temp_pass') ||
        localStorage.getItem('gos_session_temp_pass') ||
        '';

      if (effectiveOldPassword && newPassword === effectiveOldPassword) {
        setErrorMsg('New password must be different from your previous temporary password.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await staffAuthService.changePassword({
          old_password: effectiveOldPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        });

        // Update local session user
        const updatedUser = { ...user, must_change_password: false };
        if (setUser) setUser(updatedUser);
        localStorage.setItem('user', JSON.stringify(updatedUser));
        staffPasswordUtils.clearPasswordFlag([user.id, user.login_id, user.username, user.employee_id, user.email]);

        showToast?.(res.message || 'Password updated securely in database! Welcome to your Staff Dashboard.', 'success');
      } catch (err) {
        console.error('Password change error:', err);
        const parsed = parseApiError(err, 'Failed to update password. Please verify the new password meets policy.');
        setErrorMsg(parsed.message);
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 relative overflow-hidden font-sans">
        <div 
          className="absolute inset-0 pointer-events-none opacity-40"
          style={{
            backgroundImage: 'radial-gradient(rgba(245, 158, 11, 0.25) 1.2px, transparent 1.2px)',
            backgroundSize: '24px 24px',
          }}
        />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl relative z-10 space-y-5">
          <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold border border-amber-200 shrink-0">
              <ShieldCheck className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 tracking-tight">Mandatory Password Change</h3>
              <p className="text-xs text-slate-500 font-medium">
                Initial login or temporary password reset detected.
              </p>
            </div>
          </div>

          <div className="p-3 bg-amber-50/90 border border-amber-200 rounded-2xl text-xs text-amber-950 font-medium leading-relaxed">
            🔒 <strong>Security Policy:</strong> For GoOnStay compliance, temporary passwords cannot be used to access the operational console. Please choose a secure personal password.
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleMandatoryPasswordSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                New Secure Password
              </label>
              <div className="relative">
                <input
                  type={showNewPass ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters (e.g. MySecPass@2026)"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium focus:bg-white focus:border-amber-500 outline-none pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass(!showNewPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showConfirmPass ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new secure password"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium focus:bg-white focus:border-amber-500 outline-none pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPass(!showConfirmPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all shadow-md shadow-amber-500/20"
              >
                {submitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                <span>Save Password & Unlock Dashboard</span>
              </button>

              <button
                type="button"
                onClick={logout}
                className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out & Return to Login</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
