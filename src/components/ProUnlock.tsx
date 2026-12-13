import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { NO_UNLOCK } from "@/lib/i18n";
import { setProUnlocked, useProUnlocked } from "@/lib/storage";
import { checkUnlockCode } from "@/lib/unlock.functions";

function useUnlock() {
  const check = useServerFn(checkUnlockCode);
  return useMutation({
    mutationFn: (code: string) => check({ data: { code, lang: "no" } }),
    onSuccess: (result) => {
      if (result.ok) setProUnlocked();
    },
  });
}

/** Norwegian edition only: handles /no…?unlock=<code>, then removes the code from the address. */
export function ProUnlockFromUrl() {
  const unlock = useUnlock();
  const { mutate } = unlock;
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    const url = new URL(window.location.href);
    const code = url.searchParams.get("unlock");
    if (!code) return;
    started.current = true;
    url.searchParams.delete("unlock");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    mutate(code);
  }, [mutate]);

  if (!unlock.data?.ok) return null;
  return (
    <p role="status" className="mb-4 rounded-md border-2 border-rule bg-card px-3 py-2 text-sm font-semibold">
      {NO_UNLOCK.done}
    </p>
  );
}

/** Norwegian edition only: a discreet field for typing the code by hand. */
export function ProUnlockBox() {
  const unlocked = useProUnlocked();
  const unlock = useUnlock();
  const [code, setCode] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (code.trim()) unlock.mutate(code);
  };

  return (
    <details data-testid="pro-unlock" className="text-sm text-muted-foreground">
      <summary className="cursor-pointer rounded-sm py-1 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring">
        {NO_UNLOCK.title}
      </summary>
      {unlocked ? (
        <p role="status" className="mt-2 font-semibold text-foreground">
          {NO_UNLOCK.done}
        </p>
      ) : (
        <form onSubmit={submit} className="mt-2 max-w-sm">
          <label htmlFor="unlock-code" className="font-semibold text-foreground">
            {NO_UNLOCK.label}
          </label>
          <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <input
              id="unlock-code"
              type="password"
              autoComplete="off"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              className="min-w-0 rounded-md border-2 border-input bg-background px-3 py-2 text-foreground focus-visible:border-rule focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            />
            <button
              type="submit"
              disabled={unlock.isPending}
              className="cursor-pointer rounded-md border-2 border-rule bg-card px-4 font-bold text-foreground transition-colors hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-60"
            >
              {NO_UNLOCK.title}
            </button>
          </div>
          {(unlock.isError || unlock.data?.ok === false) && (
            <p role="alert" className="mt-2 font-semibold text-destructive">
              {NO_UNLOCK.wrong}
            </p>
          )}
        </form>
      )}
    </details>
  );
}
