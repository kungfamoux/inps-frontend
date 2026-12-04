import { useEffect, useState, useRef } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Eye, EyeOff, LockKeyhole, Mail, HelpCircle,
  ClipboardList, BarChart3, Users, GraduationCap, Wallet, MessageSquareText
} from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { motion, AnimatePresence, useMotionValue, useTransform, useSpring } from "framer-motion";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { LoadingButton } from "@/components/shared/LoadingButton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth, type UserType } from "@/contexts/auth-context";
import { SchoolLogo } from "@/components/shared/SchoolLogo";
import { SupportDialog } from "@/components/ui/SupportDialog";
import { StaffRole } from "@/lib/types/common";
import { getDashboardPath } from "@/lib/utils/auth";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required.").email("Enter a valid email address."),
  password: z.string().min(1, "Password is required.").min(6, "Password must contain at least 6 characters."),
});

type LoginValues = z.infer<typeof loginSchema>;

// Ambient mesh gradient layers
const AmbientMesh = () => {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);
    
    const handleChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
    };
    
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  if (prefersReducedMotion) {
    return (
      <div className="absolute inset-0 bg-gradient-to-br from-slate-100 via-blue-50 to-slate-200" />
    );
  }

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Base gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-100 via-blue-50 to-slate-200" />
      
      {/* Floating gradient blobs with GPU acceleration */}
      <motion.div
        className="absolute -top-1/4 -left-1/4 w-[150%] h-[150%] rounded-full bg-gradient-to-br from-primary/15 via-slate-200/40 to-transparent blur-3xl"
        animate={{
          x: [0, 80, -40, 0],
          y: [0, -50, 30, 0],
          scale: [1, 1.2, 0.9, 1],
          rotate: [0, 5, -5, 0],
        }}
        transition={{ duration: 25, repeat: Infinity, ease: "easeInOut" }}
        style={{ willChange: "transform" }}
      />
      
      <motion.div
        className="absolute -bottom-1/4 -right-1/4 w-[150%] h-[150%] rounded-full bg-gradient-to-tl from-slate-300/40 via-primary/10 to-transparent blur-3xl"
        animate={{
          x: [0, -60, 40, 0],
          y: [0, 40, -30, 0],
          scale: [1, 1.25, 0.85, 1],
          rotate: [0, -5, 5, 0],
        }}
        transition={{ duration: 30, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        style={{ willChange: "transform" }}
      />
      
      <motion.div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] h-[80%] rounded-full bg-gradient-to-r from-primary/10 via-slate-100/30 to-transparent blur-2xl"
        animate={{
          rotate: [0, 360],
          scale: [1, 1.1, 0.95, 1],
          x: [0, 20, -20, 0],
          y: [0, -15, 15, 0],
        }}
        transition={{ duration: 35, repeat: Infinity, ease: "linear" }}
        style={{ willChange: "transform" }}
      />
      
      {/* Floating particles */}
      <div className="absolute inset-0 overflow-hidden">
        {[...Array(6)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-2 h-2 rounded-full bg-primary/20"
            style={{
              left: `${10 + i * 15}%`,
              top: `${20 + i * 10}%`,
            }}
            animate={{
              y: [0, -30, 0],
              x: [0, Math.random() * 20 - 10, 0],
              opacity: [0.3, 0.8, 0.3],
              scale: [1, 1.5, 1],
            }}
            transition={{
              duration: 8 + i * 2,
              repeat: Infinity,
              ease: "easeInOut",
              delay: i * 0.5,
            }}
          />
        ))}
      </div>
      
      {/* Subtle grid pattern */}
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: `
          linear-gradient(rgba(59, 130, 246, 0.1) 1px, transparent 1px),
          linear-gradient(90deg, rgba(59, 130, 246, 0.1) 1px, transparent 1px)
        `,
        backgroundSize: '50px 50px'
      }} />
    </div>
  );
};

// Glassmorphic card component
const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`backdrop-blur-md bg-white/60 border border-white/40 rounded-2xl shadow-xl shadow-slate-200/50 ${className}`}>
    {children}
  </div>
);

export default function Login() {
  const navigate = useNavigate();
  const { login, isAuthenticated, isLoading } = useAuth();
  const [accountType, setAccountType] = useState<UserType>("staff");
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [supportDialogOpen, setSupportDialogOpen] = useState(false);
  const [animationDirection, setAnimationDirection] = useState(1);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const isSubmittingRef = useRef(false);
  const hasRedirectedOnMount = useRef(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Check for reduced motion preference
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);
    
    const handleChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
    };
    
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => {
    // Only redirect if:
    // 1. Auth loading is complete (!isLoading)
    // 2. User is authenticated (isAuthenticated)
    // 3. Not currently logging in (!isLoggingIn)
    // 4. Haven't already redirected on mount (!hasRedirectedOnMount.current)
    // This prevents race conditions and infinite loops
    if (!isLoading && isAuthenticated && !isLoggingIn && !hasRedirectedOnMount.current) {
      const storedSession = localStorage.getItem("user_data");
      if (storedSession) {
        const session = JSON.parse(storedSession);
        const sessionUserType = session.userType;

        // Only redirect if the stored user type matches the current account type tab
        if (sessionUserType === accountType) {
          hasRedirectedOnMount.current = true;
          const dashboardPath = getDashboardPath(session.user, accountType);
          navigate(dashboardPath, { replace: true });
        }
      }
    }
  }, [isAuthenticated, isLoading, navigate, isLoggingIn]);

  const onSubmit = async (values: LoginValues) => {
    if (isSubmitting || isLoggingIn || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSubmitError("");
    setIsLoggingIn(true);
    try {
      await login(values.email, values.password, accountType);
      // Note: Navigation is handled by auth context after successful login
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "We could not sign you in. Please try again.");
    } finally {
      setIsLoggingIn(false);
      isSubmittingRef.current = false;
    }
  };

  const handleAccountTypeChange = (value: string) => {
    const newType = value as UserType;
    setAnimationDirection(newType === 'staff' ? -1 : 1);
    setAccountType(newType);
    setSubmitError("");
    reset({ email: "", password: "" });
  };

  return (
    <main className="min-h-screen relative overflow-hidden bg-slate-50">
      {/* Full-bleed ambient mesh */}
      <AmbientMesh />
      
      {/* Content layer */}
      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Header */}
        <header className="px-5 py-6 sm:px-10 lg:px-14 xl:px-20">
          <a href="/" className="inline-flex w-fit items-center gap-3 rounded-xl" aria-label="INPS School Portal home">
            <SchoolLogo size="custom" customSize="size-11" variant="icon" showBackground backgroundClassName="bg-primary text-primary-foreground shadow-sm" forceWhiteBackground />
            <span>
              <span className="block text-base font-extrabold tracking-wide text-slate-900">INPS SCHOOL</span>
              <span className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-600">Management portal</span>
            </span>
          </a>
        </header>

        {/* Main content - centered */}
        <div className="flex-1 flex items-center justify-center px-5 py-8 sm:px-10">
          <div className="w-full max-w-md">
            {/* Welcome section */}
            <motion.div 
              className="mb-8 text-center"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              whileHover={{ scale: 1.02 }}
            >
              <motion.p 
                className="mb-2 text-sm font-bold uppercase tracking-[0.16em] text-primary"
                animate={{ y: [0, -2, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              >
                Secure access
              </motion.p>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Welcome back</h1>
              <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
                Sign in to manage learning, records, and school operations.
              </p>
            </motion.div>

            {/* Role switcher */}
            <motion.div 
              className="mb-6"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
              whileHover={{ scale: 1.01 }}
            >
              <Tabs
                value={accountType}
                onValueChange={handleAccountTypeChange}
                className="w-full"
              >
                <TabsList className="grid h-14 w-full grid-cols-2 rounded-2xl bg-white/40 backdrop-blur-md border border-white/50 p-1.5 shadow-lg shadow-slate-200/50">
                  <TabsTrigger 
                    value="staff" 
                    disabled={isSubmitting} 
                    className="h-11 rounded-xl font-bold text-slate-700 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-primary/90 data-[state=active]:text-primary-foreground shadow-md transition-all duration-300 hover:scale-105 data-[state=active]:scale-105"
                  >
                    Staff login
                  </TabsTrigger>
                  <TabsTrigger 
                    value="parent" 
                    disabled={isSubmitting} 
                    className="h-11 rounded-xl font-bold text-slate-700 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-primary/90 data-[state=active]:text-primary-foreground shadow-md transition-all duration-300 hover:scale-105 data-[state=active]:scale-105"
                  >
                    Parent login
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </motion.div>

            {/* Login form - frameless glassmorphic */}
            <AnimatePresence mode="wait" custom={animationDirection}>
              <motion.div
                key={accountType}
                custom={animationDirection}
                initial={prefersReducedMotion ? false : { opacity: 0, rotateY: 90 * animationDirection }}
                animate={{ opacity: 1, rotateY: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, rotateY: -90 * animationDirection }}
                transition={{ duration: 0.4, ease: "easeOut" }}
                style={{ transformStyle: "preserve-3d" }}
              >
                {submitError && (
                  <Alert variant="destructive" className="mb-5 rounded-xl bg-red-50/80 backdrop-blur-sm border border-red-200">
                    <AlertDescription className="text-red-700">{submitError}</AlertDescription>
                  </Alert>
                )}

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 relative" noValidate>
                  {/* Loading overlay */}
                  {(isSubmitting || isLoggingIn) && (
                    <motion.div
                      className="absolute inset-0 z-50 flex items-center justify-center bg-white/60 backdrop-blur-sm rounded-2xl"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      <div className="flex flex-col items-center gap-3">
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          className="size-12 border-4 border-primary/20 border-t-primary rounded-full"
                        />
                        <p className="text-sm font-semibold text-slate-700">Signing you in...</p>
                      </div>
                    </motion.div>
                  )}
                  
                  {/* Email input */}
                  <motion.div 
                    className="space-y-2"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.2 }}
                    whileHover={{ scale: 1.01 }}
                    whileFocus={{ scale: 1.02 }}
                  >
                    <Label htmlFor="email" className="text-sm font-bold text-slate-800">Email address</Label>
                    <div className="relative group">
                      <Mail className="absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-slate-500 group-focus-within:text-primary transition-colors" aria-hidden="true" />
                      <Input
                        id="email"
                        type="email"
                        autoComplete="email"
                        autoFocus
                        placeholder={accountType === "staff" ? "name@inps.edu.ng" : "parent@example.com"}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? "email-error" : undefined}
                        className="h-14 rounded-xl bg-white/70 backdrop-blur-md border-2 border-white/50 pl-12 text-base font-medium text-slate-900 shadow-lg shadow-slate-200/30 focus:border-primary focus:bg-white/90 focus:shadow-xl focus:shadow-primary/10 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={isSubmitting || isLoggingIn}
                        {...register("email")}
                      />
                    </div>
                    {errors.email && <p id="email-error" className="text-sm font-medium text-red-600">{errors.email.message}</p>}
                  </motion.div>

                  {/* Password input */}
                  <motion.div 
                    className="space-y-2"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.3 }}
                    whileHover={{ scale: 1.01 }}
                    whileFocus={{ scale: 1.02 }}
                  >
                    <Label htmlFor="password" className="text-sm font-bold text-slate-800">Password</Label>
                    <div className="relative group">
                      <LockKeyhole className="absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-slate-500 group-focus-within:text-primary transition-colors" aria-hidden="true" />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        aria-invalid={Boolean(errors.password)}
                        aria-describedby={errors.password ? "password-error" : undefined}
                        className="h-14 rounded-xl bg-white/70 backdrop-blur-md border-2 border-white/50 px-12 text-base font-medium text-slate-900 shadow-lg shadow-slate-200/30 focus:border-primary focus:bg-white/90 focus:shadow-xl focus:shadow-primary/10 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={isSubmitting || isLoggingIn}
                        {...register("password")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        className="absolute right-4 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:bg-white/50 hover:text-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        disabled={isSubmitting || isLoggingIn}
                      >
                        {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                      </button>
                    </div>
                    {errors.password && <p id="password-error" className="text-sm font-medium text-red-600">{errors.password.message}</p>}
                  </motion.div>

                  {/* Forgot password */}
                  <motion.div 
                    className="flex justify-end"
                    initial={prefersReducedMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.3, delay: 0.4 }}
                  >
                    <button
                      type="button"
                      onClick={() => setSupportDialogOpen(true)}
                      className="text-sm font-semibold text-primary hover:text-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={isSubmitting || isLoggingIn}
                    >
                      Forgot password?
                    </button>
                  </motion.div>

                  {/* Sign in button */}
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.5 }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <LoadingButton
                      type="submit"
                      loading={isSubmitting || isLoggingIn}
                      loadingText="Signing you in..."
                      className="h-14 w-full rounded-xl font-bold text-primary-foreground shadow-lg shadow-primary/30 bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 border-0 disabled:opacity-70"
                      disabled={isSubmitting || isLoggingIn}
                    >
                      Sign in
                    </LoadingButton>
                  </motion.div>

                  {/* Contact admin */}
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.6 }}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setSupportDialogOpen(true)}
                      className="w-full h-12 rounded-xl font-semibold bg-white/50 backdrop-blur-md border-2 border-white/50 text-slate-700 hover:bg-white/70 hover:border-slate-300 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={isSubmitting || isLoggingIn}
                    >
                      <HelpCircle className="mr-2 size-4" />
                      Contact Admin
                    </Button>
                  </motion.div>
                </form>
              </motion.div>
            </AnimatePresence>

            {/* Footer */}
            <motion.div 
              className="mt-12 pt-6 border-t border-slate-200/50"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.7 }}
            >
              <div className="text-center space-y-2">
                <p className="text-xs text-slate-500">
                  © {new Date().getFullYear()} International Nursery and Primary School. All rights reserved.
                </p>
                <p className="text-xs text-slate-500">
                  Powered by <span className="font-semibold text-slate-700">Saint Tech Concept</span>
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      <SupportDialog open={supportDialogOpen} onOpenChange={setSupportDialogOpen} />
    </main>
  );
}
