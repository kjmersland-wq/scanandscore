import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { checkFamilyLogin, sendFamilyPassword } from "@/lib/family-auth.functions";
import { setFamilyToken, setProUnlocked, useProUnlocked } from "@/lib/storage";

// The family login exists only in the Norwegian edition, so its texts are Norwegian only.
const TEXT = {
  title: "Logg inn for Pro (bare for meg og Erik)",
  email: "E-post",
  password: "Passord",
  submit: "Logg inn",
  done: "Pro er aktivt på denne enheten",
  wrong: "E-posten eller passordet stemte ikke. Prøv gjerne en gang til.",
  forgot: "Glemt passord?",
  forgotNeedEmail: "Skriv e-posten din over først.",
  forgotSent: "Hvis e-posten er registrert, er passordet sendt dit nå.",
  forgotFailed: "Fikk ikke sendt e-posten akkurat nå. Prøv igjen senere.",
} as const;

function useFamilyLogin() {
  const check = useServerFn(checkFamilyLogin);
  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      check({ data: { ...input, lang: "no" } }),
    onSuccess: (result) => {
      if (result.ok) {
        setProUnlocked();
        if (result.token) setFamilyToken(result.token);
      }
    },
  });
}

function useForgotPassword() {
  const send = useServerFn(sendFamilyPassword);
  return useMutation({
    mutationFn: (email: string) => send({ data: { email, lang: "no" } }),
  });
}

/** Kept as an empty component for backwards compatibility; the old ?unlock= link no longer does anything. */
export function ProUnlockFromUrl() {
  return null;
}

/** Norwegian edition only: a discreet e-mail and password login for the family. */
export function ProUnlockBox() {
  const unlocked = useProUnlocked();
  const unlock = useFamilyLogin();
  const forgot = useForgotPassword();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [needEmail, setNeedEmail] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (email.trim() && password) unlock.mutate({ email, password });
  };

  const forgotSubmit = () => {
    setNeedEmail(!email.trim());
    if (email.trim()) forgot.mutate(email);
  };

  return (
    <details data-testid="pro-unlock" className="text-sm text-muted-foreground">
      <summary className="cursor-pointer rounded-sm py-1 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring">
        {TEXT.title}
      </summary>
      {unlocked ? (
        <p role="status" className="mt-2 font-semibold text-foreground">
          {TEXT.done}
        </p>
      ) : (
        <form onSubmit={submit} className="mt-2 max-w-sm">
          <label htmlFor="family-email" className="font-semibold text-foreground">
            {TEXT.email}
          </label>
          <input
            id="family-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1.5 w-full min-w-0 rounded-md border-2 border-input bg-background px-3 py-2 text-base text-foreground focus-visible:border-rule focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          />
          <label htmlFor="family-password" className="mt-3 block font-semibold text-foreground">
            {TEXT.password}
          </label>
          <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <input
              id="family-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="min-w-0 rounded-md border-2 border-input bg-background px-3 py-2 text-base text-foreground focus-visible:border-rule focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            />
            <button
              type="submit"
              disabled={unlock.isPending}
              className="cursor-pointer rounded-md border-2 border-rule bg-card px-4 font-bold text-foreground transition-colors hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-60"
            >
              {TEXT.submit}
            </button>
          </div>
          {(unlock.isError || unlock.data?.ok === false) && (
            <p role="alert" className="mt-2 font-semibold text-destructive">
              {TEXT.wrong}
            </p>
          )}
          <button
            type="button"
            onClick={forgotSubmit}
            disabled={forgot.isPending}
            className="mt-1 cursor-pointer rounded-sm py-2 underline underline-offset-2 hover:text-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-60"
          >
            {TEXT.forgot}
          </button>
          {needEmail && (
            <p role="alert" className="mt-2 font-semibold text-destructive">
              {TEXT.forgotNeedEmail}
            </p>
          )}
          {forgot.isSuccess && (
            <p role="status" className="mt-2 font-semibold text-foreground">
              {forgot.data.ok ? TEXT.forgotSent : TEXT.forgotFailed}
            </p>
          )}
          {forgot.isError && (
            <p role="alert" className="mt-2 font-semibold text-destructive">
              {TEXT.forgotFailed}
            </p>
          )}
        </form>
      )}
    </details>
  );
}
