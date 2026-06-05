import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  getGoogleAuthUrl,
  getSavedToken,
  disconnectGoogleFit,
  fetchGoogleFitBiometrics,
  getMockGoogleFitApiResponse,
} from "@/lib/googleFit";
import {
  Heart,
  Moon,
  Tv,
  Activity,
  Sparkles,
  Smartphone,
  CheckCircle,
  RefreshCw,
  Compass,
  ArrowRight,
  Info,
  Settings,
  LogOut,
  HelpCircle,
  TrendingUp,
  Zap,
  Flame,
  Milestone,
  Timer,
  ChevronDown,
  ChevronUp,
  Smile,
  ShieldCheck,
  Wind,
  ChevronLeft,
  ChevronRight,
  Database
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  ReferenceLine
} from "recharts";

interface WeeklyMetricItem {
  day: string;
  dateStr: string;
  val: number;
  goalMet: boolean;
}

// Mock weekly baselines matching user screenshots
// Helper to format date string
function formatDateStr(date: Date): string {
  const dayName = date.toLocaleDateString("en-US", { weekday: "long" });
  const dayNum = date.getDate();
  const monthName = date.toLocaleDateString("en-US", { month: "long" });
  return `${dayName}, ${dayNum} ${monthName}`;
}

interface Props {
  quizPercentage: number | null;
  onBackToLanding: () => void;
  onStartQuiz: () => void;
}

export function WatchDashboard({ quizPercentage, onBackToLanding, onStartQuiz }: Props) {
  // Dynamic current day calculations
  const todayDate = new Date();
  const todayDayShort = todayDate.toLocaleDateString("en-US", { weekday: "short" }); // e.g., "Wed"
  const todayDayLong = todayDate.toLocaleDateString("en-US", { weekday: "long" }); // e.g., "Wednesday"
  const todayDayNum = todayDate.getDate(); // e.g., 3
  const todayDateStr = formatDateStr(todayDate);

  // Sync state
  const [syncStatus, setSyncStatus] = useState<"idle" | "searching" | "connecting" | "fetching" | "success">("idle");
  const [syncProgress, setSyncProgress] = useState(0);
  const [syncLog, setSyncLog] = useState("");

  // Base biometric values (user can simulate/change these)
  const [sleepHours, setSleepHours] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const override = localStorage.getItem("vagus_user_sleep_hours");
      if (override !== null) {
        return parseFloat(override);
      }
      const cached = localStorage.getItem("gf_cached_sleep_hours");
      if (cached !== null) {
        return parseFloat(cached);
      }
    }
    return 6.2;
  });
  const [deepSleepPct, setDeepSleepPct] = useState<number>(11);
  const [hrv, setHrv] = useState<number | null>(38);
  const [restingHr, setRestingHr] = useState<number | null>(74);
  const [steps, setSteps] = useState<number>(0);
  const [heartPoints, setHeartPoints] = useState<number>(0);
  const [hasRealHrData, setHasRealHrData] = useState(false);
  const [hasRealSleepData, setHasRealSleepData] = useState(false);
  const [screenTime, setScreenTime] = useState<number>(0);
  const [sleepHoursManualOverride, setSleepHoursManualOverride] = useState(false);
  const [screenTimeManualOverride, setScreenTimeManualOverride] = useState(false);

  const sleepHoursManualOverrideRef = useRef(false);
  const screenTimeManualOverrideRef = useRef(false);

  useEffect(() => {
    sleepHoursManualOverrideRef.current = sleepHoursManualOverride;
  }, [sleepHoursManualOverride]);

  useEffect(() => {
    screenTimeManualOverrideRef.current = screenTimeManualOverride;
  }, [screenTimeManualOverride]);

  // Hydrate override state on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const hasSleepOverride = localStorage.getItem("vagus_user_sleep_hours") !== null;
      if (hasSleepOverride) {
        setSleepHoursManualOverride(true);
        sleepHoursManualOverrideRef.current = true;
      }
    }
  }, []);

  const [stressHistory, setStressHistory] = useState<{
    date: string;
    stress: number;
    questionnaire: number;
    sleep: number;
    activity: number;
    screenTime: number;
    recovery: number;
  }[]>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("vagus_stress_history_v3");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            if (parsed[0] && typeof parsed[0].stress === "number") {
              return parsed;
            }
          }
        } catch (e) {
          console.warn("Failed to parse stress history:", e);
        }
      }
    }
    return [];
  });

  const [weeklySteps, setWeeklySteps] = useState<WeeklyMetricItem[] | null>(null);
  const [weeklyHeartPoints, setWeeklyHeartPoints] = useState<WeeklyMetricItem[] | null>(null);

  // Timeframe and Metric Toggles (Pixel Perfect Google Fit Layout)
  const [timeframe, setTimeframe] = useState<"day" | "week" | "month">("day");
  const [selectedMetric, setSelectedMetric] = useState<"steps" | "heart">("steps");
  
  // Real-Time Calorie Ticker (Active + continuous BMR increments)
  const [bmrCalorieOffset, setBmrCalorieOffset] = useState<number>(989.0);
  const [isCalorieTick, setIsCalorieTick] = useState(false);

  // June Calendar Active Day Highlight
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<number>(() => new Date().getDate());

  // Mode & OAuth Config states
  const [mode, setMode] = useState<"simulator" | "real">("simulator");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [simulatedLoginOpen, setSimulatedLoginOpen] = useState(false);
  const [simulatedStep, setSimulatedStep] = useState<"accounts" | "permissions" | "signing_in">("accounts");
  
  // JSON Source Data modal
  const [sourceDataOpen, setSourceDataOpen] = useState(false);
  
  // Collapse sandbox controls by default
  const [sandboxCollapsed, setSandboxCollapsed] = useState(true);

  // Breathing Coach Live States
  const [breathingActive, setBreathingActive] = useState(false);
  const [breathState, setBreathState] = useState<"inhale" | "hold" | "exhale" | "completed">("inhale");
  const [breathTimer, setBreathTimer] = useState(60);
  const [breathSubTimer, setBreathSubTimer] = useState(4);
  const [vagusSuccessMessage, setVagusSuccessMessage] = useState(false);
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const subTimerRef = useRef<NodeJS.Timeout | null>(null);
  const calorieIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const silentSyncIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const modeRef = useRef(mode);

  // Sync modeRef to prevent stale closure in polling interval
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const [clientId, setClientId] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("gf_client_id") || "";
    }
    return "";
  });
  const [isConnected, setIsConnected] = useState(false);
  const [gfError, setGfError] = useState<string | null>(null);

  const [digitalWellbeingOpen, setDigitalWellbeingOpen] = useState(false);

  // React State updates logger
  useEffect(() => {
    console.log("VagusSense [React State Updated] Steps:", steps, "Heart Points:", heartPoints, "Resting HR:", restingHr, "HRV:", hrv, "Sleep Hours:", sleepHours, "BMR Offset:", bmrCalorieOffset);
  }, [steps, heartPoints, restingHr, hrv, sleepHours, bmrCalorieOffset]);

  // Initialize saved tokens on mount
  useEffect(() => {

    const runSilentSync = async () => {
      const token = getSavedToken();
      if (!token || modeRef.current !== "real") return;

      try {
        let biometrics;
        if (token === "mock_google_fit_token") {
          biometrics = getMockGoogleFitApiResponse();
        } else {
          biometrics = await fetchGoogleFitBiometrics(token);
        }

        console.log("VagusSense [Silent Sync] Parsed Biometrics:", biometrics);
        console.log("Sleep Override:", sleepHoursManualOverrideRef.current);
        console.log("Screen Override:", screenTimeManualOverrideRef.current);
        console.log("Incoming Sleep From Sync:", biometrics.sleepHours);
        console.log("Incoming ScreenTime From Sync:", biometrics.screenTime);
        console.log("Sleep Update Blocked:", sleepHoursManualOverrideRef.current);
        console.log("Screen Update Blocked:", screenTimeManualOverrideRef.current);

        setSteps(biometrics.steps);
        setHeartPoints(biometrics.heartPoints || 0);
        setRestingHr(biometrics.restingHr);
        setHrv(biometrics.hrv);
        const fitSleep = biometrics.sleepHours || 7.0;
        if (!sleepHoursManualOverrideRef.current) {
          setSleepHours(fitSleep);
        }
        setDeepSleepPct(biometrics.deepSleepPct || 15);
        if (!screenTimeManualOverrideRef.current) {
          setScreenTime(biometrics.screenTime || 0);
        }
        setHasRealHrData(!!biometrics.hasRealHrData);
        setHasRealSleepData(!!biometrics.hasRealSleepData);
        if (biometrics.weeklySteps) {
          console.log("API WEEKLY STEPS", biometrics.weeklySteps);
          console.log("STATE WEEKLY STEPS SETTER", biometrics.weeklySteps);
          setWeeklySteps(biometrics.weeklySteps);
          localStorage.setItem("gf_cached_weekly_steps", JSON.stringify(biometrics.weeklySteps));
        }
        if (biometrics.weeklyHeartPoints) {
          console.log("API WEEKLY HEART POINTS", biometrics.weeklyHeartPoints);
          console.log("STATE WEEKLY HEART POINTS SETTER", biometrics.weeklyHeartPoints);
          setWeeklyHeartPoints(biometrics.weeklyHeartPoints);
          localStorage.setItem("gf_cached_weekly_heart_points", JSON.stringify(biometrics.weeklyHeartPoints));
        }
        let calculatedBmrOffset = 989.0;
        if (biometrics.calories) {
          const activeBurn = Math.round(biometrics.steps * 0.042);
          calculatedBmrOffset = biometrics.calories - activeBurn;
        }
        setBmrCalorieOffset(calculatedBmrOffset);

        localStorage.setItem("gf_cached_sleep_hours", biometrics.sleepHours.toString());
        localStorage.setItem("gf_cached_deep_sleep", biometrics.deepSleepPct.toString());
        localStorage.setItem("gf_cached_hrv", biometrics.hrv !== null ? biometrics.hrv.toString() : "null");
        localStorage.setItem("gf_cached_resting_hr", biometrics.restingHr !== null ? biometrics.restingHr.toString() : "null");
        localStorage.setItem("gf_cached_has_real_hr", (!!biometrics.hasRealHrData).toString());
        localStorage.setItem("gf_cached_has_real_sleep", (!!biometrics.hasRealSleepData).toString());
      } catch (err) {
        console.warn("Background silent sync failed:", err);
      }
    };

    const token = getSavedToken();
    if (token) {
      setIsConnected(true);
      setMode("real");
      setTimeout(() => {
        startSync();
      }, 100);
    }

    // Initialize Real-Time BMR Calorie Ticker
    // BMR is roughly 1600 kcal/day, which is ~0.0185 kcal per second
    calorieIntervalRef.current = setInterval(() => {
      setBmrCalorieOffset((prev) => prev + 0.0185);
      setIsCalorieTick(true);
      setTimeout(() => setIsCalorieTick(false), 200);
    }, 1000);

    // Background Silent Sync Ticker (runs every 10 seconds for real-time responsiveness!)
    silentSyncIntervalRef.current = setInterval(() => {
      runSilentSync();
    }, 10000);

    return () => {
      if (calorieIntervalRef.current) clearInterval(calorieIntervalRef.current);
      if (silentSyncIntervalRef.current) clearInterval(silentSyncIntervalRef.current);
    };
  }, []);

  const [simulatedQuizPercent, setSimulatedQuizPercent] = useState<number>(quizPercentage ?? 60);

  // Guided Breathing Coach Engine
  const startBreathingCoach = () => {
    setBreathingActive(true);
    setBreathState("inhale");
    setBreathTimer(60);
    setBreathSubTimer(4);
    setVagusSuccessMessage(false);

    if (timerRef.current) clearInterval(timerRef.current);
    if (subTimerRef.current) clearInterval(subTimerRef.current);

    timerRef.current = setInterval(() => {
      setBreathTimer((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          clearInterval(subTimerRef.current!);
          setBreathState("completed");
          setBreathingActive(false);
          // Reward: Dynamically improve stress parameters
          setHrv((h) => h !== null ? Math.min(100, h + 15) : 53);
          setRestingHr((r) => r !== null ? Math.max(50, r - 6) : 68);
          setVagusSuccessMessage(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    let cycle: "inhale" | "hold" | "exhale" = "inhale";
    let count = 4;
    
    subTimerRef.current = setInterval(() => {
      count--;
      if (count <= 0) {
        if (cycle === "inhale") {
          cycle = "hold";
          count = 4;
        } else if (cycle === "hold") {
          cycle = "exhale";
          count = 8;
        } else {
          cycle = "inhale";
          count = 4;
        }
        setBreathState(cycle);
      }
      setBreathSubTimer(count);
    }, 1000);
  };

  const stopBreathingCoach = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (subTimerRef.current) clearInterval(subTimerRef.current);
    setBreathingActive(false);
    setBreathState("inhale");
  };

  // Sync API Runner
  const startSync = async () => {
    const token = getSavedToken();
    if (mode === "real" || token) {
      if (token && mode !== "real") {
        setMode("real");
        setIsConnected(true);
      }
      if (!token) {
        setGfError("No active Google Fit session found. Please connect your Google account in settings.");
        setSettingsOpen(true);
        return;
      }

      setGfError(null);
      setSyncStatus("searching");
      setSyncProgress(15);
      setSyncLog("Initializing secure Google Fit Connection...");

      try {
        await new Promise((r) => setTimeout(r, 1000));
        setSyncStatus("connecting");
        setSyncProgress(45);
        setSyncLog("Authentication validated. Querying smartphone sensors...");

        await new Promise((r) => setTimeout(r, 1000));
        setSyncStatus("fetching");
        setSyncProgress(75);
        setSyncLog("Parsing active steps aggregates, sleep segments and vitals...");

        let biometrics;
        if (token === "mock_google_fit_token") {
          biometrics = getMockGoogleFitApiResponse();
        } else {
          biometrics = await fetchGoogleFitBiometrics(token);
        }
        
        setSyncStatus("success");
        setSyncProgress(100);
        setSyncLog("Google Fit biometrics synced successfully!");

        console.log("VagusSense [Manual Sync] Parsed Biometrics:", biometrics);
        console.log("Sleep Override:", sleepHoursManualOverrideRef.current);
        console.log("Screen Override:", screenTimeManualOverrideRef.current);
        console.log("Incoming Sleep From Sync:", biometrics.sleepHours);
        console.log("Incoming ScreenTime From Sync:", biometrics.screenTime);
        console.log("Sleep Update Blocked:", sleepHoursManualOverrideRef.current);
        console.log("Screen Update Blocked:", screenTimeManualOverrideRef.current);

        setSteps(biometrics.steps);
        setHeartPoints(biometrics.heartPoints || 0);
        setRestingHr(biometrics.restingHr);
        setHrv(biometrics.hrv);
        const fitSleep = biometrics.sleepHours || 7.0;
        if (!sleepHoursManualOverrideRef.current) {
          setSleepHours(fitSleep);
        }
        setDeepSleepPct(biometrics.deepSleepPct || 15);
        if (!screenTimeManualOverrideRef.current) {
          setScreenTime(biometrics.screenTime || 0);
        }
        setHasRealHrData(!!biometrics.hasRealHrData);
        setHasRealSleepData(!!biometrics.hasRealSleepData);
        if (biometrics.weeklySteps) {
          console.log("API WEEKLY STEPS", biometrics.weeklySteps);
          console.log("STATE WEEKLY STEPS SETTER", biometrics.weeklySteps);
          setWeeklySteps(biometrics.weeklySteps);
          localStorage.setItem("gf_cached_weekly_steps", JSON.stringify(biometrics.weeklySteps));
        }
        if (biometrics.weeklyHeartPoints) {
          console.log("API WEEKLY HEART POINTS", biometrics.weeklyHeartPoints);
          console.log("STATE WEEKLY HEART POINTS SETTER", biometrics.weeklyHeartPoints);
          setWeeklyHeartPoints(biometrics.weeklyHeartPoints);
          localStorage.setItem("gf_cached_weekly_heart_points", JSON.stringify(biometrics.weeklyHeartPoints));
        }
        let calculatedBmrOffset = 989.0;
        if (biometrics.calories) {
          const activeBurn = Math.round(biometrics.steps * 0.042);
          calculatedBmrOffset = biometrics.calories - activeBurn;
        }
        setBmrCalorieOffset(calculatedBmrOffset);

        localStorage.setItem("gf_cached_sleep_hours", biometrics.sleepHours.toString());
        localStorage.setItem("gf_cached_deep_sleep", biometrics.deepSleepPct.toString());
        localStorage.setItem("gf_cached_hrv", biometrics.hrv !== null ? biometrics.hrv.toString() : "null");
        localStorage.setItem("gf_cached_resting_hr", biometrics.restingHr !== null ? biometrics.restingHr.toString() : "null");
        localStorage.setItem("gf_cached_has_real_hr", (!!biometrics.hasRealHrData).toString());
        localStorage.setItem("gf_cached_has_real_sleep", (!!biometrics.hasRealSleepData).toString());
      } catch (err) {
        console.error("Google Fit API error:", err);
        setSyncStatus("idle");
        setGfError("Failed to fetch live health metrics. Connection expired.");
        setSettingsOpen(true);
      }
      return;
    }

    // Mock Simulator Handoff
    setSyncStatus("searching");
    setSyncProgress(10);
    setSyncLog("Connecting to internal device sensors...");

    setTimeout(() => {
      setSyncStatus("connecting");
      setSyncProgress(35);
      setSyncLog("Retrieving movement and heart rate logs...");
    }, 1200);

    setTimeout(() => {
      setSyncStatus("fetching");
      setSyncProgress(75);
      setSyncLog("Downloading active metrics from local Google Fit store...");
    }, 2400);

    setTimeout(() => {
      setSyncStatus("success");
      setSyncProgress(100);
      setSyncLog("Sync completed successfully!");
      const simSleep = 5.8;
      console.log("Sleep Override:", sleepHoursManualOverrideRef.current);
      console.log("Screen Override:", screenTimeManualOverrideRef.current);
      console.log("Incoming Sleep From Sync:", simSleep);
      console.log("Incoming ScreenTime From Sync:", 0);
      console.log("Sleep Update Blocked:", sleepHoursManualOverrideRef.current);
      console.log("Screen Update Blocked:", screenTimeManualOverrideRef.current);

      if (!sleepHoursManualOverrideRef.current) {
        setSleepHours(simSleep);
      }
      setDeepSleepPct(9);
      setHrv(28);
      setRestingHr(78);
      setSteps(3851);
      setHeartPoints(20);
      setBmrCalorieOffset(989.0);
      if (!screenTimeManualOverrideRef.current) {
        setScreenTime(0);
      }
    }, 3600);
  };

  const handleOAuthConnect = () => {
    if (!clientId.trim()) {
      setSettingsOpen(false);
      setSimulatedStep("accounts");
      setSimulatedLoginOpen(true);
      return;
    }
    setGfError(null);
    localStorage.setItem("gf_client_id", clientId.trim());
    window.location.href = getGoogleAuthUrl(clientId.trim());
  };

  const handleDisconnect = () => {
    disconnectGoogleFit();
    localStorage.removeItem("vagus_user_sleep_hours");
    localStorage.removeItem("gf_cached_steps");
    localStorage.removeItem("gf_cached_heart_points");
    localStorage.removeItem("gf_cached_bmr_offset");
    localStorage.removeItem("gf_cached_sleep_hours");
    localStorage.removeItem("gf_cached_deep_sleep");
    localStorage.removeItem("gf_cached_hrv");
    localStorage.removeItem("gf_cached_resting_hr");
    localStorage.removeItem("gf_cached_has_real_hr");
    localStorage.removeItem("gf_cached_has_real_sleep");
    localStorage.removeItem("gf_cached_weekly_steps");
    localStorage.removeItem("gf_cached_weekly_heart_points");
    setIsConnected(false);
    setMode("simulator");
    setGfError(null);
    setSteps(0);
    setHeartPoints(0);
    setBmrCalorieOffset(989.0);
    setSleepHoursManualOverride(false);
    setScreenTimeManualOverride(false);
    sleepHoursManualOverrideRef.current = false;
    screenTimeManualOverrideRef.current = false;
    setSleepHours(6.2);
    setDeepSleepPct(11);
    setHrv(null);
    setRestingHr(null);
    setWeeklySteps(null);
    setWeeklyHeartPoints(null);
    setHasRealHrData(false);
    setHasRealSleepData(false);
  };

  const handleLoadDemoResponse = () => {
    setGfError(null);
    setSyncStatus("searching");
    setSyncProgress(20);
    setSyncLog("Simulating Google Fit API handshake...");

    setTimeout(() => {
      setSyncStatus("fetching");
      setSyncProgress(70);
      setSyncLog("Parsing mocked wearable JSON data payload...");
    }, 1000);

    setTimeout(() => {
      const demo = getMockGoogleFitApiResponse();
      console.log("Sleep Override:", sleepHoursManualOverrideRef.current);
      console.log("Screen Override:", screenTimeManualOverrideRef.current);
      console.log("Incoming Sleep From Sync:", demo.sleepHours);
      console.log("Incoming ScreenTime From Sync:", demo.screenTime);
      console.log("Sleep Update Blocked:", sleepHoursManualOverrideRef.current);
      console.log("Screen Update Blocked:", screenTimeManualOverrideRef.current);

      setSyncStatus("success");
      setSyncProgress(100);
      setSyncLog("Demo wearable profile synced successfully!");

      if (!sleepHoursManualOverrideRef.current) {
        setSleepHours(demo.sleepHours);
      }
      setDeepSleepPct(demo.deepSleepPct);
      setHrv(demo.hrv);
      setRestingHr(demo.restingHr);
      setSteps(demo.steps);
      setHeartPoints(demo.heartPoints || 0);
      if (!screenTimeManualOverrideRef.current) {
        setScreenTime(demo.screenTime || 0);
      }
      if (demo.weeklySteps) setWeeklySteps(demo.weeklySteps);
      if (demo.weeklyHeartPoints) setWeeklyHeartPoints(demo.weeklyHeartPoints);
      setSettingsOpen(false);
    }, 2000);
  };

  // Expected target progress calculations V2
  const getActivityEvaluationDetails = (stepsVal: number, hpVal: number) => {
    const now = new Date();
    const currentMinutesSinceMidnight = now.getHours() * 60 + now.getMinutes();
    const dayProgress = currentMinutesSinceMidnight / 1440;

    const dailyStepGoal = 10000;
    const dailyHeartPointGoal = 40;

    const expectedSteps = dailyStepGoal * dayProgress;
    const expectedHeartPoints = dailyHeartPointGoal * dayProgress;

    const minimumExpectedSteps = expectedSteps * 0.60;
    const minimumExpectedHeartPoints = expectedHeartPoints * 0.60;

    let stepsPenaltyScore = 0;
    if (stepsVal < minimumExpectedSteps) {
      if (minimumExpectedSteps > 0) {
        stepsPenaltyScore = ((minimumExpectedSteps - stepsVal) / minimumExpectedSteps) * 100;
      } else {
        stepsPenaltyScore = 0;
      }
    }

    let hpPenaltyScore = 0;
    if (hpVal < minimumExpectedHeartPoints) {
      if (minimumExpectedHeartPoints > 0) {
        hpPenaltyScore = ((minimumExpectedHeartPoints - hpVal) / minimumExpectedHeartPoints) * 100;
      } else {
        hpPenaltyScore = 0;
      }
    }

    const activityPenalty = stepsPenaltyScore * 0.70 + hpPenaltyScore * 0.30;

    // Formatting local time
    const currentFormattedTime = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    return {
      currentTime: currentFormattedTime,
      dayProgressPercent: dayProgress * 100,
      expectedSteps: Math.round(expectedSteps),
      minimumExpectedSteps: Math.round(minimumExpectedSteps),
      actualSteps: stepsVal,
      expectedHeartPoints: parseFloat(expectedHeartPoints.toFixed(1)),
      minimumExpectedHeartPoints: parseFloat(minimumExpectedHeartPoints.toFixed(1)),
      actualHeartPoints: hpVal,
      activityPenalty: Math.round(activityPenalty),
    };
  };

  const getActivityScore = (stepsVal: number, hpVal: number): number => {
    const details = getActivityEvaluationDetails(stepsVal, hpVal);
    return details.activityPenalty;
  };

  const activityDetails = getActivityEvaluationDetails(steps, heartPoints);

  const getSleepScore = (hours: number): number => {
    let durationPenalty = 0;
    if (hours >= 8) durationPenalty = 0;
    else if (hours >= 7) durationPenalty = 5;
    else if (hours >= 6) durationPenalty = 15;
    else if (hours >= 5) durationPenalty = 30;
    else durationPenalty = 50;

    const baseSleepScore = durationPenalty * 2; // Converts to 0-100 scale

    // Sleep Debt tracking V3
    const sleepDebt = Math.max(0, 8 - hours);
    let debtPenalty = 0;
    if (sleepDebt <= 1) {
      debtPenalty = 0; // minimal (0-1h debt)
    } else if (sleepDebt <= 3) {
      debtPenalty = 15; // moderate (1-3h debt)
    } else if (sleepDebt <= 5) {
      debtPenalty = 35; // severe (3-5h debt)
    } else {
      debtPenalty = 60; // critical (5h+ debt)
    }

    return Math.max(0, Math.min(100, baseSleepScore + debtPenalty));
  };

  const getScreenTimeScore = (screenTimeHours: number, sleepHoursVal: number): number => {
    let basePenalty = 0;
    if (screenTimeHours < 3) basePenalty = 0;
    else if (screenTimeHours < 5) basePenalty = 5;
    else if (screenTimeHours < 7) basePenalty = 10;
    else if (screenTimeHours <= 9) basePenalty = 20;
    else basePenalty = 30;

    const baseScore = (basePenalty / 30) * 100; // 0-100 scale

    if (screenTimeHours > 7 && sleepHoursVal < 7) {
      // High screen time AND poor sleep = additional stress penalty
      return Math.min(100, baseScore + 30);
    } else {
      // Otherwise, reduce screen-time contribution (scale down by 50%)
      return baseScore * 0.5;
    }
  };

  const mentalStress = quizPercentage !== null ? quizPercentage : simulatedQuizPercent;

  // Activity Confidence Engine V4
  const baseActivityPenalty = getActivityScore(steps, heartPoints);
  const activityConfidenceMultiplier = (() => {
    const questionnaireFactor = (mentalStress / 100) * 0.4;
    const sleepFactor = Math.max(0, Math.min(0.3, ((8 - sleepHours) / 8) * 0.3));
    const screenFactor = Math.max(0, Math.min(0.3, (screenTime / 10) * 0.3));

    const mult = 1 + questionnaireFactor + sleepFactor + screenFactor;
    return Math.min(2.0, mult);
  })();
  const adjustedActivityPenalty = Math.max(0, Math.min(100, Math.round(baseActivityPenalty * activityConfidenceMultiplier)));

  // Console logging for Activity Confidence updates
  useEffect(() => {
    console.log(
      "VagusSense [Activity Confidence Engine]",
      "Multiplier:", activityConfidenceMultiplier,
      "Base Activity Penalty:", baseActivityPenalty,
      "Adjusted Activity Penalty:", adjustedActivityPenalty
    );
  }, [activityConfidenceMultiplier, baseActivityPenalty, adjustedActivityPenalty]);

  // Future-ready Modular Stress Engine configuration V4
  const STRESS_PILLARS = {
    questionnaire: { weight: 0.55, calculate: () => mentalStress },
    sleep: { weight: 0.25, calculate: () => getSleepScore(sleepHours) },
    activity: { weight: 0.15, calculate: () => adjustedActivityPenalty },
    screenTime: { weight: 0.05, calculate: () => getScreenTimeScore(screenTime, sleepHours) },
    hrv: { weight: 0.0, calculate: () => hrv ?? 0 },
    restingHeartRate: { weight: 0.0, calculate: () => restingHr ?? 0 },
  };

  const scoreBreakdown = Object.entries(STRESS_PILLARS).reduce((acc, [key, pillar]) => {
    const score = pillar.calculate();
    const contribution = score * pillar.weight;
    acc[key] = { score, contribution };
    return acc;
  }, {} as Record<string, { score: number; contribution: number }>);

  // Extract individual variables for UI exposure
  const questionnaireScore = scoreBreakdown.questionnaire.score;
  const sleepScore = scoreBreakdown.sleep.score;
  const activityScore = scoreBreakdown.activity.score;
  const screenTimeScore = scoreBreakdown.screenTime.score;

  const rawStressScore = 
    scoreBreakdown.questionnaire.contribution + 
    scoreBreakdown.sleep.contribution + 
    Math.min(15, scoreBreakdown.activity.contribution) + 
    scoreBreakdown.screenTime.contribution +
    scoreBreakdown.hrv.contribution +
    scoreBreakdown.restingHeartRate.contribution;

  const compositeStress = Math.max(0, Math.min(100, Math.round(rawStressScore)));

  // Recovery Score calculation V3
  const recoverySleep = Math.max(0, 100 - sleepScore);
  const recoveryActivity = Math.max(0, 100 - activityScore);
  const recoveryScreenTime = Math.max(0, 100 - screenTimeScore);

  const rawRecoveryScore = (recoverySleep * 0.45) + (recoveryActivity * 0.35) + (recoveryScreenTime * 0.20);
  const recoveryScore = Math.max(0, Math.min(100, Math.round(rawRecoveryScore)));

  // Stress Cause Detection V4
  const getPrimaryStressDriver = () => {
    const pillars = [
      { name: "Questionnaire Stress", displayName: "Questionnaire Responses", score: questionnaireScore },
      { name: "Sleep Debt", displayName: "Sleep Debt", score: sleepScore },
      { name: "Low Activity", displayName: "Low Activity", score: activityScore },
      { name: "Extended Screen Time", displayName: "Screen Time Exposure", score: screenTimeScore }
    ];

    // Sort descending by score
    const sorted = [...pillars].sort((a, b) => b.score - a.score);

    return {
      primary: sorted[0] || { name: "None", displayName: "None", score: 0 },
      secondary: sorted[1] || { name: "None", displayName: "None", score: 0 }
    };
  };

  const stressDrivers = getPrimaryStressDriver();

  const getDynamicInsightExplanation = () => {
    const primaryName = stressDrivers.primary.name;
    if (primaryName === "Sleep Debt") {
      return "Sleep debt is currently your strongest stress contributor.";
    } else if (primaryName === "Questionnaire Stress") {
      return "Self-reported stress indicators are driving your score.";
    } else if (primaryName === "Low Activity") {
      return "Low physical activity relative to expected daily progress is contributing to stress.";
    } else if (primaryName === "Extended Screen Time") {
      return "Extended screen exposure may be affecting recovery.";
    } else {
      return "Your autonomic vitals and indicators show balanced recovery.";
    }
  };

  const dynamicInsightExplanation = getDynamicInsightExplanation();

  let compositeLevel = "";
  if (compositeStress <= 24) compositeLevel = "Excellent Recovery";
  else if (compositeStress <= 44) compositeLevel = "Mild Stress";
  else if (compositeStress <= 64) compositeLevel = "Moderate Stress";
  else if (compositeStress <= 84) compositeLevel = "High Stress";
  else compositeLevel = "Severe Burnout Risk";

  const getDynamicAdvice = () => {
    if (compositeStress >= 85) {
      return {
        tonic: "Severe Burnout Risk Recovery",
        steps: [
          "Stop all non-essential activities immediately. Prioritize deep rest.",
          "Lie down in a quiet room, place a cool, damp cloth over your eyes, and practice slow, prolonged exhalations for 10 minutes.",
          "Institute a strict digital screen ban starting 90 minutes before bedtime.",
        ],
      };
    } else if (compositeStress >= 65) {
      return {
        tonic: "Autonomic Shutdown Recovery",
        steps: [
          "Perform 10 minutes of box breathing (4s inhale, 4s hold, 4s exhale, 4s hold) to slow your heart rate.",
          "Apply a cold compress or washcloth to your face/sides of the neck to activate the vagus brake.",
          "Institute a strict screen ban starting 90 minutes before bedtime.",
        ],
      };
    } else if (compositeStress >= 45) {
      return {
        tonic: "Parasympathetic Activation Boost",
        steps: [
          "Take a 15-minute brisk walk outside without your phone to elevate movement and lower cortisol.",
          "Practice 5 minutes of extended exhalation breathing (4s inhale, 8s slow exhale).",
          "Ensure you aim for a target of 15% Deep Sleep by avoiding caffeine after 2:00 PM.",
        ],
      };
    } else if (compositeStress >= 25) {
      return {
        tonic: "Nervous System Balancing",
        steps: [
          "Do 5 minutes of somatic shake-off or gentle stretching to release minor physical tension.",
          "Incorporate a 5-minute mindfulness breathing pause midday.",
          "Keep screens off at least 30 minutes before sleep.",
        ],
      };
    } else {
      return {
        tonic: "Resilient Autonomic Maintenance",
        steps: [
          "Great job! Your vagal tone is balanced and your recovery is on track.",
          "Maintain your sleep schedule and aim for consistent HRV metrics.",
          "Incorporate a quick cold-shower finish in the morning to maintain autonomic resilience.",
        ],
      };
    }
  };

  const advice = getDynamicAdvice();

  // Sync current stress score to history
  useEffect(() => {
    setStressHistory((prev) => {
      const todayStr = new Date().toDateString();
      const lastEntry = prev[prev.length - 1];

      const newEntry = {
        date: todayStr,
        stress: compositeStress,
        questionnaire: Math.round(questionnaireScore),
        sleep: Math.round(sleepScore),
        activity: Math.round(activityScore),
        screenTime: Math.round(screenTimeScore),
        recovery: Math.round(recoveryScore),
      };

      if (lastEntry && lastEntry.date === todayStr) {
        if (
          lastEntry.stress === newEntry.stress &&
          lastEntry.questionnaire === newEntry.questionnaire &&
          lastEntry.sleep === newEntry.sleep &&
          lastEntry.activity === newEntry.activity &&
          lastEntry.screenTime === newEntry.screenTime &&
          lastEntry.recovery === newEntry.recovery
        ) {
          return prev;
        }
        const next = [...prev];
        next[next.length - 1] = newEntry;
        if (typeof window !== "undefined") {
          localStorage.setItem("vagus_stress_history_v3", JSON.stringify(next));
        }
        return next;
      } else {
        // New day or first entry
        const next = [...prev, newEntry];
        if (next.length > 30) next.shift(); // Keep only last 30 days
        if (typeof window !== "undefined") {
          localStorage.setItem("vagus_stress_history_v3", JSON.stringify(next));
        }
        return next;
      }
    });
  }, [compositeStress, questionnaireScore, sleepScore, activityScore, screenTimeScore, recoveryScore]);

  // Trend Calculations
  const sevenDayScores = stressHistory.slice(-7).map((item) => item.stress);
  const sevenDayAvg = stressHistory.length >= 2 && sevenDayScores.length > 0 ? sevenDayScores.reduce((a, b) => a + b, 0) / sevenDayScores.length : null;

  const thirtyDayAvg = stressHistory.length >= 2 ? stressHistory.reduce((sum, item) => sum + item.stress, 0) / stressHistory.length : null;

  const trendVal = sevenDayAvg !== null ? compositeStress - sevenDayAvg : null;
  let trendDirection: "Improving" | "Stable" | "Worsening" = "Stable";
  let trendText = "Stable";
  if (trendVal !== null) {
    if (trendVal > 10) {
      trendDirection = "Worsening";
      trendText = "Stress increasing";
    } else if (trendVal < -10) {
      trendDirection = "Improving";
      trendText = "Stress improving";
    }
  } else {
    trendText = "Insufficient history";
  }

  // Recovery Trend Calculations
  const sevenDayRecoveryScores = stressHistory.slice(-7).map((item) => item.recovery);
  const sevenDayRecoveryAvg = stressHistory.length >= 2 && sevenDayRecoveryScores.length > 0 ? sevenDayRecoveryScores.reduce((a, b) => a + b, 0) / sevenDayRecoveryScores.length : null;

  const thirtyDayRecoveryAvg = stressHistory.length >= 2 ? stressHistory.reduce((sum, item) => sum + item.recovery, 0) / stressHistory.length : null;

  const recoveryTrendVal = sevenDayRecoveryAvg !== null ? recoveryScore - sevenDayRecoveryAvg : null;
  let recoveryTrendDirection: "Improving" | "Stable" | "Declining" = "Stable";
  let recoveryTrendText = "Stable";
  if (recoveryTrendVal !== null) {
    if (recoveryTrendVal > 10) {
      recoveryTrendDirection = "Improving";
      recoveryTrendText = "Improving";
    } else if (recoveryTrendVal < -10) {
      recoveryTrendDirection = "Declining";
      recoveryTrendText = "Declining";
    }
  } else {
    recoveryTrendText = "Insufficient history";
  }

  // Stress Variability Index (SVI) calculations
  const last7ScoresForSVI = stressHistory.slice(-7).map((item) => item.stress);
  const hasEnoughSVI = last7ScoresForSVI.length >= 7;

  const sviDetails = (() => {
    if (!hasEnoughSVI) {
      return {
        svi: null,
        mean: null,
        variance: null,
        stdDev: null,
        status: "Insufficient Data",
        insight: "Insufficient history to calculate stress variability. Log at least 7 days of biometrics."
      };
    }

    const N = last7ScoresForSVI.length;
    const mean = last7ScoresForSVI.reduce((a, b) => a + b, 0) / N;
    const variance = last7ScoresForSVI.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / N;
    const stdDev = Math.sqrt(variance);
    const svi = parseFloat(stdDev.toFixed(1));

    let status = "Stable";
    let insight = "Your stress levels have remained relatively consistent over the last week.";
    if (svi >= 20) {
      status = "High Variability";
      insight = "Your stress profile is highly variable. Identifying triggers may improve emotional stability.";
    } else if (svi >= 10) {
      status = "Moderate Fluctuation";
      insight = "Your stress levels have shown noticeable fluctuations this week.";
    }

    return {
      svi,
      mean: parseFloat(mean.toFixed(1)),
      variance: parseFloat(variance.toFixed(1)),
      stdDev: svi,
      status,
      insight
    };
  })();

  // Metric Conversions mapped from Steps
  const distanceMiles = (steps * 0.0004258).toFixed(2);
  const activeCaloriesBurned = Math.round(steps * 0.042);
  const activeMinutes = Math.round(steps / 96);
  
  // Basal Metabolic Rate (BMR) + Active Burn (Incrementing continuously in real-time!)
  const totalRealTimeCalories = Math.round((bmrCalorieOffset + activeCaloriesBurned) * 100) / 100;

  // Concentric Rings calculation targets
  const heartPointsToday = heartPoints;
  const heartPointsGoalPercent = Math.min(100, Math.round((heartPointsToday / 40) * 100));
  const stepsGoalPercent = Math.min(100, Math.round((steps / 10000) * 100));

  // Weekly WHO Heart points standard sum
  const weeklyHeartPointsTotal = weeklyHeartPoints ? weeklyHeartPoints.reduce((acc, item) => acc + item.val, 0) : 0;
  const daysAchievedCount = (weeklySteps && weeklyHeartPoints) ? weeklySteps.reduce((acc, stepItem, idx) => {
    const heartItem = weeklyHeartPoints[idx] || { val: 0 };
    const stepMet = stepItem.val >= 10000;
    const heartMet = heartItem.val >= 40;
    return acc + (stepMet && heartMet ? 1 : 0);
  }, 0) : 0;

  // Build high-fidelity datasets matching user's phone screenshot views
  const getDayChartData = () => {
    const data = [];
    for (let h = 0; h <= 24; h += 2) {
      let val = 0;
      if (selectedMetric === "steps") {
        if (h === 2) val = Math.round(steps * 0.7);
        else if (h === 4) val = Math.round(steps * 0.3);
      } else {
        const safeHrv = hrv ?? 38;
        if (h === 2) val = Math.round((safeHrv / 55) * 25);
        else if (h === 4) val = Math.round((safeHrv / 55) * 15);
      }
      data.push({ hour: `${h}`, val });
    }
    return data;
  };

  const getWeekChartData = () => {
    const isSteps = selectedMetric === "steps";
    const baselineList = isSteps ? weeklySteps : weeklyHeartPoints;
    const result = baselineList ? baselineList.map((item) => {
      if (item.day === todayDayShort) {
        const currentVal = isSteps ? steps : heartPointsToday;
        const goalThreshold = isSteps ? 10000 : 40;
        return {
          ...item,
          val: currentVal,
          goalMet: currentVal >= goalThreshold
        };
      }
      return item;
    }) : [];
    console.log(`UI WEEKLY ${isSteps ? "STEPS" : "HEART POINTS"} CHART DATA`, result);
    return result;
  };

  const getDetailsList = () => {
    const isSteps = selectedMetric === "steps";
    const baselineList = isSteps ? weeklySteps : weeklyHeartPoints;
    const result = baselineList ? baselineList
      .map((item) => {
        if (item.day === todayDayShort) {
          const currentVal = isSteps ? steps : heartPointsToday;
          const goalThreshold = isSteps ? 10000 : 40;
          return {
            ...item,
            val: currentVal,
            goalMet: currentVal >= goalThreshold
          };
        }
        return item;
      })
      .filter((item) => item.val > 0 || item.day === todayDayShort) : [];
    console.log(`UI WEEKLY ${isSteps ? "STEPS" : "HEART POINTS"} DETAILS LIST`, result);
    return result;
  };

  // Month grid june calendar days setup
  const juneCalendarDays = [];
  juneCalendarDays.push({ dayNum: 31, isPrevMonth: true, steps: 0, heart: 0 });
  for (let i = 1; i <= 30; i++) {
    let stepsVal = 0;
    let heartVal = 0;
    
    // Check if day is within our synced 7-day window (todayDayNum - 6 up to todayDayNum)
    if (weeklySteps && weeklyHeartPoints && i >= todayDayNum - 6 && i <= todayDayNum) {
      const offset = 6 - (todayDayNum - i);
      stepsVal = weeklySteps[offset]?.val || 0;
      heartVal = weeklyHeartPoints[offset]?.val || 0;
    }
    
    juneCalendarDays.push({ dayNum: i, isPrevMonth: false, steps: stepsVal, heart: heartVal });
  }

  const getRawSourceDataJson = () => {
    const timestampMillis = Date.now();
    const token = getSavedToken() || "mock_google_fit_token";
    return JSON.stringify({
      "dataSourceId": selectedMetric === "steps" 
        ? "derived:com.google.step_count.delta:com.google.android.gms:estimated_steps"
        : "derived:com.google.heart_minutes:com.google.android.gms:aggregated_heart_points",
      "dataTypeName": selectedMetric === "steps" 
        ? "com.google.step_count.delta" 
        : "com.google.heart_minutes",
      "session": {
        "id": "VagusSenseSyncedSession_" + timestampMillis,
        "name": "Smartphone Sensor Active Telemetry",
        "description": "Continuous background monitoring parsed into VagusSense Autonomic Stress Score",
        "device": {
          "uid": "google_fit_integrated_smartphone_sensors",
          "type": "phone",
          "version": "Android 14 (Health Connect API)",
          "manufacturer": "Samsung",
          "model": "SM-G998B"
        }
      },
      "activeToken": token.substring(0, 15) + "...",
      "timeframe": timeframe,
      "payload": {
        "startTimeNanos": (timestampMillis - 86400000) * 1000000,
        "endTimeNanos": timestampMillis * 1000000,
        "metricValue": selectedMetric === "steps" ? steps : heartPointsToday,
        "distanceMeters": parseFloat((steps * 0.76).toFixed(1)),
        "caloriesKcal": activeCaloriesBurned,
        "bmrKcalRatePerSec": 0.0185,
        "heartRate": {
          "restingBpm": restingHr,
          "vagalHrvMs": hrv,
          "stressLevelPercent": compositeStress
        }
      }
    }, null, 2);
  };

  // Weekly WHO Heart points standard sum (using the dynamic calculations from lines 628-634)
  console.log("FINAL WEEKLY STEPS USED BY UI", weeklySteps);
  console.log("FINAL WEEKLY HEART POINTS USED BY UI", weeklyHeartPoints);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-8 animate-fade-in text-gray-900 dark:text-gray-100 font-sans">
      
      {/* Visual Navigation Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {mode === "real" ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 text-xs font-semibold border border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400">
                <Smartphone className="w-3.5 h-3.5" /> Real-time Google Fit Sync
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-600 text-xs font-semibold border border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400">
                <Sparkles className="w-3.5 h-3.5" /> Wearable Simulator Active
              </div>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            VagusSense Biometrics
          </h1>
          <p className="text-muted-foreground text-xs sm:text-sm">
            Continuous health telemetry and autonomic nervous system stress mapping.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-center">


          <Button variant="outline" onClick={onBackToLanding} className="rounded-xl h-10 border-border bg-card/60 backdrop-blur text-xs">
            Back
          </Button>
          
          <Button variant="outline" size="icon" onClick={() => setSettingsOpen(true)} className="rounded-xl h-10 w-10 border-border bg-card/60" title="Integration Settings">
            <Settings className="w-4 h-4 text-muted-foreground" />
          </Button>

          {syncStatus !== "success" ? (
            <Button
              onClick={startSync}
              disabled={syncStatus !== "idle"}
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl h-10 text-xs font-semibold shadow-glow animate-pulse"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${syncStatus !== "idle" ? "animate-spin" : ""}`} />
              Sync Sensors
            </Button>
          ) : (
            <div className="inline-flex items-center gap-1.5 bg-blue-500/10 text-blue-600 px-3.5 py-2 rounded-xl border border-blue-500/20 text-xs font-bold dark:bg-blue-500/20 dark:text-blue-400">
              <CheckCircle className="w-3.5 h-3.5" /> Synced with Google Fit
            </div>
          )}
        </div>
      </div>

      {/* Syncing Overlay State */}
      {syncStatus !== "idle" && syncStatus !== "success" && (
        <div className="bg-[#1e2022] border border-gray-800 p-8 rounded-3xl shadow-soft text-center space-y-5 animate-pulse max-w-xl mx-auto text-[#e3e3e3]">
          <div className="relative w-16 h-16 mx-auto flex items-center justify-center bg-blue-500/10 rounded-full">
            <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
          </div>
          <h3 className="text-xl font-bold">Syncing Google Fit Biometrics</h3>
          <Progress value={syncProgress} className="h-2 max-w-md mx-auto bg-gray-800" />
          <p className="text-xs font-mono bg-gray-900/80 p-3 rounded-xl border border-gray-800 inline-block text-blue-400">
            {syncLog}
          </p>
        </div>
      )}

      {/* Main Grid: Three Parallel Columns for the ultimate design parity */}
      {(syncStatus === "success" || syncStatus === "idle") && (
        <div className="grid lg:grid-cols-3 gap-6 items-start">
          
          {/* COLUMN 1: PIXEL-PERFECT RECREATION OF GOOGLE FIT "HOME" SCREEN (Rings & Cards) */}
          <div className="bg-[#1e2022] text-[#e3e3e3] border border-gray-800 rounded-3xl p-5 shadow-soft flex flex-col space-y-6">
            
            {/* Header info & Profile avatar */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Google Fit Home</span>
              <div className="flex items-center gap-3">
                <button className="p-1 rounded-full text-gray-400 hover:text-white hover:bg-gray-800">
                  <Info className="w-4 h-4" />
                </button>
                {/* User avatar with mini circular ring border */}
                <div className="relative w-8 h-8 rounded-full overflow-hidden border border-emerald-500 bg-gray-800 flex items-center justify-center font-bold text-xs text-white">
                  MY
                </div>
              </div>
            </div>

            {/* THE MAGNIFICENT ICONIC CONCENTRIC RINGS CENTERPIECE */}
            <div className="flex flex-col items-center">
              <div className="relative w-52 h-52 flex items-center justify-center">
                
                {/* Concentric rings SVG canvas */}
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                  {/* Outer Ring Background (Heart Points) */}
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="rgba(16, 185, 129, 0.08)"
                    strokeWidth="6"
                  />
                  {/* Outer Ring Active (Teal Green) */}
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#00e575"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={`${heartPointsGoalPercent * 2.51} 999`}
                    className="transition-all duration-700 ease-out"
                  />
                  
                  {/* Inner Ring Background (Steps) */}
                  <circle
                    cx="50"
                    cy="50"
                    r="31"
                    fill="none"
                    stroke="rgba(59, 130, 246, 0.08)"
                    strokeWidth="6"
                  />
                  {/* Inner Ring Active (Vibrant Blue) */}
                  <circle
                    cx="50"
                    cy="50"
                    r="31"
                    fill="none"
                    stroke="#4285f4"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={`${stepsGoalPercent * 1.95} 999`}
                    className="transition-all duration-700 ease-out"
                  />
                </svg>
                
                {/* Text centered inside the concentric rings */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-4xl font-extrabold text-[#00e575] leading-none">
                    {heartPointsToday !== null ? heartPointsToday : "--"}
                  </span>
                  <span className="text-2xl font-extrabold text-[#4285f4] leading-none mt-1.5">
                    {steps !== null ? steps.toLocaleString() : "--"}
                  </span>
                </div>
              </div>

              {/* Labels below rings */}
              <div className="flex items-center gap-5 text-xs font-semibold text-gray-300 mt-2">
                <span className="flex items-center gap-1.5">
                  <Heart className="w-4 h-4 text-[#00e575] fill-[#00e575]/20 animate-pulse" /> Heart Pts
                </span>
                <span className="flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-[#4285f4]" /> Steps
                </span>
              </div>
            </div>

            {/* Row of two primary metrics cards (mi, Move Min) */}
            <div className="grid grid-cols-2 gap-2 py-1 text-center border-t border-b border-gray-800/40 py-3">
              <div className="space-y-0.5">
                <span className="block text-base font-extrabold text-white font-mono">{distanceMiles}</span>
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">mi</span>
              </div>
              <div className="space-y-0.5 border-l border-gray-800/60">
                <span className="block text-base font-extrabold text-white font-mono">{activeMinutes}</span>
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Move Min</span>
              </div>
            </div>

            {/* "YOUR DAILY GOALS" CARD (Replicating weekday rings bubbles) */}
            <div className="bg-[#242729] border border-gray-800/60 rounded-2xl p-4 space-y-4">
              <div className="flex justify-between items-center text-xs">
                <div className="space-y-0.5">
                  <span className="font-extrabold text-white text-sm block">Your daily goals</span>
                  <span className="text-gray-400 font-medium">Last 7 days</span>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400" />
              </div>
              
              <div className="flex justify-between items-baseline pt-1">
                <div className="space-y-0.5">
                  <span className="text-xl font-extrabold text-[#4285f4] block">{daysAchievedCount}/7</span>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Achieved</span>
                </div>
                
                {/* 7 mini concentric ring bubbles */}
                <div className="flex gap-2">
                  {weeklySteps && weeklyHeartPoints ? (
                    weeklySteps.map((stepItem, idx) => {
                      const heartItem = weeklyHeartPoints[idx] || { val: 0 };
                      const label = stepItem.day[0]; // first letter of day name, e.g. "S", "M", "T"
                      const stepMet = stepItem.val >= 10000;
                      const heartMet = heartItem.val >= 40;
                      return {
                        label,
                        step: stepMet,
                        heart: heartMet,
                        met: stepMet && heartMet
                      };
                    }).map((day, dIdx) => (
                      <div key={dIdx} className="flex flex-col items-center space-y-1 relative">
                        
                        {/* Checkmark bubble on top if met */}
                        {day.met && (
                          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 absolute top-[-5px] flex items-center justify-center text-white shadow-sm z-10">
                            <CheckCircle className="w-1.5 h-1.5 stroke-[4]" />
                          </div>
                        )}
                        
                        {/* Mini concentric SVG circles */}
                        <div className="w-6 h-6 rounded-full bg-gray-900 flex items-center justify-center border border-gray-800">
                          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                            {/* Outer mini circle (Heart Points) */}
                            <circle cx="50" cy="50" r="40" fill="none" stroke={day.heart ? "#00e575" : "rgba(255,255,255,0.08)"} strokeWidth="12" />
                            {/* Inner mini circle (Steps) */}
                            <circle cx="50" cy="50" r="23" fill="none" stroke={day.step ? "#4285f4" : "rgba(255,255,255,0.08)"} strokeWidth="12" />
                          </svg>
                        </div>
                        
                        <span className="text-[8px] font-bold text-gray-400">{day.label}</span>
                      </div>
                    ))
                  ) : (
                    <span className="text-[10px] text-gray-500 font-medium">No goals records synced</span>
                  )}
                </div>
              </div>
            </div>

            {/* "YOUR WEEKLY TARGET" CARD */}
            <div className="bg-[#242729] border border-gray-800/60 rounded-2xl p-4 space-y-3.5 relative overflow-hidden">
              <div className="flex justify-between items-center text-xs">
                <div className="space-y-0.5">
                  <span className="font-extrabold text-white text-sm block">Your weekly target</span>
                  <span className="text-gray-400 font-medium">31 May – 6 Jun</span>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400" />
              </div>
              
              <div className="space-y-2">
                <span className="text-lg font-extrabold text-[#00e575] font-mono block">
                  {weeklyHeartPointsTotal} <span className="text-xs text-gray-400 font-medium">of 150 pts</span>
                </span>
                <Progress value={(weeklyHeartPointsTotal / 150) * 100} className="h-2 bg-gray-800 [&>div]:bg-[#00e575]" />
              </div>
              
              <p className="text-[10px] text-gray-400 leading-normal">
                Scoring 150 Heart Points a week can help you live longer, sleep better, and boost your mood.
              </p>

              {/* Float Google Color "+" button clone */}
              <div className="absolute right-4 bottom-4 w-9 h-9 rounded-full bg-[#30363d] shadow-lg flex items-center justify-center border border-gray-700 cursor-pointer hover:bg-gray-800 transition-colors">
                <span className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-green-500 to-blue-500">+</span>
              </div>
            </div>

          </div>

          {/* COLUMN 2: GOOGLE FIT "MY ACTIVITY" SYSTEM (Day/Week/Month toggles, Recharts, list breakdown) */}
          <div className="bg-[#1e2022] text-[#e3e3e3] border border-gray-800 rounded-3xl overflow-hidden shadow-soft flex flex-col">
            
            {/* Header block with tabs */}
            <div className="pt-5 px-5 border-b border-gray-800 space-y-4">
              <span className="block text-lg font-medium text-white">My activity</span>
              
              <div className="flex border-b border-gray-800 text-sm font-semibold">
                {[
                  { key: "day", label: "Day" },
                  { key: "week", label: "Week" },
                  { key: "month", label: "Month" }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setTimeframe(tab.key as any)}
                    className={`flex-1 pb-3 text-center transition-all cursor-pointer relative ${
                      timeframe === tab.key 
                        ? "text-white font-bold" 
                        : "text-gray-400 hover:text-white"
                    }`}
                  >
                    {tab.label}
                    {timeframe === tab.key && (
                      <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white rounded-t-full" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Date Slider Controls with Left/Right Arrows */}
            <div className="p-5 flex flex-col items-center border-b border-gray-800/40">
              <div className="flex items-center gap-6 justify-between w-full max-w-sm">
                <button className="p-1 rounded-full hover:bg-gray-800 text-gray-400 hover:text-white cursor-pointer">
                  <ChevronLeft className="w-5 h-5" />
                </button>
                
                <div className="text-center">
                  <span className="block text-base font-semibold text-white">
                    {timeframe === "day" && todayDateStr}
                    {timeframe === "week" && "31 May – 6 June"}
                    {timeframe === "month" && "June 2026"}
                  </span>
                  
                  <span className="flex items-center justify-center gap-1 text-xs text-gray-400 mt-1 font-medium">
                    {selectedMetric === "steps" ? (
                      <>
                        <Activity className="w-3.5 h-3.5 text-blue-400" />
                        {timeframe === "day" && `${steps.toLocaleString()} steps`}
                        {timeframe === "week" && `${weeklySteps ? weeklySteps.reduce((acc, item) => acc + item.val, 0).toLocaleString() : 0} steps`}
                        {timeframe === "month" && `${juneCalendarDays.reduce((acc, item) => acc + item.steps, 0).toLocaleString()} steps`}
                      </>
                    ) : (
                      <>
                        <Heart className="w-3.5 h-3.5 text-emerald-400" />
                        {timeframe === "day" && `${heartPointsToday} Heart Points`}
                        {timeframe === "week" && `${weeklyHeartPoints ? weeklyHeartPoints.reduce((acc, item) => acc + item.val, 0) : 0} pts`}
                        {timeframe === "month" && `${juneCalendarDays.reduce((acc, item) => acc + item.heart, 0)} pts`}
                      </>
                    )}
                  </span>
                </div>

                <button className="p-1 rounded-full hover:bg-gray-800 text-gray-400 hover:text-white cursor-pointer">
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* THE CHART CONTAINER SCREEN */}
            <div className="p-5 flex flex-col space-y-4">
              
              {/* Chart Area */}
              <div className="h-44 w-full bg-gray-900/30 rounded-2xl p-2 relative">
                
                {/* Day View Chart */}
                {timeframe === "day" && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={getDayChartData()} barGap={0} margin={{ bottom: 5, left: -25, right: 10 }}>
                      <XAxis dataKey="hour" stroke="#888888" fontSize={9} tickLine={false} axisLine={false} />
                      <YAxis stroke="#888888" fontSize={9} tickLine={false} axisLine={false} domain={[0, selectedMetric === "steps" ? 500 : 40]} ticks={selectedMetric === "steps" ? [250, 500] : [20, 40]} />
                      <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} contentStyle={{ background: "#2a2d30", border: "0", borderRadius: "10px", fontSize: "10px", color: "#fff" }} />
                      <Bar dataKey="val" fill={selectedMetric === "steps" ? "#7baaf7" : "#00e575"} radius={[3, 3, 0, 0]}>
                        {getDayChartData().map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={selectedMetric === "steps" ? "#7baaf7" : "#00e575"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}

                {/* Week View Chart with dashed goal threshold line & custom checkmark overlay */}
                {timeframe === "week" && (
                  (weeklySteps && weeklyHeartPoints) ? (
                    <div className="w-full h-full relative">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={getWeekChartData()} margin={{ bottom: 5, left: -15, right: 10 }}>
                          <XAxis dataKey="day" stroke="#888888" fontSize={9} tickLine={false} axisLine={false} />
                          <YAxis stroke="#888888" fontSize={9} tickLine={false} axisLine={false} domain={[0, selectedMetric === "steps" ? 14000 : 70]} ticks={selectedMetric === "steps" ? [5000, 10000, 14000] : [20, 40, 70]} />
                          <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} contentStyle={{ background: "#2a2d30", border: "0", borderRadius: "10px", fontSize: "10px", color: "#fff" }} />
                          
                          {/* Reference line marking the target threshold */}
                          <ReferenceLine y={selectedMetric === "steps" ? 10000 : 40} stroke={selectedMetric === "steps" ? "#4285F4" : "#10B981"} strokeDasharray="3 3" />
                          
                          <Bar dataKey="val" radius={[3, 3, 0, 0]}>
                            {getWeekChartData().map((entry, index) => {
                              const goalThreshold = selectedMetric === "steps" ? 10000 : 40;
                              const isExceeded = entry.val >= goalThreshold;
                              return (
                                <Cell 
                                  key={`cell-${index}`} 
                                  fill={isExceeded 
                                    ? (selectedMetric === "steps" ? "#4285f4" : "#00e575") 
                                    : "rgba(255,255,255,0.15)"
                                  } 
                                />
                              );
                            })}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                      
                      {/* Floating goal bubbles indicator overlay */}
                      <div className="absolute inset-x-0 top-0 flex justify-between pointer-events-none px-6">
                        {getWeekChartData().map((item, idx) => {
                          const goalThreshold = selectedMetric === "steps" ? 10000 : 40;
                          const isExceeded = item.val >= goalThreshold;
                          return (
                            <div key={idx} className="flex flex-col items-center flex-1">
                              {isExceeded ? (
                                <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center -mt-1.5 shadow-sm text-white ${
                                  selectedMetric === "steps" ? "bg-blue-600" : "bg-emerald-600"
                                }`}>
                                  <CheckCircle className="w-2.5 h-2.5 stroke-[3]" />
                                </div>
                              ) : (
                                <div className="w-3.5 h-3.5" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-center p-4">
                      <p className="text-xs text-gray-500">Weekly activity data unavailable.</p>
                      <p className="text-[10px] text-gray-600 mt-1">Please connect and sync your sensors.</p>
                    </div>
                  )
                )}

                {/* Month Calendar Grid View (Matches Screenshot 3) */}
                {timeframe === "month" && (
                  <div className="w-full h-full flex flex-col justify-between">
                    {/* Calendar Grid Headers */}
                    <div className="grid grid-cols-7 text-center text-[8px] font-bold text-gray-500 uppercase pb-1 border-b border-gray-800/40">
                      <span>Sun</span>
                      <span>Mon</span>
                      <span>Tue</span>
                      <span>Wed</span>
                      <span>Thu</span>
                      <span>Fri</span>
                      <span>Sat</span>
                    </div>
                    
                    {/* Grid Days */}
                    <div className="grid grid-cols-7 gap-y-1.5 text-center text-[9px] font-semibold flex-1 items-center pt-1">
                      {juneCalendarDays.map((day, idx) => {
                        const isSteps = selectedMetric === "steps";
                        const goalThreshold = isSteps ? 10000 : 40;
                        const dayVal = isSteps ? day.steps : day.heart;
                        const metGoal = dayVal >= goalThreshold;
                        
                        const isSelected = selectedCalendarDay === day.dayNum && !day.isPrevMonth;
                        
                        return (
                          <button
                            key={idx}
                            onClick={() => {
                              if (!day.isPrevMonth) setSelectedCalendarDay(day.dayNum);
                            }}
                            className="flex flex-col items-center justify-center relative cursor-pointer group"
                          >
                            <div className={`w-5.5 h-5.5 rounded-full flex items-center justify-center transition-all ${
                              day.isPrevMonth 
                                ? "text-gray-600" 
                                : isSelected
                                  ? "bg-blue-600 text-white font-extrabold"
                                  : metGoal
                                    ? (isSteps ? "bg-blue-500/20 text-blue-400 border border-blue-500/40" : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40")
                                    : "text-gray-300 hover:bg-gray-800"
                            }`}>
                              {day.dayNum}
                            </div>
                            
                            {/* Underline for active indicator */}
                            {day.dayNum === 2 && !day.isPrevMonth && !isSelected && (
                              <div className="w-1 h-1 rounded-full bg-blue-500 absolute bottom-[-3px]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Toggle capsules matching screenshot */}
              <div className="flex justify-center gap-3 py-1">
                <button
                  onClick={() => setSelectedMetric("heart")}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all border cursor-pointer ${
                    selectedMetric === "heart"
                      ? "bg-[#2d3033] border-gray-700 text-emerald-400"
                      : "border-gray-800 text-gray-400 hover:text-white"
                  }`}
                >
                  Heart Points
                </button>
                <button
                  onClick={() => setSelectedMetric("steps")}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all border cursor-pointer ${
                    selectedMetric === "steps"
                      ? "bg-[#30363d] border-gray-600 text-blue-400"
                      : "border-gray-800 text-gray-400 hover:text-white"
                  }`}
                >
                  Steps
                </button>
              </div>

              {/* Explanatory description card */}
              <p className="text-xs text-gray-400 leading-relaxed text-center px-4">
                {selectedMetric === "steps" 
                  ? "Steps are a useful measure of how much you're moving around, and can help you spot changes in your activity levels"
                  : "You score Heart Points for each minute of activity that gets your heart pumping, like a brisk walk. Increase the intensity to earn more."
                }
              </p>

              {/* SEE SOURCE DATA BUTTON LINK */}
              <div className="border-t border-gray-800 pt-3 flex justify-between items-center text-xs">
                <button
                  onClick={() => setSourceDataOpen(true)}
                  className="text-blue-400 hover:text-blue-300 font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Database className="w-3.5 h-3.5" /> See source data
                </button>
                
                <span className="text-[10px] text-gray-500 font-mono font-semibold">Health Connect API</span>
              </div>
              
            </div>

            {/* HISTORICAL DETAILED LIST UNDERNEATH */}
            <div className="bg-[#181a1b] border-t border-gray-800 px-5 py-4 space-y-4 flex-grow">
              <span className="block text-[11px] font-bold text-gray-400 uppercase tracking-widest">Historical Records</span>
              
              <div className="space-y-3">
                {timeframe === "month" ? (
                  (() => {
                    const selectedDayData = juneCalendarDays.find(d => d.dayNum === selectedCalendarDay && !d.isPrevMonth);
                    const isToday = selectedCalendarDay === todayDayNum;
                    const stepsVal = selectedDayData ? selectedDayData.steps : 0;
                    const heartVal = selectedDayData ? selectedDayData.heart : 0;
                    const hasData = selectedDayData && (selectedDayData.steps > 0 || selectedDayData.heart > 0 || isToday);
                    
                    const valueStr = selectedMetric === "steps" 
                      ? `${stepsVal.toLocaleString()} steps` 
                      : `${heartVal} Heart Points`;
                    
                    const goalThreshold = selectedMetric === "steps" ? 10000 : 40;
                    const isMet = (selectedMetric === "steps" ? stepsVal : heartVal) >= goalThreshold;
                    
                    return (
                      <div className="flex items-center justify-between p-3 rounded-2xl bg-gray-900/40 border border-gray-800">
                        <div>
                          <span className="block text-xs text-gray-400 font-medium">Selected: June {selectedCalendarDay}, 2026</span>
                          <span className="text-sm font-extrabold text-white mt-1 block">
                            {hasData ? (
                              `${isToday ? "Today" : selectedCalendarDay === 1 ? "Monday" : selectedCalendarDay === 2 ? "Tuesday" : "June " + selectedCalendarDay} • ${valueStr}`
                            ) : (
                              "No statistics recorded"
                            )}
                          </span>
                        </div>
                        {hasData && isMet && (
                          <div className="w-7 h-7 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20 text-blue-500">
                            <CheckCircle className="w-4 h-4" />
                          </div>
                        )}
                      </div>
                    );
                  })()
                ) : (
                  (weeklySteps && weeklyHeartPoints) ? (
                    getDetailsList().map((item, idx) => {
                      const goalThreshold = selectedMetric === "steps" ? 10000 : 40;
                      const isMet = item.val >= goalThreshold;
                      
                      return (
                        <div key={idx} className="flex items-center justify-between py-2 border-b border-gray-800/40 last:border-0">
                          <div className="space-y-0.5">
                            <span className="text-xs text-gray-400 font-medium">{item.dateStr}</span>
                            <span className="block text-sm font-black text-white">
                              {selectedMetric === "steps" 
                                ? `${item.val.toLocaleString()} steps`
                                : `${item.val} Heart Points`
                              }
                            </span>
                          </div>
                          
                          {isMet ? (
                            <div className={`w-7 h-7 rounded-full flex items-center justify-center border text-white ${
                              selectedMetric === "steps" 
                                ? "bg-blue-500/10 border-blue-500/30 text-blue-500" 
                                : "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
                            }`}>
                              <CheckCircle className="w-4 h-4 stroke-[3]" />
                            </div>
                          ) : (
                            <div className="w-2 h-2 rounded-full bg-gray-700 mr-2.5" />
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-6">
                      <span className="text-xs text-gray-500">Historical records unavailable.</span>
                    </div>
                  )
                )}
              </div>
            </div>
            
          </div>

          {/* COLUMN 3: VAGUSSENSE AUTONOMIC DIAGNOSTICS & GUIDED RECOVERY */}
          <div className="space-y-6">
            
            {/* Vagus Nerve Stress Mapping Gauge Card */}
            <div className="bg-card border border-border/40 p-5 sm:p-6 rounded-3xl shadow-soft space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Composite Stress Index</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                  compositeStress <= 24 
                    ? "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400" 
                    : compositeStress <= 44 
                      ? "bg-cyan-500/10 text-cyan-600 dark:bg-cyan-500/20 dark:text-cyan-400" 
                      : compositeStress <= 64 
                        ? "bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400" 
                        : compositeStress <= 84 
                          ? "bg-orange-500/10 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400" 
                          : "bg-rose-500/10 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400"
                }`}>
                  {compositeLevel}
                </span>
              </div>
              
              <div className="grid grid-cols-2 gap-4 pb-2 border-b border-border/10">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] font-mono font-bold">
                    <span>Stress: {compositeStress}/100</span>
                  </div>
                  <Progress value={compositeStress} className="h-2 bg-secondary" />
                </div>
                <div className="space-y-1.5 border-l border-border/20 pl-4">
                  <div className="flex justify-between text-[11px] font-mono font-bold">
                    <span>Recovery: {recoveryScore}/100</span>
                  </div>
                  <Progress value={recoveryScore} className="h-2 bg-secondary [&>div]:bg-emerald-500" />
                </div>
              </div>
              
              <p className="text-[11px] text-muted-foreground leading-relaxed pb-2 border-b border-border/30">
                Our multi-factor weighted model combines: Questionnaire ({Math.round(mentalStress)}% @ 55%), Sleep ({Math.round(sleepScore)}% @ 25%), Activity ({Math.round(activityScore)}% @ 15%), and Screen Time ({Math.round(screenTimeScore)}% @ 5%).
              </p>

              <div className="space-y-3 pt-1">
                <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Weight Contribution Breakdown</h4>
                <div className="space-y-2 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex justify-between text-[11px] font-medium">
                      <span className="text-muted-foreground">Questionnaire (55%)</span>
                      <span className="font-semibold text-foreground">{Math.round(mentalStress * 0.55)} pts</span>
                    </div>
                    <Progress value={mentalStress} className="h-1 bg-secondary [&>div]:bg-sky-500" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex justify-between text-[11px] font-medium">
                      <span className="text-muted-foreground">Sleep Duration & Debt (25%)</span>
                      <span className="font-semibold text-foreground">{Math.round(sleepScore * 0.25)} pts</span>
                    </div>
                    <Progress value={sleepScore} className="h-1 bg-secondary [&>div]:bg-indigo-500" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex justify-between text-[11px] font-medium">
                      <span className="text-muted-foreground">Physical Activity (15%)</span>
                      <span className="font-semibold text-foreground">{Math.round(activityScore * 0.15)} pts</span>
                    </div>
                    <Progress value={activityScore} className="h-1 bg-secondary [&>div]:bg-emerald-500" />
                    
                    {/* Expanded Debug Panel */}
                    <div className="mt-1.5 bg-[#181a1b]/40 border border-border/20 p-2.5 rounded-xl text-[9px] text-muted-foreground space-y-1 font-mono leading-tight">
                      <div className="flex justify-between border-b border-border/10 pb-0.5 mb-1 font-bold">
                        <span>DEBUG: VagusSense V4</span>
                        <span className="text-emerald-500 font-extrabold">{activityDetails.currentTime}</span>
                      </div>
                      
                      <div className="flex justify-between">
                        <span>Day Progress:</span>
                        <span className="text-foreground font-semibold">{activityDetails.dayProgressPercent.toFixed(1)}%</span>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-x-2 border-b border-border/5 pb-1 my-1">
                        <div>
                          <span className="text-gray-500">Exp Steps:</span> <span className="text-foreground font-semibold">{activityDetails.expectedSteps}</span>
                        </div>
                        <div>
                          <span className="text-gray-500">Min Steps:</span> <span className="text-foreground font-semibold">{activityDetails.minimumExpectedSteps}</span>
                        </div>
                        <div>
                          <span className="text-gray-500">Act Steps:</span> <span className="text-foreground font-semibold">{activityDetails.actualSteps}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-x-2 border-b border-border/5 pb-1 my-1">
                        <div>
                          <span className="text-gray-500">Exp HP:</span> <span className="text-foreground font-semibold">{activityDetails.expectedHeartPoints}</span>
                        </div>
                        <div>
                          <span className="text-gray-500">Min HP:</span> <span className="text-foreground font-semibold">{activityDetails.minimumExpectedHeartPoints}</span>
                        </div>
                        <div>
                          <span className="text-gray-500">Act HP:</span> <span className="text-foreground font-semibold">{activityDetails.actualHeartPoints}</span>
                        </div>
                      </div>

                      <div className="flex justify-between border-b border-border/5 pb-1 my-1">
                        <span>Act Confidence Mult:</span>
                        <span className="text-amber-500 font-bold">{activityConfidenceMultiplier.toFixed(2)}x</span>
                      </div>

                      <div className="space-y-0.5 border-b border-border/5 pb-1 my-1">
                        <div className="flex justify-between">
                          <span>Questionnaire Contrib:</span>
                          <span className="text-foreground font-semibold">{Math.round(mentalStress * 0.55)} pts</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Sleep Contrib:</span>
                          <span className="text-foreground font-semibold">{Math.round(sleepScore * 0.25)} pts</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Activity Contrib:</span>
                          <span className="text-foreground font-semibold">{Math.round(activityScore * 0.15)} pts</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Screen Time Contrib:</span>
                          <span className="text-foreground font-semibold">{Math.round(screenTimeScore * 0.05)} pts</span>
                        </div>
                      </div>

                      <div className="flex justify-between border-b border-border/5 pb-1 my-1">
                        <span>Recovery Score:</span>
                        <span className="text-emerald-500 font-bold">{recoveryScore}/100</span>
                      </div>

                      <div className="space-y-0.5 pt-0.5 border-b border-border/5 pb-1 mb-1">
                        <div className="flex justify-between">
                          <span>Primary Stress Driver:</span>
                          <span className="text-foreground font-semibold">{stressDrivers.primary.displayName}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Secondary Driver:</span>
                          <span className="text-foreground font-semibold">{stressDrivers.secondary.displayName}</span>
                        </div>
                      </div>

                      <div className="space-y-0.5 pt-0.5">
                        <div className="font-bold border-b border-border/10 pb-0.5 mb-1 text-gray-400">DEBUG: Stress Variability (SVI)</div>
                        <div className="flex justify-between">
                          <span>Last 7 Scores:</span>
                          <span className="text-foreground font-semibold max-w-[120px] truncate">
                            {last7ScoresForSVI.length > 0 ? `[${last7ScoresForSVI.join(",")}]` : "[]"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Mean:</span>
                          <span className="text-foreground font-semibold">{sviDetails.mean !== null ? sviDetails.mean : "--"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Variance:</span>
                          <span className="text-foreground font-semibold">{sviDetails.variance !== null ? sviDetails.variance : "--"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Std Dev:</span>
                          <span className="text-foreground font-semibold">{sviDetails.stdDev !== null ? sviDetails.stdDev : "--"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>SVI Class:</span>
                          <span className="text-foreground font-semibold">{sviDetails.status}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-0.5">
                    <div className="flex justify-between text-[11px] font-medium">
                      <span className="text-muted-foreground">Screen Time (5%)</span>
                      <span className="font-semibold text-foreground">{Math.round(screenTimeScore * 0.05)} pts</span>
                    </div>
                    <Progress value={screenTimeScore} className="h-1 bg-secondary [&>div]:bg-cyan-500" />
                  </div>
                </div>
              </div>

              {/* Trend Analysis Section */}
              <div className="border-t border-border/30 pt-3.5 space-y-4">
                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Stress Trend Analysis</h4>
                  <div className="grid grid-cols-3 gap-2 text-center bg-secondary/20 p-2.5 rounded-2xl border border-border/30">
                    <div className="space-y-0.5">
                      <span className="text-[9px] text-muted-foreground block uppercase font-bold">Current</span>
                      <span className="text-sm font-extrabold text-foreground">{compositeStress}</span>
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[9px] text-muted-foreground block uppercase font-bold">7-Day Avg</span>
                      <span className="text-sm font-extrabold text-foreground">{sevenDayAvg !== null ? Math.round(sevenDayAvg) : "--"}</span>
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[9px] text-muted-foreground block uppercase font-bold">30-Day Avg</span>
                      <span className="text-sm font-extrabold text-foreground">{thirtyDayAvg !== null ? Math.round(thirtyDayAvg) : "--"}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs bg-card p-2.5 rounded-2xl border border-border/20">
                    <span className="text-muted-foreground">Trend Direction:</span>
                    <span className={`font-extrabold flex items-center gap-1 ${
                      trendDirection === "Improving" 
                        ? "text-emerald-500" 
                        : trendDirection === "Worsening" 
                          ? "text-rose-500" 
                          : "text-gray-400"
                    }`}>
                      {trendDirection === "Improving" && "↓ "}
                      {trendDirection === "Worsening" && "↑ "}
                      {trendText}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 border-t border-border/10 pt-3">
                  <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Recovery Trend Analysis</h4>
                  <div className="grid grid-cols-3 gap-2 text-center bg-secondary/20 p-2.5 rounded-2xl border border-border/30">
                    <div className="space-y-0.5">
                      <span className="text-[9px] text-muted-foreground block uppercase font-bold">Current</span>
                      <span className="text-sm font-extrabold text-foreground">{recoveryScore}</span>
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[9px] text-muted-foreground block uppercase font-bold">7-Day Avg</span>
                      <span className="text-sm font-extrabold text-foreground">{sevenDayRecoveryAvg !== null ? Math.round(sevenDayRecoveryAvg) : "--"}</span>
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[9px] text-muted-foreground block uppercase font-bold">30-Day Avg</span>
                      <span className="text-sm font-extrabold text-foreground">{thirtyDayRecoveryAvg !== null ? Math.round(thirtyDayRecoveryAvg) : "--"}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs bg-card p-2.5 rounded-2xl border border-border/20">
                    <span className="text-muted-foreground">Trend Direction:</span>
                    <span className={`font-extrabold flex items-center gap-1 ${
                      recoveryTrendDirection === "Improving" 
                        ? "text-emerald-500" 
                        : recoveryTrendDirection === "Declining" 
                          ? "text-rose-500" 
                          : "text-gray-400"
                    }`}>
                      {recoveryTrendDirection === "Improving" && "↑ "}
                      {recoveryTrendDirection === "Declining" && "↓ "}
                      {recoveryTrendText}
                    </span>
                  </div>
                </div>
              </div>

              {quizPercentage === null && (
                <div className="bg-secondary/40 border border-border p-3.5 rounded-2xl flex items-start gap-2.5 dark:bg-gray-800/40">
                  <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-bold">Subjective Stress Index Incomplete</h4>
                    <p className="text-[10px] text-muted-foreground leading-tight">
                      Take our 15-question clinical tension index to merge accurate mental indicators.
                    </p>
                    <button 
                      onClick={onStartQuiz} 
                      className="text-[11px] text-blue-500 font-bold hover:underline flex items-center mt-1"
                    >
                      Start Stress Test <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Stress Variability Index Card */}
            <div className="bg-card border border-border/40 p-5 rounded-3xl shadow-soft space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-amber-500/10 flex items-center justify-center dark:bg-amber-500/20">
                  <TrendingUp className="w-4 h-4 text-amber-500" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Stress Variability Index</h3>
                  <p className="text-[9px] text-muted-foreground">7-day stability analysis</p>
                </div>
              </div>

              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-secondary/20 p-3 rounded-2xl border border-border/30 text-center">
                    <span className="text-[9px] text-muted-foreground block uppercase font-bold">SVI Value</span>
                    <span className="text-sm font-extrabold text-foreground mt-1 block">
                      {sviDetails.svi !== null ? sviDetails.svi : "--"}
                    </span>
                  </div>
                  <div className="bg-secondary/20 p-3 rounded-2xl border border-border/30 text-center">
                    <span className="text-[9px] text-muted-foreground block uppercase font-bold">Status</span>
                    <span className={`text-xs font-extrabold mt-1.5 block ${
                      sviDetails.status === "High Variability" 
                        ? "text-rose-500" 
                        : sviDetails.status === "Moderate Fluctuation" 
                          ? "text-amber-500" 
                          : sviDetails.status === "Stable"
                            ? "text-emerald-500"
                            : "text-gray-400"
                    }`}>
                      {sviDetails.status}
                    </span>
                  </div>
                </div>

                <div className="bg-amber-500/5 border border-amber-500/10 p-3 rounded-2xl text-xs text-foreground/80 leading-relaxed dark:bg-amber-500/10">
                  {sviDetails.insight}
                </div>
              </div>
            </div>

            {/* Autonomic Stress Insights Card */}
            <div className="bg-card border border-border/40 p-5 rounded-3xl shadow-soft space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-blue-500/10 flex items-center justify-center dark:bg-blue-500/20">
                  <Sparkles className="w-4 h-4 text-blue-500" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Autonomic Insights</h3>
                  <p className="text-[9px] text-muted-foreground">AI-driven cause analysis</p>
                </div>
              </div>

              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-secondary/20 p-3 rounded-2xl border border-border/30 text-center">
                    <span className="text-[9px] text-muted-foreground block uppercase font-bold">Main Stress Driver</span>
                    <span className="text-xs font-extrabold text-foreground mt-1 block">
                      {stressDrivers.primary.displayName}
                    </span>
                  </div>
                  <div className="bg-secondary/20 p-3 rounded-2xl border border-border/30 text-center">
                    <span className="text-[9px] text-muted-foreground block uppercase font-bold">Secondary Driver</span>
                    <span className="text-xs font-extrabold text-foreground mt-1 block">
                      {stressDrivers.secondary.displayName}
                    </span>
                  </div>
                </div>

                <div className="bg-blue-500/5 border border-blue-500/10 p-3 rounded-2xl text-xs text-foreground/80 leading-relaxed dark:bg-blue-500/10">
                  {dynamicInsightExplanation}
                </div>
              </div>
            </div>

            {/* Sleep Architecture Timeline blocks */}
            <div className="bg-card border border-border/40 p-5 rounded-3xl shadow-soft space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-indigo-500/10 flex items-center justify-center dark:bg-indigo-500/20">
                    <Moon className="w-4 h-4 text-indigo-500" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm">Sleep Architecture</h3>
                    <p className="text-[9px] text-muted-foreground">Dynamic staging timeline</p>
                  </div>
                </div>
                <span className="text-xl font-black text-indigo-600 dark:text-indigo-400">{sleepHours} <span className="text-xs font-semibold text-muted-foreground">h</span></span>
              </div>

              <div className="space-y-1.5">
                <div className="h-5 w-full rounded-md overflow-hidden flex border border-border/30">
                  <div className="w-[15%] bg-blue-400" title="Light Sleep segment (45 mins)" />
                  <div className="w-[10%] bg-indigo-700" title="Deep Sleep segment (30 mins)" />
                  <div className="w-[20%] bg-blue-400" title="Light Sleep segment (60 mins)" />
                  <div className="w-[12%] bg-indigo-700" title="Deep Sleep segment (36 mins)" />
                  <div className="w-[18%] bg-purple-400" title="REM Sleep segment (54 mins)" />
                  <div className="w-[5%] bg-amber-400" title="Awake segment (15 mins)" />
                  <div className="w-[20%] bg-blue-400" title="Light Sleep segment (60 mins)" />
                </div>
                <div className="flex items-center justify-between text-[8px] text-muted-foreground font-semibold">
                  <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-indigo-700" /> Deep ({deepSleepPct}%)</span>
                  <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-blue-400" /> Light</span>
                  <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-purple-400" /> REM</span>
                  <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> Awake</span>
                </div>
              </div>

              <div className="space-y-1 pt-1 border-t border-border/40">
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>Sleep Recovery Index (8h optimal)</span>
                  <span>{Math.round((sleepHours / 8) * 100)}%</span>
                </div>
                <Progress value={(sleepHours / 8) * 100} className="h-1.5 bg-secondary [&>div]:bg-indigo-500" />
              </div>

              {/* Direct interactive sleep duration editor slider */}
              <div className="space-y-1.5 pt-2.5 border-t border-border/30">
                <div className="flex justify-between items-center text-[9px] font-bold text-muted-foreground uppercase tracking-wider">
                  <span className="flex items-center">
                    {localStorage.getItem("vagus_user_sleep_hours") !== null 
                      ? "Custom User Logged Sleep:" 
                      : hasRealSleepData 
                        ? "Synced from Google Fit:" 
                        : "Log your actual sleep time:"
                    }
                    {localStorage.getItem("vagus_user_sleep_hours") !== null && (
                      <button
                        onClick={() => {
                          localStorage.removeItem("vagus_user_sleep_hours");
                          setSleepHoursManualOverride(false);
                          sleepHoursManualOverrideRef.current = false;
                          const cached = localStorage.getItem("gf_cached_sleep_hours");
                          setSleepHours(cached ? parseFloat(cached) : 6.2);
                        }}
                        className="text-[9px] text-blue-500 hover:underline font-semibold ml-2 cursor-pointer normal-case"
                      >
                        (Reset to Fit)
                      </button>
                    )}
                  </span>
                  <span className="text-indigo-500">{sleepHours} hrs</span>
                </div>
                <Slider
                  value={[sleepHours]}
                  onValueChange={(val) => {
                    setSleepHours(val[0]);
                    setSleepHoursManualOverride(true);
                    sleepHoursManualOverrideRef.current = true;
                    localStorage.setItem("vagus_user_sleep_hours", val[0].toString());
                  }}
                  min={0}
                  max={12}
                  step={0.25}
                  className="py-1"
                />
              </div>
            </div>

            {/* Mobile Screen Time & Cognitive Overload Card */}
            <div className="bg-card border border-border/40 p-5 rounded-3xl shadow-soft space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    screenTime > 7 
                      ? "bg-rose-500/10 dark:bg-rose-500/20" 
                      : "bg-cyan-500/10 dark:bg-cyan-500/20"
                  }`}>
                    <Smartphone className={`w-4 h-4 ${screenTime > 7 ? "text-rose-500" : "text-cyan-500"}`} />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm">Mobile Screen Time</h3>
                    <p className="text-[9px] text-muted-foreground">Digital strain & cognitive load</p>
                  </div>
                </div>
                
                <span className={`text-xl font-black ${screenTime > 7 ? "text-rose-500" : "text-cyan-500"}`}>
                  {screenTime} <span className="text-xs font-semibold text-muted-foreground">h</span>
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>Daily Healthy Limit (4.0h target)</span>
                  <span className="font-bold">{Math.round((screenTime / 4) * 100)}%</span>
                </div>
                <Progress 
                  value={Math.min(100, (screenTime / 12) * 100)} 
                  className={`h-1.5 bg-secondary ${
                    screenTime > 7 
                      ? "[&>div]:bg-rose-500" 
                      : "[&>div]:bg-cyan-500"
                  }`} 
                />
              </div>

              {screenTime > 7 ? (
                <div className="bg-rose-500/5 border border-rose-500/10 p-2.5 rounded-xl text-[10px] text-rose-600 dark:text-rose-400 dark:bg-rose-500/10 leading-relaxed">
                  ⚠️ <strong>High Cognitive Stress:</strong> Excess blue light exposure lowers vagal tone and delays sleep onset. Try box breathing to reset.
                </div>
              ) : (
                <div className="bg-emerald-500/5 border border-emerald-500/10 p-2.5 rounded-xl text-[10px] text-emerald-600 dark:text-emerald-400 dark:bg-emerald-500/10 leading-relaxed">
                  ✅ <strong>Optimal Balance:</strong> Screen time is within safe boundaries. Good job maintaining a low autonomic stress profile!
                </div>
              )}

              {/* Direct interactive screen time editor slider */}
              <div className="space-y-1.5 pt-2.5 border-t border-border/30">
                <div className="flex justify-between text-[9px] font-bold text-muted-foreground uppercase tracking-wider">
                  <span>Log your actual screen time:</span>
                  <span className={screenTime > 7 ? "text-rose-500 animate-pulse" : "text-cyan-500"}>{screenTime} hrs</span>
                </div>
                <Slider
                  value={[screenTime]}
                  onValueChange={(val) => {
                    setScreenTime(val[0]);
                    setScreenTimeManualOverride(true);
                    screenTimeManualOverrideRef.current = true;
                  }}
                  min={0}
                  max={15}
                  step={0.5}
                  className="py-1"
                />
              </div>

              <Button
                variant="outline"
                onClick={() => setDigitalWellbeingOpen(true)}
                className="w-full h-8 text-[10px] border-cyan-500/30 text-cyan-600 hover:bg-cyan-500/10 rounded-xl flex items-center justify-center gap-1 font-bold dark:text-cyan-400 dark:border-cyan-500/20"
              >
                <Smartphone className="w-3.5 h-3.5" /> 🔗 Link Phone Digital Wellbeing
              </Button>
            </div>

            {/* Cardio Vitals & HRV Vagal Tone */}
            <div className="bg-card border border-border/40 p-5 rounded-3xl shadow-soft space-y-4">
              <div className="flex items-center gap-2 border-b border-border/30 pb-3 justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-rose-500/10 flex items-center justify-center dark:bg-rose-500/20">
                    <Heart className="w-4 h-4 text-rose-500 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm">Autonomic HR Vitals</h3>
                    <p className="text-[9px] text-muted-foreground">Resting heart rate & recovery</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-muted-foreground block">Resting HR</span>
                  <span className="text-xs font-extrabold text-gray-900 dark:text-white">{restingHr !== null ? restingHr : "--"} <span className="text-[8px] font-normal text-muted-foreground">BPM</span></span>
                </div>
              </div>
              
              <div className="flex justify-between items-center text-xs">
                <span className="text-muted-foreground">Cardiac Vagal HRV Tone</span>
                <span className="font-bold text-emerald-500">{hrv !== null ? `${hrv} ms` : "--"}</span>
              </div>
            </div>



            {/* Guided Vagus Breathing Coach widget */}
            <div className="bg-card border border-border/40 p-5 rounded-3xl shadow-soft space-y-4 relative overflow-hidden">
              <div className="absolute right-0 top-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />

              <div className="flex items-center justify-between border-b border-border/30 pb-3">
                <div className="flex items-center gap-2">
                  <Wind className="w-4 h-4 text-emerald-500" />
                  <div>
                    <h3 className="font-extrabold text-xs sm:text-sm">Guided Vagus Breathing Coach</h3>
                    <p className="text-[9px] text-muted-foreground">Parasympathetic brake activator</p>
                  </div>
                </div>
                {breathingActive && (
                  <span className="text-[9px] font-mono font-bold text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-md dark:bg-emerald-500/20 dark:text-emerald-400 animate-pulse">
                    Active • {breathTimer}s
                  </span>
                )}
              </div>

              {vagusSuccessMessage && (
                <div className="bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-2xl text-xs text-emerald-700 leading-relaxed flex items-start gap-2 animate-fade-in dark:bg-emerald-500/20 dark:text-emerald-300">
                  <Smile className="w-5 h-5 text-emerald-500 shrink-0" />
                  <div>
                    <span className="font-bold block">Vagus Nerve Activated!</span>
                    Parasympathetic circuit engaged. Simulated HRV has increased by <strong className="font-extrabold">+15ms</strong> and resting HR lowered by <strong className="font-extrabold">-6 BPM</strong> in your sandbox!
                  </div>
                </div>
              )}

              {!breathingActive ? (
                <div className="space-y-3">
                  <p className="text-xs text-foreground/80 leading-relaxed">
                    Slow, deep breaths with extended exhalations trigger the Vagus Nerve to instantly decelerate cardiac cycles and lower cortisol.
                  </p>
                  <Button 
                    onClick={startBreathingCoach}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold h-9 shadow-glow"
                  >
                    Start 1-Min breathing (4-4-8)
                  </Button>
                </div>
              ) : (
                <div className="py-4 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="relative w-28 h-28 flex items-center justify-center">
                    <div 
                      className={`absolute rounded-full bg-emerald-500/15 border border-emerald-500/20 transition-all ease-in-out duration-[4000ms] ${
                        breathState === "inhale" 
                          ? "w-28 h-28 scale-100 opacity-100" 
                          : breathState === "hold"
                            ? "w-28 h-28 scale-100 opacity-100 ring-4 ring-emerald-500/10"
                            : "w-14 h-14 scale-75 opacity-70 duration-[8000ms]"
                      }`}
                    />
                    <div 
                      className={`absolute rounded-full bg-emerald-600/30 flex items-center justify-center transition-all ease-in-out duration-[4000ms] ${
                        breathState === "inhale" 
                          ? "w-20 h-20 scale-100" 
                          : breathState === "hold"
                            ? "w-20 h-20 scale-100"
                            : "w-10 h-10 scale-75 duration-[8000ms]"
                      }`}
                    >
                      <Wind className="w-4 h-4 text-white animate-pulse" />
                    </div>
                    <span className="absolute bottom-1 text-[9px] font-bold font-mono text-emerald-700 dark:text-emerald-400">
                      {breathSubTimer}s
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <h4 className="text-sm font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400 animate-pulse">
                      {breathState === "inhale" && "Inhale deeply..."}
                      {breathState === "hold" && "Hold breath..."}
                      {breathState === "exhale" && "Exhale slowly..."}
                    </h4>
                    <p className="text-[9px] text-muted-foreground font-mono">Total remaining: {breathTimer} seconds</p>
                  </div>

                  <Button 
                    variant="ghost" 
                    onClick={stopBreathingCoach}
                    className="h-8 text-xs font-semibold text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 rounded-xl"
                  >
                    Abort Session
                  </Button>
                </div>
              )}
            </div>

            {/* DYNAMIC RECOVERY TONIC */}
            <div className="bg-card border border-border/40 p-4 sm:p-5 rounded-3xl shadow-soft space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <Compass className="w-4 h-4 text-emerald-500" />
                Vagal Tonic: {advice.tonic}
              </h3>
              
              <ul className="space-y-2 pt-1">
                {advice.steps.map((stepMsg, i) => (
                  <li key={i} className="bg-secondary/40 p-2.5 rounded-xl border border-border/50 flex items-start gap-2 dark:bg-gray-800">
                    <span className="text-[10px] font-black text-emerald-600 uppercase mt-0.5 dark:text-emerald-400">Step {i + 1}</span>
                    <p className="text-[10px] text-foreground/80 leading-relaxed">{stepMsg}</p>
                  </li>
                ))}
              </ul>
            </div>

            {/* COLLAPSIBLE SANDBOX CONTROLS PANEL */}
            <div className="bg-secondary/20 border border-border/40 rounded-3xl overflow-hidden">
              <button 
                onClick={() => setSandboxCollapsed(!sandboxCollapsed)}
                className="w-full p-4 flex items-center justify-between hover:bg-secondary/40 transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-500" />
                  <div>
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-gray-700 dark:text-gray-300">Wearable Simulator</h4>
                    <p className="text-[9px] text-muted-foreground">Slide parameters to test cardiac autonomic responses</p>
                  </div>
                </div>
                {sandboxCollapsed ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronUp className="w-4 h-4 text-muted-foreground" />}
              </button>

              {!sandboxCollapsed && (
                <div className="p-4 border-t border-border/40 space-y-4 bg-card/40 animate-fade-in">
                  <div className="space-y-1 bg-card p-3 rounded-2xl border border-border/30 dark:bg-gray-800">
                    <div className="flex justify-between text-[10px] font-bold">
                      <span>Autonomic Vagal HRV Tone</span>
                      <span className="text-emerald-500">{hrv !== null ? `${hrv} ms` : "--"}</span>
                    </div>
                    <Slider
                      value={[hrv ?? 38]}
                      onValueChange={(val) => setHrv(val[0])}
                      min={10}
                      max={100}
                      step={1}
                      className="py-1"
                    />
                  </div>

                  <div className="space-y-1 bg-card p-3 rounded-2xl border border-border/30 dark:bg-gray-800">
                    <div className="flex justify-between text-[10px] font-bold">
                      <span>Resting Heart Rate</span>
                      <span className="text-rose-500">{restingHr !== null ? `${restingHr} BPM` : "--"}</span>
                    </div>
                    <Slider
                      value={[restingHr ?? 74]}
                      onValueChange={(val) => setRestingHr(val[0])}
                      min={50}
                      max={100}
                      step={1}
                      className="py-1"
                    />
                  </div>

                  <div className="space-y-1 bg-card p-3 rounded-2xl border border-border/30 dark:bg-gray-800">
                    <div className="flex justify-between text-[10px] font-bold">
                      <span>Sleep Duration</span>
                      <span className="text-indigo-500">{sleepHours} hrs</span>
                    </div>
                    <Slider
                      value={[sleepHours]}
                      onValueChange={(val) => {
                        setSleepHours(val[0]);
                        setSleepHoursManualOverride(true);
                        sleepHoursManualOverrideRef.current = true;
                        localStorage.setItem("vagus_user_sleep_hours", val[0].toString());
                      }}
                      min={0}
                      max={12}
                      step={0.25}
                      className="py-1"
                    />
                  </div>

                  <div className="space-y-1 bg-card p-3 rounded-2xl border border-border/30 dark:bg-gray-800">
                    <div className="flex justify-between text-[10px] font-bold">
                      <span>Deep Sleep Ratio</span>
                      <span className="text-indigo-500">{deepSleepPct}%</span>
                    </div>
                    <Slider
                      value={[deepSleepPct]}
                      onValueChange={(val) => setDeepSleepPct(val[0])}
                      min={5}
                      max={30}
                      step={1}
                      className="py-1"
                    />
                  </div>

                  <div className="space-y-1 bg-card p-3 rounded-2xl border border-border/30 dark:bg-gray-800">
                    <div className="flex justify-between text-[10px] font-bold">
                      <span>Daily Activity (Steps)</span>
                      <span className="text-blue-500">{steps.toLocaleString()}</span>
                    </div>
                    <Slider
                      value={[steps]}
                      onValueChange={(val) => setSteps(val[0])}
                      min={0}
                      max={15000}
                      step={10}
                      className="py-1"
                    />
                  </div>

                  <div className="space-y-1 bg-card p-3 rounded-2xl border border-border/30 dark:bg-gray-800">
                    <div className="flex justify-between text-[10px] font-bold">
                      <span>Heart Points</span>
                      <span className="text-emerald-500">{heartPoints} pts</span>
                    </div>
                    <Slider
                      value={[heartPoints]}
                      onValueChange={(val) => setHeartPoints(val[0])}
                      min={0}
                      max={100}
                      step={1}
                      className="py-1"
                    />
                  </div>

                  <div className="space-y-1 bg-card p-3 rounded-2xl border border-border/30 dark:bg-gray-800">
                    <div className="flex justify-between text-[10px] font-bold">
                      <span>Cognitive Screen Time</span>
                      <span className="text-cyan-500">{screenTime} hrs</span>
                    </div>
                    <Slider
                      value={[screenTime]}
                      onValueChange={(val) => {
                        setScreenTime(val[0]);
                        setScreenTimeManualOverride(true);
                        screenTimeManualOverrideRef.current = true;
                      }}
                      min={1}
                      max={14}
                      step={0.5}
                      className="py-1"
                    />
                  </div>

                  <div className="space-y-1 bg-card p-3 rounded-2xl border border-border/30 dark:bg-gray-800">
                    <div className="flex justify-between text-[10px] font-bold">
                      <span>Subjective Tension Score</span>
                      <span className="text-accent">{mentalStress}% {quizPercentage !== null && "(Quiz Synced)"}</span>
                    </div>
                    <Slider
                      value={[mentalStress]}
                      onValueChange={(val) => {
                        if (quizPercentage === null) {
                          setSimulatedQuizPercent(val[0]);
                        }
                      }}
                      disabled={quizPercentage !== null}
                      min={0}
                      max={100}
                      step={1}
                      className="py-1"
                    />
                  </div>

                </div>
              )}
            </div>

          </div>

        </div>
      )}

      {/* RAW API SOURCE DATA MODAL */}
      <Dialog open={sourceDataOpen} onOpenChange={setSourceDataOpen}>
        <DialogContent className="max-w-2xl sm:rounded-3xl p-6 border-0 shadow-soft bg-card overflow-hidden">
          <DialogHeader className="text-left space-y-1 border-b border-border/50 pb-3">
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Database className="w-5 h-5 text-blue-500" /> Google Fit JSON Data Stream
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs">
              Raw sensor logs fetched dynamically from your smartphone using Google Fit REST API endpoints.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-3 flex flex-col h-[400px]">
            <div className="flex justify-between items-center text-xs font-medium">
              <span className="text-gray-500 uppercase font-mono text-[10px]">Data Type: {selectedMetric === "steps" ? "com.google.step_count.delta" : "com.google.heart_minutes"}</span>
              <span className="text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded text-[10px] dark:bg-emerald-500/20 dark:text-emerald-400">STATUS: 200 OK</span>
            </div>
            
            <div className="flex-1 bg-[#1e2022] text-[#78c2b4] p-4 rounded-2xl border border-gray-800 overflow-auto font-mono text-xs leading-relaxed text-left">
              <pre className="text-blue-400">{getRawSourceDataJson()}</pre>
            </div>
            
            <Button
              onClick={() => setSourceDataOpen(false)}
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold w-full h-10"
            >
              Close Inspector
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Wearable Connection Settings Dialog */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-md sm:rounded-3xl p-6 overflow-hidden border-0 shadow-soft bg-card">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-2xl font-bold flex items-center gap-2">
              <Settings className="w-6 h-6 text-blue-500" /> Sensor Integration
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm">
              Connect VagusSense to your smartphone biometrics using Google Fit REST endpoints.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 pt-3">
            <div className="space-y-1.5">
              <Label className="text-xs uppercase font-bold text-muted-foreground">Syncing Mode</Label>
              <div className="grid grid-cols-2 gap-2 bg-secondary/35 p-1 rounded-xl border border-border/50">
                <button
                  onClick={() => setMode("simulator")}
                  className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                    mode === "simulator"
                      ? "bg-card text-foreground shadow-sm border border-border/60"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Simulator Sandbox
                </button>
                <button
                  onClick={() => {
                    setMode("real");
                    if (!isConnected) {
                      setGfError("No active Google Fit session. Connect below to enable live data!");
                    }
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                    mode === "real"
                      ? "bg-card text-foreground shadow-sm border border-border/60"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Real Phone Sync
                </button>
              </div>
            </div>

            {gfError && (
              <div className="bg-rose-500/10 border border-rose-500/30 p-3 rounded-2xl text-xs text-rose-600 leading-relaxed dark:bg-rose-500/20 dark:text-rose-400">
                {gfError}
              </div>
            )}

            {mode === "real" && (
              <div className="space-y-4 bg-secondary/20 p-4 rounded-2xl border border-border/40 animate-fade-in dark:bg-gray-800">
                <div className="space-y-2">
                  <Label htmlFor="clientId" className="text-xs font-semibold flex items-center gap-1">
                    Google OAuth Client ID
                    <span title="Copy from Google Auth Platform > Clients tab in Cloud Console">
                      <HelpCircle className="w-3.5 h-3.5 text-muted-foreground cursor-pointer" />
                    </span>
                  </Label>
                  <Input
                    id="clientId"
                    value={clientId}
                    onChange={(e) => {
                      setClientId(e.target.value);
                      localStorage.setItem("gf_client_id", e.target.value);
                    }}
                    placeholder="Enter Google Client ID"
                    className="h-10 text-xs bg-card border-border rounded-xl"
                  />
                  <p className="text-[10px] text-muted-foreground leading-normal">
                    Stored locally. In Google Cloud Console, add <code className="bg-secondary px-1 rounded dark:bg-gray-700">{window?.location?.origin || "this domain"}</code> as an Authorized origin & Redirect URI.
                  </p>
                </div>

                <div className="pt-1">
                  {isConnected ? (
                    <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/30 p-2 rounded-xl dark:bg-emerald-500/20">
                      <span className="text-xs font-medium text-emerald-600 flex items-center gap-1.5 dark:text-emerald-400">
                        <ShieldCheck className="w-4 h-4" /> Connected
                      </span>
                      <Button
                        onClick={handleDisconnect}
                        variant="ghost"
                        className="h-7 text-xs font-bold text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 rounded-lg px-2"
                      >
                        <LogOut className="w-3.5 h-3.5 mr-1" /> Disconnect
                      </Button>
                    </div>
                  ) : (
                    <Button
                      onClick={handleOAuthConnect}
                      className="w-full h-10 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl"
                    >
                      Connect Google Fit Account
                    </Button>
                  )}
                </div>
              </div>
            )}



            <div className="bg-blue-500/5 border border-blue-500/10 p-4 rounded-2xl space-y-2.5 dark:bg-blue-500/10">
              <div>
                <h4 className="text-xs font-bold text-blue-600 dark:text-blue-400">Want to test without a Google account?</h4>
                <p className="text-[10px] text-muted-foreground leading-relaxed mt-0.5">
                  Click below to inject an authentic wearable telemetry dataset and evaluate VagusSense's parsing and stress index functions instantly!
                </p>
              </div>
              <Button
                onClick={handleLoadDemoResponse}
                variant="outline"
                className="w-full h-9 text-xs font-bold border-blue-500/20 text-blue-600 hover:bg-blue-500/10 rounded-xl dark:text-blue-400"
              >
                Load Demo Google Fit API Data
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Digital Wellbeing Connection Guide Dialog */}
      <Dialog open={digitalWellbeingOpen} onOpenChange={setDigitalWellbeingOpen}>
        <DialogContent className="max-w-md sm:rounded-3xl p-6 overflow-hidden border-0 shadow-soft bg-card">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-blue-500" /> Link Digital Wellbeing
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs leading-normal">
              Android Digital Wellbeing screen logs are secure and local. You can sync them automatically to VagusSense using these integration paths.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-3 text-xs leading-relaxed">
            
            {/* OPTION A: Google Account Activity Sync */}
            <div className="bg-secondary/40 border border-border/50 p-3.5 rounded-2xl space-y-2 dark:bg-gray-800">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                Option A: Google Account Activity Bridge
              </span>
              <p className="text-[10px] text-muted-foreground leading-normal">
                By enabling cloud syncing for your Android app activity inside your Google Account, the Google Fit REST API can query your active daily sedentary usage directly:
              </p>
              <ol className="list-decimal pl-4 text-[9px] text-muted-foreground space-y-1">
                <li>Open your Android phone's <strong>Settings</strong>.</li>
                <li>Tap <strong>Google</strong> $\rightarrow$ <strong>Manage your Google Account</strong>.</li>
                <li>Go to the <strong>Data & privacy</strong> tab.</li>
                <li>Under <i>History settings</i>, tap <strong>Web & App Activity</strong>.</li>
                <li>Make sure **"Include Chrome history and activity from sites, apps, and devices that use Google services"** is checked.</li>
              </ol>
            </div>

            {/* OPTION B: Wearable Sedentary Sync */}
            <div className="bg-secondary/40 border border-border/50 p-3.5 rounded-2xl space-y-2 dark:bg-gray-800">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                Option B: Third-Party Health Bridge
              </span>
              <p className="text-[10px] text-muted-foreground leading-normal">
                Apps like <strong>ActionDash</strong> or <strong>ZenScreen</strong> on the Google Play Store can link directly with your on-device Digital Wellbeing API and push your screen minutes automatically to <strong>Google Fit / Health Connect</strong> as logged Sedentary Segments. VagusSense will pull these segments automatically on sync!
              </p>
            </div>

            {/* OPTION C: MacroDroid / Tasker automation (Zero-Lag) */}
            <div className="bg-secondary/40 border border-border/50 p-3.5 rounded-2xl space-y-2 dark:bg-gray-800">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                Option C: Phone Automation Push (Zero-Lag)
              </span>
              <p className="text-[10px] text-muted-foreground leading-normal">
                You can set up a free automation task using <strong>MacroDroid</strong> or <strong>Tasker</strong> on your Android phone to push screen stats to VagusSense instantly:
              </p>
              <ol className="list-decimal pl-4 text-[9px] text-muted-foreground space-y-1">
                <li>Create an hourly trigger in MacroDroid.</li>
                <li>Add action: <i>Read System Variable</i> $\rightarrow$ <code>digital_wellbeing_screen_time</code>.</li>
                <li>Add action: <i>HTTP POST</i> targeting your local VagusSense dashboard endpoint to overwrite the local cache dynamically!</li>
              </ol>
            </div>

            <Button
              onClick={() => setDigitalWellbeingOpen(false)}
              className="w-full bg-[#1e2022] hover:bg-gray-800 text-white rounded-xl text-xs font-bold h-10 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
            >
              I Understand
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Simulated Google Login Pop-Up Dialog */}
      <Dialog open={simulatedLoginOpen} onOpenChange={setSimulatedLoginOpen}>
        <DialogContent className="max-w-md sm:rounded-3xl p-0 overflow-hidden border-0 shadow-soft bg-white text-gray-800">
          
          <div className="border-b border-gray-100 p-6 flex flex-col items-center text-center space-y-2">
            <svg viewBox="0 0 24 24" width="24" height="24" className="w-6 h-6">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            <h3 className="text-lg font-medium text-gray-900">Sign in with Google</h3>
            <p className="text-xs text-gray-500">to continue to <span className="font-semibold text-gray-700">VagusSense</span></p>
          </div>

          <div className="p-6">
            {simulatedStep === "accounts" && (
              <div className="space-y-4 animate-fade-in">
                <p className="text-xs text-gray-500 font-medium">Choose an account</p>
                <div className="space-y-2">
                  <button
                    onClick={() => setSimulatedStep("permissions")}
                    className="w-full text-left p-3 rounded-xl border border-gray-200 hover:bg-gray-50 flex items-center gap-3 transition-colors group cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center font-bold text-blue-600 text-sm">
                      M
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-gray-900 leading-tight">Mohit Yadav</p>
                      <p className="text-[10px] text-gray-500 truncate">ydvmohit1849@gmail.com</p>
                    </div>
                    <div className="w-5 h-5 rounded-full border border-gray-300 flex items-center justify-center group-hover:border-blue-600 transition-colors">
                      <div className="w-2.5 h-2.5 rounded-full bg-transparent group-hover:bg-blue-600 animate-pulse" />
                    </div>
                  </button>

                  <button
                    onClick={() => setSimulatedStep("permissions")}
                    className="w-full text-left p-3 rounded-xl border border-gray-200 hover:bg-gray-50 flex items-center gap-3 transition-colors group cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center font-bold text-gray-600 text-sm">
                      G
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-gray-900 leading-tight">Guest User</p>
                      <p className="text-[10px] text-gray-500 truncate">guest.user@gmail.com</p>
                    </div>
                    <div className="w-5 h-5 rounded-full border border-gray-300 flex items-center justify-center group-hover:border-blue-600 transition-colors">
                      <div className="w-2.5 h-2.5 rounded-full bg-transparent group-hover:bg-blue-600 animate-pulse" />
                    </div>
                  </button>
                </div>
              </div>
            )}

            {simulatedStep === "permissions" && (
              <div className="space-y-5 animate-fade-in text-left">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-gray-900">VagusSense wants to access your Google Account</h4>
                  <p className="text-xs text-gray-500">This will allow VagusSense to read your physiological statistics:</p>
                </div>

                <div className="space-y-3 bg-gray-50 p-4 rounded-2xl border border-gray-100">
                  <div className="flex items-start gap-3 text-xs text-gray-700">
                    <input type="checkbox" defaultChecked disabled className="mt-0.5 rounded text-blue-600 focus:ring-blue-500" />
                    <div>
                      <span className="font-semibold block">View physical activity and steps</span>
                      <span className="text-[10px] text-gray-500">Read daily steps count delta from Google Fit API</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 text-xs text-gray-700">
                    <input type="checkbox" defaultChecked disabled className="mt-0.5 rounded text-blue-600 focus:ring-blue-500" />
                    <div>
                      <span className="font-semibold block">View sleep sessions and segments</span>
                      <span className="text-[10px] text-gray-500">Read sleep duration and staging records from Google Fit API</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 text-xs text-gray-700">
                    <input type="checkbox" defaultChecked disabled className="mt-0.5 rounded text-blue-600 focus:ring-blue-500" />
                    <div>
                      <span className="font-semibold block">View heart rate history and vitals</span>
                      <span className="text-[10px] text-gray-500">Read average and resting heart rates from Google Fit API</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <Button
                    onClick={() => setSimulatedLoginOpen(false)}
                    variant="ghost"
                    className="flex-1 h-10 text-xs font-semibold text-gray-500 hover:bg-gray-100 rounded-xl"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => {
                      setSimulatedStep("signing_in");
                      setTimeout(() => {
                        localStorage.setItem("gf_access_token", "mock_google_fit_token");
                        localStorage.setItem("gf_token_expires_at", (Date.now() + 3600000).toString());
                        setIsConnected(true);
                        setMode("real");
                        setSimulatedLoginOpen(false);
                        startSync();
                      }, 1800);
                    }}
                    className="flex-1 h-10 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl"
                  >
                    Allow
                  </Button>
                </div>
              </div>
            )}

            {simulatedStep === "signing_in" && (
              <div className="py-8 flex flex-col items-center justify-center text-center space-y-4 animate-pulse">
                <div className="w-12 h-12 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
                <div>
                  <h4 className="text-sm font-bold text-gray-900">Granting Secure Credentials...</h4>
                  <p className="text-[10px] text-gray-500 mt-1">Establishing Google Fit data sync parameters</p>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}
