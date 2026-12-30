import { AlertTriangle, Check, Minus, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { IMAGE_ASSETS, PASTA_BUILDER_STEPS, SALAD_BUILDER_STEPS } from '../data/seedCatalog';
import { ALLERGEN_LABELS, formatTnd } from '../data/translations';
import type { AllergenKey, BuilderStep, CartItem, Language, MenuItem } from '../types/hospitality';

interface BowlBuilderModalProps {
  item: MenuItem | null;
  lang: Language;
  onClose: () => void;
  onAdd: (cartItem: CartItem) => void;
}

export function BowlBuilderModal({ item, lang, onClose, onAdd }: BowlBuilderModalProps) {
  const steps: BuilderStep[] = useMemo(() => {
    if (!item) return [];
    return item.builderType === 'pasta' ? PASTA_BUILDER_STEPS : SALAD_BUILDER_STEPS;
  }, [item]);

  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!item) return;
    const defaults: Record<string, string[]> = {};
    for (const step of steps) {
      defaults[step.id] = step.required && step.options[0] ? [step.options[0].id] : [];
    }
    setSelections(defaults);
    setActiveStepIdx(0);
    setQuantity(1);
  }, [item, steps]);

  if (!item) return null;

  const toggleOption = (step: BuilderStep, optionId: string) => {
    setSelections((prev) => {
      const current = prev[step.id] ?? [];
      if (step.maxSelect === 1) {
        return { ...prev, [step.id]: [optionId] };
      }
      if (current.includes(optionId)) {
        return { ...prev, [step.id]: current.filter((id) => id !== optionId) };
      }
      if (current.length >= step.maxSelect) {
        return { ...prev, [step.id]: [...current.slice(1), optionId] };
      }
      return { ...prev, [step.id]: [...current, optionId] };
    });
  };

  let extrasTotal = 0;
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let totalIngredients = 0;
  const allergenSet = new Set<AllergenKey>();
  const summaryParts: string[] = [];

  for (const step of steps) {
    const picked = selections[step.id] ?? [];
    for (const optionId of picked) {
      const opt = step.options.find((o) => o.id === optionId);
      if (opt) {
        extrasTotal += opt.extraTnd;
        calories += opt.nutrition.calories;
        protein += opt.nutrition.protein;
        carbs += opt.nutrition.carbs;
        fat += opt.nutrition.fat;
        totalIngredients += 1;
        for (const a of opt.allergens) allergenSet.add(a);
        summaryParts.push(lang === 'fr' ? opt.labelFr : lang === 'ar' ? opt.labelAr : opt.labelEn);
      }
    }
  }

  const unitPrice = item.priceTnd + extrasTotal;
  const declaredAllergens = Array.from(allergenSet);
  const canConfirm = steps.every((s) => !s.required || (selections[s.id]?.length ?? 0) > 0);
  const currentStep = steps[activeStepIdx] ?? steps[0];
  const imageUrl = IMAGE_ASSETS[item.imageKey] ?? IMAGE_ASSETS.salad_bowl;

  const getStepTitle = (s: BuilderStep) =>
    lang === 'fr' ? s.titleFr : lang === 'ar' ? s.titleAr : s.titleEn;

  const getOptLabel = (o: BuilderStep['options'][number]) =>
    lang === 'fr' ? o.labelFr : lang === 'ar' ? o.labelAr : o.labelEn;

  const handleConfirm = () => {
    if (!canConfirm) return;
    onAdd({
      cartKey: `${item.id}:${Object.values(selections).flat().sort().join('|')}`,
      menuItemId: item.id,
      nameFr: item.nameFr,
      nameEn: item.nameEn,
      unitPriceTnd: unitPrice,
      quantity,
      imageKey: item.imageKey,
      customizationSummary: summaryParts.join(', '),
      optionIds: steps.flatMap((s) => (selections[s.id] ?? []).map((o) => `${s.id}:${o}`)),
      allergens: declaredAllergens,
      calories,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] rounded-2xl overflow-hidden flex flex-col border"
        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
      >
        {/* Top Hero Image Strip */}
        <div className="relative h-32 sm:h-40 shrink-0 bg-black">
          <img
            src={imageUrl}
            alt={lang === 'fr' ? item.nameFr : item.nameEn}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 end-3 p-2 bg-black/60 text-white rounded-full hover:bg-black transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-3 start-5 end-5 text-white flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase">
                {lang === 'fr' ? item.nameFr : item.nameEn}
              </h2>
              <p className="text-xs text-white/80 tabular-nums mt-0.5">
                {steps.length}{' '}
                {lang === 'fr' ? 'étapes' : lang === 'ar' ? 'مراحل' : 'steps'} · {totalIngredients}{' '}
                {lang === 'fr' ? 'ingrédients' : lang === 'ar' ? 'مكونات' : 'ingredients'}
              </p>
            </div>
            <div
              className="text-xs font-semibold tabular-nums"
              style={{ color: 'var(--reward)' }}
            >
              +{Math.floor(unitPrice * quantity)} pts
            </div>
          </div>
        </div>

        {/* Live Nutrition Strip (approx.) */}
        <div
          className="px-5 py-3 border-b grid grid-cols-4 gap-3 text-center shrink-0"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {lang === 'ar' ? 'السعرات' : 'kcal'}
            </div>
            <div className="text-sm font-semibold tabular-nums">{calories}</div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fr' ? 'Protéines' : lang === 'ar' ? 'بروتين' : 'Protein'}
            </div>
            <div className="text-sm font-semibold tabular-nums">{protein} g</div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fr' ? 'Glucides' : lang === 'ar' ? 'كربوهيدرات' : 'Carbs'}
            </div>
            <div className="text-sm font-semibold tabular-nums">{carbs} g</div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fr' ? 'Lipides' : lang === 'ar' ? 'دهون' : 'Fat'}
            </div>
            <div className="text-sm font-semibold tabular-nums">{fat} g</div>
          </div>
        </div>

        {/* Horizontal Step Selector */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto px-4 py-2.5 border-b shrink-0"
          style={{ borderColor: 'var(--border)' }}
        >
          {steps.map((step, idx) => {
            const count = selections[step.id]?.length ?? 0;
            const active = idx === activeStepIdx;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveStepIdx(idx)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                  color: active ? 'var(--accent-ink)' : 'var(--text)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                }}
              >
                {idx + 1}. {getStepTitle(step)}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>

        {/* Active Step Options */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-base font-semibold">
              {activeStepIdx + 1}. {getStepTitle(currentStep)}
            </h3>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {currentStep.required
                ? lang === 'fr'
                  ? 'Obligatoire'
                  : lang === 'ar'
                    ? 'إجباري'
                    : 'Required'
                : `${selections[currentStep.id]?.length ?? 0}/${currentStep.maxSelect}`}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {currentStep.options.map((opt) => {
              const selected = (selections[currentStep.id] ?? []).includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleOption(currentStep, opt.id)}
                  className="p-4 rounded-xl border text-start flex items-start justify-between gap-3 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: selected
                      ? 'color-mix(in srgb, var(--accent) 12%, var(--surface))'
                      : 'var(--surface)',
                    borderColor: selected ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-semibold">{getOptLabel(opt)}</div>
                    <div
                      className="text-xs tabular-nums"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {opt.nutrition.calories} kcal · {opt.nutrition.protein}g P
                      {opt.extraTnd > 0 ? ` · +${formatTnd(opt.extraTnd)}` : ''}
                    </div>
                    {opt.allergens.length > 0 && (
                      <div className="text-[11px] flex items-center gap-1" style={{ color: 'var(--accent)' }}>
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>{opt.allergens.map((a) => ALLERGEN_LABELS[lang][a]).join(', ')}</span>
                      </div>
                    )}
                  </div>
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 border mt-0.5"
                    style={{
                      backgroundColor: selected ? 'var(--accent)' : 'transparent',
                      borderColor: selected ? 'var(--accent)' : 'var(--border)',
                      color: 'var(--accent-ink)',
                    }}
                  >
                    {selected && <Check className="w-3 h-3" />}
                  </span>
                </button>
              );
            })}
          </div>

          {declaredAllergens.length > 0 && (
            <div
              className="text-xs pt-3 border-t flex items-center gap-2"
              style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>
                {lang === 'fr' ? 'Allergènes estimés : ' : lang === 'ar' ? 'مسببات الحساسية: ' : 'Declared allergens: '}
                {declaredAllergens.map((a) => ALLERGEN_LABELS[lang][a]).join(', ')}
              </span>
            </div>
          )}

          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {lang === 'fr'
              ? 'Valeurs nutritionnelles approximatives données à titre indicatif.'
              : lang === 'ar'
                ? 'القيم الغذائية تقريبية للإرشاد فقط.'
                : 'Nutritional values are approximate estimates for reference.'}
          </p>
        </div>

        {/* Bottom Action Bar */}
        <div
          className="border-t px-5 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center border rounded-lg" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-2 cursor-pointer"
                aria-label="Decrease"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-7 text-center text-sm font-medium tabular-nums">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                className="p-2 cursor-pointer"
                aria-label="Increase"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {activeStepIdx < steps.length - 1 && (
              <button
                type="button"
                onClick={() => setActiveStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                className="px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                {lang === 'fr' ? 'Suivant →' : lang === 'ar' ? 'التالي' : 'Next →'}
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className="themed-btn-accent flex-1 min-w-[200px] max-w-xs py-2.5 px-5 text-sm font-semibold rounded-lg disabled:opacity-40 transition-colors flex items-center justify-between cursor-pointer"
          >
            <span>{lang === 'fr' ? 'Ajouter' : lang === 'ar' ? 'أضف للسلة' : 'Add to bag'}</span>
            <span className="tabular-nums">{formatTnd(unitPrice * quantity)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
