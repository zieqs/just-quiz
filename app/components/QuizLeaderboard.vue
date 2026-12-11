<!-- app/components/QuizLeaderboard.vue -->
<script setup lang="ts">
import { formatDuration, type LeaderboardEntry } from '~~/shared/leaderboard';

defineProps<{
  entries: LeaderboardEntry[];
  loading?: boolean;
  error?: string | null;
  currentUserId?: string | null;
  isAuthenticated?: boolean;
  statusMessage?: string | null;
}>();
</script>

<template>
  <section class="mt-8 border-t border-border pt-8 text-left">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="flex items-center gap-2 font-display text-xl text-foreground">
        <AppIcon name="lucide:trophy" class="h-5 w-5 text-amber-500" :stroke-width="2.2" />
        Quiz Leaderboard
      </h3>
      <span class="text-xs text-muted-foreground">Top 10 best scores</span>
    </div>

    <!-- Status banner for logged-in submission -->
    <p
      v-if="statusMessage"
      class="mt-3 rounded-xl border border-accent/20 bg-accent/5 px-3.5 py-2 text-xs font-medium text-accent"
    >
      {{ statusMessage }}
    </p>

    <!-- Guest notice -->
    <div
      v-else-if="!isAuthenticated"
      class="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground"
    >
      <span>Log in to save your score to this leaderboard.</span>
      <NuxtLink to="/login" class="font-semibold text-accent hover:underline">
        Log in &rarr;
      </NuxtLink>
    </div>

    <!-- Loading state -->
    <div v-if="loading" class="mt-4 flex items-center justify-center py-6 text-sm text-muted-foreground">
      <div class="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-accent/20 border-t-accent" />
      Loading leaderboard...
    </div>

    <!-- Error state -->
    <p v-else-if="error" class="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
      {{ error }}
    </p>

    <!-- Empty state -->
    <p v-else-if="entries.length === 0" class="mt-4 rounded-xl border border-dashed border-border py-6 text-center text-sm text-muted-foreground">
      No scores recorded yet. Be the first to enter the leaderboard!
    </p>

    <!-- Leaderboard table -->
    <div v-else class="mt-4 overflow-hidden rounded-xl border border-border">
      <table class="w-full text-sm">
        <thead class="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            <th class="px-3.5 py-2.5 text-left font-semibold">Rank</th>
            <th class="px-3.5 py-2.5 text-left font-semibold">Player</th>
            <th class="px-3.5 py-2.5 text-right font-semibold">Score</th>
            <th class="px-3.5 py-2.5 text-right font-semibold">Time</th>
            <th class="px-3.5 py-2.5 text-right font-semibold">%</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          <tr
            v-for="entry in entries"
            :key="entry.userId"
            :class="entry.userId === currentUserId
              ? 'bg-accent/10 font-semibold text-foreground'
              : 'bg-card text-foreground'"
          >
            <td class="px-3.5 py-2.5 tabular-nums">
              <span v-if="entry.rank === 1">🥇</span>
              <span v-else-if="entry.rank === 2">🥈</span>
              <span v-else-if="entry.rank === 3">🥉</span>
              <span v-else class="text-muted-foreground">#{{ entry.rank }}</span>
            </td>
            <td class="px-3.5 py-2.5">
              {{ entry.username }}
              <span
                v-if="entry.userId === currentUserId"
                class="ml-1.5 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-accent"
              >
                You
              </span>
            </td>
            <td class="px-3.5 py-2.5 text-right tabular-nums">
              {{ entry.score }} / {{ entry.totalQuestions }}
            </td>
            <td class="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">
              {{ formatDuration(entry.durationMs) }}
            </td>
            <td class="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">
              {{ entry.percentage }}%
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
