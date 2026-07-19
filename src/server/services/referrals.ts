import { prisma } from "@/lib/prisma";
import { creditWallet } from "./wallet";

// Default reward amounts (paisa) — overridable via Settings keys.
const DEFAULT_REFEREE_REWARD = 30000;  // Rs 300 store credit for the new customer
const DEFAULT_REFERRER_REWARD = 50000; // Rs 500 store credit for the inviter

async function getRewardAmounts() {
  const settings = await prisma.setting.findMany({ where: { key: { in: ["referral_referee_reward", "referral_referrer_reward"] } } });
  const map = new Map(settings.map((s) => [s.key, s.value]));
  const referee = Number(map.get("referral_referee_reward")) || DEFAULT_REFEREE_REWARD;
  const referrer = Number(map.get("referral_referrer_reward")) || DEFAULT_REFERRER_REWARD;
  return { referee, referrer };
}

/**
 * Pure eligibility check for applying a referral code (unit-testable, no DB).
 * Returns an error string if ineligible, or null if OK.
 */
export function referralEligibilityError(opts: {
  code: string;
  referrerId: string | null; // resolved from the code (null = unknown code)
  newCustomerId: string;
  alreadyReferred: boolean;
}): string | null {
  if (!opts.code.trim()) return "No referral code.";
  if (!opts.referrerId) return "Invalid referral code.";
  if (opts.referrerId === opts.newCustomerId) return "You can't refer yourself.";
  if (opts.alreadyReferred) return "This account has already used a referral code.";
  return null;
}

/** Generate a short, human-friendly referral code from a name. */
function makeCode(name: string) {
  const base = (name || "OMNI").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4).padEnd(4, "X");
  const rand = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4).padEnd(4, "0");
  return `${base}${rand}`;
}

/** Get (or lazily create) a customer's own referral code. Idempotent. */
export async function ensureReferralCode(customerId: string): Promise<string | null> {
  const customer = await prisma.customer.findUnique({ where: { id: customerId }, select: { referralCode: true, name: true } });
  if (!customer) return null;
  if (customer.referralCode) return customer.referralCode;

  let code = makeCode(customer.name);
  for (let i = 0; i < 6 && (await prisma.customer.findUnique({ where: { referralCode: code } })); i++) code = makeCode(customer.name);
  await prisma.customer.update({ where: { id: customerId }, data: { referralCode: code } });
  return code;
}

/**
 * Link a newly-registered customer to their inviter via a referral code.
 * Creates a PENDING Referral. Guards: self-referral, already-referred, unknown code.
 * Returns { ok, referrerName } or { ok:false, error }.
 */
export async function applyReferralCode(newCustomerId: string, rawCode: string) {
  const code = (rawCode || "").trim().toUpperCase();
  const referrer = code ? await prisma.customer.findUnique({ where: { referralCode: code }, select: { id: true, name: true } }) : null;
  const existing = await prisma.referral.findUnique({ where: { referredId: newCustomerId } });

  const err = referralEligibilityError({ code, referrerId: referrer?.id ?? null, newCustomerId, alreadyReferred: !!existing });
  if (err || !referrer) return { ok: false as const, error: err ?? "Invalid referral code." };

  await prisma.customer.update({ where: { id: newCustomerId }, data: { referredById: referrer.id } });
  await prisma.referral.create({ data: { code, referrerId: referrer.id, referredId: newCustomerId, status: "PENDING" } });

  return { ok: true as const, referrerName: referrer.name };
}

/**
 * Called after a referred customer places their first qualifying order. Rewards
 * both parties with store credit exactly once (idempotent via status guard).
 */
export async function qualifyReferral(referredCustomerId: string, orderId: string) {
  const referral = await prisma.referral.findUnique({ where: { referredId: referredCustomerId }, include: { referrer: { select: { id: true, name: true, email: true } } } });
  if (!referral || referral.status !== "PENDING") return { ok: false as const };

  const { referee, referrer } = await getRewardAmounts();

  // Credit both wallets.
  await creditWallet(referredCustomerId, referee, "REFERRAL", "Referral welcome bonus", { orderId });
  await creditWallet(referral.referrerId, referrer, "REFERRAL", "Referral reward — a friend you invited placed their first order");

  await prisma.referral.update({
    where: { id: referral.id },
    data: { status: "REWARDED", refereeReward: referee, referrerReward: referrer, qualifyingOrderId: orderId, rewardedAt: new Date() },
  });

  await prisma.notification.create({
    data: { type: "ORDER", title: "Referral rewarded", body: `${referral.referrer.name} earned a referral reward.`, link: "/admin/customers" },
  });

  return { ok: true as const, referee, referrer };
}

/** Summary for the customer's referral dashboard. */
export async function getReferralSummary(customerId: string) {
  const code = await ensureReferralCode(customerId);
  const referrals = await prisma.referral.findMany({
    where: { referrerId: customerId },
    include: { referred: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  const totalEarned = referrals.filter((r) => r.status === "REWARDED").reduce((s, r) => s + Number(r.referrerReward), 0);
  const { referee, referrer } = await getRewardAmounts();
  return {
    code,
    referrals: referrals.map((r) => ({ id: r.id, name: r.referred.name, status: r.status, reward: Number(r.referrerReward), createdAt: r.createdAt })),
    totalEarned,
    pending: referrals.filter((r) => r.status === "PENDING").length,
    rewarded: referrals.filter((r) => r.status === "REWARDED").length,
    rewardAmounts: { referee, referrer },
  };
}
