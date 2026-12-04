import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ChevronDown, ChevronRight, LogOut,
  LayoutDashboard, Hotel, HelpCircle, X,
  PanelLeftClose, PanelLeftOpen
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/**
 * Professional Widescreen & Mobile Responsive Sidebar Navigation
 * - Supports collapse/expand toggle from top header with persistent state
 * - GoOnStay Logo remains prominently displayed in both collapsed and expanded states
 * - Supports default crisp light theme and Five-Star Luxury Dark Charcoal & Metallic Gold theme ('luxury')
 * - Automatically provides persistent desktop sidebar (lg+) and mobile slide-over drawer (<lg)
 */
const Sidebar = ({
  menuGroups = [],
  activeTab = '',
  onSelectTab,
  onHeaderClick,
  title = 'Admin Panel',
  subtitle = 'Super Master Controls',
  badgeText = 'FULL ACCESS',
  variant = 'default', // 'default' | 'luxury'
  mobileOpen = false,
  setMobileOpen = () => {}
}) => {
  const { user, logout } = useAuth();
  const location = useLocation();

  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('goonstay_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const [expandedGroups, setExpandedGroups] = useState(() => {
    const initial = {};
    menuGroups.forEach((group, idx) => {
      initial[group.id || idx] = true;
    });
    return initial;
  });

  const isLuxury = variant === 'luxury';

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && setMobileOpen) {
        setMobileOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen, setMobileOpen]);

  const toggleCollapse = () => {
    setIsCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('goonstay_sidebar_collapsed', next ? 'true' : 'false');
      } catch (err) {}
      return next;
    });
  };

  const toggleGroup = (groupId) => {
    setExpandedGroups(prev => ({
      ...prev,
      [groupId]: !prev[groupId]
    }));
  };

  const handleItemSelect = (id, filter) => {
    if (onSelectTab) {
      onSelectTab(id, filter);
    }
    if (setMobileOpen) {
      setMobileOpen(false);
    }
  };

  const handleHeaderClick = () => {
    if (onHeaderClick) {
      onHeaderClick();
    } else if (onSelectTab) {
      onSelectTab('OVERVIEW', '');
    }
    if (setMobileOpen) {
      setMobileOpen(false);
    }
  };

  const renderContent = (isMobile = false) => {
    const collapsedMode = !isMobile && isCollapsed;

    return (
      <>
        {/* Sidebar Header - Top with Collapse/Expand Toggle and Logo */}
        {collapsedMode ? (
          <div
            className={`py-3 px-2 flex flex-col items-center justify-center border-b shrink-0 transition-all ${
              'bg-white border-slate-100'
            }`}
          >
            {/* Logo / Profile Box - Clicking opens sidebar */}
            <button
              type="button"
              onClick={() => setIsCollapsed(false)}
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-transform hover:scale-105 overflow-hidden ${
                'bg-transparent border-0'
              }`}
              title="Open Sidebar"
              aria-label="Open Sidebar"
            >
              <img src="/home-logo.png" alt="GoOnStay Logo" className="w-6 h-6 object-contain" />
            </button>
          </div>
        ) : (
          <div
            className={`p-3.5 flex items-center justify-between border-b shrink-0 ${
              'bg-white border-slate-100'
            }`}
          >
            <div
              onClick={handleHeaderClick}
              className="flex items-center gap-2.5 cursor-pointer group flex-1 min-w-0"
              title="Go to Executive Overview"
            >
              <div
                className={`w-8.5 h-8.5 rounded-xl flex items-center justify-center shrink-0 transition-transform overflow-hidden group-hover:scale-105 ${
                  'bg-transparent border-0'
                }`}
              >
                <img src="/home-logo.png" alt="GoOnStay Logo" className="w-7 h-7 object-contain" />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  className={`text-[15px] font-black tracking-tight truncate transition-colors leading-tight ${
                    'text-slate-900 group-hover:text-[#8B63B5]'
                  }`}
                >
                  {title}
                </h2>
                {badgeText && (
                  <div className="mt-0.5 flex items-center">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[8.5px] font-black uppercase tracking-wider whitespace-nowrap inline-flex items-center leading-none ${
                        'bg-[#F4EFFA] text-[#8B63B5] border border-[#E4D7F5]'
                      }`}
                    >
                      {badgeText}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Close Button on Mobile Drawer */}
            {isMobile && (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className={`p-1.5 rounded-xl transition-colors cursor-pointer shrink-0 ml-2 ${
                  'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                }`}
                title="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            )}

            {/* Desktop Top Collapse Button */}
            {!isMobile && (
              <button
                type="button"
                onClick={toggleCollapse}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ml-1 outline-none focus:outline-none ${
                  'text-slate-400 hover:text-[#8B63B5] hover:bg-[#F4EFFA]'
                }`}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Menu Groups Accordion Container */}
        <div className={`flex-1 overflow-y-auto no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          collapsedMode ? 'px-1 py-2 flex flex-col items-center space-y-1.5' : 'p-2.5 space-y-2'
        }`}>
          {menuGroups.map((group, gIdx) => {
            const groupId = group.id || `group-${gIdx}`;
            const isExpanded = expandedGroups[groupId] !== false;
            const filteredItems = group.items;

            if (filteredItems.length === 0) return null;

            if (collapsedMode) {
              return (
                <div key={groupId} className="w-full flex flex-col items-center space-y-1">
                  {gIdx > 0 && (
                    <div className={`w-6 my-1.5 border-t ${'border-slate-100'}`} />
                  )}
                  {filteredItems.map((item) => {
                    const Icon = item.icon || LayoutDashboard;
                    const isActive = activeTab === item.id || item.subItems?.some(s => s.id === activeTab);

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleItemSelect(item.id, item.filter)}
                        title={item.label}
                        className={`w-9 h-9 flex items-center justify-center rounded-xl relative cursor-pointer transition-all duration-150 outline-none focus:outline-none select-none ${
                          isActive
                            ? 'bg-gradient-to-r from-[#8E65B8] to-[#A47FD0] text-white shadow-md shadow-[#8E65B8]/25'
                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              );
            }

            return (
              <div key={groupId} className="space-y-1">
                {/* Group Title Accordion Header */}
                {group.title && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(groupId)}
                    className={`w-full flex items-center justify-between px-2.5 pt-2 pb-1 text-[10px] font-black uppercase tracking-wider text-left transition-colors cursor-pointer outline-none focus:outline-none focus:ring-0 active:outline-none focus-visible:outline-none border-0 ring-0 ${
                      'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    <span>{group.title}</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      isExpanded ? 'rotate-0' : '-rotate-90'
                    }`} />
                  </button>
                )}

                {/* Sub-menu Items */}
                {isExpanded && (
                  <div className="space-y-1">
                    {filteredItems.map((item) => {
                      const Icon = item.icon || LayoutDashboard;
                      const isActive = activeTab === item.id || item.subItems?.some(s => s.id === activeTab);

                      return (
                        <div key={item.id} className="space-y-0.5">
                          {/* Main Menu Button */}
                          <button
                            type="button"
                            onClick={() => handleItemSelect(item.id, item.filter)}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-normal text-left cursor-pointer transition-colors duration-150 outline-none focus:outline-none focus:ring-0 active:outline-none focus-visible:outline-none border-0 ring-0 select-none ${
                              isActive
                                ? 'bg-gradient-to-r from-[#8E65B8] to-[#A47FD0] text-white shadow-md shadow-[#8E65B8]/25 font-normal'
                                : 'text-black hover:text-black hover:bg-slate-50 font-normal'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1 pr-2">
                              <Icon className={`w-4 h-4 shrink-0 transition-colors ${
                                isActive
                                  ? 'text-white'
                                  : 'text-black'
                              }`} />
                              <span className="truncate text-left">{item.label}</span>
                            </div>
                          </button>

                          {/* Dropdown nested sub-items if present */}
                          {item.subItems && isActive && (
                            <div className={`ml-4 pl-2 space-y-0.5 my-1 border-l ${
                              'border-slate-200'
                            }`}>
                              {item.subItems.map((sub) => {
                                const isSubActive = activeTab === sub.id && (!sub.filter || sub.filterActive);
                                const SubIcon = sub.icon || ChevronRight;

                                return (
                                  <button
                                    type="button"
                                    key={sub.id}
                                    onClick={() => handleItemSelect(sub.id, sub.filter)}
                                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-normal transition-colors duration-150 text-left cursor-pointer outline-none focus:outline-none focus:ring-0 active:outline-none focus-visible:outline-none border-0 ring-0 ${
                                      isSubActive
                                        ? 'bg-[#F4EFFA] text-[#8B63B5] font-normal border border-[#E4D7F5]'
                                        : 'text-black hover:text-black hover:bg-slate-50 font-normal'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                      <SubIcon className="w-3 h-3 shrink-0" />
                                      <span className="truncate text-left">{sub.label}</span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Sidebar User Profile Card Footer */}
        <div
          className={`border-t shrink-0 ${
            'bg-[#F8F9FB] border-slate-100'
          } ${collapsedMode ? 'p-2 flex flex-col items-center gap-1.5' : 'p-3'}`}
        >
          {collapsedMode ? (
            <>
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs shrink-0 cursor-pointer transition-transform hover:scale-105 ${
                  'bg-gradient-to-br from-[#8E65B8] to-[#A47FD0] text-white shadow-xs'
                }`}
                title="Open Sidebar"
              >
                {user?.username?.charAt(0).toUpperCase() || 'A'}
              </button>
              <button
                type="button"
                onClick={logout}
                className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer outline-none focus:outline-none ${
                  'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                }`}
                title="Log out"
                aria-label="Log out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div
              className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                'bg-white border-slate-200/80 shadow-2xs'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${
                    'bg-gradient-to-br from-[#8E65B8] to-[#A47FD0] text-white shadow-xs'
                  }`}
                >
                  {user?.username?.charAt(0).toUpperCase() || 'A'}
                </div>
                <div className="min-w-0">
                  <div className={`text-xs font-bold truncate ${'text-slate-900'}`}>
                    @{user?.login_id || user?.username || 'admin'}
                  </div>
                  <div className={`text-[10px] font-medium uppercase truncate ${'text-[#8B63B5]'}`}>
                    {user?.isStaff
                      ? `${user?.department_name || user?.department_code || 'STAFF'} (${user?.employee_id || 'STAFF'})`
                      : (user?.role || 'SUPER_ADMIN')}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={logout}
                className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer outline-none focus:outline-none focus:ring-0 active:outline-none focus-visible:outline-none border-0 ring-0 ${
                  'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                }`}
                title="Log out"
                aria-label="Log out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </>
    );
  };

  return (
    <>
      {/* Desktop Persistent Sidebar (Screens >= lg) */}
      <aside
        className={`hidden lg:flex sticky top-0 z-40 h-screen flex-col shrink-0 font-sans select-none transition-all duration-300 ease-in-out ${
          isCollapsed ? 'w-[58px]' : 'w-56'
        } ${
          'bg-white border-r border-slate-100 text-slate-800'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer Slide-Over (Screens < lg) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop overlay with blur */}
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity duration-300"
            onClick={() => setMobileOpen(false)}
          />

          {/* Drawer Sidebar */}
          <aside
            className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] flex flex-col shadow-2xl font-sans select-none transition-all duration-300 overflow-y-auto ${
              'bg-white border-r border-slate-100 text-slate-800'
            }`}
          >
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};

export default Sidebar;
