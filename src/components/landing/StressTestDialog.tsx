import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ArrowRight, Sparkles, RotateCcw } from "lucide-react";

const QUESTIONS = [
  {
    q: "How often do you feel mentally drained for no clear reason?",
    o: ["Rarely", "Sometimes", "Often", "Almost daily"],
  },
  { q: "How well are you sleeping these days?", o: ["Great", "Okay", "Restless", "Barely"] },
  {
    q: "How often does overthinking get in the way of decisions?",
    o: ["Rarely", "Sometimes", "Often", "Constantly"],
  },
  {
    q: "Can you focus on one task for 25 minutes?",
    o: ["Easily", "Mostly", "Struggle", "Almost never"],
  },
  {
    q: "How do you feel about the next 3 months?",
    o: ["Excited", "Hopeful", "Unclear", "Overwhelmed"],
  },
  {
    q: "When something upsets you, how long does it linger?",
    o: ["Minutes", "A few hours", "A day or two", "Days"],
  },
  {
    q: "How often do you feel 'stuck' but want to improve?",
    o: ["Rarely", "Sometimes", "Often", "All the time"],
  },
];

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onBookCall: () => void;
}

export function StressTestDialog({ open, onOpenChange, onBookCall }: Props) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);

  const reset = () => {
    setStep(0);
    setAnswers([]);
  };

  const pick = (idx: number) => {
    const next = [...answers, idx];
    setAnswers(next);
    if (step < QUESTIONS.length - 1) setStep(step + 1);
    else setStep(QUESTIONS.length); // results
  };

  const score = answers.reduce((a, b) => a + b, 0);
  const max = QUESTIONS.length * 3;
  const pct = Math.round((score / max) * 100);
  const level = pct < 35 ? "Low" : pct < 65 ? "Moderate" : "High";
  const insight =
    level === "Low"
      ? "You're holding it together well. Small habits are protecting your peace — keep nurturing them."
      : level === "Moderate"
        ? "You're carrying more than you realize. The mental load is real, but it's workable with the right clarity."
        : "Your mind has been running a marathon. This is a signal — not a verdict. Let's slow it down together.";
  const action =
    level === "Low"
      ? "Try a 5-minute 'mind dump' tonight — write every thought without filter."
      : level === "Moderate"
        ? "Pick ONE worry tomorrow and ask: 'Is this in my control?' Act only on the yes."
        : "Tonight, do nothing productive for 30 minutes. Just rest. Healing starts with permission.";

  const progress = step < QUESTIONS.length ? (step / QUESTIONS.length) * 100 : 100;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
    >
      <DialogContent className="max-w-xl sm:rounded-3xl p-0 overflow-hidden border-0 shadow-soft max-sm:h-screen max-sm:max-h-screen max-sm:rounded-none max-sm:max-w-full">
        <div className="bg-gradient-hero p-6 sm:p-8">
          <DialogHeader className="text-left space-y-2">
            <DialogTitle className="text-2xl sm:text-3xl font-semibold">
              Stress Score Predictor
            </DialogTitle>
            <DialogDescription className="text-foreground/70">
              {step < QUESTIONS.length
                ? `Question ${step + 1} of ${QUESTIONS.length} • takes 2 mins`
                : "Your gentle insight"}
            </DialogDescription>
          </DialogHeader>
          <Progress value={progress} className="mt-4 h-1.5" />
        </div>

        <div className="p-6 sm:p-8 bg-card">
          {step < QUESTIONS.length ? (
            <div className="space-y-5 animate-fade-in" key={step}>
              <h3 className="text-lg sm:text-xl font-medium leading-snug">{QUESTIONS[step].q}</h3>
              <div className="grid gap-3">
                {QUESTIONS[step].o.map((opt, i) => (
                  <button
                    key={opt}
                    onClick={() => pick(i)}
                    className="text-left px-5 py-4 rounded-2xl border border-border bg-secondary/40 hover:bg-primary/30 hover:border-primary transition-all hover:translate-x-1 font-medium"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5 animate-fade-up text-center">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/30 text-accent text-sm font-medium">
                <Sparkles className="w-4 h-4" /> Stress level: {level}
              </div>
              <div className="relative w-40 h-40 mx-auto">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                  <circle
                    cx="50"
                    cy="50"
                    r="44"
                    fill="none"
                    stroke="oklch(0.92 0.05 200)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="44"
                    fill="none"
                    stroke="url(#grad)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={`${pct * 2.76} 999`}
                    style={{ transition: "stroke-dasharray 0.8s ease" }}
                  />
                  <defs>
                    <linearGradient id="grad" x1="0" x2="1">
                      <stop offset="0" stopColor="oklch(0.65 0.12 175)" />
                      <stop offset="1" stopColor="oklch(0.55 0.09 240)" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-4xl font-bold text-foreground">{pct}</span>
                  <span className="text-xs text-muted-foreground">/ 100</span>
                </div>
              </div>
              <p className="text-foreground/80 leading-relaxed">{insight}</p>
              <div className="bg-secondary/60 rounded-2xl p-4 text-left">
                <p className="text-xs uppercase tracking-wider text-accent font-semibold mb-1">
                  One small step
                </p>
                <p className="text-sm text-foreground/80">{action}</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Button
                  onClick={() => {
                    onOpenChange(false);
                    onBookCall();
                  }}
                  className="flex-1 h-12 bg-gradient-cta text-cta-foreground shadow-glow rounded-xl"
                >
                  Talk it out — Book free call <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
                <Button variant="outline" onClick={reset} className="h-12 rounded-xl">
                  <RotateCcw className="w-4 h-4 mr-2" /> Retake
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
