"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { FiBell } from "react-icons/fi";
import { apiFetch } from "../../../lib/api";
import Blobatar from "./Blobatar";
import Button from "./ui/Button";

function parseJwt(token) {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => `%${(`00${c.charCodeAt(0).toString(16)}`).slice(-2)}`)
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy function, split it before adding features
export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const menuRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [petJumping, setPetJumping] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);

  const triggerPetJump = () => {
    setPetJumping(false);
    requestAnimationFrame(() => setPetJumping(true));
  };

  const links = [
    { href: "/forum", label: "Forum" },
    { href: "/blog", label: "Blog" },
    { href: "/calendar", label: "Calendar" },
    { href: "/about", label: "About us" },
  ];

  // biome-ignore lint/correctness/useExhaustiveDependencies: refresh the stored session when the route changes
  useEffect(() => {
    const syncUser = () => {
      try {
        const rawUser = localStorage.getItem("currentUser");
        const token = localStorage.getItem("accessToken");

        const parsedUser = rawUser ? JSON.parse(rawUser) : null;
        const decodedToken = token ? parseJwt(token) : null;

        if (parsedUser || decodedToken) {
          setUser({ ...(decodedToken || {}), ...(parsedUser || {}) });
        } else {
          setUser(null);
        }
      } catch {
        setUser(null);
      }
    };

    syncUser();
    window.addEventListener("storage", syncUser);
    window.addEventListener("auth-change", syncUser);
    return () => {
      window.removeEventListener("storage", syncUser);
      window.removeEventListener("auth-change", syncUser);
    };
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen || !user) return;

    const uid = user.id || user.sub || user.userId;
    if (!uid) return;

    let active = true;

    apiFetch(`/api/notifications?userId=${encodeURIComponent(String(uid))}`, {
      method: "GET",
    })
      .then((json) => {
        if (active && json?.success) {
          setNotifications(Array.isArray(json.data) ? json.data : []);
        }
      })
      .finally(() => {
        if (active) setNotificationsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [menuOpen, user]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: rebind the click-away handler when the route changes
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [pathname]);

  const handleSignOut = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("currentUser");
      window.dispatchEvent(new Event("auth-change"));
      setUser(null);
      setMenuOpen(false);
      router.push("/login");
    }
  };

  const displayName =
    user?.username ||
    user?.name ||
    user?.fullName ||
    user?.nombre ||
    (user?.email ? user.email.split("@")[0] : "Sin sesión activa");

  const displayEmail = user?.email || "Inicia sesión para ver tu cuenta";
  const roleLabel = user?.role || (user ? "Estudiante IDS" : "Invitado");

  return (
    <header className="w-full bg-[#010736]/90 backdrop-blur-md px-6 md:px-12 py-5 flex items-center justify-between sticky top-0 z-50 border-b border-white/5">
      <div className="flex items-center gap-10">
        <Link
          href="/landingpage"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="shrink-0"
        >
          <Image
            src="/images/racoode-logo.webp"
            alt="Racoode Logo"
            width={180}
            height={48}
            priority
            className="h-12 w-auto object-contain"
          />
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-[17px] font-semibold transition-colors ${
                pathname === link.href
                  ? "text-[#9FA1FF]"
                  : "text-[#FFFAEA] hover:text-[#9FA1FF]"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>

      {/* Lado derecho: Mascota Blobatar + Contact Us + Botón menú */}
      <div className="flex items-center gap-4 md:gap-5 relative" ref={menuRef}>
        <div
          title="¡Hola! Haz clic para que salte"
          className="hidden md:flex items-end w-48 h-11 relative select-none"
        >
          <div className="w-full h-[1.5px] bg-gradient-to-r from-transparent via-[#9FA1FF]/40 to-transparent rounded-full" />

          <button
            type="button"
            onClick={triggerPetJump}
            aria-label="Haz que la mascota salte"
            className="racoode-pet-patrol absolute bottom-1 left-0 cursor-pointer border-0 bg-transparent p-0"
          >
            <div
              onAnimationEnd={() => setPetJumping(false)}
              className={petJumping ? "racoode-pet-jump" : ""}
            >
              <div className="racoode-pet-hop flex flex-col items-center">
                <Blobatar
                  seed={
                    user?.seed ||
                    user?.email ||
                    user?.username ||
                    "racoode-pet"
                  }
                  size={36}
                  interactive={true}
                />
                <div className="w-5 h-1 rounded-full bg-black/45 blur-[1px] -mt-0.5" />
              </div>
            </div>
          </button>
        </div>

        <Button href="#contact" variant="outline" size="sm">
          Contact us
        </Button>

        <button
          type="button"
          onClick={() => {
            if (!menuOpen) setNotificationsLoading(true);
            setMenuOpen((prev) => !prev);
          }}
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú de cuenta"}
          aria-expanded={menuOpen}
          className="relative w-9 h-9 flex items-center justify-center rounded-lg text-[#FFFAEA] hover:text-[#9FA1FF] hover:bg-white/5 transition-colors cursor-pointer"
        >
          <span
            className={`absolute h-[2.5px] w-6 rounded-full bg-current transition-all duration-300 ease-in-out ${
              menuOpen ? "rotate-45 translate-y-0" : "-translate-y-[5px]"
            }`}
          />
          <span
            className={`absolute h-[2.5px] w-6 rounded-full bg-current transition-all duration-300 ease-in-out ${
              menuOpen ? "-rotate-45 translate-y-0" : "translate-y-[5px]"
            }`}
          />
          {notifications.length > 0 && !menuOpen && (
            <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-[#9747FF] ring-2 ring-[#010736]" />
          )}
        </button>

        {menuOpen && (
          <div className="font-jost absolute right-0 top-14 w-80 rounded-2xl bg-[#070E4A] border border-[#9FA1FF]/40 shadow-[0_20px_50px_rgba(0,0,0,0.65)] p-4 text-[#FFFAEA] z-50">
            <p className="text-xs font-medium text-[#9FA1FF] px-2 mb-2">
              Actualmente en
            </p>

            <div className="flex items-center gap-3.5 p-3 rounded-xl border-2 border-[#9747FF] bg-[#010736]/80">
              <Blobatar
                seed={
                  user?.seed || user?.email || user?.username || "guest"
                }
                size={48}
                className="rounded-full bg-[#010736] p-0.5"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[17px] font-bold text-[#FFFAEA] truncate leading-tight">
                  {displayName}
                </p>
                <p className="text-xs text-[#9FA1FF] font-medium mt-0.5">
                  {roleLabel}
                </p>
                <p className="text-xs text-[#FFFAEA]/75 truncate mt-0.5">
                  {displayEmail}
                </p>
              </div>
            </div>

            {user && (
              <div className="mt-3">
                <p className="flex items-center gap-1.5 text-xs font-medium text-[#9FA1FF] px-2 mb-2">
                  <FiBell className="w-3.5 h-3.5" />
                  Notificaciones
                </p>

                {notificationsLoading ? (
                  <p className="px-2 text-xs text-[#FFFAEA]/60">Cargando...</p>
                ) : notifications.length === 0 ? (
                  <p className="px-2 text-xs text-[#FFFAEA]/60">
                    No tienes notificaciones nuevas.
                  </p>
                ) : (
                  <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                    {notifications.slice(0, 5).map((notification) => (
                      <div
                        key={notification.id}
                        className="rounded-xl bg-[#9FA1FF]/10 border border-[#9FA1FF]/20 px-3 py-2"
                      >
                        <p className="text-sm font-semibold text-[#FFFAEA] truncate">
                          {notification.title}
                        </p>
                        <p className="text-xs text-[#FFFAEA]/70 line-clamp-2">
                          {notification.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="my-3 h-px bg-[#9FA1FF]/20" />

            <div className="flex md:hidden flex-col gap-1 pb-2 mb-2 border-b border-[#9FA1FF]/20">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className={`px-3 py-2 rounded-xl text-[16px] font-semibold transition-colors ${
                    pathname === link.href
                      ? "bg-[#9FA1FF]/20 text-[#9FA1FF]"
                      : "text-[#FFFAEA] hover:bg-[#9FA1FF]/10"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>

            <div className="flex flex-col gap-1">
              <Link
                href="/settings"
                onClick={() => setMenuOpen(false)}
                className="w-full text-left px-3 py-2.5 rounded-xl text-[17px] font-semibold text-[#FFFAEA] hover:bg-[#9FA1FF]/20 hover:text-[#9FA1FF] transition-colors"
              >
                Configuración
              </Link>

              {user ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-[17px] font-semibold text-[#FFFAEA] hover:bg-red-500/20 hover:text-red-300 transition-colors cursor-pointer"
                >
                  Salir
                </button>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-[17px] font-semibold text-[#9FA1FF] hover:bg-[#9FA1FF]/20 transition-colors"
                >
                  Iniciar sesión
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}