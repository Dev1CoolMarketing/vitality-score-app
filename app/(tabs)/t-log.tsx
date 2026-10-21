import { X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import DatePicker from "react-native-ui-datepicker";
import dayjs from "dayjs";
import DoseLogStepOne from "@/components/dose-log/DoseLogStepOne";
import RatingSlider from "@/components/shared/RatingSlider";
import {
  formFactorLabels,
  formFactorUnitLabels,
} from "@/components/dose-log/constants";
import TrackingOverview from "@/components/tracking/TrackingOverview";
import DailyCheckInSheet, {
  type DailyCheckInValues,
} from "@/components/tracking/DailyCheckInSheet";
import type { LifestyleTileKey } from "@/components/tracking/TodayLifestyleTiles";
import {
  buildTodayLifestyle,
  getRecentSleepMedian,
  resolveLifestyleGoals,
  type LifestyleGoals,
} from "@/lib/careTracking";
import VitalityLogScreen from "@/components/vitality/VitalityLogScreen";
import VitalityShareCard from "@/components/vitality/VitalityShareCard";
import { TRADEMARK_NAME, VITALITY_WORD, VITALITY_WORD_LC } from "@/lib/branding";
import VitalitySuccessScreen from "@/components/vitality/VitalitySuccessScreen";
import {
  doseMoodSliderCopy,
} from "@/components/vitality/copy";
import { buildSliderDescriptorMap } from "@/components/vitality/config";
import type {
  VitalityTrackingFieldErrors,
  VitalityTrackingValues,
} from "@/components/vitality/types";
import { useAuth } from "@/hooks/useAuth";
import {
  customersApi,
  type VitalityTrackingPreferences,
  type VitalityTrackingToggleKey,
} from "@/lib/api/customers";
import {
  hormoneLogsApi,
  type HormoneFormFactor,
  type HormoneLog,
  type HormoneLogPayload,
  type HormoneLogType,
} from "@/lib/api/hormoneLogs";
import { ApiError } from "@/lib/api/client";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useLoginRedirect } from "@/hooks/useLoginRedirect";
import {
  buildEmptyEnergyScores,
  buildEnergyScoresFromLog,
  instructionsBullets,
  summarizeVitalityCategoryScores,
  summarizeEnergyScores,
  type EnergyScoreKey,
  type VitalityCategoryScoreSummary,
  type EnergyScores,
  type VitalityBand,
  vitalityBands,
} from "@/lib/vitality";
import { darkPalette, lightPalette, type AppPalette } from "@/lib/theme/appTheme";
import { useAppTheme } from "@/hooks/useAppTheme";
import { SHEET_MAX_WIDTH, WIDE_CONTENT_MAX_WIDTH } from "@/styles/layout";
import OnboardingFeatureWalkthroughModal from "@/components/auth/OnboardingFeatureWalkthroughModal";
import OnboardingPreferencesModal from "@/components/vitality/OnboardingPreferencesModal";
import { useModalHandoff } from "@/hooks/useModalHandoff";
const moodLabels = buildSliderDescriptorMap(
  doseMoodSliderCopy.selectedDescriptors,
  doseMoodSliderCopy.scoreOffset,
);

const vitalityHowItWorksBullets = [
  "10 quick symptom ratings based on the past 7 days.",
  "Creates one total score plus sexual, mental, and physical views.",
  "Best used consistently so trends become easier to spot over time.",
];



const pad2 = (value: number) => String(value).padStart(2, "0");

type OnboardingModal = "preferences" | "walkthrough";

const defaultVitalityPreferences: VitalityTrackingPreferences = {
  includeTestosterone: false,
  includeExercise: false,
  includeSleep: false,
  includeStress: false,
  includeWeight: false,
  testosteroneGoalNgDl: null,
};

type TLogForm = {
  testosteroneLevel: string;
  estradiolLevel: string;
  doseMg: string;
  formFactor: HormoneFormFactor;
  dateTaken: string;
  timeTaken: string;
  moodScore: number | null;
  moodNotes: string;
  exerciseDurationMinutes: string;
  exerciseIntensity: string;
  sleepHours: string;
  stressLevel: string;
  weightLbs: string;
};

type FieldErrorKey =
  | "dateTime"
  | "testosteroneLevel"
  | "estradiolLevel"
  | "doseMg"
  | "formFactor"
  | "moodScore"
  | "exerciseDurationMinutes"
  | "sleepHours"
  | "stressLevel"
  | "weightLbs"
  | "vitalityRequired";

type DosageResultData = {
  title: string;
  doseLabel: string;
  metaLabel: string;
};

const buildEmptyForm = (): TLogForm => ({
  testosteroneLevel: "",
  estradiolLevel: "",
  doseMg: "",
  formFactor: "injection" as HormoneFormFactor,
  dateTaken: "",
  timeTaken: "",
  moodScore: null,
  moodNotes: "",
  exerciseDurationMinutes: "",
  exerciseIntensity: "",
  sleepHours: "",
  stressLevel: "",
  weightLbs: "",
});

const buildFormWithCurrentDateTime = (): TLogForm => {
  const now = dayjs();
  return {
    ...buildEmptyForm(),
    dateTaken: `${now.year()}-${pad2(now.month() + 1)}-${pad2(now.date())}`,
    timeTaken: `${pad2(now.hour())}:${pad2(now.minute())}`,
  };
};

const buildFormFromMonthlyLog = (log: HormoneLog): TLogForm => {
  const fallback = buildFormWithCurrentDateTime();
  const timestamp = dayjs(log.dateTaken);

  return {
    ...buildEmptyForm(),
    dateTaken: timestamp.isValid()
      ? timestamp.format("YYYY-MM-DD")
      : fallback.dateTaken,
    timeTaken: timestamp.isValid() ? timestamp.format("HH:mm") : fallback.timeTaken,
    testosteroneLevel:
      typeof log.testosteroneLevel === "number"
        ? String(log.testosteroneLevel)
        : "",
    estradiolLevel:
      typeof log.estradiolLevel === "number" ? String(log.estradiolLevel) : "",
    doseMg: typeof log.doseMg === "number" ? String(log.doseMg) : "",
    formFactor: log.formFactor ?? "injection",
    moodScore: typeof log.moodScore === "number" ? log.moodScore : null,
    moodNotes: log.moodNotes ?? "",
  };
};

const buildFormFromVitalityLog = (log: HormoneLog): TLogForm => {
  const fallback = buildFormWithCurrentDateTime();

  return {
    ...fallback,
    testosteroneLevel:
      typeof log.testosteroneLevel === "number"
        ? String(log.testosteroneLevel)
        : "",
    exerciseDurationMinutes:
      typeof log.exerciseDurationMinutes === "number"
        ? String(log.exerciseDurationMinutes)
        : "",
    exerciseIntensity: log.exerciseIntensity ?? "",
    sleepHours:
      typeof log.sleepHours === "number" ? String(log.sleepHours) : "",
    stressLevel:
      typeof log.stressLevel === "number" ? String(log.stressLevel) : "",
    weightLbs:
      typeof log.weightLbs === "number" ? String(log.weightLbs) : "",
    moodNotes: log.moodNotes ?? "",
  };
};

type BulletListProps = {
  items: string[];
  subtle?: boolean;
};

const BulletList = ({ items, subtle }: BulletListProps) => (
  <View style={styles.bulletList}>
    {items.map((item, index) => (
      <View key={`${index}`} style={styles.bulletItem}>
        <Text style={[styles.bulletGlyph, subtle && styles.bulletGlyphSubtle]}>
          -
        </Text>
        <Text style={[styles.bulletText, subtle && styles.bulletTextSubtle]}>
          {item}
        </Text>
      </View>
    ))}
  </View>
);

const getErrorMessage = (error: unknown): string => {
  if (error instanceof ApiError) {
    if (
      typeof error.body === "object" &&
      error.body &&
      "message" in (error.body as any)
    ) {
      const message = (error.body as any).message;
      if (typeof message === "string") return message;
    }
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "Unexpected error";
};

export default function TLogScreen() {
  const { palette: themePalette, resolvedTheme } = useAppTheme();
  // Render-time sync: see the module bindings at the end of the file.
  palette = themePalette;
  styles = themedStyles[resolvedTheme];
  const {
    logType: logTypeParam,
    start: startParam,
    onboarding: onboardingParam,
  } = useLocalSearchParams<{
    logType?: string;
    start?: string;
    onboarding?: string;
  }>();
  const directVitalityAssessmentRequested = (() => {
    const rawLogType = Array.isArray(logTypeParam) ? logTypeParam[0] : logTypeParam;
    const rawStart = Array.isArray(startParam) ? startParam[0] : startParam;
    return rawLogType === "vitality" && rawStart === "assessment";
  })();
  const firstAssessmentOnboardingRequested = (() => {
    const raw = Array.isArray(onboardingParam) ? onboardingParam[0] : onboardingParam;
    return raw === "first-assessment";
  })();
  const { accessToken, status } = useAuth();
  const { pushLogin } = useLoginRedirect();
  const queryClient = useQueryClient();
  const router = useRouter();
  const tabBarHeight = useBottomTabBarHeight();
  const [, setLatest] = useState<HormoneLog | null>(null);
  const [, setRecent] = useState<HormoneLog[]>([]);
  const [, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldErrorKey, string>>
  >({});
  const [doseNoteOpen, setDoseNoteOpen] = useState(false);
  const [dateTimeOpen, setDateTimeOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(directVitalityAssessmentRequested);
  const [directVitalityFlowActive, setDirectVitalityFlowActive] = useState(
    directVitalityAssessmentRequested,
  );
  const [firstAssessmentOnboardingFlow, setFirstAssessmentOnboardingFlow] = useState(
    directVitalityAssessmentRequested && firstAssessmentOnboardingRequested,
  );
  const [onboardingPreferencesOpen, setOnboardingPreferencesOpen] = useState(false);
  const [savingOnboardingPreferences, setSavingOnboardingPreferences] = useState(false);
  const [onboardingWalkthroughVisible, setOnboardingWalkthroughVisible] = useState(false);
  const [insightLogs, setInsightLogs] = useState<HormoneLog[]>([]);
  const [energyScores, setEnergyScores] = useState<EnergyScores>(() =>
    buildEmptyEnergyScores(),
  );
  const [form, setForm] = useState<TLogForm>(() =>
    directVitalityAssessmentRequested
      ? buildFormWithCurrentDateTime()
      : buildEmptyForm(),
  );
  const [logType, setLogType] = useState<HormoneLogType>(
    directVitalityAssessmentRequested ? "vitality" : "monthly",
  );
  const [vitalityPreferences, setVitalityPreferences] =
    useState<VitalityTrackingPreferences>(() => defaultVitalityPreferences);
  const [preferencesLoading, setPreferencesLoading] = useState(false);
  const [dailyCheckInOpen, setDailyCheckInOpen] = useState(false);
  const [dailyCheckInFocus, setDailyCheckInFocus] =
    useState<LifestyleTileKey | null>(null);
  const [vitalityInfoOpen, setVitalityInfoOpen] = useState(false);
  const [vitalityResultData, setVitalityResultData] = useState<{
    score: number | null;
    band: VitalityBand | null;
    categories: VitalityCategoryScoreSummary[];
    energyScores: EnergyScores;
    label: string;
    savedAtLabel: string | null;
  } | null>(null);
  const [dosageResultData, setDosageResultData] =
    useState<DosageResultData | null>(null);
  const resultsShareCardRef = useRef<View>(null);
  const directAssessmentLaunchHandledRef = useRef(false);
  const [pickerDraft, setPickerDraft] = useState<dayjs.Dayjs | null>(null);
  const refreshLatestAndRecent = useCallback(
    async (options?: { isActive?: () => boolean }) => {
      if (!accessToken) {
        if (options?.isActive && !options.isActive()) return;
        setLoading(false);
        return;
      }
      if (options?.isActive && !options.isActive()) return;
      setLoading(true);
      setError("");
      try {
        const [latestLog, recentLogs] = await Promise.all([
          hormoneLogsApi.latest(accessToken),
          hormoneLogsApi.listMine(accessToken, { limit: 8 }),
        ]);
        if (options?.isActive && !options.isActive()) return;
        setLatest(latestLog);
        setRecent(recentLogs);
      } catch (err) {
        if (options?.isActive && !options.isActive()) return;
        setError(getErrorMessage(err));
      } finally {
        if (options?.isActive && !options.isActive()) return;
        setLoading(false);
      }
    },
    [accessToken],
  );

  const refreshPreferences = useCallback(
    async (options?: { isActive?: () => boolean }) => {
      if (!accessToken) return;
      if (options?.isActive && !options.isActive()) return;
      setPreferencesLoading(true);
      try {
        const data = await customersApi.me(accessToken);
        if (options?.isActive && !options.isActive()) return;
        setVitalityPreferences({
          ...defaultVitalityPreferences,
          ...(data.profile.vitalityPreferences ?? {}),
        });
      } catch (err) {
        if (options?.isActive && !options.isActive()) return;
        console.warn("[t-log] failed to load vitality preferences", err);
      } finally {
        if (options?.isActive && !options.isActive()) return;
        setPreferencesLoading(false);
      }
    },
    [accessToken],
  );
  const refreshInsightLogs = useCallback(
    async (options?: { isActive?: () => boolean }) => {
      if (!accessToken) {
        return;
      }
      if (options?.isActive && !options.isActive()) return;
      try {
        const logs = await hormoneLogsApi.listMine(accessToken, { limit: 365 });
        if (options?.isActive && !options.isActive()) return;
        setInsightLogs(logs);
      } catch (err) {
        if (options?.isActive && !options.isActive()) return;
        setError(getErrorMessage(err));
      }
    },
    [accessToken],
  );
  const refreshPageData = useCallback(
    async () =>
      Promise.allSettled([
        refreshLatestAndRecent(),
        refreshPreferences(),
        refreshInsightLogs(),
      ]).then(() => undefined),
    [refreshInsightLogs, refreshLatestAndRecent, refreshPreferences],
  );
  const { refreshing, onRefresh } = usePullToRefresh({
    extraRefresh: refreshPageData,
  });
  const datePickerStyles = useMemo(
    () => ({
      header: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
        backgroundColor: palette.surfaceInset,
        borderWidth: 1,
        borderColor: palette.border,
      },
      month_selector_label: {
        fontSize: 16,
        fontWeight: "700" as const,
        color: "#0f172a",
      },
      year_selector_label: {
        fontSize: 16,
        fontWeight: "700" as const,
        color: "#0f172a",
      },
      weekdays: {
        marginTop: 8,
        marginBottom: 4,
      },
      weekday_label: {
        fontSize: 16,
        fontWeight: "700" as const,
        letterSpacing: 0.4,
        color: "#5F695C",
      },
      day: {
        borderRadius: 10,
      },
      day_label: {
        fontSize: 16,
        color: "#0f172a",
      },
      selected: {
        // accentStrong, not the bright accent: white on #7CC07C is only 2.17:1.
        backgroundColor: palette.accentStrong,
        borderRadius: 10,
      },
      selected_label: {
        color: "#fff",
        fontWeight: "700" as const,
      },
      today: {
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#7CC07C",
      },
      today_label: {
        color: "#7CC07C",
        fontWeight: "700" as const,
      },
      outside_label: {
        color: "#C9C2B1",
      },
      disabled_label: {
        color: "#C9C2B1",
      },
      button_prev: {
        borderRadius: 999,
        borderWidth: 1,
        borderColor: palette.border,
        padding: 6,
        backgroundColor: palette.surfaceInset,
      },
      button_next: {
        borderRadius: 999,
        borderWidth: 1,
        borderColor: palette.border,
        padding: 6,
        backgroundColor: palette.surfaceInset,
      },
      button_prev_image: {
        tintColor: "#0f172a",
      },
      button_next_image: {
        tintColor: "#0f172a",
      },
      time_selector: {
        borderRadius: 12,
        borderWidth: 1,
        borderColor: palette.border,
        backgroundColor: palette.surfaceInset,
        paddingHorizontal: 10,
        paddingVertical: 6,
      },
      time_selector_label: {
        fontSize: 16,
        fontWeight: "700" as const,
        color: "#0f172a",
      },
      time_label: {
        fontSize: 16,
        fontWeight: "700" as const,
        color: "#0f172a",
      },
      time_selected_indicator: {
        backgroundColor: "#EEF3E6",
        borderRadius: 8,
      },
    }),
    [],
  );
  const datePickerComponents = useMemo(
    () => ({
      IconPrev: <Text style={styles.pickerNavIcon}>‹</Text>,
      IconNext: <Text style={styles.pickerNavIcon}>›</Text>,
    }),
    [],
  );

  const clearFieldError = useCallback((key: FieldErrorKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);
  const requestedLogType = useMemo(() => {
    const raw = Array.isArray(logTypeParam) ? logTypeParam[0] : logTypeParam;
    if (raw === "monthly" || raw === "vitality") return raw;
    return null;
  }, [logTypeParam]);
  const requestedVitalityStart = useMemo(() => {
    const raw = Array.isArray(startParam) ? startParam[0] : startParam;
    return raw === "assessment" ? raw : null;
  }, [startParam]);
  const isDirectVitalityAssessment =
    requestedLogType === "vitality" && requestedVitalityStart === "assessment";

  const toIsoFromLocal = useCallback((datePart: string, timePart: string) => {
    const paddedDate = datePart.trim();
    const paddedTime = timePart.trim();
    if (!paddedDate) {
      throw new Error("Date taken is required.");
    }
    if (!paddedTime) {
      throw new Error("Time taken is required.");
    }
    const dateTime = new Date(`${paddedDate}T${paddedTime}`);
    if (Number.isNaN(dateTime.getTime())) {
      throw new Error("Date/time must be valid (YYYY-MM-DD and HH:MM).");
    }
    return dateTime.toISOString();
  }, []);

  const buildDosageResultData = (
    log: HormoneLog,
    title: string,
  ): DosageResultData => {
    const doseLabel =
      log.doseMg !== null && log.doseMg !== undefined
        ? `${log.doseMg} ${log.formFactor ? formFactorUnitLabels[log.formFactor] : "mg"}`
        : "Dose saved";
    const metaParts: string[] = [];
    if (log.formFactor) {
      metaParts.push(formFactorLabels[log.formFactor]);
    }
    const loggedAt = dayjs(log.dateTaken);
    metaParts.push(
      loggedAt.isValid()
        ? loggedAt.format("MMMM D, YYYY [at] h:mm A")
        : "Saved to your dosage history.",
    );
    return {
      title,
      doseLabel,
      metaLabel: metaParts.join(" · "),
    };
  };

  const moodScoreDescriptor = useMemo(() => {
    if (form.moodScore === null) return null;
    return moodLabels[form.moodScore] ?? `${form.moodScore}/5`;
  }, [form.moodScore]);

  const latestVitalityInsight = useMemo(() => {
    const latestVitalityLog = insightLogs.find(
      (entry) => entry.logType === "vitality",
    );
    if (!latestVitalityLog) {
      return null;
    }

    const energyScores = buildEnergyScoresFromLog(latestVitalityLog);
    const summary = summarizeEnergyScores(energyScores);
    const categories = summarizeVitalityCategoryScores(energyScores);
    const savedAt = dayjs(latestVitalityLog.dateTaken);

    return {
      log: latestVitalityLog,
      summary,
      categories,
      energyScores,
      timestampLabel: savedAt.isValid()
        ? savedAt.format("MMM D, YYYY [at] h:mm A")
        : "Saved check-in",
    };
  }, [insightLogs]);
  const vitalityTrackingErrors = useMemo<VitalityTrackingFieldErrors>(
    () => ({
      testosteroneLevel: fieldErrors.testosteroneLevel,
      exerciseDurationMinutes: fieldErrors.exerciseDurationMinutes,
      sleepHours: fieldErrors.sleepHours,
      stressLevel: fieldErrors.stressLevel,
      weightLbs: fieldErrors.weightLbs,
      vitalityRequired: fieldErrors.vitalityRequired,
    }),
    [fieldErrors],
  );
  const vitalityTrackingValues = useMemo<VitalityTrackingValues>(
    () => ({
      preferences: vitalityPreferences,
      testosteroneLevel: form.testosteroneLevel,
      exerciseDurationMinutes: form.exerciseDurationMinutes,
      exerciseIntensity: form.exerciseIntensity,
      sleepHours: form.sleepHours,
      stressLevel: form.stressLevel,
      weightLbs: form.weightLbs,
      notes: form.moodNotes,
    }),
    [
      form.exerciseDurationMinutes,
      form.exerciseIntensity,
      form.moodNotes,
      form.sleepHours,
      form.stressLevel,
      form.testosteroneLevel,
      form.weightLbs,
      vitalityPreferences,
    ],
  );

  useEffect(() => {
    let cancelled = false;
    void refreshLatestAndRecent({ isActive: () => !cancelled });
    return () => {
      cancelled = true;
    };
  }, [refreshLatestAndRecent]);

  useEffect(() => {
    let cancelled = false;
    void refreshPreferences({ isActive: () => !cancelled });
    return () => {
      cancelled = true;
    };
  }, [refreshPreferences]);

  const resetCheckInState = useCallback(() => {
    setForm(buildEmptyForm());
    setEnergyScores(buildEmptyEnergyScores());
    setEditingId(null);
    setDirectVitalityFlowActive(false);
    setDoseNoteOpen(false);
    setDateTimeOpen(false);
    setVitalityInfoOpen(false);
    setFormError("");
    setFieldErrors({});
    setPickerDraft(null);
  }, []);

  const upsertInsightLog = (log: HormoneLog) => {
    setInsightLogs((prev) => {
      const filtered = prev.filter((entry) => entry.id !== log.id);
      return [log, ...filtered].sort(
        (a, b) =>
          new Date(b.dateTaken).getTime() - new Date(a.dateTaken).getTime(),
      );
    });
  };

  useEffect(() => {
    let cancelled = false;
    void refreshInsightLogs({ isActive: () => !cancelled });
    return () => {
      cancelled = true;
    };
  }, [refreshInsightLogs]);

  // --- Daily habit check-in ----------------------------------------------------
  const todayLifestyle = useMemo(
    () => buildTodayLifestyle(insightLogs),
    [insightLogs],
  );
  const lifestyleGoals = useMemo(
    () => resolveLifestyleGoals(vitalityPreferences),
    [vitalityPreferences],
  );
  const suggestedSleepHours = useMemo(
    () => getRecentSleepMedian(insightLogs),
    [insightLogs],
  );

  const saveDailyCheckIn = useMutation({
    mutationFn: async ({
      values,
    }: {
      /** Hydration saves per drink, so it asks the sheet to stay open. */
      keepOpen?: boolean;
      values: DailyCheckInValues;
    }) => {
      // Spread only the keys the sheet returned. Sending the full shape would write null
      // over metrics the user did not touch on this day's log.
      const payload = {
        logType: "vitality" as const,
        ...values,
        ...(values.exerciseIntensity === null ? { exerciseIntensity: undefined } : {}),
      };
      // Editing today's existing entry rather than stacking a second one keeps the
      // day's values in a single row, which is what buildTodayLifestyle assumes.
      return todayLifestyle.logId
        ? hormoneLogsApi.update(accessToken as string, todayLifestyle.logId, payload)
        : hormoneLogsApi.create(accessToken as string, {
            ...payload,
            dateTaken: new Date().toISOString(),
          });
    },
    onSuccess: (data, variables) => {
      if (!variables.keepOpen) {
        setDailyCheckInOpen(false);
        setDailyCheckInFocus(null);
      }
      upsertInsightLog(data);
      void queryClient.invalidateQueries({ queryKey: ["vitality-logs"] });
      void refreshInsightLogs();
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const openDailyCheckIn = useCallback((metric?: LifestyleTileKey) => {
    setDailyCheckInFocus(metric ?? null);
    setDailyCheckInOpen(true);
  }, []);

  /**
   * Goals live in the same jsonb preferences blob. Written optimistically so the tile's
   * progress track moves the moment the user sets one, then rolled back if the PATCH fails.
   */
  const saveLifestyleGoal = async (updates: Partial<LifestyleGoals>) => {
    const previous = vitalityPreferences;
    setVitalityPreferences({ ...vitalityPreferences, ...updates });
    if (!accessToken) return;
    try {
      await customersApi.updateVitalityPreferences(accessToken, updates);
    } catch (err) {
      console.warn("[t-log] failed to update lifestyle goal", err);
      setVitalityPreferences(previous);
      setError(getErrorMessage(err));
    }
  };

  const startNewMonthlyLog = useCallback(() => {
    resetCheckInState();
    setLogType("monthly");
    setError("");
    setDosageResultData(null);
    setVitalityResultData(null);
    setForm(buildFormWithCurrentDateTime());
    setFormOpen(true);
  }, [resetCheckInState]);

  const startNewVitalityLog = useCallback(() => {
    resetCheckInState();
    setLogType("vitality");
    setError("");
    setDosageResultData(null);
    setVitalityResultData(null);
    setEnergyScores(latestVitalityInsight?.energyScores ?? buildEmptyEnergyScores());
    setForm(
      latestVitalityInsight?.log
        ? buildFormFromVitalityLog(latestVitalityInsight.log)
        : buildFormWithCurrentDateTime(),
    );
    setFormOpen(true);
  }, [latestVitalityInsight, resetCheckInState]);

  const startDirectVitalityAssessment = useCallback(() => {
    startNewVitalityLog();
    setDirectVitalityFlowActive(true);
  }, [startNewVitalityLog]);

  const startEditDoseLog = useCallback(
    (log: HormoneLog) => {
      if (log.logType !== "monthly") return;
      resetCheckInState();
      setLogType("monthly");
      setEditingId(log.id);
      setError("");
      setDosageResultData(null);
      setVitalityResultData(null);
      setForm(buildFormFromMonthlyLog(log));
      setDoseNoteOpen(Boolean(log.moodNotes?.trim()));
      setFormOpen(true);
    },
    [resetCheckInState],
  );

  useEffect(() => {
    if (!requestedLogType) return;
    if (requestedLogType === "monthly") {
      startNewMonthlyLog();
      router.replace("/t-log");
    } else if (requestedVitalityStart !== "assessment") {
      startNewVitalityLog();
      router.replace("/t-log");
    }
  }, [
    requestedLogType,
    requestedVitalityStart,
    router,
    startNewMonthlyLog,
    startNewVitalityLog,
  ]);

  useEffect(() => {
    if (requestedLogType !== "vitality") return;
    if (requestedVitalityStart !== "assessment") return;
    if (directAssessmentLaunchHandledRef.current) return;
    directAssessmentLaunchHandledRef.current = true;
    startDirectVitalityAssessment();
  }, [
    requestedLogType,
    requestedVitalityStart,
    startDirectVitalityAssessment,
  ]);

  const closeCheckIn = () => {
    resetCheckInState();
    setVitalityResultData(null);
    setFormOpen(false);
  };

  const closeDirectVitalityAssessment = () => {
    closeCheckIn();
    if (router.canGoBack?.()) {
      router.back();
      return;
    }
    router.replace("/(tabs)");
  };

  /**
   * The first-run modals (check-in → preferences → walkthrough) hand off one at
   * a time: opening the next in the same render as closing the last stranded an
   * invisible modal over the screen on iOS. See useModalHandoff.
   */
  const openOnboardingModal = useCallback((modal: OnboardingModal) => {
    if (modal === "preferences") {
      setOnboardingPreferencesOpen(true);
    } else {
      setOnboardingWalkthroughVisible(true);
    }
  }, []);
  const {
    onDismiss: openPendingOnboardingModal,
    queue: queueOnboardingModal,
  } = useModalHandoff(openOnboardingModal);

  /**
   * First run skips optional tracking inside the assessment, so it's collected
   * here instead — once the score has been seen and before the walkthrough.
   */
  const saveOnboardingPreferences = async (
    preferences: VitalityTrackingPreferences,
  ) => {
    const previous = vitalityPreferences;
    setVitalityPreferences({ ...vitalityPreferences, ...preferences });
    setSavingOnboardingPreferences(true);
    try {
      if (accessToken) {
        await customersApi.updateVitalityPreferences(accessToken, preferences);
      }
    } catch (err) {
      console.warn("[t-log] failed to save onboarding preferences", err);
      setVitalityPreferences(previous);
    } finally {
      setSavingOnboardingPreferences(false);
      setOnboardingPreferencesOpen(false);
      queueOnboardingModal("walkthrough");
    }
  };

  const skipOnboardingPreferences = () => {
    setOnboardingPreferencesOpen(false);
    queueOnboardingModal("walkthrough");
  };

  const closeCompletedVitalityFlow = () => {
    setVitalityResultData(null);
    if (firstAssessmentOnboardingFlow) {
      // This tab stays mounted after onboarding, so clear the mount-time flag or
      // the next assessment on this screen would replay the first-run modals.
      setFirstAssessmentOnboardingFlow(false);
      resetCheckInState();
      setFormOpen(false);
      queueOnboardingModal("preferences");
      return;
    }
    if (directVitalityFlowActive) {
      closeDirectVitalityAssessment();
      return;
    }
    closeCheckIn();
  };

  const saveScoreSheet = (
    nextScores: EnergyScores,
    tracking: VitalityTrackingValues,
  ) => {
    const assessmentTracking = firstAssessmentOnboardingFlow
      ? {
          ...tracking,
          preferences: {
            ...tracking.preferences,
            includeTestosterone: false,
          },
          testosteroneLevel: '',
        }
      : tracking;
    setEnergyScores(nextScores);
    setForm((prev) => ({
      ...prev,
      testosteroneLevel: assessmentTracking.testosteroneLevel,
      exerciseDurationMinutes: assessmentTracking.exerciseDurationMinutes,
      exerciseIntensity: assessmentTracking.exerciseIntensity,
      sleepHours: assessmentTracking.sleepHours,
      stressLevel: assessmentTracking.stressLevel,
      weightLbs: assessmentTracking.weightLbs,
      moodNotes: assessmentTracking.notes,
    }));
    clearFieldError("testosteroneLevel");
    clearFieldError("exerciseDurationMinutes");
    clearFieldError("sleepHours");
    clearFieldError("stressLevel");
    clearFieldError("weightLbs");
    clearFieldError("vitalityRequired");
    if (logType === "vitality") {
      void handleSubmit({
        energyScores: nextScores,
        tracking: assessmentTracking,
      });
    }
  };

  const openVitalityInfo = () => setVitalityInfoOpen(true);
  const closeVitalityInfo = () => setVitalityInfoOpen(false);
  const toggleVitalityPreference = async (
    key: VitalityTrackingToggleKey,
  ) => {
    const nextValue = !vitalityPreferences[key];
    const nextPreferences = { ...vitalityPreferences, [key]: nextValue };
    setVitalityPreferences(nextPreferences);
    if (!accessToken) return;
    try {
      await customersApi.updateVitalityPreferences(accessToken, {
        [key]: nextValue,
      });
    } catch (err) {
      console.warn("[t-log] failed to update vitality preferences", err);
      setVitalityPreferences(vitalityPreferences);
    }
  };

  const handleSubmit = async (overrides?: {
    energyScores?: EnergyScores;
    tracking?: VitalityTrackingValues;
  }) => {
    if (!accessToken) return;
    const activePreferences =
      overrides?.tracking?.preferences ?? vitalityPreferences;
    const activeForm =
      overrides?.tracking
        ? {
            ...form,
            testosteroneLevel: overrides.tracking.testosteroneLevel,
            exerciseDurationMinutes:
              overrides.tracking.exerciseDurationMinutes,
            exerciseIntensity: overrides.tracking.exerciseIntensity,
            sleepHours: overrides.tracking.sleepHours,
            stressLevel: overrides.tracking.stressLevel,
            weightLbs: overrides.tracking.weightLbs,
            moodNotes: overrides.tracking.notes,
          }
        : form;
    const activeEnergyScores = overrides?.energyScores ?? energyScores;
    setFormError("");
    setFieldErrors({});
    setDosageResultData(null);
    const nextFieldErrors: Partial<Record<FieldErrorKey, string>> = {};
    const parseRequiredNumber = (
      value: string | number | null,
      key: FieldErrorKey,
      label: string,
    ) => {
      const raw = typeof value === "number" ? String(value) : (value ?? "");
      if (!raw.trim()) {
        nextFieldErrors[key] = `${label} is required.`;
        return null;
      }
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) {
        nextFieldErrors[key] = `Enter a valid ${label}.`;
        return null;
      }
      return parsed;
    };
    const parseOptionalNumber = (
      value: string | number | null,
      key: FieldErrorKey,
      label: string,
    ) => {
      const raw = typeof value === "number" ? String(value) : (value ?? "");
      if (!raw.trim()) return undefined;
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) {
        nextFieldErrors[key] = `Enter a valid ${label}.`;
        return undefined;
      }
      return parsed;
    };
    const parseOptionalInt = (
      value: string | number | null,
      key: FieldErrorKey,
      label: string,
    ) => {
      const parsed = parseOptionalNumber(value, key, label);
      if (parsed === undefined) return undefined;
      if (!Number.isInteger(parsed)) {
        nextFieldErrors[key] = `${label} must be a whole number.`;
        return undefined;
      }
      return parsed;
    };

    if (!activeForm.dateTaken || !activeForm.timeTaken) {
      nextFieldErrors.dateTime = "Select a date & time.";
    }
    let dateIso: string | null = null;
    const monthlyValues: {
      testosteroneLevel?: number;
      estradiolLevel?: number;
      doseMg?: number;
      moodScore?: number;
      formFactor?: HormoneFormFactor;
    } = {};
    const vitalityValues: {
      testosteroneLevel?: number;
      exerciseDurationMinutes?: number;
      sleepHours?: number;
      stressLevel?: number;
      weightLbs?: number;
      exerciseIntensityValue?: string;
    } = {};
    if (!nextFieldErrors.dateTime) {
      try {
        dateIso = toIsoFromLocal(activeForm.dateTaken, activeForm.timeTaken);
      } catch (err) {
        nextFieldErrors.dateTime =
          err instanceof Error ? err.message : "Select a valid date & time.";
      }
    }

    const energyPayload = Object.entries(activeEnergyScores).reduce<
      Partial<Record<EnergyScoreKey, number>>
    >((acc, [key, value]) => {
      if (typeof value === "number") {
        acc[key as EnergyScoreKey] = value;
      }
      return acc;
    }, {});

    const vitalitySummary =
      logType === "vitality" ? summarizeEnergyScores(activeEnergyScores) : null;

    if (logType === "monthly") {
      const moodScoreValue = activeForm.moodScore;
      if (moodScoreValue === null) {
        nextFieldErrors.moodScore = "Select a mood score.";
      } else if (moodScoreValue < 1 || moodScoreValue > 5) {
        nextFieldErrors.moodScore = "Mood score must be between 1 and 5.";
      } else {
        monthlyValues.moodScore = moodScoreValue;
      }
      const testosteroneValue = parseOptionalNumber(
        activeForm.testosteroneLevel,
        "testosteroneLevel",
        "Testosterone level",
      );
      if (testosteroneValue !== undefined)
        monthlyValues.testosteroneLevel = testosteroneValue;
      const estradiolValue = parseOptionalNumber(
        activeForm.estradiolLevel,
        "estradiolLevel",
        "Estradiol level",
      );
      if (estradiolValue !== undefined)
        monthlyValues.estradiolLevel = estradiolValue;
      const doseValue = parseRequiredNumber(
        activeForm.doseMg,
        "doseMg",
        "Dose",
      );
      if (doseValue !== null) {
        if (doseValue <= 0) {
          nextFieldErrors.doseMg = "Dose must be greater than 0.";
        } else {
          monthlyValues.doseMg = doseValue;
        }
      }
      if (activeForm.formFactor) {
        monthlyValues.formFactor = activeForm.formFactor;
      } else {
        nextFieldErrors.formFactor = "Select a form factor.";
      }
    } else {
      const optionalTestosterone = activePreferences.includeTestosterone
        ? parseOptionalNumber(
            activeForm.testosteroneLevel,
            "testosteroneLevel",
            "Testosterone level",
          )
        : undefined;
      const optionalExerciseDuration = activePreferences.includeExercise
        ? parseOptionalInt(
            activeForm.exerciseDurationMinutes,
            "exerciseDurationMinutes",
            "Exercise duration",
          )
        : undefined;
      const optionalSleepHours = activePreferences.includeSleep
        ? parseOptionalNumber(
            activeForm.sleepHours,
            "sleepHours",
            "Sleep hours",
          )
        : undefined;
      const optionalStressLevel = activePreferences.includeStress
        ? parseOptionalInt(
            activeForm.stressLevel,
            "stressLevel",
            "Stress level",
          )
        : undefined;
      const optionalWeight = activePreferences.includeWeight
        ? parseOptionalNumber(activeForm.weightLbs, "weightLbs", "Weight")
        : undefined;
      const exerciseIntensityValue = activePreferences.includeExercise
        ? activeForm.exerciseIntensity.trim()
        : "";
      const noteValue = activeForm.moodNotes.trim();

      if (
        optionalSleepHours !== undefined &&
        (optionalSleepHours < 1 || optionalSleepHours > 10)
      ) {
        nextFieldErrors.sleepHours = "Sleep must be between 1 and 10.";
      }

      if (
        optionalStressLevel !== undefined &&
        (optionalStressLevel < 1 || optionalStressLevel > 10)
      ) {
        nextFieldErrors.stressLevel = "Stress level must be between 1 and 10.";
      }

      const hasExtras =
        optionalTestosterone !== undefined ||
        optionalExerciseDuration !== undefined ||
        Boolean(exerciseIntensityValue) ||
        optionalSleepHours !== undefined ||
        optionalStressLevel !== undefined ||
        optionalWeight !== undefined ||
        Boolean(noteValue);
      if (!hasExtras && Object.keys(energyPayload).length === 0) {
        nextFieldErrors.vitalityRequired =
          `Add at least one ${VITALITY_WORD_LC} score or optional metric.`;
      } else {
        if (optionalTestosterone !== undefined)
          vitalityValues.testosteroneLevel = optionalTestosterone;
        if (optionalExerciseDuration !== undefined)
          vitalityValues.exerciseDurationMinutes = optionalExerciseDuration;
        if (optionalSleepHours !== undefined)
          vitalityValues.sleepHours = optionalSleepHours;
        if (optionalStressLevel !== undefined)
          vitalityValues.stressLevel = optionalStressLevel;
        if (optionalWeight !== undefined)
          vitalityValues.weightLbs = optionalWeight;
        if (exerciseIntensityValue)
          vitalityValues.exerciseIntensityValue = exerciseIntensityValue;
      }
    }

    if (Object.keys(nextFieldErrors).length) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setSaving(true);
    try {
      let persistedLog: HormoneLog | null = null;
      const payload: HormoneLogPayload = {
        logType,
        dateTaken: dateIso ?? undefined,
        moodNotes: activeForm.moodNotes.trim() || undefined,
      };

      if (logType === "monthly") {
        payload.testosteroneLevel = monthlyValues.testosteroneLevel ?? null;
        payload.estradiolLevel = monthlyValues.estradiolLevel ?? null;
        payload.doseMg = monthlyValues.doseMg ?? null;
        payload.formFactor = monthlyValues.formFactor ?? null;
        payload.moodScore = monthlyValues.moodScore ?? null;
      } else {
        if (vitalityValues.testosteroneLevel !== undefined) {
          payload.testosteroneLevel = vitalityValues.testosteroneLevel;
        }
        if (vitalityValues.exerciseDurationMinutes !== undefined) {
          payload.exerciseDurationMinutes =
            vitalityValues.exerciseDurationMinutes;
        }
        if (vitalityValues.exerciseIntensityValue) {
          payload.exerciseIntensity = vitalityValues.exerciseIntensityValue;
        }
        if (vitalityValues.sleepHours !== undefined) {
          payload.sleepHours = vitalityValues.sleepHours;
        }
        if (vitalityValues.stressLevel !== undefined) {
          payload.stressLevel = vitalityValues.stressLevel;
        }
        if (vitalityValues.weightLbs !== undefined) {
          payload.weightLbs = vitalityValues.weightLbs;
        }
        Object.assign(payload, energyPayload);
      }
      if (editingId) {
        const updated = await hormoneLogsApi.update(
          accessToken,
          editingId,
          payload,
        );
        persistedLog = updated;
        setLatest((current) => (current?.id === editingId ? updated : current));
        setRecent((prev) => {
          const next = prev.map((log) =>
            log.id === editingId ? updated : log,
          );
          return next
            .sort(
              (a, b) =>
                new Date(b.dateTaken).getTime() -
                new Date(a.dateTaken).getTime(),
            )
            .slice(0, 8);
        });
        upsertInsightLog(updated);
        if (logType === "monthly") {
          setDosageResultData(
            buildDosageResultData(updated, "Dosage log updated"),
          );
        }
      } else {
        const created = await hormoneLogsApi.create(accessToken, payload);
        persistedLog = created;
        setLatest(created);
        setRecent((prev) => [created, ...prev].slice(0, 8));
        upsertInsightLog(created);
        if (logType === "monthly") {
          setDosageResultData(
            buildDosageResultData(created, "Dosage log saved"),
          );
        }
      }
      // The Home widgets (latest T goal bar, vitality hero) and the Trends tab
      // read from this query; without invalidation they keep the pre-save cache.
      void queryClient.invalidateQueries({ queryKey: ["vitality-logs"] });
      if (logType === "vitality" && vitalitySummary) {
        // The log is already persisted above; stay in the flow modal and show
        // the success screen in place instead of closing it.
        setVitalityResultData({
          score: vitalitySummary.score,
          band: vitalitySummary.band,
          categories: summarizeVitalityCategoryScores(activeEnergyScores),
          energyScores: activeEnergyScores,
          label: vitalitySummary.label,
          savedAtLabel:
            persistedLog && dayjs(persistedLog.dateTaken).isValid()
              ? dayjs(persistedLog.dateTaken).format("MMM D, YYYY [at] h:mm A")
              : null,
        });
      } else {
        resetCheckInState();
        setFormOpen(false);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const pickerValue = useMemo(() => {
    const baseDate = form.dateTaken ? dayjs(form.dateTaken) : dayjs();
    const [hours, minutes] = form.timeTaken
      .split(":")
      .map((part) => Number(part));
    const withTime =
      Number.isFinite(hours) && Number.isFinite(minutes)
        ? baseDate.hour(hours).minute(minutes).second(0).millisecond(0)
        : baseDate;
    return withTime;
  }, [form.dateTaken, form.timeTaken]);
  const pickerDisplayLabel = useMemo(() => {
    if (!form.dateTaken || !form.timeTaken) return "";
    const composed = pickerValue;
    if (!composed.isValid()) return "";
    return composed.format("MMM D, YYYY · h:mm A");
  }, [form.dateTaken, form.timeTaken, pickerValue]);

  const handleDateTimeChange = useCallback((value: dayjs.Dayjs) => {
    const dateValue = `${value.year()}-${pad2(value.month() + 1)}-${pad2(value.date())}`;
    const hours = pad2(value.hour());
    const minutes = pad2(value.minute());
    setForm((prev) => ({
      ...prev,
      dateTaken: dateValue,
      timeTaken: `${hours}:${minutes}`,
    }));
  }, []);

  const openDateTimePicker = useCallback(() => {
    setPickerDraft(pickerValue);
    clearFieldError("dateTime");
    setDateTimeOpen(true);
  }, [clearFieldError, pickerValue]);
  const applyDateTimeDraft = () => {
    const next = pickerDraft ?? pickerValue;
    if (next?.isValid()) {
      handleDateTimeChange(next);
    }
    setPickerDraft(null);
    clearFieldError("dateTime");
    setDateTimeOpen(false);
  };
  const cancelDateTimeDraft = () => {
    setPickerDraft(null);
    setDateTimeOpen(false);
  };

  if (status !== "authenticated") {
    return (
      <View style={styles.signInContainer}>
        <Text style={styles.signInBrand}>{`${VITALITY_WORD.toUpperCase()}™`}</Text>
        <Text style={styles.signInTitle}>Sign in required</Text>
        <Text style={styles.signInSubtitle}>
          Log in to view your tracking dashboard and record your T levels.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={pushLogin}
          style={styles.signInButton}
        >
          <Text style={styles.signInButtonLabel}>Sign In</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <>
      {/* Off-screen card snapshotted to a PNG when the user shares the latest saved score. */}
      {latestVitalityInsight ? (
        <View style={styles.shareCardHost} pointerEvents="none">
          <VitalityShareCard
            ref={resultsShareCardRef}
            band={latestVitalityInsight.summary.band}
            categories={latestVitalityInsight.categories}
            energyScores={latestVitalityInsight.energyScores}
            score={latestVitalityInsight.summary.score}
          />
        </View>
      ) : null}
      <ScrollView
        style={styles.page}
        contentContainerStyle={[styles.content, { paddingBottom: tabBarHeight - 15 }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.container}>
          <View style={styles.logScreenStack}>
            {error ? (
              <View style={styles.noticeStack}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
            <TrackingOverview
              goals={lifestyleGoals}
              logs={insightLogs}
              onEditDoseLog={startEditDoseLog}
              onOpenDailyCheckIn={openDailyCheckIn}
              onOpenFullDoseFlow={startNewMonthlyLog}
              onOpenFullVitalityFlow={startDirectVitalityAssessment}
              preferences={vitalityPreferences}
              todayLifestyle={todayLifestyle}
              variant="logs"
            />
          </View>
        </View>

        <DailyCheckInSheet
          goals={lifestyleGoals}
          initialValues={todayLifestyle}
          metric={dailyCheckInFocus}
          onClose={() => {
            setDailyCheckInOpen(false);
            setDailyCheckInFocus(null);
          }}
          onSave={(values, options) =>
            saveDailyCheckIn.mutate({ keepOpen: options?.keepOpen, values })
          }
          onSaveGoal={saveLifestyleGoal}
          saving={saveDailyCheckIn.isPending}
          suggestedSleepHours={suggestedSleepHours}
          visible={dailyCheckInOpen}
        />
        <Modal
          visible={formOpen}
          transparent
          animationType="slide"
          onDismiss={openPendingOnboardingModal}
          onRequestClose={
            logType === "vitality" && directVitalityFlowActive
              ? closeDirectVitalityAssessment
              : closeCheckIn
          }
        >
          {/*
            An RN <Modal> is a separate native root on Android (DialogRootViewGroup, in its
            own Window), and RNGH delivers touches through RNGestureHandlerRootView. The
            app-level root in _layout.tsx sits outside this Window, so gestures inside the
            modal never receive MotionEvents -- the vitality meter was undraggable on
            Android while working on iOS, where recognizers attach directly to the view and
            no root is required. Giving the modal its own gesture root fixes that.
          */}
          <GestureHandlerRootView style={styles.checkinOverlay}>
            {vitalityResultData ? (
              <View style={styles.vitalityScreenFrame}>
                <VitalitySuccessScreen
                  band={vitalityResultData.band}
                  categories={vitalityResultData.categories}
                  energyScores={vitalityResultData.energyScores}
                  savedAtLabel={vitalityResultData.savedAtLabel}
                  score={vitalityResultData.score}
                  onClose={closeCompletedVitalityFlow}
                />
              </View>
            ) : logType === "vitality" ? (
              <View style={styles.vitalityScreenFrame}>
                <VitalityLogScreen
                  initialTracking={vitalityTrackingValues}
                  initialValues={energyScores}
                  onClose={
                    isDirectVitalityAssessment
                      ? closeDirectVitalityAssessment
                      : closeCheckIn
                  }
                  onLearnMore={openVitalityInfo}
                  onSave={saveScoreSheet}
                  onToggleTrackingPreference={toggleVitalityPreference}
                  preferencesLoading={preferencesLoading}
                  skipOptionalTracking={firstAssessmentOnboardingFlow}
                  style={[styles.vitalityScreen, styles.modalWide]}
                  trackingErrors={vitalityTrackingErrors}
                />
              </View>
            ) : (
              <>
                <Pressable
                  style={StyleSheet.absoluteFillObject}
                  onPress={closeCheckIn}
                />
                <View
                  style={[
                    styles.checkinSheet,
                    styles.modalWide,
                  ]}
                >
                  <View style={styles.checkinTitleRow}>
                    <View style={styles.checkinTitleCopy}>
                      <Text style={styles.checkinTitle}>
                        {editingId ? "Edit dose log" : "Dose check-in"}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Close dose check-in"
                      onPress={closeCheckIn}
                      style={styles.closeButton}
                    >
                      <X color="#FFFFFF" size={18} strokeWidth={2.4} />
                    </Pressable>
                  </View>
                  <ScrollView
                    contentContainerStyle={styles.checkinContent}
                    showsVerticalScrollIndicator={false}
                  >
                    {formError ? (
                      <Text style={styles.errorText}>{formError}</Text>
                    ) : null}
                    <View
                      style={[styles.card, styles.cardMuted, styles.stackLg]}
                    >
                      <>
                        <View style={[styles.row, styles.rowGap]}>
                          <View style={styles.fieldStack}>
                            <View style={styles.metricRowLabelBlock}>
                              <Text style={styles.fieldLabel}>
                                Testosterone
                              </Text>
                              <Text style={styles.labelSubtle}>(ng/dL)</Text>
                            </View>
                            <TextInput
                              style={[
                                styles.input,
                                fieldErrors.testosteroneLevel &&
                                  styles.inputError,
                              ]}
                              keyboardType="decimal-pad"
                              value={form.testosteroneLevel}
                              onChangeText={(value) => {
                                setForm((prev) => ({
                                  ...prev,
                                  testosteroneLevel: value,
                                }));
                                clearFieldError("testosteroneLevel");
                              }}
                              placeholder="700"
                              placeholderTextColor="#94A3B8"
                            />
                            {fieldErrors.testosteroneLevel ? (
                              <Text style={styles.fieldErrorText}>
                                {fieldErrors.testosteroneLevel}
                              </Text>
                            ) : null}
                          </View>
                          <View style={styles.fieldStack}>
                            <View style={styles.metricRowLabelBlock}>
                              <Text style={styles.fieldLabel}>Estradiol</Text>
                              <Text style={styles.labelSubtle}>(pg/mL)</Text>
                            </View>
                            <TextInput
                              style={[
                                styles.input,
                                fieldErrors.estradiolLevel && styles.inputError,
                              ]}
                              keyboardType="decimal-pad"
                              value={form.estradiolLevel}
                              onChangeText={(value) => {
                                setForm((prev) => ({
                                  ...prev,
                                  estradiolLevel: value,
                                }));
                                clearFieldError("estradiolLevel");
                              }}
                              placeholder="35"
                              placeholderTextColor="#94A3B8"
                            />
                            {fieldErrors.estradiolLevel ? (
                              <Text style={styles.fieldErrorText}>
                                {fieldErrors.estradiolLevel}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                        <DoseLogStepOne
                          amountError={fieldErrors.doseMg}
                          dateTimeError={fieldErrors.dateTime}
                          formFactor={form.formFactor}
                          formFactorError={fieldErrors.formFactor}
                          note={form.moodNotes}
                          noteOpen={doseNoteOpen}
                          onChangeAmount={(value) => {
                            setForm((prev) => ({ ...prev, doseMg: value }));
                            clearFieldError("doseMg");
                          }}
                          onChangeFormFactor={(value) => {
                            setForm((prev) => ({ ...prev, formFactor: value }));
                            clearFieldError("formFactor");
                          }}
                          onChangeNote={(value) =>
                            setForm((prev) => ({ ...prev, moodNotes: value }))
                          }
                          onOpenDateTimePicker={openDateTimePicker}
                          onToggleNote={() =>
                            setDoseNoteOpen((current) => !current)
                          }
                          resolvedTimestampLabel={pickerDisplayLabel}
                          value={form.doseMg}
                        />
                        <RatingSlider
                          label="Overall mood (1-5)"
                          min={1}
                          max={5}
                          value={form.moodScore}
                          onChange={(value) => {
                            setForm((prev) => ({ ...prev, moodScore: value }));
                            clearFieldError("moodScore");
                          }}
                          errorMessage={fieldErrors.moodScore}
                          hideFooterLabels
                          selectedDescriptor={moodScoreDescriptor}
                          showThumbValue
                          testID="dose-mood-slider"
                          visualSize="large"
                        />
                        <Pressable
                          disabled={saving}
                          onPress={() => handleSubmit()}
                          style={[
                            styles.primaryButton,
                            saving && styles.buttonDisabled,
                          ]}
                        >
                          {saving ? (
                            <ActivityIndicator color="#fff" />
                          ) : (
                            <Text style={styles.primaryLabel}>
                              {editingId
                                ? "Save dose changes"
                                : "Save dose log"}
                            </Text>
                          )}
                        </Pressable>
                      </>
                    </View>
                  </ScrollView>
                </View>
              </>
            )}
            {vitalityInfoOpen ? (
              <View style={styles.infoOverlay}>
                <Pressable
                  style={StyleSheet.absoluteFillObject}
                  onPress={closeVitalityInfo}
                />
                <View style={[styles.infoCard, styles.modalWide]}>
                  <View style={styles.infoHeader}>
                    <Text style={styles.infoTitle}>
                      {`How ${TRADEMARK_NAME} works`}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={closeVitalityInfo}
                      style={styles.closeButton}
                    >
                      <Text style={styles.closeLabel}>Close</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.bodyText}>
                    {`${TRADEMARK_NAME}™ turns 10 symptom ratings from the past 7
                    days into one total score out of 100.`}
                  </Text>
                  <BulletList items={vitalityHowItWorksBullets} subtle />
                  <View style={styles.infoSection}>
                    <Text style={styles.bodySubtle}>
                      Each question uses a 0-10 scale:
                    </Text>
                    <BulletList items={instructionsBullets} subtle />
                    {latestVitalityInsight &&
                    latestVitalityInsight.summary.score !== null &&
                    latestVitalityInsight.summary.band ? (
                      <View
                        style={[
                          styles.vitalityCta,
                          {
                            borderColor: latestVitalityInsight.summary.band.color,
                            backgroundColor:
                              latestVitalityInsight.summary.band.tint,
                          },
                        ]}
                      >
                        <Text style={styles.vitalityCtaTitle} numberOfLines={1}>
                          Most recent saved result
                        </Text>
                        <Text style={styles.vitalityCtaBody}>
                          {latestVitalityInsight.summary.score}/100 ·{" "}
                          {latestVitalityInsight.summary.band.label}
                        </Text>
                      </View>
                    ) : null}
                    <View style={styles.vitalityScale}>
                      {vitalityBands.map((band) => (
                        <View
                          key={band.rangeLabel}
                          style={styles.vitalityRangeRow}
                        >
                          <View
                            style={[
                              styles.vitalityRangeSwatch,
                              { backgroundColor: band.color },
                            ]}
                          />
                          <View style={styles.vitalityRangeText}>
                            <Text
                              style={[
                                styles.vitalityRangeValue,
                                // textColor, not the fill: the band yellow is
                                // 1.53:1 as text on a light card.
                                {
                                  color:
                                    band.textColor[
                                      resolvedTheme === "dark" ? 1 : 0
                                    ],
                                },
                              ]}
                            >
                              {band.rangeLabel}
                            </Text>
                            <Text style={styles.bodySubtle}>{band.label}</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                </View>
              </View>
            ) : null}
            {dateTimeOpen ? (
              <View style={styles.subsheetOverlay}>
                <Pressable
                  style={StyleSheet.absoluteFillObject}
                  onPress={cancelDateTimeDraft}
                />
                <View
                  style={[
                    styles.checkinSheet,
                    styles.dateSheet,
                    styles.modalWide,
                  ]}
                >
                  <View style={styles.scoreSheetHeader}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={cancelDateTimeDraft}
                      style={styles.closeButton}
                    >
                      <Text style={styles.closeLabel}>Close</Text>
                    </Pressable>
                    <View style={styles.scoreSheetHeaderCopy}>
                      <Text style={styles.checkinTitle}>Date & time</Text>
                      <Text style={styles.bodySubtle}>
                        {(pickerDraft ?? pickerValue).format(
                          "MMM D, YYYY · h:mm A",
                        )}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      onPress={applyDateTimeDraft}
                      style={styles.scoreSheetSaveButton}
                    >
                      <Text style={styles.scoreSheetSaveLabel}>Save</Text>
                    </Pressable>
                  </View>
                  <View style={styles.dateSheetPickerCard}>
                    <DatePicker
                      mode="single"
                      date={(pickerDraft ?? pickerValue).toDate()}
                      maxDate={dayjs().endOf("day").toDate()}
                      weekdaysFormat="short"
                      monthsFormat="full"
                      monthCaptionFormat="full"
                      navigationPosition="around"
                      use12Hours
                      styles={datePickerStyles}
                      components={datePickerComponents}
                      onChange={(params) => {
                        const next = params.date
                          ? dayjs(params.date)
                          : (pickerDraft ?? pickerValue);
                        if (next.isValid()) {
                          setPickerDraft(next);
                        }
                      }}
                      timePicker
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </GestureHandlerRootView>
        </Modal>
      </ScrollView>
      <Modal
        visible={Boolean(dosageResultData)}
        transparent
        animationType="fade"
        onRequestClose={() => setDosageResultData(null)}
      >
        <View style={styles.calendarInfoOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setDosageResultData(null)}
          />
          <View
            style={[
              styles.calendarInfoCard,
              styles.dosageResultCard,
              styles.modalWide,
            ]}
          >
            <View style={styles.infoHeader}>
              <Text style={styles.sectionTitle}>
                {dosageResultData?.title ?? "Dosage log saved"}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDosageResultData(null)}
                style={styles.closeButton}
              >
                <Text style={styles.closeLabel}>Close</Text>
              </Pressable>
            </View>
            {dosageResultData ? (
              <>
                <View style={styles.dosageResultHero}>
                  <Text style={styles.dosageResultValue}>
                    {dosageResultData.doseLabel}
                  </Text>
                </View>
                <Text style={[styles.bodySubtle, styles.textCenter]}>
                  {dosageResultData.metaLabel}
                </Text>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
      <OnboardingPreferencesModal
        initialPreferences={vitalityPreferences}
        onDismiss={openPendingOnboardingModal}
        onSave={saveOnboardingPreferences}
        onSkip={skipOnboardingPreferences}
        saving={savingOnboardingPreferences}
        visible={onboardingPreferencesOpen}
      />
      <OnboardingFeatureWalkthroughModal
        onFinish={() => {
          setOnboardingWalkthroughVisible(false);
          // Stay on this screen. Navigating to returnTo here races the
          // onboarding gate in (tabs)/_layout, which can still hold the
          // pre-save log list and bounce the user back into the assessment.
          // Dropping the one-shot deep-link params keeps it from relaunching.
          router.replace("/t-log");
        }}
        visible={onboardingWalkthroughVisible}
      />
    </>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  signInContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.background,
    paddingHorizontal: 24,
  },
  signInBrand: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 2.2,
    textTransform: "uppercase",
    color: palette.textMuted,
    marginBottom: 8,
  },
  signInTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: palette.text,
  },
  signInSubtitle: {
    fontSize: 16,
    color: palette.textMuted,
    textAlign: "center",
    marginTop: 8,
  },
  signInButton: {
    marginTop: 20,
    minWidth: 160,
    borderRadius: 999,
    backgroundColor: palette.accentStrong,
    paddingHorizontal: 24,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  signInButtonLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  page: {
    flex: 1,
    backgroundColor: palette.background,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 18,
  },
  container: {
    width: "100%",
    maxWidth: WIDE_CONTENT_MAX_WIDTH,
    alignSelf: "center",
    gap: 12,
    position: "relative",
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    padding: 12,
    gap: 0,
  },
  cardMuted: {
    backgroundColor: palette.surfaceInset,
  },
  optionalCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    padding: 12,
    gap: 8,
  },
  cardError: {
    borderColor: "#ef4444",
    backgroundColor: "rgba(220, 38, 38, 0.12)",
  },
  noticeStack: {
    gap: 6,
  },
  collapseHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  collapseLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: palette.text,
  },
  divider: {
    height: 1,
    backgroundColor: palette.border,
    marginVertical: 6,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: palette.text,
  },
  logScreenStack: {
    gap: 16,
  },
  logActionGrid: {
    flexDirection: "row",
    gap: 12,
    alignItems: "stretch",
  },
  logActionCard: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: 148,
    alignItems: "center",
    justifyContent: "space-between",
  },
  logActionIconRow: {
    height: 56,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  logActionIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  logActionIconDosage: {
    backgroundColor: "#EEF3E6",
  },
  logActionIconVitality: {
    backgroundColor: "#CCFBF1",
  },
  logActionIconLabel: {
    color: "#7CC07C",
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 18,
  },
  logActionTitleWrap: {
    height: 44,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
  },
  logActionTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 19,
    textAlign: "center",
    maxWidth: "100%",
  },
  logActionFooter: {
    height: 32,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  logActionPlusBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#EEF3E6",
    alignItems: "center",
    justifyContent: "center",
  },
  logFeedPanel: {
    padding: 16,
    gap: 14,
    borderRadius: 20,
  },
  logFeedHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  logFeedHeaderCentered: {
    justifyContent: "center",
  },
  logFeedHeaderCopy: {
    flex: 1,
    gap: 2,
  },
  logFeedHeaderCopyCentered: {
    alignItems: "center",
  },
  logFeedEyebrow: {
    color: palette.textMuted,
    fontSize: 12,
    letterSpacing: 1.3,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  logFeedTitle: {
    color: palette.text,
    fontSize: 24,
    fontWeight: "800",
  },
  logEmptyState: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.border,
    borderStyle: "dashed",
    backgroundColor: palette.surfaceInset,
    padding: 18,
    gap: 6,
  },
  logEmptyTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "700",
  },
  logEmptyBody: {
    color: palette.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  calendarStack: {
    gap: 16,
  },
  calendarLegendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
  },
  calendarLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  calendarLegendLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#475569",
  },
  calendarToggleRow: {
    flexDirection: "row",
    gap: 8,
  },
  calendarToggleChip: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    paddingVertical: 8,
    alignItems: "center",
    backgroundColor: palette.backgroundElevated,
  },
  calendarToggleChipActive: {
    borderColor: "#0f172a",
    backgroundColor: "#0f172a",
  },
  calendarToggleLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#475569",
  },
  calendarToggleLabelActive: {
    color: "#fff",
  },
  calendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  calendarHeaderCenter: {
    alignItems: "center",
    gap: 4,
    flex: 1,
  },
  calendarNavButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.backgroundElevated,
  },
  calendarNavLabel: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0f172a",
  },
  calendarWeekdayRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  calendarWeekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
  },
  calendarWeekCell: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingVertical: 10,
    alignItems: "center",
    gap: 4,
  },
  calendarWeekCellSelected: {
    borderColor: "#447744",
    backgroundColor: "#EEF3E6",
  },
  calendarWeekday: {
    width: "14.285%",
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
    color: "#5F695C",
  },
  calendarWeekdayShort: {
    fontSize: 16,
    fontWeight: "700",
    color: "#5F695C",
  },
  calendarWeekdaySelected: {
    color: "#0f172a",
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    overflow: "hidden",
  },
  calendarCell: {
    width: "14.285%",
    minHeight: 52,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "space-between",
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
  },
  calendarCellOutside: {
    backgroundColor: palette.surfaceInset,
  },
  calendarCellSelected: {
    backgroundColor: "#EEF3E6",
  },
  calendarDate: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },
  calendarDateOutside: {
    color: "#94A3B8",
  },
  calendarDateToday: {
    color: "#447744",
  },
  calendarDateSelected: {
    color: "#0f172a",
  },
  calendarMarker: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  calendarMarkerPlaceholder: {
    height: 10,
  },
  calendarDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#447744",
  },
  calendarDotMonthly: {
    backgroundColor: "#447744",
  },
  calendarDotVitality: {
    backgroundColor: "#16a34a",
  },
  calendarCount: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },
  calendarDetailCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    padding: 12,
    gap: 8,
  },
  calendarLogItem: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceInset,
    padding: 10,
    gap: 4,
  },
  calendarLogHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  calendarLogActions: {
    flexDirection: "row",
    gap: 6,
  },
  calendarLogTypeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  logTypePill: {
    alignSelf: "flex-start",
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  logTypePillMonthly: {
    borderColor: "#447744",
    backgroundColor: "#EEF3E6",
  },
  logTypePillVitality: {
    borderColor: "#16a34a",
    backgroundColor: "#dcfce7",
  },
  logTypePillLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },
  calendarActionButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#CBD5F5",
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: palette.backgroundElevated,
  },
  calendarActionButtonPrimary: {
    borderColor: "#0f172a",
    backgroundColor: "#0f172a",
  },
  calendarActionLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },
  calendarActionLabelPrimary: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
  calendarLogDetails: {
    marginTop: 4,
    gap: 4,
  },
  calendarScoreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  calendarScorePill: {
    alignSelf: "flex-start",
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  calendarScoreText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },
  calendarInfoButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CBD5F5",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.surfaceInset,
  },
  calendarInfoOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 20, 14, 0.45)",
    justifyContent: "center",
    padding: 16,
  },
  calendarInfoCard: {
    backgroundColor: palette.backgroundElevated,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  vitalityResultCard: {
    gap: 16,
  },
  dosageResultCard: {
    gap: 16,
  },
  dosageResultHero: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#A7F3D0",
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 16,
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  dosageResultValue: {
    fontSize: 24,
    fontWeight: "800",
    color: "#065F46",
    textAlign: "center",
  },
  vitalityResultValue: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
  },
  vitalityResultPending: {
    gap: 8,
    alignItems: "center",
  },
  modalWide: {
    width: "100%",
    maxWidth: SHEET_MAX_WIDTH,
    alignSelf: "center",
  },
  vitalitySheetWide: {
    width: "100%",
    maxWidth: SHEET_MAX_WIDTH,
    alignSelf: "center",
  },
  calendarInfoBandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  calendarInfoSwatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  rangeRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  rangeRowCentered: {
    justifyContent: "center",
  },
  rangeChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: palette.backgroundElevated,
  },
  rangeChipActive: {
    borderColor: "#447744",
    backgroundColor: "#EEF3E6",
  },
  rangeLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#475569",
  },
  rangeLabelActive: {
    color: "#0f172a",
  },
  insightGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  insightCard: {
    flexGrow: 1,
    flexBasis: "45%",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    padding: 12,
    gap: 4,
  },
  insightCardWide: {
    flexBasis: "100%",
  },
  insightLabel: {
    fontSize: 16,
    color: "#5F695C",
    fontWeight: "600",
  },
  insightValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0f172a",
  },
  insightMeta: {
    fontSize: 15,
    lineHeight: 21,
    color: "#475569",
  },
  chartCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    padding: 12,
    gap: 12,
  },
  chartLegend: {
    flexDirection: "row",
    gap: 12,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  legendLabel: {
    fontSize: 16,
    color: "#475569",
    fontWeight: "600",
  },
  axisLabel: {
    fontSize: 16,
    color: "#94A3B8",
  },
  insightPanel: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceInset,
    padding: 12,
    gap: 6,
  },
  bulletList: {
    gap: 6,
    marginTop: 6,
  },
  bulletItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  bulletGlyph: {
    fontSize: 16,
    color: palette.text,
    marginTop: 2,
  },
  bulletGlyphSubtle: {
    color: palette.textMuted,
  },
  bulletText: {
    flex: 1,
    fontSize: 16,
    color: palette.text,
  },
  bulletTextSubtle: {
    color: palette.textMuted,
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: palette.text,
  },
  inputError: {
    borderColor: "#ef4444",
    backgroundColor: "rgba(220, 38, 38, 0.12)",
  },
  pickerButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 48,
    justifyContent: "center",
  },
  pickerButtonCompact: {
    paddingVertical: 10,
    minHeight: 44,
  },
  pickerButtonError: {
    borderColor: "#ef4444",
    backgroundColor: "rgba(220, 38, 38, 0.12)",
  },
  pickerButtonValue: {
    fontSize: 16,
    color: palette.text,
  },
  pickerButtonPlaceholder: {
    fontSize: 16,
    color: palette.textMuted,
  },
  iosPicker: {
    marginBottom: 6,
  },
  pickerNavIcon: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 18,
  },
  inputBare: {
    paddingVertical: 10,
    fontSize: 16,
    color: palette.text,
  },
  primaryButton: {
    borderRadius: 12,
    backgroundColor: "#0f172a",
    paddingVertical: 14,
    marginTop: 6,
  },
  primaryButtonCompact: {
    paddingVertical: 12,
    marginTop: 2,
  },
  primaryLabel: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  shareButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#0f172a",
    backgroundColor: "transparent",
    paddingVertical: 12,
    marginTop: 8,
  },
  shareLabel: {
    color: "#0f172a",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  shareCardHost: {
    position: "absolute",
    left: -9999,
    top: 0,
  },
  noticeText: {
    marginTop: 10,
    fontSize: 13,
    color: "#5F695C",
    lineHeight: 18,
    textAlign: "center",
  },
  noticeLinks: {
    marginTop: 4,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  noticeLink: {
    fontSize: 13,
    color: "#7CC07C",
    fontWeight: "600",
  },
  noticeDivider: {
    fontSize: 11,
    color: "#94A3B8",
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  sliderBlock: {
    gap: 8,
    marginTop: 6,
    position: "relative",
  },
  sliderBlockError: {
    borderWidth: 1,
    borderColor: "#ef4444",
    borderRadius: 12,
    padding: 8,
    backgroundColor: palette.backgroundElevated,
  },
  sliderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sliderHeaderTitle: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    position: "relative",
    flexShrink: 1,
    flexBasis: "50%",
    maxWidth: "50%",
  },
  labelStack: {
    flexShrink: 1,
    width: "100%",
    gap: 2,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "nowrap",
  },
  sliderLabelText: {
    flexGrow: 1,
    flexShrink: 1,
    maxWidth: "100%",
    minWidth: 0,
  },
  labelSubtle: {
    fontSize: 16,
    color: palette.textMuted,
  },
  sliderHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  sliderInfoButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CBD5F5",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.surfaceInset,
  },
  hintFloating: {
    position: "absolute",
    top: 18,
    right: 0,
    zIndex: 20,
    maxWidth: 260,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CBD5F5",
    backgroundColor: "#EEF2FF",
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  hintText: {
    fontSize: 16,
    color: "#1e1b4b",
  },
  hintClose: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#CBD5F5",
    backgroundColor: palette.backgroundElevated,
  },
  hintCloseLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1e1b4b",
  },
  sliderValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },
  sliderValueButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  sliderTrack: {
    paddingVertical: 16,
    justifyContent: "center",
  },
  sliderTrackLarge: {
    paddingVertical: 18,
  },
  sliderRail: {
    borderRadius: 999,
    backgroundColor: palette.border,
    position: "relative",
    justifyContent: "center",
  },
  sliderRailFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 999,
  },
  sliderThumb: {
    position: "absolute",
    borderRadius: 999,
    borderWidth: 3,
    backgroundColor: palette.backgroundElevated,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0f172a",
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  sliderThumbLarge: {
    borderWidth: 4,
  },
  sliderThumbValue: {
    fontSize: 10,
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
  },
  sliderThumbValueLarge: {
    fontSize: 13,
  },
  sliderFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  sliderFootnote: {
    fontSize: 16,
    color: "#5F695C",
    flex: 1,
  },
  sliderFootnoteCenter: {
    textAlign: "center",
  },
  sliderFootnoteRight: {
    textAlign: "right",
  },
  sliderSelectedDescriptor: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    textAlign: "center",
  },
  clearButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: palette.backgroundElevated,
  },
  clearLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#475569",
  },
  clearSpacer: {
    width: 56,
  },
  manualEntryOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 20, 14, 0.45)",
    justifyContent: "center",
    padding: 16,
  },
  manualEntryCard: {
    backgroundColor: palette.backgroundElevated,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  manualEntryInput: {
    borderWidth: 1,
    borderColor: "#C9C2B1",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 18,
    color: "#0f172a",
    backgroundColor: palette.surfaceInset,
    textAlign: "center",
  },
  manualEntryInputError: {
    borderColor: "#ef4444",
  },
  manualEntryActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
  manualEntryButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  manualEntryButtonLabel: {
    color: "#475569",
    fontSize: 16,
    fontWeight: "700",
  },
  manualEntryButtonPrimary: {
    borderRadius: 12,
    backgroundColor: "#0f172a",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  manualEntryButtonPrimaryLabel: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  chipGroup: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chipGroupError: {
    borderWidth: 1,
    borderColor: "#ef4444",
    borderRadius: 12,
    padding: 6,
    backgroundColor: "rgba(220, 38, 38, 0.12)",
  },
  chip: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: palette.backgroundElevated,
  },
  chipDisabled: {
    opacity: 0.5,
  },
  chipSelected: {
    borderColor: "#447744",
    backgroundColor: "#EEF3E6",
  },
  chipLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#475569",
    textTransform: "capitalize",
  },
  chipLabelSelected: {
    color: "#0f172a",
  },
  logHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  detailsCard: {
    marginTop: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 12,
    gap: 8,
    backgroundColor: palette.backgroundElevated,
  },
  vitalityEntryContent: {
    gap: 12,
    paddingBottom: 8,
  },
  vitalityEntryContentCompact: {
    gap: 10,
  },
  vitalityEntryShell: {
    gap: 14,
  },
  vitalityEntryShellCompact: {
    gap: 12,
  },
  vitalityIntroCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    padding: 14,
    gap: 12,
  },
  vitalityIntroCardCompact: {
    padding: 12,
    gap: 10,
  },
  vitalityIntroHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  vitalityIntroActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  vitalityIntroHeaderCopy: {
    flex: 1,
    gap: 4,
  },
  vitalityIntroEyebrow: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: "#7CC07C",
  },
  vitalityIntroTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "800",
    color: "#0f172a",
  },
  vitalityIntroTitleCompact: {
    fontSize: 20,
    lineHeight: 24,
  },
  vitalityIntroBody: {
    fontSize: 15,
    lineHeight: 21,
    color: "#475569",
  },
  vitalityIntroBodyCompact: {
    fontSize: 14,
    lineHeight: 19,
  },
  learnMoreButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#C7D8AF",
    backgroundColor: "#EEF3E6",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  learnMoreButtonLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#2E5530",
  },
  vitalityFactGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  vitalityFactGridCompact: {
    gap: 6,
  },
  vitalityFactChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#D5E4C0",
    backgroundColor: "#EEF3E6",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  vitalityFactChipCompact: {
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  vitalityFactLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
  },
  latestVitalityEyebrow: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.7,
    textTransform: "uppercase",
    color: "#0f172a",
  },
  latestVitalityDate: {
    fontSize: 13,
    lineHeight: 18,
    color: palette.textMuted,
  },
  latestVitalityCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceInset,
    padding: 12,
    gap: 6,
  },
  latestVitalityCardCompact: {
    padding: 10,
    gap: 4,
  },
  latestVitalityHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  latestVitalityCopy: {
    flex: 1,
    gap: 4,
  },
  latestVitalityRing: {
    alignItems: "center",
    marginTop: 4,
  },
  latestVitalityBars: {
    width: "100%",
    marginTop: 4,
  },
  latestVitalityEmpty: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceInset,
    padding: 12,
    gap: 4,
  },
  vitalityEntryDisclaimer: {
    fontSize: 13,
    lineHeight: 18,
    color: palette.textMuted,
  },
  vitalityEntryDisclaimerCompact: {
    fontSize: 12,
    lineHeight: 16,
  },
  vitalityEntryFooter: {
    gap: 4,
    paddingHorizontal: 4,
  },
  vitalityEntryFooterCompact: {
    gap: 2,
  },
  vitalityFooterNoticeText: {
    marginTop: 0,
  },
  vitalityFooterNoticeLinks: {
    marginTop: 2,
  },
  detailsRings: {
    paddingTop: 6,
  },
  detailsActionRow: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 2,
  },
  detailsActionButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#7CC07C",
    paddingVertical: 9,
    paddingHorizontal: 14,
    backgroundColor: palette.backgroundElevated,
  },
  detailsActionContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  detailsActionLabel: {
    color: "#7CC07C",
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  detailsHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  detailsHeaderTitle: {
    flexShrink: 1,
  },
  detailsHeaderLabel: {
    flexShrink: 1,
  },
  detailsHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  infoIconButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.surfaceInset,
  },
  detailsScore: {
    fontSize: 16,
    fontWeight: "700",
    color: palette.text,
    backgroundColor: palette.surfaceInset,
    borderWidth: 1,
    borderColor: palette.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  checkinOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15, 20, 14, 0.45)",
  },
  vitalityScreenFrame: {
    flex: 1,
    paddingTop: 16,
  },
  vitalityScreen: {
    flex: 1,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    maxHeight: "100%",
  },
  subsheetOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15, 20, 14, 0.36)",
    zIndex: 20,
  },
  checkinSheet: {
    backgroundColor: palette.backgroundElevated,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    gap: 12,
    maxHeight: "92%",
  },
  checkinSheetCompact: {
    padding: 14,
    gap: 10,
  },
  checkinTitleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  checkinTitleCopy: {
    flex: 1,
    gap: 2,
  },
  checkinTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: palette.text,
  },
  checkinContent: {
    gap: 16,
    paddingBottom: 24,
  },
  dateSheet: {
    maxHeight: "88%",
  },
  dateSheetPickerCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    padding: 14,
    marginTop: 4,
  },
  scoreSheet: {
    maxHeight: "94%",
  },
  scoreSheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  scoreSheetHeaderCopy: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  scoreSheetSaveButton: {
    borderRadius: 999,
    backgroundColor: "#0f172a",
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  scoreSheetSaveLabel: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  scoreSheetContent: {
    gap: 16,
    paddingBottom: 24,
  },
  scoreSheetSummary: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#D5E4C0",
    backgroundColor: "#EEF3E6",
    padding: 14,
    gap: 4,
  },
  scoreSheetSummaryValue: {
    color: "#0f172a",
    fontSize: 18,
    fontWeight: "800",
  },
  scoreSheetSummaryBody: {
    color: "#334155",
    fontSize: 15,
    lineHeight: 22,
  },
  closeButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#CBD5F5",
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: palette.backgroundElevated,
  },
  closeLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: palette.text,
  },
  clearAllButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FECACA",
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "#FEF2F2",
  },
  clearAllLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#b91c1c",
  },
  stackLg: {
    gap: 16,
  },
  stackMd: {
    gap: 12,
  },
  stackSm: {
    gap: 8,
  },
  stackXs: {
    gap: 6,
  },
  row: {
    flexDirection: "row",
  },
  rowGap: {
    gap: 12,
  },
  fieldStack: {
    flex: 1,
    gap: 6,
  },
  metricRowLabelBlock: {
    minHeight: 40,
    justifyContent: "flex-start",
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: palette.text,
  },
  bodyText: {
    fontSize: 16,
    color: palette.text,
  },
  bodySubtle: {
    fontSize: 16,
    color: palette.textMuted,
  },
  disclaimerText: {
    fontSize: 16,
    color: palette.textMuted,
    marginTop: 6,
  },
  vitalityCta: {
    marginTop: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
    alignItems: "center",
  },
  vitalityCtaTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
    textAlign: "center",
  },
  vitalityCtaBody: {
    fontSize: 16,
    fontWeight: "600",
    color: "#0f172a",
    textAlign: "center",
  },
  infoOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(15, 20, 14, 0.45)",
    justifyContent: "center",
    padding: 16,
    zIndex: 30,
  },
  infoCard: {
    backgroundColor: palette.backgroundElevated,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  infoSection: {
    gap: 8,
  },
  infoHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: palette.text,
  },
  vitalityScale: {
    gap: 10,
  },
  vitalityRangeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  vitalityRangeSwatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 4,
  },
  vitalityRangeText: {
    flex: 1,
    gap: 2,
  },
  vitalityRangeValue: {
    fontSize: 16,
    fontWeight: "700",
  },
  textCenter: {
    textAlign: "center",
  },
  errorText: {
    fontSize: 16,
    color: palette.dangerText,
  },
  fieldErrorText: {
    fontSize: 16,
    color: palette.dangerText,
  },
});

const themedStyles = {
  light: createStyles(lightPalette),
  dark: createStyles(darkPalette),
} as const;

// Module-private subcomponents render only beneath TLogScreen, which
// subscribes to the theme and syncs these bindings at render time.
// eslint-disable-next-line prefer-const
let palette: AppPalette = darkPalette;
// eslint-disable-next-line prefer-const
let styles = themedStyles.dark;
