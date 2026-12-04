import { useCallback } from "react";
import { createPersistentStore } from "./persistent-store";

export type OnboardingState = {
  status: "active" | "skipped" | "complete";
  steps: {
    cli_installed: boolean;
    cli_authed: boolean;
    first_doc_seen: boolean;
  };
};

export type StepKey = keyof OnboardingState["steps"];

const initial: OnboardingState = {
  status: "active",
  steps: {
    cli_installed: false,
    cli_authed: false,
    first_doc_seen: false,
  },
};

const store = createPersistentStore<OnboardingState>(
  "slashdocs.onboarding",
  initial,
  (parsed) => {
    const p = parsed as Partial<OnboardingState>;
    return {
      status: p.status || "active",
      steps: { ...initial.steps, ...(p.steps || {}) },
    };
  },
);

export const requiredSteps: StepKey[] = ["cli_installed", "cli_authed"];

// Auto-completes setup once the required steps are done.
function settle(next: OnboardingState): OnboardingState {
  const done = requiredSteps.every((k) => next.steps[k]);
  return next.status === "active" && done ? { ...next, status: "complete" } : next;
}

export function useOnboarding() {
  const state = store.useStore();
  const setStep = useCallback((key: StepKey, value: boolean) => {
    const cur = store.read();
    store.write(settle({ ...cur, steps: { ...cur.steps, [key]: value } }));
  }, []);
  const skip = useCallback(
    () => store.write({ ...store.read(), status: "skipped" }),
    [],
  );
  const reset = useCallback(() => store.write(initial), []);
  return { state, setStep, skip, reset };
}

export function onboardingProgress(s: OnboardingState) {
  const done = requiredSteps.filter((k) => s.steps[k]).length;
  return { done, total: requiredSteps.length };
}

// Setup asks for attention until the reader skips it, completes it, or has
// documents, which tells that their agent publishes already.
export function onboardingActive(s: OnboardingState) {
  return s.status === "active" && !s.steps.first_doc_seen;
}

// Marks the first-document step from the start page once documents exist.
export function autoMarkFirstDoc() {
  const cur = store.read();
  if (cur.steps.first_doc_seen) return;
  store.write({ ...cur, steps: { ...cur.steps, first_doc_seen: true } });
}
