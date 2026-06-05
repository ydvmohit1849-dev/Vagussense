import { useState, useEffect } from "react";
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
    q: "How often do you experience physical signs of stress (e.g., rapid heart rate, muscle tension, shallow breathing) even when there is no immediate threat?",
    o: ["Rarely / Never", "Sometimes / Mildly", "Often / Noticeably", "Almost Constantly"],
  },
  {
    q: "How frequently do you experience sudden dizziness, lightheadedness, or brief heart-racing when standing up quickly after sitting or lying down?",
    o: ["Almost never", "Occasionally", "Frequently", "Daily or multiple times"],
  },
  {
    q: "How often do you experience digestive discomfort, butterflies, or a tight/empty feeling in your stomach when facing mild pressure?",
    o: ["Almost never", "Occasionally under stress", "Frequently / Distressing", "Almost daily"],
  },
  {
    q: "Do you find yourself experiencing sudden hot flashes, cold sweats, or unusually cold hands and feet when feeling mentally pressured?",
    o: ["Rarely / Never", "Mildly or occasionally", "Moderately / Noticeably", "Severely and frequently"],
  },
  {
    q: "When you sleep, does your body feel like it actually recovers and relaxes, or do you wake up feeling tense and unrefreshed?",
    o: ["Rested & fully recovered", "Slightly unrefreshed", "Wake up physically tense", "Constantly exhausted"],
  },
  {
    q: "How long does it typically take for your mind and body to 'shut down' and allow you to fall asleep once your head hits the pillow?",
    o: ["Under 15 minutes", "15 to 30 minutes", "30 to 60 minutes", "Over an hour"],
  },
  {
    q: "If you take a 10-minute break during a demanding day, can you consciously relax your muscles and slow your breathing, or does your body remain 'on guard'?",
    o: ["Easily relax", "Relax with effort", "Struggle to relax", "Unable to slow down"],
  },
  {
    q: "How frequently does your mind 'spin' with uncontrollable worry or repetitive thoughts, making it hard to disconnect or focus?",
    o: ["Rarely / Manageable", "Occasionally distracting", "Frequently overwhelming", "Constantly spinning"],
  },
  {
    q: "To what extent does mental fatigue make simple, everyday decisions (e.g., choosing what to eat or wear) feel incredibly exhausting?",
    o: ["Not at all", "Mildly / Occasionally", "Moderately / Often", "Severely / Almost always"],
  },
  {
    q: "How sensitive are you to sensory stimuli (e.g., bright lights, sudden loud noises, crowded spaces), feeling easily irritated or overwhelmed by them?",
    o: ["Normal threshold", "Slightly sensitive", "Moderately overwhelmed", "Highly hyper-reactive"],
  },
  {
    q: "When triggered by a setback or stressful event, how long does your body remain in a state of high alarm before you can fully calm down?",
    o: ["Minutes (Rapid recovery)", "A few hours", "A full day", "Multiple days"],
  },
  {
    q: "How quickly do you find yourself reacting with irritability, frustration, or emotional sensitivity to minor inconveniences?",
    o: ["Rarely reactive", "Occasionally reactive", "Frequently reactive", "Almost instantly triggered"],
  },
  {
    q: "How often do you experience 'brain fog,' mental detachment, or a feeling of being completely 'numb' or operating on autopilot?",
    o: ["Rarely / Never", "Mildly during heavy stress", "Moderate fog / Hard to focus", "Severe numbness / Shutdown"],
  },
  {
    q: "To what extent do you feel that your overall capacity to handle daily demands is completely depleted (operating on survival mode)?",
    o: ["Capable and resilient", "Somewhat stretched", "Operating in survival mode", "Completely burned out"],
  },
  {
    q: "How often do you catch yourself clenching your jaw, grinding your teeth, or elevating your shoulders during tasks or when resting?",
    o: ["Rarely", "Occasionally", "Frequently", "Constantly"],
  },
];

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onBookCall: () => void;
  onComplete?: (percentage: number) => void;
}

export function StressTestDialog({ open, onOpenChange, onBookCall, onComplete }: Props) {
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

  const weights = [
    1.0, // Q1: Rapid heart rate
    1.0, // Q2: Dizziness
    1.0, // Q3: Digestive discomfort
    1.0, // Q4: Hot flashes, cold hands/feet
    1.6, // Q5: Sleep Problems (was 1.3x)
    1.0, // Q6: Time to fall asleep
    1.8, // Q7: Difficulty Relaxing (was 1.4x)
    1.7, // Q8: Constant Worry (was 1.3x)
    1.0, // Q9: Decision fatigue
    1.0, // Q10: Sensory sensitivity
    1.0, // Q11: Setback recovery (was 1.4x)
    1.4, // Q12: Irritability (was 1.0x)
    1.0, // Q13: Brain fog
    1.7, // Q14: Feeling Overwhelmed (was 1.5x)
    1.0, // Q15: Jaw clenching
  ];

  const score = answers.reduce((sum, val, idx) => sum + val * (weights[idx] ?? 1.0), 0);
  const max = 18.2 * 3; // 54.6 (max weighted score)
  const pct = Math.round((score / max) * 100);

  let level = "";
  let insight = "";
  let action = "";

  if (pct <= 24) {
    level = "Excellent Recovery";
    insight = "Resilient Autonomic Tone. Your parasympathetic system (vagal brake) is functioning effectively. Your body is successfully downregulating stress and maintaining homeostasis. Keep nurturing your nervous system.";
    action = "Try a 4-7-8 breathing exercise tonight to further strengthen your vagal tone.";
  } else if (pct <= 44) {
    level = "Mild Stress";
    insight = "Sympathetic Dominance. Your nervous system is spending too much time in a high-arousal (fight-or-flight) state. The mental fatigue and somatic signals indicate your 'vagal brake' is struggling to slow down the stress response. You are operating near capacity.";
    action = "Engage in a 5-minute somatic shake-off or a warm compress on your neck to stimulate your vagus nerve tonight.";
  } else if (pct <= 64) {
    level = "Moderate Stress";
    insight = "Sympathetic Dominance. Your nervous system is spending too much time in a high-arousal (fight-or-flight) state. The mental fatigue and somatic signals indicate your 'vagal brake' is struggling to slow down the stress response. You are operating near capacity.";
    action = "Engage in a 5-minute somatic shake-off or a warm compress on your neck to stimulate your vagus nerve tonight.";
  } else if (pct <= 84) {
    level = "High Stress";
    insight = "Autonomic Depletion / Dorsal Vagal Shutdown. Your nervous system is stuck in chronic hyper-arousal or shifting into a survival 'freeze' response (dissociation, deep fatigue, brain fog). Your reserves are depleted, and your body is calling for immediate recovery.";
    action = "Lie down in a quiet room, place a cool, damp cloth over your eyes, and practice slow, prolonged exhalations for 10 minutes. Give your nervous system permission to rest.";
  } else {
    level = "Severe Burnout Risk";
    insight = "Autonomic Depletion / Dorsal Vagal Shutdown. Your nervous system is stuck in chronic hyper-arousal or shifting into a survival 'freeze' response (dissociation, deep fatigue, brain fog). Your reserves are depleted, and your body is calling for immediate recovery.";
    action = "Lie down in a quiet room, place a cool, damp cloth over your eyes, and practice slow, prolonged exhalations for 10 minutes. Give your nervous system permission to rest.";
  }

  useEffect(() => {
    if (step === QUESTIONS.length && answers.length === QUESTIONS.length) {
      if (onComplete) {
        onComplete(pct);
      }
      
      fetch('https://connect.pabbly.com/webhook-listener/webhook/IjU3NjMwNTZkMDYzNjA0MzE1MjZmNTUzMiI_3D_pc/IjU3NjcwNTZlMDYzZTA0MzI1MjY4NTUzYzUxMzUi_pc', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          source: 'stress_test_quiz',
          answers,
          score,
          percentage: pct,
          level,
          insight,
          action,
        }),
      }).catch((error) => console.error('Quiz submission error:', error));
    }
  }, [step, answers, score, pct, level, insight, action, onComplete]);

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
