import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader2, CheckCircle2, Sparkles } from "lucide-react";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(2, "Please share your name").max(80),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number")
    .max(20)
    .regex(/^[0-9+\-\s()]+$/, "Only numbers and + - ( ) allowed"),
  email: z.string().trim().email("Enter a valid email").max(255),
  reason: z.string().trim().max(1000).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  prefilledFromQuiz?: boolean;
}

export function ConsultationDialog({ open, onOpenChange, prefilledFromQuiz }: Props) {
  const [form, setForm] = useState({ name: "", phone: "", email: "", reason: "", notes: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (open && prefilledFromQuiz) {
      setForm((f) => ({
        ...f,
        reason: f.reason || "I took the stress test and want to understand my results better.",
      }));
    }
  }, [open, prefilledFromQuiz]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = schema.safeParse(form);
    if (!result.success) {
      const errs: Record<string, string> = {};
      result.error.issues.forEach((i) => {
        errs[i.path[0] as string] = i.message;
      });
      setErrors(errs);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const response = await fetch('https://connect.pabbly.com/webhook-listener/webhook/IjU3NjMwNTZkMDYzNjA0MzE1MjZmNTUzMiI_3D_pc/IjU3NjcwNTZlMDYzZTA0MzI1MjY4NTUzYzUxMzUi_pc', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          source: 'consultation_form',
          ...form,
        }),
      });
      if (!response.ok) {
        throw new Error('Failed to submit form');
      }
    } catch (error) {
      console.error('Form submission error:', error);
      // Still show success for UX, but log error
    }
    setLoading(false);
    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      onOpenChange(false);
      setForm({ name: "", phone: "", email: "", reason: "", notes: "" });
    }, 2200);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg sm:rounded-3xl p-0 overflow-hidden border-0 shadow-soft max-sm:h-screen max-sm:max-h-screen max-sm:rounded-none max-sm:max-w-full">
        <div className="bg-gradient-hero p-6 sm:p-8">
          <DialogHeader className="space-y-2 text-left">
            <DialogTitle className="text-2xl sm:text-3xl font-semibold text-foreground">
              Book your free clarity call
            </DialogTitle>
            <DialogDescription className="text-foreground/70">
              No judgment. Just a safe space to talk.
            </DialogDescription>
          </DialogHeader>
        </div>

        {success ? (
          <div className="p-10 flex flex-col items-center text-center gap-4 animate-fade-in">
            <div className="w-16 h-16 rounded-full bg-cta/15 flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9 text-cta" />
            </div>
            <h3 className="text-xl font-semibold">Got it. I'll reach out to you soon.</h3>
            <p className="text-muted-foreground">Take a deep breath. You just took a real step.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4 bg-card">
            <div className="space-y-1.5">
              <Label htmlFor="name">Your name</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Clara"
                maxLength={80}
              />
              {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 90000 00000"
                  maxLength={20}
                />
                {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.com"
                  maxLength={255}
                />
                {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reason" className="flex items-center gap-1.5">
                Why do you want to book this call?{" "}
                <span className="text-xs text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id="reason"
                rows={4}
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder={
                  "Just tell me what's been on your mind lately…\nMaybe you've been overthinking, feeling stressed, or just stuck — anything you feel like sharing."
                }
                maxLength={1000}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notes">
                Notes <span className="text-xs text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Anything else?"
                maxLength={500}
              />
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full h-12 text-base bg-gradient-cta text-cta-foreground hover:opacity-95 shadow-glow rounded-xl"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Sending…
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Book my free call
                </>
              )}
            </Button>
            <p className="text-xs text-center text-muted-foreground">You're not alone in this.</p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
