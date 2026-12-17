import type { AssignmentOutput } from "@/src/core/schemas/output";
import type { EvidenceProvenance } from "@/src/core/pricing-intelligence";
import type { ParsedCommercialOffer } from "@/src/core/signal-commercial";
import { containsBannedWord, scrubBannedWords } from "@/src/core/banned-words";

function formatExpiresHuman(iso: string | null | undefined): string {
  if (!iso) return "the stated end date";
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso;
  const names = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const month = names[Number(m[2]) - 1] ?? m[2];
  return `${month} ${Number(m[3])}, ${m[1]}`;
}

function formatPct(offer: ParsedCommercialOffer): string {
  if (offer.discountPercentExact != null) return `${offer.discountPercentExact}%`;
  if (offer.discountPercentMax != null) return `up to ${offer.discountPercentMax}%`;
  return "a discount";
}

export function assignmentItemFromCommercialOffer(
  signalId: string,
  competitor: string | undefined,
  offer: ParsedCommercialOffer,
  provenance: EvidenceProvenance,
  banned?: string[],
): AssignmentOutput["items"][number] {
  const name = competitor ?? "competitor";
  let action: string;
  let why: string;

  switch (offer.kind) {
    case "annual_billing_discount":
      action = `Note ${name} annual billing incentive (${formatPct(offer)}). Do not claim every tier receives the maximum; confirm eligible plans before external copy.`;
      why = `${provenance.sourceLabel} (${provenance.evidenceMode}) describes a yearly billing discount. Wording preserves "up to"; tier eligibility and end dates are not stated in the capture.`;
      break;
    case "eligibility_discount":
      action = `Document ${name} ${offer.eligibility ?? "eligibility-based"} offer (${formatPct(offer)}). Treat as restricted—not a general list-price reduction.`;
      why = `${provenance.sourceLabel} (${provenance.evidenceMode}) states a student eligibility discount. Verification requirement and upper bound are preserved; expiration is ${offer.expiresOn === null ? "not supplied" : "documented separately"}.`;
      break;
    case "introductory_offer": {
      const plan = offer.planName ?? "Pro";
      const intro =
        offer.introductoryPrice != null ? `$${offer.introductoryPrice}` : "introductory price";
      const renew =
        offer.renewalPrice != null ? `$${offer.renewalPrice}/month` : "standard renewal";
      action = `Document ${name} introductory offer for ${offer.eligibility ?? "new customers"} (${intro} for the first month, then renews at ${renew}). Not a permanent list-price change.`;
      why = `${provenance.sourceLabel} (${provenance.evidenceMode}) describes first-month introductory pricing for ${plan}. Eligibility and renewal pricing are preserved; this is not classified as a permanent price change.`;
      break;
    }
    case "limited_time_promotion": {
      const plan = offer.planName ?? "plan";
      const unit = offer.interval === "annual" ? "year" : "month";
      const promo =
        offer.promotionalPrice != null ? `$${offer.promotionalPrice}/${unit}` : null;
      const reg =
        offer.regularPrice != null ? `$${offer.regularPrice}/${unit}` : "regular price";
      const exp = offer.expiresOn ? ` through ${offer.expiresOn}` : "";
      if (offer.ended) {
        const when = formatExpiresHuman(offer.expiresOn);
        if (offer.promotionalAmountUnknown || (promo == null && offer.regularPrice != null)) {
          const subject =
            plan.toLowerCase() === "plan" ? name : `${name} ${plan}`;
          action = `${subject}'s temporary promotion ended on ${when}. The regular price remains ${reg}. The promotional price could not be verified.`;
          why = `${provenance.sourceLabel} (${provenance.evidenceMode}) records a ended promotion for ${plan} without a captured promotional amount. Regular list pricing remains ${reg}; no permanent price change is inferred.`;
        } else if (promo != null) {
          action = `Note ${name} ${plan}: the ${promo} promotion ended on ${when}; regular list price remains ${reg}. Treat as a past offer in leadership summaries; external copy should reflect that the deal has ended.`;
          why = `${provenance.sourceLabel} (${provenance.evidenceMode}) records an ended time-bound promotion for ${plan} (${promo} vs ${reg}${offer.discountPercentExact != null ? `, ${offer.discountPercentExact}% off` : ""}). Regular list pricing is unchanged; this is not a permanent price change.`;
        } else {
          action = `Note ${name} ${plan}: a temporary promotion ended on ${when}; regular list price remains ${reg}. Treat as a past offer in leadership summaries.`;
          why = `${provenance.sourceLabel} (${provenance.evidenceMode}) records an ended promotion for ${plan}. Regular list pricing is unchanged; this is not a permanent price change.`;
        }
      } else {
        action = `Flag ${name} temporary ${plan} promotion (${promo ?? "promotional pricing"} vs ${reg}${offer.discountPercentExact != null ? `, ${offer.discountPercentExact}% off` : ""}${exp}). Revert messaging after expiry.`;
        why = `${provenance.sourceLabel} (${provenance.evidenceMode}) states a time-bound promotional price for ${plan}. Regular and promotional amounts are taken from the signal; this is not classified as a permanent price change.`;
      }
      break;
    }
    default:
      action = `Review ${name} standing commercial offer before competitive claims.`;
      why = `${provenance.sourceLabel} (${provenance.evidenceMode}) includes commercial offer language under promotion rules.`;
  }

  action = scrubBannedWords(action, banned);
  why = scrubBannedWords(why, banned);
  if (containsBannedWord(`${action} ${why}`, banned)) {
    throw new Error("Banned word in commercial offer copy");
  }

  const confidence =
    offer.kind === "limited_time_promotion" &&
    offer.regularPrice != null &&
    offer.promotionalPrice != null &&
    !offer.promotionalAmountUnknown
      ? 0.82
      : 0.78;

  const promotion: Record<string, unknown> = {
    kind: offer.kind,
    plan: offer.planName,
    regular_price: offer.regularPrice,
    expires_on: offer.expiresOn ?? null,
    state: offer.ended ? "ended" : undefined,
  };
  if (offer.promotionalAmountUnknown) {
    promotion.promotional_amount_verified = false;
  } else {
    if (offer.discountPercentMax != null) promotion.discount_percent_max = offer.discountPercentMax;
    if (offer.discountPercentExact != null) promotion.discount_percent = offer.discountPercentExact;
    if (offer.promotionalPrice != null) promotion.promotional_price = offer.promotionalPrice;
    if (offer.eligibility) promotion.eligibility = offer.eligibility;
  }

  return {
    id: `offer-${signalId}`,
    source_ids: [signalId],
    confidence,
    action,
    why,
    competitor,
    change_type: offer.kind,
    evidence: {
      source: provenance.sourceLabel,
      text_excerpt: offer.supportingText.slice(0, 500),
      promotion,
    },
    evidence_mode: provenance.evidenceMode,
  };
}