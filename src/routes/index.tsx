import { createFileRoute } from "@tanstack/react-router";
import { useState, lazy, Suspense, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ConsultationDialog } from "@/components/landing/ConsultationDialog";
import { StressTestDialog } from "@/components/landing/StressTestDialog";
import { parseOAuthHash, getSavedToken } from "@/lib/googleFit";
import {
  Brain,
  Cloud,
  Compass,
  Heart,
  Sparkles,
  ArrowRight,
  ClipboardList,
  BarChart3,
  PhoneCall,
  ShieldCheck,
  MessageCircle,
  MapPin,
  Mail,
  Facebook,
  Instagram,
  Twitter,
  Youtube,
  Watch,
} from "lucide-react";
import heroImg from "@/assets/hero-calm.jpg";

const WatchDashboard = lazy(() =>
  import("@/components/landing/WatchDashboard").then((mod) => ({
    default: mod.WatchDashboard,
  }))
);

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Quiet Mind — Stress & overthinking help for students" },
      {
        name: "description",
        content:
          "A calm, judgment-free space for students and young people dealing with stress, anxiety and overthinking. Take a 2-min stress test or book a free 15-min clarity call.",
      },
      {
        name: "keywords",
        content:
          "stress help for students, anxiety help online, overthinking help, mental clarity, free consultation",
      },
      { property: "og:title", content: "Quiet Mind — Clarity for stressed minds" },
      {
        property: "og:description",
        content:
          "Take a free 2-min stress test or book a free 15-min clarity call. No judgment. Just a safe space.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const [bookOpen, setBookOpen] = useState(false);
  const [testOpen, setTestOpen] = useState(false);
  const [fromQuiz, setFromQuiz] = useState(false);
  const [view, setView] = useState<"landing" | "dashboard">("landing");
  const [quizPercentage, setQuizPercentage] = useState<number | null>(null);

  useEffect(() => {
    // Parse Google Fit OAuth parameters if redirected back
    const token = parseOAuthHash();
    if (token || getSavedToken()) {
      setView("dashboard");
    }
  }, []);

  const openBook = (quiz = false) => {
    setFromQuiz(quiz);
    setBookOpen(true);
  };

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      {/* Nav */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-background/70 border-b border-border/50">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center cursor-pointer" onClick={() => setView("landing")}>
            <img
              src="/logo.png"
              alt="VagusSense Logo"
              className="h-9 w-auto object-contain shrink-0"
            />
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={() => setView(view === "landing" ? "dashboard" : "landing")}
              className="rounded-xl border-foreground/15 text-sm h-10 font-semibold"
            >
              <Watch className="w-4 h-4 mr-1.5" />
              {view === "landing" ? "Biometrics Dashboard" : "Back to Home"}
            </Button>
            <Button
              onClick={() => openBook(false)}
              className="hidden sm:inline-flex bg-gradient-cta text-cta-foreground rounded-xl shadow-glow hover:opacity-95 text-sm h-10"
            >
              Book Free Call
            </Button>
          </div>
        </div>
      </header>

      {/* Dashboard view */}
      {view === "dashboard" && (
        <Suspense
          fallback={
            <div className="flex items-center justify-center py-32">
              <div className="text-center space-y-4">
                <div className="w-12 h-12 rounded-full border-4 border-primary border-t-transparent animate-spin mx-auto" />
                <p className="text-sm text-muted-foreground">Loading Biometrics Dashboard…</p>
              </div>
            </div>
          }
        >
          <WatchDashboard
            quizPercentage={quizPercentage}
            onBackToLanding={() => setView("landing")}
            onStartQuiz={() => setTestOpen(true)}
          />
        </Suspense>
      )}

      {/* Landing view */}
      {view === "landing" && (
        <>
          {/* HERO */}
          <section className="relative">
            <div className="absolute inset-0 bg-gradient-hero -z-10" />
            <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-12 pb-20 sm:pt-20 sm:pb-28 grid lg:grid-cols-2 gap-12 items-center">
              <div className="space-y-6 animate-fade-up">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-card/80 border border-border text-sm text-foreground/70 shadow-sm">
                  <Sparkles className="w-3.5 h-3.5 text-cta" /> Made for ages 16–25
                </div>
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.2] tracking-tight">
                  Feeling mentally drained, stuck, or{" "}
                  <span className="bg-gradient-cta bg-clip-text text-transparent inline-block pb-1 animate-gradient">
                    not yourself?
                  </span>
                </h1>
                <p className="text-lg sm:text-xl text-foreground/70 max-w-xl">
                  You don't need motivation. You need clarity.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <Button
                    onClick={() => setTestOpen(true)}
                    size="lg"
                    className="h-12 px-7 bg-gradient-cta text-cta-foreground rounded-2xl shadow-glow hover:opacity-95 text-base"
                  >
                    Take Free Stress Test <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                  <Button
                    onClick={() => openBook(false)}
                    size="lg"
                    variant="outline"
                    className="h-12 px-7 rounded-2xl text-base border-foreground/15 hover:bg-card"
                  >
                    Book Free Call
                  </Button>
                </div>
                <div className="flex items-center gap-5 pt-4 text-sm text-foreground/60">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-cta" /> No judgment
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Heart className="w-4 h-4 text-cta" /> Safe space
                  </div>
                </div>
              </div>
              <div className="relative animate-fade-in">
                <div className="absolute -inset-6 bg-primary/30 rounded-[3rem] blur-3xl -z-10" />
                <img
                  src={heroImg}
                  alt="Calm flowing waves illustrating a peaceful mind"
                  width={1280}
                  height={1024}
                  className="rounded-[2rem] shadow-soft animate-float w-full h-auto object-cover"
                />
              </div>
            </div>
          </section>

          {/* RELATABILITY */}
          <section className="py-20 sm:py-28">
            <div className="max-w-5xl mx-auto px-5 sm:px-8">
              <div className="text-center max-w-2xl mx-auto mb-12">
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">Sound familiar?</h2>
                <p className="mt-3 text-foreground/70">
                  If your mind feels like 47 tabs open at once — you're not broken. You're tired.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {[
                  { icon: Brain, t: "Overthinking small things" },
                  { icon: Cloud, t: "Mentally tired all the time" },
                  { icon: Compass, t: "Can't focus on anything" },
                  { icon: Heart, t: "Stuck — but want to grow" },
                ].map(({ icon: Icon, t }) => (
                  <div
                    key={t}
                    className="group p-6 rounded-3xl bg-card border border-border/60 hover:shadow-soft hover:-translate-y-1 transition-all"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-primary/30 flex items-center justify-center mb-4 group-hover:bg-primary/60 transition-colors">
                      <Icon className="w-6 h-6 text-accent" />
                    </div>
                    <p className="font-medium leading-snug">{t}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* OFFERS */}
          <section className="py-20 sm:py-28 bg-secondary/40">
            <div className="max-w-5xl mx-auto px-5 sm:px-8">
              <div className="text-center mb-12">
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
                  Two simple ways to start
                </h2>
                <p className="mt-3 text-foreground/70">
                  Pick whichever feels lighter today. Both are free.
                </p>
              </div>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="p-8 rounded-3xl bg-card border border-border/60 shadow-soft hover:-translate-y-1 transition-all">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-hero flex items-center justify-center mb-5">
                    <BarChart3 className="w-7 h-7 text-accent" />
                  </div>
                  <h3 className="text-2xl font-semibold mb-2">Stress Score Predictor</h3>
                  <p className="text-foreground/70 mb-6">
                    A gentle 2-minute quiz that helps you see what your mind has been carrying.
                  </p>
                  <Button
                    onClick={() => setTestOpen(true)}
                    className="w-full h-12 bg-gradient-cta text-cta-foreground rounded-xl shadow-glow"
                  >
                    Take the test
                  </Button>
                </div>
                <div className="p-8 rounded-3xl bg-card border border-border/60 shadow-soft hover:-translate-y-1 transition-all">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-hero flex items-center justify-center mb-5">
                    <PhoneCall className="w-7 h-7 text-accent" />
                  </div>
                  <h3 className="text-2xl font-semibold mb-2">Free 15-min Consultation</h3>
                  <p className="text-foreground/70 mb-6">
                    A clarity-focused call. No pitch. Just space to breathe and figure things out.
                  </p>
                  <Button
                    onClick={() => openBook(false)}
                    variant="outline"
                    className="w-full h-12 rounded-xl border-accent/30 hover:bg-accent hover:text-accent-foreground"
                  >
                    Book the call
                  </Button>
                </div>
              </div>
            </div>
          </section>

          {/* HOW IT WORKS */}
          <section className="py-20 sm:py-28">
            <div className="max-w-5xl mx-auto px-5 sm:px-8">
              <div className="text-center mb-14">
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">How it works</h2>
                <p className="mt-3 text-foreground/70">Four small steps. No pressure.</p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  { icon: ClipboardList, t: "Take the test", d: "2 minutes. Honest answers only." },
                  { icon: BarChart3, t: "Get your score", d: "See where your mind is at." },
                  { icon: PhoneCall, t: "Book a free call", d: "Talk through what's heavy." },
                  { icon: Sparkles, t: "Start improving", d: "Tiny shifts. Real change." },
                ].map(({ icon: Icon, t, d }, i) => (
                  <div key={t} className="relative p-6 rounded-3xl bg-card border border-border/60">
                    <div className="absolute -top-3 -left-3 w-9 h-9 rounded-2xl bg-gradient-cta text-cta-foreground flex items-center justify-center font-bold text-sm shadow-glow">
                      {i + 1}
                    </div>
                    <Icon className="w-7 h-7 text-accent mb-3 mt-2" />
                    <h3 className="font-semibold mb-1">{t}</h3>
                    <p className="text-sm text-foreground/70">{d}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* BENEFITS */}
          <section className="py-20 sm:py-28 bg-gradient-hero">
            <div className="max-w-5xl mx-auto px-5 sm:px-8">
              <div className="text-center mb-12">
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
                  What changes when your mind is quieter
                </h2>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {[
                  "Less overthinking",
                  "More clarity in thoughts",
                  "Better emotional control",
                  "A calmer mind",
                ].map((b) => (
                  <div
                    key={b}
                    className="p-6 rounded-3xl bg-card/80 backdrop-blur border border-white/40 text-center"
                  >
                    <div className="w-10 h-10 rounded-full bg-cta/15 flex items-center justify-center mx-auto mb-3">
                      <Heart className="w-5 h-5 text-cta" />
                    </div>
                    <p className="font-medium">{b}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* FINAL CTA */}
          <section className="py-20 sm:py-28">
            <div className="max-w-3xl mx-auto px-5 sm:px-8 text-center">
              <MessageCircle className="w-10 h-10 text-cta mx-auto mb-5" />
              <h2 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
                You don't have to figure this out{" "}
                <span className="bg-gradient-cta bg-clip-text text-transparent">alone</span>.
              </h2>
              <p className="mt-4 text-foreground/70 text-lg">
                Start with whichever feels easier. Both take less than 15 minutes.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center mt-8">
                <Button
                  onClick={() => setTestOpen(true)}
                  size="lg"
                  className="h-12 px-7 bg-gradient-cta text-cta-foreground rounded-2xl shadow-glow text-base"
                >
                  Take Free Stress Test
                </Button>
                <Button
                  onClick={() => openBook(false)}
                  size="lg"
                  variant="outline"
                  className="h-12 px-7 rounded-2xl text-base"
                >
                  Book Free Call
                </Button>
              </div>
            </div>
          </section>

          {/* DISCLAIMER + FOOTER */}
          <footer className="border-t border-border/60 bg-background pt-16 pb-8">
            <div className="max-w-6xl mx-auto px-5 sm:px-8 grid grid-cols-1 md:grid-cols-4 gap-10 lg:gap-16 mb-16">
              {/* Logo & About */}
              <div className="space-y-5">
                <img src="/logo.png" alt="VagusSense Logo" className="h-10 w-auto object-contain" />
                <p className="text-sm text-foreground/70 leading-relaxed pr-4">
                  Find mental clarity and overcome stress through proven, accessible guidance. A safe
                  space for your peace of mind.
                </p>
              </div>

              {/* Quick Links */}
              <div>
                <h4 className="font-bold text-foreground mb-5 text-lg">Quick Links</h4>
                <ul className="space-y-3 text-sm text-foreground/70">
                  <li>
                    <a href="#" className="hover:text-cta transition-colors">
                      Home
                    </a>
                  </li>
                  <li>
                    <a href="#" className="hover:text-cta transition-colors">
                      About Us
                    </a>
                  </li>
                  <li>
                    <a href="#" className="hover:text-cta transition-colors">
                      Services
                    </a>
                  </li>
                  <li>
                    <a href="#" className="hover:text-cta transition-colors">
                      Testimonials
                    </a>
                  </li>
                </ul>
              </div>

              {/* Services */}
              <div>
                <h4 className="font-bold text-foreground mb-5 text-lg">Services</h4>
                <ul className="space-y-3 text-sm text-foreground/70">
                  <li>
                    <button
                      onClick={() => setTestOpen(true)}
                      className="hover:text-cta transition-colors text-left"
                    >
                      Free Stress Test
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => openBook(false)}
                      className="hover:text-cta transition-colors text-left"
                    >
                      15-Min Consultation
                    </button>
                  </li>
                  <li>
                    <a href="#" className="hover:text-cta transition-colors">
                      Personal Therapy
                    </a>
                  </li>
                  <li>
                    <a href="#" className="hover:text-cta transition-colors">
                      Student Counseling
                    </a>
                  </li>
                </ul>
              </div>

              {/* Contact */}
              <div>
                <h4 className="font-bold text-foreground mb-5 text-lg">Contact</h4>
                <ul className="space-y-4 text-sm text-foreground/70">
                  <li className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-cta shrink-0 mt-0.5" />
                    <a
                      href="mailto:ydvmohit1849@gmail.com"
                      className="hover:text-cta transition-colors"
                    >
                      ydvmohit1849@gmail.com
                    </a>
                  </li>
                  <li className="flex items-start gap-3">
                    <PhoneCall className="w-4 h-4 text-cta shrink-0 mt-0.5" />
                    <a href="tel:+918685925518" className="hover:text-cta transition-colors">
                      +91 8685925518
                    </a>
                  </li>
                  <li className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-cta shrink-0 mt-0.5" />
                    <span>Bengaluru, India</span>
                  </li>
                </ul>

                {/* Social Icons */}
                <div className="flex items-center gap-3 mt-6">
                  <a
                    href="#"
                    className="w-8 h-8 rounded-full bg-secondary/80 flex items-center justify-center text-foreground hover:bg-cta hover:text-white transition-colors"
                  >
                    <Facebook className="w-4 h-4" />
                  </a>
                  <a
                    href="#"
                    className="w-8 h-8 rounded-full bg-secondary/80 flex items-center justify-center text-foreground hover:bg-cta hover:text-white transition-colors"
                  >
                    <Instagram className="w-4 h-4" />
                  </a>
                  <a
                    href="#"
                    className="w-8 h-8 rounded-full bg-secondary/80 flex items-center justify-center text-foreground hover:bg-cta hover:text-white transition-colors"
                  >
                    <Youtube className="w-4 h-4" />
                  </a>
                  <a
                    href="#"
                    className="w-8 h-8 rounded-full bg-secondary/80 flex items-center justify-center text-foreground hover:bg-cta hover:text-white transition-colors"
                  >
                    <Twitter className="w-4 h-4" />
                  </a>
                </div>
              </div>
            </div>

            <div className="max-w-6xl mx-auto px-5 sm:px-8 border-t border-border/40 pt-8 text-center space-y-3">
              <p className="text-xs text-muted-foreground leading-relaxed max-w-4xl mx-auto">
                <strong className="text-foreground/70">Disclaimer:</strong> This is not medical or
                clinical therapy. If you're in crisis or experiencing severe mental health symptoms,
                please reach out to a licensed professional or local helpline.
              </p>
              <p className="text-xs text-muted-foreground">
                © {new Date().getFullYear()} VagusSense. Made with care.
              </p>
            </div>
          </footer>
        </>
      )}

      {/* Sticky mobile CTA */}
      <div className="sm:hidden fixed bottom-4 left-4 right-4 z-30">
        <Button
          onClick={() => openBook(false)}
          className="w-full h-12 bg-gradient-cta text-cta-foreground rounded-2xl shadow-glow text-base font-semibold"
        >
          Book Free Call <ArrowRight className="w-4 h-4 ml-1" />
        </Button>
      </div>

      <ConsultationDialog open={bookOpen} onOpenChange={setBookOpen} prefilledFromQuiz={fromQuiz} />
      <StressTestDialog
        open={testOpen}
        onOpenChange={setTestOpen}
        onBookCall={() => openBook(true)}
        onComplete={(pct) => {
          setQuizPercentage(pct);
          setView("dashboard");
        }}
      />
    </div>
  );
}