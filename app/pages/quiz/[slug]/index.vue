<!-- app/pages/quiz/[slug]/index.vue -->
<script setup lang="ts">
import type { Quiz } from '~/types/quiz';
import type { LeaderboardEntry } from '~~/shared/leaderboard';

const route = useRoute();
const { getQuizByShortId } = useQuizDb();
const { getSession, clearSessionBySlug } = useQuizSession();
const { user, isAuthenticated } = useAuth();

const quiz = ref<Quiz | null>(null);
const isLoading = ref(true);
const loadError = ref<string | null>(null);

const leaderboardEntries = ref<LeaderboardEntry[]>([]);
const leaderboardLoading = ref(false);
const leaderboardError = ref<string | null>(null);

const activeSession = computed(() => {
  if (!quiz.value) return null;
  const session = getSession(quiz.value.id);
  if (!session || session.isFinished) return null;
  return session;
});

const loadLeaderboard = async (quizId: string) => {
  leaderboardLoading.value = true;
  leaderboardError.value = null;
  try {
    const data = await $fetch<{ entries: LeaderboardEntry[] }>(`/api/quizzes/${quizId}/leaderboard`);
    leaderboardEntries.value = data.entries;
  } catch {
    leaderboardError.value = 'Could not load the leaderboard right now.';
  } finally {
    leaderboardLoading.value = false;
  }
};

onMounted(async () => {
  const slugParam = route.params.slug as string;
  const shortId = extractShortId(slugParam);

  try {
    const foundQuiz = await getQuizByShortId(shortId);
    if (foundQuiz) {
      quiz.value = foundQuiz;
      void loadLeaderboard(foundQuiz.id);
    } else {
      // The quiz no longer exists — drop any stale session pointing at this URL.
      clearSessionBySlug(slugParam);
    }
  } catch (err: any) {
    loadError.value =
      err?.message || "Could not load this quiz. Is the local server running?";
  } finally {
    isLoading.value = false;
  }
});
</script>

<template>
  <main class="mx-auto max-w-4xl px-4 py-10 sm:px-6">
    <div v-if="isLoading" class="flex flex-col items-center py-24 text-center">
      <div class="h-10 w-10 animate-spin rounded-full border-2 border-accent/20 border-t-accent" />
      <p class="mt-4 text-sm text-muted-foreground">Loading quiz...</p>
    </div>

    <div v-else-if="!quiz" class="py-16 text-center">
      <div class="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 dark:bg-red-500/10">
        <AppIcon name="lucide:info" class="h-8 w-8 text-red-500 dark:text-red-400" />
      </div>
      <h2 class="font-display text-3xl text-foreground">Quiz Not Found</h2>
      <p class="mt-2 text-muted-foreground">
        {{ loadError || 'This quiz might have been deleted from the local database.' }}
      </p>
      <NuxtLink to="/" class="btn-primary mt-8">Back to Dashboard</NuxtLink>
    </div>

    <div v-else class="space-y-8">
      <header class="flex items-center justify-between gap-4">
        <NuxtLink to="/" class="btn-ghost -ml-2">
          <AppIcon name="lucide:arrow-left" class="h-4 w-4" :stroke-width="2.5" />
          Dashboard
        </NuxtLink>
        <NuxtLink :to="`/quiz/edit/${getQuizShortId(quiz)}`" class="btn-outline !py-2">
          <AppIcon name="lucide:edit-3" class="h-4 w-4" :stroke-width="2.5" />
          Edit quiz
        </NuxtLink>
      </header>

      <!-- Quiz summary & CTA -->
      <section class="card-surface p-6 sm:p-8">
        <div class="space-y-3">
          <h1 class="font-display text-3xl tracking-tight text-foreground sm:text-4xl">
            {{ quiz.title }}
          </h1>
          <p v-if="quiz.description" class="text-muted-foreground">{{ quiz.description }}</p>
          <span class="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <AppIcon name="lucide:inbox" class="h-4 w-4" />
            {{ quiz.questions.length }} {{ quiz.questions.length === 1 ? 'question' : 'questions' }}
          </span>
        </div>

        <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <NuxtLink :to="getQuizPlayUrl(quiz)" class="btn-primary group">
            <AppIcon name="lucide:play" class="h-4 w-4" :stroke-width="2.5" />
            {{ activeSession ? 'Continue Quiz' : 'Play Quiz' }}
            <AppIcon name="lucide:arrow-right"
              class="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" :stroke-width="2.5" />
          </NuxtLink>
          <span v-if="activeSession" class="text-sm text-muted-foreground">
            Question {{ activeSession.currentIndex + 1 }} of {{ activeSession.totalQuestions }}
          </span>
        </div>
      </section>

      <!-- Leaderboard -->
      <section class="card-surface p-6 sm:p-8">
        <QuizLeaderboard
          :entries="leaderboardEntries"
          :loading="leaderboardLoading"
          :error="leaderboardError"
          :current-user-id="user?.id ?? null"
          :is-authenticated="isAuthenticated"
        />
      </section>

      <!-- Per-quiz discussion -->
      <QuizComments :quiz-id="quiz.id" />
    </div>
  </main>
</template>
