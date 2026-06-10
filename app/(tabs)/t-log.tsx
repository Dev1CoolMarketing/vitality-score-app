import { useCallback, useEffect, useMemo, useState } from "react";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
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
  useWindowDimensions,
} from "react-native";
import DatePicker from "react-native-ui-datepicker";
import dayjs from "dayjs";
import { Info } from "lucide-react-native";
import DoseLogStepOne from "@/components/dose-log/DoseLogStepOne";
import RatingSlider from "@/components/shared/RatingSlider";
import {
  formFactorLabels,
  formFactorUnitLabels,
} from "@/components/dose-log/constants";
import TrackingOverview from "@/components/tracking/TrackingOverview";
import VitalityLogScreen from "@/components/vitality/VitalityLogScreen";
import VitalityRingSummary from "@/components/vitality/VitalityRingSummary";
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
  instructionsBullets,
  summarizeVitalityCategoryScores,
  summarizeEnergyScores,
  type EnergyScoreKey,
  type VitalityCategoryScoreSummary,
  type EnergyScores,
  type VitalityBand,
  vitalityBands,
} from "@/lib/vitality";
const moodLabels = buildSliderDescriptorMap(
  doseMoodSliderCopy.selectedDescriptors,
  doseMoodSliderCopy.scoreOffset,
);

const pad2 = (value: number) => String(value).padStart(2, "0");

const defaultVitalityPreferences: VitalityTrackingPreferences = {
  includeTestosterone: false,
  includeExercise: false,
  includeSleep: false,
  includeStress: false,
  includeWeight: false,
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
  const { logType: logTypeParam } = useLocalSearchParams<{
    logType?: string;
  }>();
  const { accessToken, status } = useAuth();
  const { pushLogin } = useLoginRedirect();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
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
  const [formOpen, setFormOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [insightLogs, setInsightLogs] = useState<HormoneLog[]>([]);
  const [energyScores, setEnergyScores] = useState<EnergyScores>(() =>
    buildEmptyEnergyScores(),
  );
  const [form, setForm] = useState<TLogForm>(() => buildEmptyForm());
  const [logType, setLogType] = useState<HormoneLogType>("monthly");
  const [vitalityPreferences, setVitalityPreferences] =
    useState<VitalityTrackingPreferences>(() => defaultVitalityPreferences);
  const [preferencesLoading, setPreferencesLoading] = useState(false);
  const [vitalityInfoOpen, setVitalityInfoOpen] = useState(false);
  const [vitalityResultData, setVitalityResultData] = useState<{
    score: number | null;
    band: VitalityBand | null;
    categories: VitalityCategoryScoreSummary[];
    label: string;
  } | null>(null);
  const [dosageResultData, setDosageResultData] =
    useState<DosageResultData | null>(null);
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
        backgroundColor: "#F2EEE3",
        borderWidth: 1,
        borderColor: "#D7D1C2",
      },
      month_selector_label: {
        fontSize: 16,
        fontWeight: "700" as const,
        color: "#0F140E",
      },
      year_selector_label: {
        fontSize: 16,
        fontWeight: "700" as const,
        color: "#0F140E",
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
        color: "#0F140E",
      },
      selected: {
        backgroundColor: "#3C6B3C",
        borderRadius: 10,
      },
      selected_label: {
        color: "#fff",
        fontWeight: "700" as const,
      },
      today: {
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#3C6B3C",
      },
      today_label: {
        color: "#3C6B3C",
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
        borderColor: "#D7D1C2",
        padding: 6,
        backgroundColor: "#F2EEE3",
      },
      button_next: {
        borderRadius: 999,
        borderWidth: 1,
        borderColor: "#D7D1C2",
        padding: 6,
        backgroundColor: "#F2EEE3",
      },
      button_prev_image: {
        tintColor: "#0F140E",
      },
      button_next_image: {
        tintColor: "#0F140E",
      },
      time_selector: {
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "#D7D1C2",
        backgroundColor: "#F2EEE3",
        paddingHorizontal: 10,
        paddingVertical: 6,
      },
      time_selector_label: {
        fontSize: 16,
        fontWeight: "700" as const,
        color: "#0F140E",
      },
      time_label: {
        fontSize: 16,
        fontWeight: "700" as const,
        color: "#0F140E",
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

  const energyScoreSummary = useMemo(
    () => summarizeEnergyScores(energyScores),
    [energyScores],
  );
  const energyCategorySummaries = useMemo(
    () => summarizeVitalityCategoryScores(energyScores),
    [energyScores],
  );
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
    setDoseNoteOpen(false);
    setDateTimeOpen(false);
    setDetailsOpen(false);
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
    setForm(buildFormWithCurrentDateTime());
    setFormOpen(true);
  }, [resetCheckInState]);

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
    } else {
      startNewVitalityLog();
    }
  }, [requestedLogType, startNewMonthlyLog, startNewVitalityLog]);

  const closeCheckIn = () => {
    resetCheckInState();
    setVitalityResultData(null);
    setFormOpen(false);
  };

  const openScoreSheet = () => {
    setDetailsOpen(true);
  };

  const closeScoreSheet = () => {
    setDetailsOpen(false);
  };

  const saveScoreSheet = (
    nextScores: EnergyScores,
    tracking: VitalityTrackingValues,
  ) => {
    setEnergyScores(nextScores);
    setForm((prev) => ({
      ...prev,
      testosteroneLevel: tracking.testosteroneLevel,
      exerciseDurationMinutes: tracking.exerciseDurationMinutes,
      exerciseIntensity: tracking.exerciseIntensity,
      sleepHours: tracking.sleepHours,
      stressLevel: tracking.stressLevel,
      weightLbs: tracking.weightLbs,
      moodNotes: tracking.notes,
    }));
    clearFieldError("testosteroneLevel");
    clearFieldError("exerciseDurationMinutes");
    clearFieldError("sleepHours");
    clearFieldError("stressLevel");
    clearFieldError("weightLbs");
    clearFieldError("vitalityRequired");
    setDetailsOpen(false);
    if (logType === "vitality") {
      void handleSubmit({
        energyScores: nextScores,
        tracking,
      });
    }
  };

  const openVitalityInfo = () => setVitalityInfoOpen(true);
  const closeVitalityInfo = () => setVitalityInfoOpen(false);
  const toggleVitalityPreference = async (
    key: keyof VitalityTrackingPreferences,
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
          "Add at least one vitality score or optional metric.";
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
      if (
        logType === "vitality" &&
        Object.keys(nextFieldErrors).some((key) => key !== "dateTime")
      ) {
        setDetailsOpen(true);
      }
      return;
    }

    setSaving(true);
    try {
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
        setLatest(created);
        setRecent((prev) => [created, ...prev].slice(0, 8));
        upsertInsightLog(created);
        if (logType === "monthly") {
          setDosageResultData(
            buildDosageResultData(created, "Dosage log saved"),
          );
        }
      }
      if (logType === "vitality" && vitalitySummary) {
        // The log is already persisted above; stay in the flow modal and show
        // the success screen in place instead of closing it.
        setVitalityResultData({
          score: vitalitySummary.score,
          band: vitalitySummary.band,
          categories: summarizeVitalityCategoryScores(activeEnergyScores),
          label: vitalitySummary.label,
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
        <Text style={styles.signInTitle}>Sign in required</Text>
        <Text style={styles.signInSubtitle}>
          Log in to record your T levels.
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
      <ScrollView
        style={styles.page}
        contentContainerStyle={[styles.content, { paddingBottom: tabBarHeight - 15 }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={[styles.container, isWide && styles.containerWide]}>
          <View style={styles.logScreenStack}>
            {error ? (
              <View style={styles.noticeStack}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
            <TrackingOverview
              logs={insightLogs}
              onEditDoseLog={startEditDoseLog}
              onOpenFullDoseFlow={startNewMonthlyLog}
              onOpenFullVitalityFlow={startNewVitalityLog}
              preferences={vitalityPreferences}
            />
          </View>
        </View>
        <Modal
          visible={formOpen}
          transparent
          animationType="slide"
          onRequestClose={detailsOpen ? closeScoreSheet : closeCheckIn}
        >
          <View style={styles.checkinOverlay}>
            {vitalityResultData ? (
              <View style={styles.vitalityScreenFrame}>
                <VitalitySuccessScreen
                  band={vitalityResultData.band}
                  categories={vitalityResultData.categories}
                  label={vitalityResultData.label}
                  score={vitalityResultData.score}
                  onBackToHome={() => {
                    setVitalityResultData(null);
                    closeCheckIn();
                    router.replace("/");
                  }}
                />
              </View>
            ) : detailsOpen ? (
              <View style={styles.vitalityScreenFrame}>
                <VitalityLogScreen
                  initialTracking={vitalityTrackingValues}
                  initialValues={energyScores}
                  onClose={closeScoreSheet}
                  onSave={saveScoreSheet}
                  onToggleTrackingPreference={toggleVitalityPreference}
                  preferencesLoading={preferencesLoading}
                  style={[styles.vitalityScreen, isWide && styles.modalWide]}
                  trackingErrors={vitalityTrackingErrors}
                />
              </View>
            ) : (
              <>
                <Pressable
                  style={StyleSheet.absoluteFillObject}
                  onPress={closeCheckIn}
                />
                <View style={[styles.checkinSheet, isWide && styles.modalWide]}>
              <View style={styles.checkinTitleRow}>
                <View style={styles.checkinTitleSpacer} />
                <Pressable
                  accessibilityRole="button"
                  onPress={closeCheckIn}
                  style={styles.closeButton}
                >
                  <Text style={styles.closeLabel}>Close</Text>
                </Pressable>
              </View>
              <ScrollView
                contentContainerStyle={styles.checkinContent}
                showsVerticalScrollIndicator={false}
              >
                {formError ? (
                  <Text style={styles.errorText}>{formError}</Text>
                ) : null}
                <View style={[styles.card, styles.cardMuted, styles.stackLg]}>
                  {logType === "monthly" ? (
                    <>
                      <View style={[styles.row, styles.rowGap]}>
                        <View style={styles.fieldStack}>
                          <View style={styles.metricRowLabelBlock}>
                            <Text style={styles.fieldLabel}>Testosterone</Text>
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
                            placeholderTextColor="#5F695C"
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
                            placeholderTextColor="#5F695C"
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
                            {editingId ? "Save dose changes" : "Save dose log"}
                          </Text>
                        )}
                      </Pressable>
                    </>
                  ) : (
                    <>
                      <View style={styles.fieldStack}>
                        <Text style={styles.fieldLabel}>Date & time</Text>
                        <Pressable
                          accessibilityRole="button"
                          onPress={openDateTimePicker}
                          style={[
                            styles.pickerButton,
                            fieldErrors.dateTime && styles.pickerButtonError,
                          ]}
                        >
                          <Text
                            style={
                              pickerDisplayLabel
                                ? styles.pickerButtonValue
                                : styles.pickerButtonPlaceholder
                            }
                          >
                            {pickerDisplayLabel || "Select date & time"}
                          </Text>
                        </Pressable>
                        {fieldErrors.dateTime ? (
                          <Text style={styles.fieldErrorText}>
                            {fieldErrors.dateTime}
                          </Text>
                        ) : null}
                      </View>
                      <View
                        style={[
                          styles.detailsCard,
                          fieldErrors.vitalityRequired && styles.cardError,
                        ]}
                      >
                        <View style={styles.detailsHeader}>
                          <View style={styles.detailsHeaderTitle}>
                            <Text
                              style={[
                                styles.fieldLabel,
                                styles.detailsHeaderLabel,
                              ]}
                            >
                              Vitality Score™
                            </Text>
                          </View>
                          <View style={styles.detailsHeaderActions}>
                            {energyScoreSummary.score !== null ? (
                              <Text
                                style={[
                                  styles.detailsScore,
                                  energyScoreSummary.band && {
                                    color: "#0F140E",
                                    borderColor: energyScoreSummary.band.color,
                                    backgroundColor:
                                      energyScoreSummary.band.tint,
                                  },
                                ]}
                              >
                                Score {energyScoreSummary.score}/100
                              </Text>
                            ) : (
                              <Text style={styles.detailsScore}>Score —</Text>
                            )}
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Vitality Score instructions"
                              onPress={openVitalityInfo}
                              hitSlop={8}
                              style={styles.infoIconButton}
                            >
                              <Info size={14} color="#0F140E" />
                            </Pressable>
                          </View>
                        </View>
                        <Text style={styles.bodySubtle}>
                          A clean, focused, and highly actionable tracker for
                          men monitoring low testosterone or optimizing overall
                          vitality.
                        </Text>
                        <View style={styles.detailsRings}>
                          <VitalityRingSummary
                            caption={
                              energyScoreSummary.score !== null &&
                              energyScoreSummary.band
                                ? energyScoreSummary.band.label
                                : "Sexual, mental, and physical vitality in one score."
                            }
                            categories={energyCategorySummaries}
                            score={energyScoreSummary.score}
                            size={184}
                            testID="tlog-vitality-summary-rings"
                          />
                        </View>
                        <View style={styles.detailsFooterRow}>
                          <Text style={styles.bodySubtle}>
                            {energyScoreSummary.label}
                          </Text>
                          <Pressable
                            accessibilityRole="button"
                            onPress={openScoreSheet}
                            style={styles.secondaryButton}
                          >
                            <Text style={styles.secondaryLabel}>
                              {energyScoreSummary.count
                                ? "Edit score"
                                : "Add score"}
                            </Text>
                          </Pressable>
                        </View>
                        <Text style={styles.disclaimerText}>
                          Disclaimer: Vitality Score™ is not diagnostic on its
                          own. Low scores suggest possible testosterone
                          deficiency, but confirmation requires blood tests and
                          evaluation by a licensed clinician.
                        </Text>
                      </View>
                      {fieldErrors.vitalityRequired ? (
                        <Text style={styles.fieldErrorText}>
                          {fieldErrors.vitalityRequired}
                        </Text>
                      ) : null}
                    </>
                  )}
                  <Text style={styles.noticeText}>
                    By saving a log, you acknowledge our Notice at Collection
                    and Privacy Policy.
                  </Text>
                  <View style={styles.noticeLinks}>
                    <Link href="/privacy-policy">
                      <Text style={styles.noticeLink}>Privacy Policy</Text>
                    </Link>
                    <Text style={styles.noticeDivider}>•</Text>
                    <Link href="/privacy-choices">
                      <Text style={styles.noticeLink}>
                        Your Privacy Choices
                      </Text>
                    </Link>
                  </View>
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
                <View style={[styles.infoCard, isWide && styles.modalWide]}>
                  <View style={styles.infoHeader}>
                    <Text style={styles.infoTitle}>Instructions for use</Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={closeVitalityInfo}
                      style={styles.closeButton}
                    >
                      <Text style={styles.closeLabel}>Close</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.bodyText}>
                    Rate each symptom over the past week on a 0-10 scale.
                  </Text>
                  <BulletList items={instructionsBullets} subtle />
                  <View style={styles.infoSection}>
                    {energyScoreSummary.score !== null &&
                    energyScoreSummary.band ? (
                      <View
                        style={[
                          styles.vitalityCta,
                          {
                            borderColor: energyScoreSummary.band.color,
                            backgroundColor: energyScoreSummary.band.tint,
                          },
                        ]}
                      >
                        <Text style={styles.vitalityCtaTitle} numberOfLines={1}>
                          Qualitative Vitality
                        </Text>
                        <Text style={styles.vitalityCtaBody}>
                          {energyScoreSummary.band.label}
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
                                { color: band.color },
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
                    isWide && styles.modalWide,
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
          </View>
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
              isWide && styles.modalWide,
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
    </>
  );
}

const styles = StyleSheet.create({
  signInContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 24,
  },
  signInTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F140E",
  },
  signInSubtitle: {
    fontSize: 16,
    color: "#5F695C",
    textAlign: "center",
    marginTop: 8,
  },
  signInButton: {
    marginTop: 20,
    minWidth: 160,
    borderRadius: 999,
    backgroundColor: "#3C6B3C",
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
    backgroundColor: "#F2EEE3",
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 18,
  },
  container: {
    width: "100%",
    gap: 12,
    position: "relative",
  },
  containerWide: {
    width: "50%",
    alignSelf: "center",
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    backgroundColor: "#fff",
    padding: 12,
    gap: 0,
  },
  cardMuted: {
    backgroundColor: "#F2EEE3",
  },
  optionalCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    backgroundColor: "#fff",
    padding: 12,
    gap: 8,
  },
  cardError: {
    borderColor: "#8A3220",
    backgroundColor: "#F4E7E1",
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
    color: "#0F140E",
  },
  divider: {
    height: 1,
    backgroundColor: "#D7D1C2",
    marginVertical: 6,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F140E",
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
    borderColor: "#D7D1C2",
    backgroundColor: "#FFFFFF",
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
    backgroundColor: "#E7EED7",
  },
  logActionIconLabel: {
    color: "#3C6B3C",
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
    color: "#0F140E",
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
    color: "#5F695C",
    fontSize: 12,
    letterSpacing: 1.3,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  logFeedTitle: {
    color: "#0F140E",
    fontSize: 24,
    fontWeight: "800",
  },
  logEmptyState: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    borderStyle: "dashed",
    backgroundColor: "#F2EEE3",
    padding: 18,
    gap: 6,
  },
  logEmptyTitle: {
    color: "#0F140E",
    fontSize: 18,
    fontWeight: "700",
  },
  logEmptyBody: {
    color: "#5F695C",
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
    color: "#5F695C",
  },
  calendarToggleRow: {
    flexDirection: "row",
    gap: 8,
  },
  calendarToggleChip: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    paddingVertical: 8,
    alignItems: "center",
    backgroundColor: "#fff",
  },
  calendarToggleChipActive: {
    borderColor: "#0F140E",
    backgroundColor: "#0F140E",
  },
  calendarToggleLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#5F695C",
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
    borderColor: "#D7D1C2",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  calendarNavLabel: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F140E",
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
    borderColor: "#D7D1C2",
    backgroundColor: "#fff",
    paddingVertical: 10,
    alignItems: "center",
    gap: 4,
  },
  calendarWeekCellSelected: {
    borderColor: "#3C6B3C",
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
    color: "#0F140E",
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    backgroundColor: "#fff",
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
    borderColor: "#D7D1C2",
    backgroundColor: "#fff",
  },
  calendarCellOutside: {
    backgroundColor: "#F2EEE3",
  },
  calendarCellSelected: {
    backgroundColor: "#EEF3E6",
  },
  calendarDate: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F140E",
  },
  calendarDateOutside: {
    color: "#5F695C",
  },
  calendarDateToday: {
    color: "#3C6B3C",
  },
  calendarDateSelected: {
    color: "#0F140E",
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
    backgroundColor: "#3C6B3C",
  },
  calendarDotMonthly: {
    backgroundColor: "#3C6B3C",
  },
  calendarDotVitality: {
    backgroundColor: "#447744",
  },
  calendarCount: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F140E",
  },
  calendarDetailCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    backgroundColor: "#fff",
    padding: 12,
    gap: 8,
  },
  calendarLogItem: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    backgroundColor: "#F2EEE3",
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
    borderColor: "#3C6B3C",
    backgroundColor: "#EEF3E6",
  },
  logTypePillVitality: {
    borderColor: "#447744",
    backgroundColor: "#E7EED7",
  },
  logTypePillLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F140E",
  },
  calendarActionButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#C7D8AF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: "#fff",
  },
  calendarActionButtonPrimary: {
    borderColor: "#0F140E",
    backgroundColor: "#0F140E",
  },
  calendarActionLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F140E",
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
    color: "#0F140E",
  },
  calendarInfoButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#C7D8AF",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F2EEE3",
  },
  calendarInfoOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 20, 14, 0.45)",
    justifyContent: "center",
    padding: 16,
  },
  calendarInfoCard: {
    backgroundColor: "#fff",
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
    borderColor: "#D5E4C0",
    backgroundColor: "#EEF3E6",
    paddingHorizontal: 16,
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  dosageResultValue: {
    fontSize: 24,
    fontWeight: "800",
    color: "#2E5530",
    textAlign: "center",
  },
  vitalityResultValue: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F140E",
    textAlign: "center",
  },
  vitalityResultPending: {
    gap: 8,
    alignItems: "center",
  },
  modalWide: {
    width: "50%",
    alignSelf: "center",
  },
  vitalitySheetWide: {
    width: "50%",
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
    borderColor: "#D7D1C2",
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#fff",
  },
  rangeChipActive: {
    borderColor: "#3C6B3C",
    backgroundColor: "#EEF3E6",
  },
  rangeLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#5F695C",
  },
  rangeLabelActive: {
    color: "#0F140E",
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
    borderColor: "#D7D1C2",
    backgroundColor: "#fff",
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
    color: "#0F140E",
  },
  insightMeta: {
    fontSize: 15,
    lineHeight: 21,
    color: "#5F695C",
  },
  chartCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    backgroundColor: "#fff",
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
    color: "#5F695C",
    fontWeight: "600",
  },
  axisLabel: {
    fontSize: 16,
    color: "#5F695C",
  },
  insightPanel: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    backgroundColor: "#F2EEE3",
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
    color: "#0F140E",
    marginTop: 2,
  },
  bulletGlyphSubtle: {
    color: "#5F695C",
  },
  bulletText: {
    flex: 1,
    fontSize: 16,
    color: "#0F140E",
  },
  bulletTextSubtle: {
    color: "#5F695C",
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#0F140E",
  },
  inputError: {
    borderColor: "#8A3220",
    backgroundColor: "#F4E7E1",
  },
  pickerButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 48,
    justifyContent: "center",
  },
  pickerButtonError: {
    borderColor: "#8A3220",
    backgroundColor: "#F4E7E1",
  },
  pickerButtonValue: {
    fontSize: 16,
    color: "#0F140E",
  },
  pickerButtonPlaceholder: {
    fontSize: 16,
    color: "#5F695C",
  },
  iosPicker: {
    marginBottom: 6,
  },
  pickerNavIcon: {
    color: "#0F140E",
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 18,
  },
  inputBare: {
    paddingVertical: 10,
    fontSize: 16,
    color: "#0F140E",
  },
  primaryButton: {
    borderRadius: 12,
    backgroundColor: "#0F140E",
    paddingVertical: 14,
    marginTop: 6,
  },
  primaryLabel: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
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
    color: "#3C6B3C",
    fontWeight: "600",
  },
  noticeDivider: {
    fontSize: 11,
    color: "#5F695C",
  },
  secondaryButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#C7D8AF",
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: "#fff",
  },
  secondaryLabel: {
    color: "#0F140E",
    fontSize: 16,
    fontWeight: "700",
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
    borderColor: "#8A3220",
    borderRadius: 12,
    padding: 8,
    backgroundColor: "#fff",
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
    color: "#5F695C",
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
    borderColor: "#C7D8AF",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F2EEE3",
  },
  hintFloating: {
    position: "absolute",
    top: 18,
    right: 0,
    zIndex: 20,
    maxWidth: 260,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#C7D8AF",
    backgroundColor: "#EEF3E6",
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  hintText: {
    fontSize: 16,
    color: "#0F140E",
  },
  hintClose: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#C7D8AF",
    backgroundColor: "#fff",
  },
  hintCloseLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F140E",
  },
  sliderValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F140E",
  },
  sliderValueButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    backgroundColor: "#fff",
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
    backgroundColor: "#D7D1C2",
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
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0F140E",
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
    color: "#0F140E",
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
    borderColor: "#D7D1C2",
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: "#fff",
  },
  clearLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#5F695C",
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
    backgroundColor: "#fff",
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
    color: "#0F140E",
    backgroundColor: "#fff",
    textAlign: "center",
  },
  manualEntryInputError: {
    borderColor: "#8A3220",
  },
  manualEntryActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
  manualEntryButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    backgroundColor: "#fff",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  manualEntryButtonLabel: {
    color: "#5F695C",
    fontSize: 16,
    fontWeight: "700",
  },
  manualEntryButtonPrimary: {
    borderRadius: 12,
    backgroundColor: "#0F140E",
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
    borderColor: "#8A3220",
    borderRadius: 12,
    padding: 6,
    backgroundColor: "#F4E7E1",
  },
  chip: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D7D1C2",
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "#fff",
  },
  chipDisabled: {
    opacity: 0.5,
  },
  chipSelected: {
    borderColor: "#3C6B3C",
    backgroundColor: "#EEF3E6",
  },
  chipLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#5F695C",
    textTransform: "capitalize",
  },
  chipLabelSelected: {
    color: "#0F140E",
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
    borderColor: "#D7D1C2",
    padding: 12,
    gap: 8,
    backgroundColor: "#fff",
  },
  detailsRings: {
    paddingTop: 6,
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
    borderColor: "#C7D8AF",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F2EEE3",
  },
  detailsScore: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F140E",
    backgroundColor: "#F2EEE3",
    borderWidth: 1,
    borderColor: "#D7D1C2",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  detailsFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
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
    backgroundColor: "#F2EEE3",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    gap: 12,
    maxHeight: "92%",
  },
  checkinTitleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  checkinTitleSpacer: {
    flex: 1,
  },
  checkinTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F140E",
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
    borderColor: "#D7D1C2",
    backgroundColor: "#fff",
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
    backgroundColor: "#0F140E",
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
    borderColor: "#DDE8CB",
    backgroundColor: "#EEF3E6",
    padding: 14,
    gap: 4,
  },
  scoreSheetSummaryValue: {
    color: "#0F140E",
    fontSize: 18,
    fontWeight: "800",
  },
  scoreSheetSummaryBody: {
    color: "#5F695C",
    fontSize: 15,
    lineHeight: 22,
  },
  closeButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#C7D8AF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#fff",
  },
  closeLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F140E",
  },
  clearAllButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D8B7AE",
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "#F4E7E1",
  },
  clearAllLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#8A3220",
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
    color: "#0F140E",
  },
  bodyText: {
    fontSize: 16,
    color: "#0F140E",
  },
  bodySubtle: {
    fontSize: 16,
    color: "#5F695C",
  },
  disclaimerText: {
    fontSize: 16,
    color: "#5F695C",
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
    color: "#0F140E",
    textAlign: "center",
  },
  vitalityCtaBody: {
    fontSize: 16,
    fontWeight: "600",
    color: "#0F140E",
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
    backgroundColor: "#fff",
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
    color: "#0F140E",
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
    color: "#8A3220",
  },
  fieldErrorText: {
    fontSize: 16,
    color: "#8A3220",
  },
});
