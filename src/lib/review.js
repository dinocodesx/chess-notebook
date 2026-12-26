const DAY_MS = 864e5;

/**
 * Computes the next spaced-repetition review state for a game after a practice
 * run finishes (SM-2 inspired, lightweight and deterministic).
 */
export function recordReviewResult(game, misses, settings = {}, now = Date.now()) {
  const startInterval = Math.max(1, Number(settings.reviewInterval) || 1);
  const maxMistakes = Math.max(0, Number(settings.reviewMaxMistakes) || 0);
  const prev = game?.review || {};

  const passed = misses <= maxMistakes;
  const prevEase = typeof prev.ease === "number" ? prev.ease : 2.5;
  const prevReps = typeof prev.reps === "number" ? prev.reps : 0;
  const prevInterval = typeof prev.interval === "number" ? prev.interval : 0;
  const prevStreak = typeof prev.streak === "number" ? prev.streak : 0;
  const prevAttempts = typeof prev.totalAttempts === "number" ? prev.totalAttempts : 0;

  let reps;
  let interval;
  let ease = prevEase;
  let streak;

  if (passed) {
    reps = prevReps + 1;
    streak = prevStreak + 1;
    if (reps === 1) {
      interval = startInterval;
    } else if (reps === 2) {
      interval = Math.max(startInterval + 1, Math.round(startInterval * 2.5));
    } else {
      interval = Math.max(prevInterval + 1, Math.round(prevInterval * ease));
    }
    ease = Math.min(3.2, Math.max(1.3, +(ease + (misses === 0 ? 0.1 : -0.05)).toFixed(2)));
  } else {
    reps = 0;
    streak = 0;
    interval = 1;
    ease = Math.max(1.3, +(ease - 0.2).toFixed(2));
  }

  const bestMisses =
    typeof prev.bestMisses === "number" ? Math.min(prev.bestMisses, misses) : misses;

  return {
    reps,
    interval,
    ease,
    streak,
    dueAt: now + interval * DAY_MS,
    lastAt: now,
    lastMisses: misses,
    bestMisses,
    totalAttempts: prevAttempts + 1,
  };
}

export function isDueForReview(game, now = Date.now()) {
  if (!game || !game.moves) return false;
  if (!game.review || typeof game.review.dueAt !== "number") return true;
  return game.review.dueAt <= now;
}

export function getDueGames(items, now = Date.now()) {
  return items.filter((g) => isDueForReview(g, now));
}

export function sortForReview(games, order = "due", now = Date.now()) {
  const list = games.slice();
  if (order === "random") {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  if (order === "weak") {
    return list.sort((a, b) => {
      const ma = typeof a.review?.lastMisses === "number" ? a.review.lastMisses : 99;
      const mb = typeof b.review?.lastMisses === "number" ? b.review.lastMisses : 99;
      if (mb !== ma) return mb - ma;
      const ea = typeof a.review?.ease === "number" ? a.review.ease : 2.5;
      const eb = typeof b.review?.ease === "number" ? b.review.ease : 2.5;
      return ea - eb;
    });
  }
  // Default: "due" — overdue items first, then unpractised, then soonest due
  return list.sort((a, b) => {
    const da = typeof a.review?.dueAt === "number" ? a.review.dueAt : now - 1;
    const db = typeof b.review?.dueAt === "number" ? b.review.dueAt : now - 1;
    return da - db;
  });
}

export function formatDueLabel(game, now = Date.now()) {
  if (!game?.review?.dueAt) return "New";
  const diffMs = game.review.dueAt - now;
  if (diffMs <= 0) return "Due";
  const days = Math.ceil(diffMs / DAY_MS);
  if (days === 1) return "In 1 day";
  return `In ${days} days`;
}
