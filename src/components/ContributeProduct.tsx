import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Check, LoaderCircle } from "lucide-react";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ProRewards } from "@/components/ProRewards";
import { ScoreGauge } from "@/components/ScoreGauge";
import { photoToJpeg, rewardsQueryOptions, shrinkDataUrl, submitProduct } from "@/lib/contribute";
import { extractProductFromPhotos } from "@/lib/contribute.functions";
import { previewProduct, type NutrientKey } from "@/lib/contributed-product";
import { GRADE_CHIP } from "@/lib/grade";
import { t, type TKey } from "@/lib/i18n";
import { homeLink } from "@/lib/paths";
import { scoreProduct } from "@/lib/scoring";
import { useLang } from "@/lib/use-lang";
import { cn } from "@/lib/utils";

const primaryButton =
  "inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-rule bg-primary px-5 py-3 font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60";
const outlineButton =
  "inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-rule px-5 py-3 font-bold transition-colors hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";
// 16 px: smaller text makes iPhone Safari zoom into the field.
const field =
  "w-full rounded-md border-2 border-input bg-background px-3 py-2 text-base text-foreground focus-visible:border-rule focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

const NUTRIENTS: { key: NutrientKey; label: TKey; unit: string }[] = [
  { key: "kcal", label: "n_energy", unit: "kcal" },
  { key: "carbs", label: "n_carbs", unit: "g" },
  { key: "sugar", label: "n_sugar", unit: "g" },
  { key: "satFat", label: "n_satfat", unit: "g" },
  { key: "fiber", label: "n_fiber", unit: "g" },
  { key: "protein", label: "n_protein", unit: "g" },
  { key: "salt", label: "n_salt", unit: "g" },
];

type Step = "intro" | "front" | "label" | "reading" | "review" | "sending" | "done";

interface Photos {
  front: string; // for reading the text
  thumb: string; // small copy that is stored with the product
  label: string;
}

const parseNumber = (text: string) => {
  const value = Number(text.trim().replace(",", "."));
  return text.trim() !== "" && Number.isFinite(value) && value >= 0 ? value : undefined;
};

/** The "not found" page for a valid barcode: guides the visitor through adding the product. */
export function ContributeProduct({ ean }: { ean: string }) {
  const lang = useLang();
  const router = useRouter();
  const queryClient = useQueryClient();
  const extract = useServerFn(extractProductFromPhotos);

  const [step, setStep] = useState<Step>("intro");
  const [photos, setPhotos] = useState<Partial<Photos>>({});
  const [photoError, setPhotoError] = useState(false);
  const [manual, setManual] = useState(false);
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [ingredients, setIngredients] = useState("");
  const [nutrients, setNutrients] = useState<Partial<Record<NutrientKey, string>>>({});
  const [missing, setMissing] = useState(false);
  const [sendError, setSendError] = useState(false);
  const [exists, setExists] = useState(false);
  const [seeing, setSeeing] = useState(false);
  const [nutritionPhoto, setNutritionPhoto] = useState<string | null>(null);
  const [addingNutrition, setAddingNutrition] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Set when the camera was opened for the optional third photo, on the review screen.
  const wantNutrition = useRef(false);

  const reading = useMutation({
    mutationFn: (value: { front: string; label: string; nutrition?: string }) =>
      extract({ data: { ean, lang, ...value } }),
    onSuccess: (result, value) => {
      if (value.nutrition) {
        // The third photo only adds nutrition: what the visitor already corrected stays as it is.
        if (result.ok) {
          const found = Object.fromEntries(
            Object.entries(result.product.nutrients)
              .filter(([, number]) => number !== null)
              .map(([key, number]) => [key, String(number)]),
          );
          setNutrients((current) => ({ ...found, ...current }));
        }
        setAddingNutrition(false);
        return;
      }
      if (result.ok) {
        const { product } = result;
        setName(product.name);
        setBrand(product.brand);
        setIngredients(product.ingredients);
        setNutrients(
          Object.fromEntries(
            Object.entries(product.nutrients)
              .filter(([, value]) => value !== null)
              .map(([key, value]) => [key, String(value)]),
          ),
        );
        setManual(!product.name || !product.ingredients);
      } else {
        setManual(true);
      }
      setStep("review");
    },
    onError: (_error, value) => {
      if (value.nutrition) {
        setAddingNutrition(false);
        return;
      }
      setManual(true);
      setStep("review");
    },
  });

  const onPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPhotoError(false);
    try {
      if (wantNutrition.current && photos.front && photos.label) {
        wantNutrition.current = false;
        const nutrition = await photoToJpeg(file, 1400, 0.82);
        setNutritionPhoto(nutrition);
        setAddingNutrition(true);
        reading.mutate({ front: photos.front, label: photos.label, nutrition });
      } else if (step === "front") {
        const front = await photoToJpeg(file, 1024, 0.8);
        const thumb = await shrinkDataUrl(front, 640, 0.75);
        setPhotos({ front, thumb });
        setStep("label");
      } else if (step === "label" && photos.front) {
        const label = await photoToJpeg(file, 1400, 0.82);
        setPhotos({ ...photos, label });
        setStep("reading");
        reading.mutate({ front: photos.front, label });
      }
    } catch {
      setPhotoError(true);
    }
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !ingredients.trim()) {
      setMissing(true);
      return;
    }
    setMissing(false);
    setSendError(false);
    setStep("sending");
    const numbers: Partial<Record<NutrientKey, number>> = {};
    for (const { key } of NUTRIENTS) {
      const value = parseNumber(nutrients[key] ?? "");
      if (value !== undefined) numbers[key] = value;
    }
    const outcome = await submitProduct({
      ean,
      lang,
      name,
      brand,
      ingredients,
      nutrients: numbers,
      image: photos.thumb ?? null,
    });
    if (outcome === "added" || outcome === "exists") {
      setExists(outcome === "exists");
      void queryClient.invalidateQueries({ queryKey: rewardsQueryOptions.queryKey });
      setStep("done");
    } else {
      setSendError(true);
      setStep("review");
    }
  };

  const showScore = async () => {
    setSeeing(true);
    queryClient.removeQueries({ queryKey: ["scan"] });
    await router.invalidate();
    setSeeing(false);
  };

  const cancel = () => {
    setStep("intro");
    setPhotos({});
    setNutritionPhoto(null);
    setPhotoError(false);
  };

  const hiddenInput = (
    <input
      ref={input}
      type="file"
      accept="image/*"
      capture="environment"
      onChange={(event) => void onPhoto(event)}
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
    />
  );

  if (step === "intro") {
    return (
      <div className="label-box p-6 text-center">
        <h1 className="label-title text-3xl">{t(lang, "contrib_title")}</h1>
        <p className="mt-3 text-lg font-semibold">{t(lang, "contrib_ask")}</p>
        <p className="mt-1 font-mono text-sm text-muted-foreground">
          {t(lang, "contrib_code", { v: ean })}
        </p>
        <p className="mt-3 text-muted-foreground">{t(lang, "contrib_note")}</p>
        <p className="mt-2 font-semibold">{t(lang, "reward_hint")}</p>
        <div className="mx-auto mt-6 grid max-w-sm gap-3">
          <button type="button" className={primaryButton} onClick={() => setStep("front")}>
            <Camera className="size-5" />
            {t(lang, "contrib_btn")}
          </button>
          <Link {...homeLink(lang)} className={outlineButton}>
            {t(lang, "scan_another")}
          </Link>
        </div>
      </div>
    );
  }

  if (step === "front" || step === "label") {
    const isFront = step === "front";
    return (
      <div className="label-box p-6">
        {hiddenInput}
        <p className="font-mono text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {t(lang, "contrib_step", { n: isFront ? 1 : 2 })}
        </p>
        <h1 className="label-title mt-2 text-2xl break-words sm:text-3xl">
          {t(lang, isFront ? "contrib_front" : "contrib_label")}
        </h1>
        <p className="mt-3 text-muted-foreground">
          {t(lang, isFront ? "contrib_front_hint" : "contrib_label_hint")}
        </p>
        {!isFront && photos.thumb && (
          <div className="mt-4 flex items-center gap-3">
            <img
              src={photos.thumb}
              alt=""
              className="size-16 rounded-md border-2 border-rule object-cover"
            />
            <Check className="size-5 text-score-great" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setStep("front")}
              className="cursor-pointer rounded-sm py-2 text-sm underline underline-offset-2 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              {t(lang, "contrib_retake")}
            </button>
          </div>
        )}
        {photoError && (
          <p role="alert" className="mt-3 font-semibold text-destructive">
            {t(lang, "contrib_photo_error")}
          </p>
        )}
        <div className="mt-6 grid gap-3">
          <button type="button" className={primaryButton} onClick={() => input.current?.click()}>
            <Camera className="size-5" />
            {t(lang, "contrib_camera")}
          </button>
          <button type="button" className={outlineButton} onClick={cancel}>
            {t(lang, "contrib_cancel")}
          </button>
        </div>
      </div>
    );
  }

  if (step === "reading") {
    return (
      <div className="label-box p-6 text-center" role="status" aria-live="polite">
        <LoaderCircle className="mx-auto size-8 animate-spin" aria-hidden="true" />
        <p className="mt-3 text-lg font-semibold">{t(lang, "contrib_reading")}</p>
      </div>
    );
  }

  if (step === "done") {
    return (
      <div className="label-box p-6 text-center" role="status">
        <h1 className="label-title text-3xl">{t(lang, "contrib_done_title")}</h1>
        <p className="mt-3 text-muted-foreground">
          {t(lang, exists ? "contrib_exists_text" : "contrib_done_text")}
        </p>
        <div className="mx-auto max-w-sm">
          <ProRewards lang={lang} compact />
        </div>
        <div className="mx-auto mt-6 grid max-w-sm gap-3">
          <button
            type="button"
            className={primaryButton}
            onClick={() => void showScore()}
            disabled={seeing}
          >
            {t(lang, "contrib_see")}
          </button>
          <Link {...homeLink(lang)} className={outlineButton}>
            {t(lang, "scan_another")}
          </Link>
        </div>
      </div>
    );
  }

  // review and sending
  const sending = step === "sending";
  const numbers: Partial<Record<NutrientKey, number>> = {};
  for (const { key } of NUTRIENTS) {
    const value = parseNumber(nutrients[key] ?? "");
    if (value !== undefined) numbers[key] = value;
  }
  const preview = scoreProduct(
    previewProduct(ean, { name, brand, ingredients, nutrients: numbers }),
    "clean",
    lang,
  );
  return (
    <form onSubmit={(event) => void send(event)} className="label-box space-y-4 p-6">
      {hiddenInput}
      <section
        aria-live="polite"
        className="flex flex-col items-center border-b-2 border-rule pb-4"
      >
        <h2 className="font-mono text-xs font-semibold uppercase">
          {t(lang, "contrib_score_title")}
        </h2>
        <ScoreGauge
          score={preview.score}
          grade={preview.grade}
          label={t(lang, "contrib_score_title")}
          className="mt-2 w-full max-w-56"
        />
        <p className={cn("mt-2 rounded-sm px-3 py-1 font-extrabold", GRADE_CHIP[preview.grade])}>
          {t(lang, `grade_${preview.grade}`)}
        </p>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          {t(lang, "contrib_score_note")}
        </p>
      </section>
      <div>
        <h1 className="label-title text-3xl">{t(lang, "contrib_review")}</h1>
        <p className="mt-2 text-muted-foreground">
          {t(lang, manual ? "contrib_manual" : "contrib_review_hint")}
        </p>
      </div>
      <div>
        <label htmlFor="contrib-name" className="font-semibold">
          {t(lang, "contrib_name")}
        </label>
        <input
          id="contrib-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={120}
          autoComplete="off"
          className={`${field} mt-1.5`}
        />
      </div>
      <div>
        <label htmlFor="contrib-brand" className="font-semibold">
          {t(lang, "contrib_brand")}
        </label>
        <input
          id="contrib-brand"
          value={brand}
          onChange={(event) => setBrand(event.target.value)}
          maxLength={80}
          autoComplete="off"
          className={`${field} mt-1.5`}
        />
      </div>
      <div>
        <label htmlFor="contrib-ingredients" className="font-semibold">
          {t(lang, "contrib_ingredients")}
        </label>
        <textarea
          id="contrib-ingredients"
          value={ingredients}
          onChange={(event) => setIngredients(event.target.value)}
          maxLength={4000}
          rows={6}
          className={`${field} mt-1.5`}
        />
      </div>
      <fieldset>
        <legend className="font-semibold">{t(lang, "contrib_nutrition")}</legend>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {NUTRIENTS.map(({ key, label, unit }) => (
            <div key={key}>
              <label htmlFor={`contrib-${key}`} className="text-sm text-muted-foreground">
                {t(lang, label)} ({unit})
              </label>
              <input
                id={`contrib-${key}`}
                inputMode="decimal"
                autoComplete="off"
                value={nutrients[key] ?? ""}
                onChange={(event) => setNutrients({ ...nutrients, [key]: event.target.value })}
                className={`${field} mt-1`}
              />
            </div>
          ))}
        </div>
        {!nutritionPhoto && Object.keys(numbers).length === 0 && (
          <div className="mt-3">
            <p className="text-sm text-muted-foreground">{t(lang, "contrib_nutri_hint")}</p>
            <button
              type="button"
              disabled={addingNutrition || sending}
              onClick={() => {
                wantNutrition.current = true;
                input.current?.click();
              }}
              className={`${outlineButton} mt-2`}
            >
              {addingNutrition ? (
                <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
              ) : (
                <Camera className="size-5" aria-hidden="true" />
              )}
              {t(lang, "contrib_nutri_title")}
            </button>
          </div>
        )}
      </fieldset>
      {(missing || sendError) && (
        <p role="alert" className="font-semibold text-destructive">
          {t(lang, missing ? "contrib_required" : "contrib_error")}
        </p>
      )}
      <p className="text-sm text-muted-foreground">{t(lang, "contrib_privacy")}</p>
      <div className="grid gap-3">
        <button type="submit" disabled={sending} className={primaryButton}>
          {sending && <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />}
          {t(lang, sending ? "contrib_sending" : "contrib_send")}
        </button>
        <button type="button" onClick={cancel} disabled={sending} className={outlineButton}>
          {t(lang, "contrib_cancel")}
        </button>
      </div>
    </form>
  );
}
