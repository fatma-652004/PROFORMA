import { Outlet, Link, useLocation, Navigate } from "react-router";
import { Bell, GraduationCap, LayoutDashboard, Menu, User, Calendar, ClipboardList, FileCheck, FolderSearch, Users, FileText } from "lucide-react";
import { useState } from "react";
import { useAuth, getRoleLabel } from "../context/AuthContext";

export function Root() {
  const { user } = useAuth();

  // 🔒 Redirect to login if not authenticated
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { hasAccess } = useAuth();

  const allNavItems = [
    { path: "/rappels", label: "Rappels", icon: Bell, access: true },
    { path: "/convocations", label: "Convocations", icon: Calendar, access: true },
    { path: "/gestion-convocations", label: "Gestion Convocations", icon: ClipboardList, access: hasAccess('manage_trainings') },
    { path: "/formation", label: "Action de Formation", icon: GraduationCap, access: true },
    { path: "/mes-f001", label: "Mes F001", icon: FileText, access: hasAccess('f001') && !hasAccess('manage_trainings') },
    { path: "/consultation-f001", label: "Consultation F001", icon: FileCheck, access: hasAccess('manage_trainings') },
    { path: "/gestion-formulaires", label: "Gestion Formulaires", icon: FolderSearch, access: hasAccess('manage_forms') },
    { path: "/gestion-employes", label: "Liste des employés", icon: Users, access: hasAccess('manage_employees') },
    { path: "/tableaux-de-bord", label: "Tableaux de Bord", icon: LayoutDashboard, access: hasAccess('dashboards') },
  ];

  const navItems = allNavItems.filter(item => item.access);

  const isActive = (path: string) => {
    if (path === "/rappels" && (location.pathname === "/" || location.pathname === "/rappels")) {
      return true;
    }
    return location.pathname === path;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            {/* Logo — always visible */}
            <div className="flex-shrink-0 flex items-center">
              <div className="flex items-center gap-3 py-2">
                <div className="bg-white rounded-lg p-2 shadow-sm border border-gray-100">
                  <img
                    src="logo-stip.png"
                    alt="AMINE Logo"
                    className="h-12 w-auto object-contain"
                    style={{ filter: 'brightness(1.05) contrast(1.1)' }}
                  />
                </div>
              </div>
            </div>

            {/* Desktop nav + user */}
            <div className="hidden md:flex flex-1 min-w-0 items-center gap-4 justify-end">
              <nav className="flex items-center gap-1 overflow-x-auto flex-nowrap max-w-full">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.path);
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors text-sm whitespace-nowrap flex-shrink-0 ${
                        active
                          ? 'text-white font-medium'
                          : 'text-gray-700 hover:bg-gray-100'
                      }`}
                      style={active ? { backgroundColor: '#D71F28' } : {}}
                    >
                      <Icon className="size-5 flex-shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
              
              {user && (
                <Link
                  to="/profil"
                  className="flex-shrink-0 flex items-center gap-2 pl-4 border-l border-gray-200 hover:bg-gray-50 px-3 py-2 rounded-lg transition-colors"
                >
                  <User className="size-5 text-gray-600 flex-shrink-0" />
                  <div className="text-sm whitespace-nowrap">
                    <div className="font-medium text-gray-900">{user.name}</div>
                    <div className="text-gray-500 text-xs">{getRoleLabel(user.role)}</div>
                  </div>
                </Link>
              )}
            </div>

            {/* Mobile menu button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden flex-shrink-0 p-2 rounded-lg hover:bg-gray-100"
            >
              <Menu className="size-6 text-gray-700" />
            </button>
          </div>

          {/* Mobile Navigation */}
          {mobileMenuOpen && (
            <nav className="md:hidden py-4 border-t border-gray-200 space-y-2">
              {user && (
                <div className="flex items-center gap-2 px-4 py-2 mb-4 bg-gray-50 rounded-lg">
                  <User className="size-5 text-gray-600" />
                  <div className="text-sm flex-1">
                    <div className="font-medium text-gray-900">{user.name}</div>
                    <div className="text-gray-500 text-xs">{getRoleLabel(user.role)}</div>
                  </div>
                </div>
              )}
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                      active
                        ? 'text-white font-medium'
                        : 'text-gray-700 hover:bg-gray-100'
                    }`}
                    style={active ? { backgroundColor: '#D71F28' } : {}}
                  >
                    <Icon className="size-5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
