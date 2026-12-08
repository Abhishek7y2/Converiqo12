"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Crown,
  Users,
  User as UserIcon,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  BarChart2,
  MessageCircle,
  Sparkles,
  AlertCircle,
  KeyRound,
  CheckCircle2,
  Info,
} from "lucide-react";
import DemoAuthService, {
  DemoRole,
  DEMO_ACCOUNTS,
  validateLoginForm,
} from "@/services/demoAuth";

export default function EnterpriseLoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnUrl = searchParams.get("returnUrl") || "/hub";

  // Form State
  const [selectedRole, setSelectedRole] = useState<DemoRole>("admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // Validation & UI State
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [forgotPasswordMessage, setForgotPasswordMessage] = useState<string | null>(null);
  const [ssoMessage, setSsoMessage] = useState<string | null>(null);

  // Initialize remembered email and verify session
  useEffect(() => {
    const authService = DemoAuthService.getInstance();
    if (authService.isAuthenticated()) {
      // Validate safe return URL to prevent open redirect
      const safeTarget = returnUrl.startsWith("/") && !returnUrl.startsWith("//") ? returnUrl : "/hub";
      router.replace(safeTarget);
      return;
    }

    const savedEmail = authService.getRememberedEmail();
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
      // Auto-detect role for remembered email if matches
      if (savedEmail === DEMO_ACCOUNTS.admin.email) setSelectedRole("admin");
      else if (savedEmail === DEMO_ACCOUNTS.user.email) setSelectedRole("user");
      else if (savedEmail === DEMO_ACCOUNTS.member.email) setSelectedRole("member");
    }
  }, [router, returnUrl]);

  // Real-time Email Validation
  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setEmail(val);
    setAuthError(null);

    if (emailError) {
      const validation = validateLoginForm(val, password || "dummyPass123");
      setEmailError(validation.emailError || null);
    }
  };

  const handleEmailBlur = () => {
    if (email.length > 0) {
      const validation = validateLoginForm(email, password || "dummyPass123");
      setEmailError(validation.emailError || null);
    }
  };

  // Real-time Password Validation
  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setPassword(val);
    setAuthError(null);

    if (passwordError) {
      const validation = validateLoginForm(email || "dummy@test.com", val);
      setPasswordError(validation.passwordError || null);
    }
  };

  const handlePasswordBlur = () => {
    if (password.length > 0) {
      const validation = validateLoginForm(email || "dummy@test.com", password);
      setPasswordError(validation.passwordError || null);
    }
  };

  // Quick-Fill Demo Helpers
  const handleQuickFill = (role: DemoRole) => {
    setSelectedRole(role);
    const account = DEMO_ACCOUNTS[role];
    setEmail(account.email);
    setPassword(account.password);
    setEmailError(null);
    setPasswordError(null);
    setAuthError(null);
  };

  // Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return; // Prevent duplicate submissions

    // Validate fields before submitting
    const validation = validateLoginForm(email, password);
    setEmailError(validation.emailError || null);
    setPasswordError(validation.passwordError || null);

    if (!validation.isValid) {
      return;
    }

    setIsLoading(true);
    setAuthError(null);

    // Simulated short network delay for enterprise feel
    await new Promise((resolve) => setTimeout(resolve, 600));

    const authService = DemoAuthService.getInstance();
    const result = await authService.login(selectedRole, email, password, rememberMe);

    if (result.success) {
      // Clear password field immediately after successful authentication
      setPassword("");

      // Validate internal safe return URL
      const target = returnUrl.startsWith("/") && !returnUrl.startsWith("//") ? returnUrl : "/hub";
      router.push(target);
    } else {
      setIsLoading(false);
      setAuthError(result.error || "Authentication failed. Please verify your credentials.");
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#050816] text-white flex flex-col lg:flex-row overflow-x-hidden selection:bg-blue-600 selection:text-white">
      {/* ─────────────────────────────────────────────────────────────
          LEFT BRANDING HERO SECTION (Cosmic Dark Navy & Violet Glow)
         ───────────────────────────────────────────────────────────── */}
      <div className="relative w-full lg:w-[50%] xl:w-[52%] p-6 sm:p-10 lg:p-14 xl:p-16 flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#090E26] via-[#060919] to-[#040612]">
        {/* Ambient Neon Radial Backlights */}
        <div
          className="pointer-events-none absolute -top-32 -left-32 w-96 h-96 rounded-full opacity-35 blur-[120px]"
          style={{ background: "radial-gradient(circle, #3B82F6 0%, transparent 70%)" }}
        />
        <div
          className="pointer-events-none absolute bottom-10 -right-20 w-[480px] h-[480px] rounded-full opacity-30 blur-[130px]"
          style={{ background: "radial-gradient(circle, #8B5CF6 0%, #3B82F6 30%, transparent 70%)" }}
        />
        <div
          className="pointer-events-none absolute top-1/2 left-1/3 w-80 h-80 rounded-full opacity-20 blur-[100px]"
          style={{ background: "radial-gradient(circle, #6366F1 0%, transparent 70%)" }}
        />

        {/* Top: ORBIT Enterprise Logo & Badge */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 shadow-lg shadow-blue-500/25 ring-1 ring-white/20">
            <svg
              className="h-6 w-6 text-white"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M15.5 8.5a5 5 0 1 0 0 7" />
            </svg>
          </div>
          <span className="text-2xl font-bold tracking-tight text-white font-sans">
            ORBIT
          </span>
          <span className="rounded-full border border-blue-400/30 bg-blue-500/10 px-2.5 py-0.5 text-xs font-semibold text-blue-300 backdrop-blur-sm">
            Enterprise
          </span>
        </div>

        {/* Center: Hero Heading & Feature Cards */}
        <div className="relative z-10 mt-10 lg:mt-8 space-y-6 max-w-xl">
          <h1 className="text-3xl sm:text-4xl xl:text-5xl font-extrabold tracking-tight leading-[1.15] text-white">
            One Platform for CRM, WhatsApp &amp; AI
          </h1>
          <p className="text-sm sm:text-base text-slate-300 font-normal leading-relaxed">
            Manage customer relationships, conversations and AI workflows – all
            in one enterprise workspace.
          </p>

          {/* 3 Core Feature Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
            {/* Feature 1: CRM */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur-md transition-all hover:bg-white/[0.07] hover:border-blue-500/30">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/20 text-blue-400 ring-1 ring-blue-500/30 mb-2.5">
                <BarChart2 className="h-5 w-5" />
              </div>
              <h2 className="text-sm font-bold text-white">CRM</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Leads, Deals, Customers
              </p>
            </div>

            {/* Feature 2: WhatsApp */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur-md transition-all hover:bg-white/[0.07] hover:border-emerald-500/30">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/30 mb-2.5">
                <MessageCircle className="h-5 w-5" />
              </div>
              <h2 className="text-sm font-bold text-white">WhatsApp</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Business Conversations
              </p>
            </div>

            {/* Feature 3: AI */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur-md transition-all hover:bg-white/[0.07] hover:border-indigo-500/30">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400 ring-1 ring-indigo-500/30 mb-2.5">
                <Sparkles className="h-5 w-5" />
              </div>
              <h2 className="text-sm font-bold text-white">AI</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Assistants, Automation, Insights
              </p>
            </div>
          </div>
        </div>

        {/* Bottom: 3D Angled Glowing Laptop Mockup */}
        <div className="relative z-10 mt-8 hidden sm:block">
          <div className="relative mx-auto max-w-[460px] perspective-[1000px]">
            {/* Luminous Neon Violet Glow Underneath Laptop */}
            <div
              className="absolute -bottom-6 left-1/2 -translate-x-1/2 w-[85%] h-12 opacity-80 blur-xl rounded-full"
              style={{
                background:
                  "radial-gradient(ellipse at center, rgba(168, 85, 247, 0.65) 0%, rgba(99, 102, 241, 0.45) 50%, transparent 80%)",
              }}
            />

            {/* Angled Isometric Laptop Shell */}
            <div
              className="relative rounded-t-xl border border-slate-700/80 bg-slate-900 shadow-2xl transition-transform duration-500"
              style={{
                transform: "rotateX(12deg) rotateY(-10deg) rotateZ(2deg)",
                transformStyle: "preserve-3d",
              }}
            >
              {/* Laptop Screen Bezel */}
              <div className="rounded-t-lg bg-black p-2 ring-1 ring-white/10">
                {/* Screen Content: ORBIT Enterprise Dashboard */}
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-md bg-[#0F172A] p-2.5 text-[9px] text-slate-300">
                  {/* Dashboard Header Bar */}
                  <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 mb-2">
                    <div className="flex items-center gap-1.5">
                      <div className="h-2 w-2 rounded-full bg-blue-500" />
                      <span className="font-semibold text-white text-[10px]">
                        ORBIT Analytics
                      </span>
                    </div>
                    <div className="flex gap-1 text-[8px] text-slate-400">
                      <span className="rounded bg-slate-800 px-1 py-0.5">Weekly</span>
                      <span className="rounded bg-blue-600/30 text-blue-300 px-1 py-0.5">Realtime</span>
                    </div>
                  </div>

                  {/* Dashboard Body Grid */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {/* Stat Card 1 */}
                    <div className="rounded bg-slate-800/80 p-1.5 border border-slate-700/40">
                      <span className="text-[8px] text-slate-400">Active Leads</span>
                      <p className="font-bold text-white text-[11px]">835</p>
                      <span className="text-[7px] text-emerald-400">↑ 14.2%</span>
                    </div>

                    {/* Stat Card 2 */}
                    <div className="rounded bg-slate-800/80 p-1.5 border border-slate-700/40">
                      <span className="text-[8px] text-slate-400">Conversions</span>
                      <p className="font-bold text-white text-[11px]">335</p>
                      <span className="text-[7px] text-blue-400">↑ 8.6%</span>
                    </div>

                    {/* Stat Card 3 */}
                    <div className="rounded bg-slate-800/80 p-1.5 border border-slate-700/40">
                      <span className="text-[8px] text-slate-400">Response Rate</span>
                      <p className="font-bold text-white text-[11px]">98.4%</p>
                      <span className="text-[7px] text-indigo-400">Optimal</span>
                    </div>
                  </div>

                  {/* Wave Trendline Area Mockup */}
                  <div className="mt-2 rounded bg-slate-800/50 p-1.5 border border-slate-700/30">
                    <div className="flex justify-between text-[8px] text-slate-400 mb-1">
                      <span>Live Pipeline Growth</span>
                      <span className="text-emerald-400 font-medium">99.8% SLA</span>
                    </div>
                    <svg className="w-full h-11" viewBox="0 0 200 45" fill="none">
                      <defs>
                        <linearGradient id="laptopGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.45" />
                          <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M0 35 Q 35 15, 70 25 T 140 12 T 200 8 L 200 45 L 0 45 Z"
                        fill="url(#laptopGrad)"
                      />
                      <path
                        d="M0 35 Q 35 15, 70 25 T 140 12 T 200 8"
                        stroke="#60A5FA"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Laptop Keyboard Base & Hinge */}
              <div className="h-3 rounded-b-md bg-gradient-to-r from-slate-700 via-slate-600 to-slate-800 shadow-md">
                <div className="mx-auto h-0.5 w-14 rounded-full bg-slate-400/60 mt-1" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          RIGHT ENTERPRISE LOGIN CARD SECTION (Crisp White Card)
         ───────────────────────────────────────────────────────────── */}
      <div className="relative w-full lg:w-[50%] xl:w-[48%] flex items-center justify-center p-4 sm:p-6 lg:p-10 bg-[#F1F5F9] text-slate-900">
        <div className="w-full max-w-[560px] rounded-3xl bg-white p-6 sm:p-8 md:p-10 shadow-2xl shadow-slate-900/10 border border-slate-100 transition-all">
          {/* Header */}
          <div className="text-center mb-6">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 font-sans">
              Welcome to ORBIT Enterprise
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-500 font-medium">
              Choose your login type and access your workspace
            </p>
          </div>

          {/* 3-Role Segmented Selector */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 mb-4">
            {/* 1. Admin Option */}
            <button
              type="button"
              onClick={() => {
                setSelectedRole("admin");
                setAuthError(null);
              }}
              className={`relative flex flex-col items-center justify-center rounded-2xl p-2.5 sm:p-3 text-center transition-all cursor-pointer ${
                selectedRole === "admin"
                  ? "bg-gradient-to-br from-[#1E40AF] via-[#1D4ED8] to-[#2563EB] text-white shadow-lg shadow-blue-600/30 scale-[1.02]"
                  : "bg-slate-50 text-slate-700 border border-slate-200/80 hover:bg-slate-100/90 hover:border-slate-300"
              }`}
            >
              <Crown
                className={`h-5 w-5 mb-1.5 ${
                  selectedRole === "admin" ? "text-amber-300" : "text-slate-500"
                }`}
              />
              <span className="text-xs font-bold leading-tight">Login as Admin</span>
              <span
                className={`text-[10px] mt-0.5 leading-tight ${
                  selectedRole === "admin" ? "text-blue-100" : "text-slate-400"
                }`}
              >
                Full platform access
              </span>
            </button>

            {/* 2. User Option */}
            <button
              type="button"
              onClick={() => {
                setSelectedRole("user");
                setAuthError(null);
              }}
              className={`relative flex flex-col items-center justify-center rounded-2xl p-2.5 sm:p-3 text-center transition-all cursor-pointer ${
                selectedRole === "user"
                  ? "bg-gradient-to-br from-[#1E40AF] via-[#1D4ED8] to-[#2563EB] text-white shadow-lg shadow-blue-600/30 scale-[1.02]"
                  : "bg-slate-50 text-slate-700 border border-slate-200/80 hover:bg-slate-100/90 hover:border-slate-300"
              }`}
            >
              <Users
                className={`h-5 w-5 mb-1.5 ${
                  selectedRole === "user" ? "text-blue-200" : "text-slate-500"
                }`}
              />
              <span className="text-xs font-bold leading-tight">Login as User</span>
              <span
                className={`text-[10px] mt-0.5 leading-tight ${
                  selectedRole === "user" ? "text-blue-100" : "text-slate-400"
                }`}
              >
                Manage &amp; operate
              </span>
            </button>

            {/* 3. Member Option */}
            <button
              type="button"
              onClick={() => {
                setSelectedRole("member");
                setAuthError(null);
              }}
              className={`relative flex flex-col items-center justify-center rounded-2xl p-2.5 sm:p-3 text-center transition-all cursor-pointer ${
                selectedRole === "member"
                  ? "bg-gradient-to-br from-[#1E40AF] via-[#1D4ED8] to-[#2563EB] text-white shadow-lg shadow-blue-600/30 scale-[1.02]"
                  : "bg-slate-50 text-slate-700 border border-slate-200/80 hover:bg-slate-100/90 hover:border-slate-300"
              }`}
            >
              <UserIcon
                className={`h-5 w-5 mb-1.5 ${
                  selectedRole === "member" ? "text-blue-200" : "text-slate-500"
                }`}
              />
              <span className="text-xs font-bold leading-tight">Login as Member</span>
              <span
                className={`text-[10px] mt-0.5 leading-tight ${
                  selectedRole === "member" ? "text-blue-100" : "text-slate-400"
                }`}
              >
                Limited access
              </span>
            </button>
          </div>

          {/* Quick-Fill Demo Helpers for Fast Testing */}
          <div className="mb-4 flex items-center justify-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-slate-400 font-medium">Quick Fill:</span>
            <button
              type="button"
              onClick={() => handleQuickFill("admin")}
              className="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
            >
              👑 Fill Admin
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill("user")}
              className="rounded-md bg-slate-100 border border-slate-300 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              👥 Fill User
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill("member")}
              className="rounded-md bg-slate-100 border border-slate-300 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              👤 Fill Member
            </button>
          </div>

          {/* Subtle Divider */}
          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase">
              <span className="bg-white px-3 text-slate-400 font-medium">
                or continue to sign in
              </span>
            </div>
          </div>

          {/* Error Alert Banner */}
          {authError && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-start gap-2.5 animate-in fade-in duration-200">
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium">{authError}</div>
            </div>
          )}

          {/* Feedback Toast for Forgot Password / SSO */}
          {forgotPasswordMessage && (
            <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800 flex items-center justify-between animate-in fade-in duration-200">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-blue-600 shrink-0" />
                <span>{forgotPasswordMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setForgotPasswordMessage(null)}
                className="text-xs text-blue-500 hover:text-blue-800 cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>
          )}

          {ssoMessage && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 flex items-center justify-between animate-in fade-in duration-200">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-amber-600 shrink-0" />
                <span>{ssoMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setSsoMessage(null)}
                className="text-xs text-amber-500 hover:text-amber-800 cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Work Email / Username Input */}
            <div>
              <label
                htmlFor="workEmail"
                className="block text-xs font-semibold text-slate-800 mb-1.5"
              >
                Work Email / Username
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  id="workEmail"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={handleEmailChange}
                  onBlur={handleEmailBlur}
                  placeholder="Enter your email or username"
                  className={`w-full rounded-xl border py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 transition-all focus:outline-none focus:ring-2 ${
                    emailError
                      ? "border-red-500 bg-red-50/20 focus:border-red-500 focus:ring-red-200"
                      : "border-slate-200 bg-slate-50/60 focus:border-blue-600 focus:bg-white focus:ring-blue-100"
                  }`}
                />
              </div>
              {emailError && (
                <p className="mt-1 text-[11px] font-medium text-red-600 flex items-center gap-1">
                  <span>•</span> {emailError}
                </p>
              )}
            </div>

            {/* Password Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForgotPasswordMessage(
                      "Frontend Demo: Use admin123 (Admin), user123 (User), or member123 (Member)."
                    )
                  }
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={handlePasswordChange}
                  onBlur={handlePasswordBlur}
                  placeholder="Enter your password"
                  className={`w-full rounded-xl border py-2.5 pl-10 pr-11 text-sm text-slate-900 placeholder-slate-400 transition-all focus:outline-none focus:ring-2 ${
                    passwordError
                      ? "border-red-500 bg-red-50/20 focus:border-red-500 focus:ring-red-200"
                      : "border-slate-200 bg-slate-50/60 focus:border-blue-600 focus:bg-white focus:ring-blue-100"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {passwordError && (
                <p className="mt-1 text-[11px] font-medium text-red-600 flex items-center gap-1">
                  <span>•</span> {passwordError}
                </p>
              )}
            </div>

            {/* Remember Me Checkbox */}
            <div className="flex items-center">
              <input
                id="rememberMe"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <label
                htmlFor="rememberMe"
                className="ml-2 text-xs font-medium text-slate-600 cursor-pointer select-none"
              >
                Remember me for 30 days
              </label>
            </div>

            {/* Sign In CTA Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-xl bg-gradient-to-r from-[#2563EB] via-[#3B82F6] to-[#4F46E5] py-3 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:opacity-95 hover:shadow-blue-500/35 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <svg
                    className="h-4 w-4 animate-spin text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v8H4z"
                    />
                  </svg>
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Social / SSO Section */}
          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase">
              <span className="bg-white px-3 text-slate-400 font-medium">
                or sign in with
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {/* Google SSO */}
            <button
              type="button"
              onClick={() =>
                setSsoMessage("Google SSO is in development. Please use the demo accounts above.")
              }
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 px-2 text-xs font-semibold text-slate-700 transition-all hover:bg-slate-50 hover:border-slate-300 cursor-pointer"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Google</span>
            </button>

            {/* Microsoft SSO */}
            <button
              type="button"
              onClick={() =>
                setSsoMessage("Microsoft SSO is in development. Please use the demo accounts above.")
              }
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 px-2 text-xs font-semibold text-slate-700 transition-all hover:bg-slate-50 hover:border-slate-300 cursor-pointer"
            >
              <svg className="h-4 w-4" viewBox="0 0 23 23">
                <path fill="#f35325" d="M1 1h10v10H1z" />
                <path fill="#81bc06" d="M12 1h10v10H12z" />
                <path fill="#05a6f0" d="M1 12h10v10H1z" />
                <path fill="#ffba08" d="M12 12h10v10H12z" />
              </svg>
              <span>Microsoft</span>
            </button>

            {/* Enterprise SSO */}
            <button
              type="button"
              onClick={() =>
                setSsoMessage("SAML/SSO is in development. Please use the demo accounts above.")
              }
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 px-2 text-xs font-semibold text-slate-700 transition-all hover:bg-slate-50 hover:border-slate-300 cursor-pointer"
            >
              <KeyRound className="h-4 w-4 text-slate-600" />
              <span>SSO</span>
            </button>
          </div>

          {/* Bottom Trust Badge */}
          <div className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-slate-50 py-2.5 px-3 border border-slate-200/60 text-[11px] font-medium text-slate-500 text-center">
            <ShieldCheck className="h-4 w-4 text-blue-600 shrink-0" />
            <span className="truncate">
              Enterprise-grade security &nbsp;|&nbsp; Role-based access &nbsp;|&nbsp; Workspace isolation
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
