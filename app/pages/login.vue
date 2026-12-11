<!-- app/pages/login.vue -->
<script setup lang="ts">
import { extractApiErrors } from '~/utils/apiErrors';

const route = useRoute();
const { login, isAuthenticated } = useAuth();

const email = ref('');
const password = ref('');
const showPassword = ref(false);
const errors = ref<string[]>([]);
const submitting = ref(false);

// Only allow same-app redirects; never an absolute or protocol-relative URL.
const redirectTarget = computed(() => {
  const target = route.query.redirect;
  if (typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')) {
    return target;
  }
  return '/';
});

onMounted(() => {
  if (isAuthenticated.value) navigateTo(redirectTarget.value);
});

const handleSubmit = async () => {
  errors.value = [];
  submitting.value = true;
  try {
    await login(email.value, password.value);
    await navigateTo(redirectTarget.value);
  } catch (error) {
    errors.value = extractApiErrors(error, 'Something went wrong. Please try again.');
  } finally {
    submitting.value = false;
  }
};
</script>

<template>
  <section class="relative overflow-hidden">
    <div class="pointer-events-none absolute inset-0 glow-accent" />

    <div class="relative mx-auto flex max-w-6xl justify-center px-4 py-16 sm:px-6 sm:py-24">
      <div class="w-full max-w-md space-y-6 rounded-2xl border border-border bg-card p-6 shadow-xl sm:p-8">
        <div class="space-y-2 text-center">
          <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-accent shadow-accent">
            <AppIcon name="lucide:log-in" class="h-6 w-6 text-white" :stroke-width="2.5" />
          </span>
          <h1 class="font-display text-2xl tracking-tight text-foreground">Welcome back</h1>
          <p class="text-sm text-muted-foreground">
            Log in to keep your scores and comments tied to your account.
          </p>
        </div>

        <form class="space-y-4" @submit.prevent="handleSubmit">
          <div class="space-y-1.5">
            <label for="email" class="block text-sm font-medium text-foreground">Email</label>
            <input id="email" v-model="email" type="email" autocomplete="email" required
              placeholder="you@example.com"
              class="w-full rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-accent focus:bg-card focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-background" />
          </div>

          <div class="space-y-1.5">
            <label for="password" class="block text-sm font-medium text-foreground">Password</label>
            <div class="relative">
              <input id="password" v-model="password" :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password" required placeholder="Your password"
                class="w-full rounded-xl border border-border bg-muted/30 px-4 py-3 pr-12 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-accent focus:bg-card focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-background" />
              <button type="button"
                class="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                :aria-label="showPassword ? 'Hide password' : 'Show password'"
                :title="showPassword ? 'Hide password' : 'Show password'" @click="showPassword = !showPassword">
                <AppIcon :name="showPassword ? 'lucide:eye-off' : 'lucide:eye'" class="h-4 w-4" />
              </button>
            </div>
          </div>

          <div v-if="errors.length > 0"
            class="space-y-1 rounded-xl border border-red-600/30 bg-red-600/5 p-3 text-sm text-red-600 dark:text-red-400">
            <p class="flex items-center gap-2 font-medium">
              <AppIcon name="lucide:info" class="h-4 w-4 shrink-0" />
              Could not log in
            </p>
            <ul class="ml-6 list-disc space-y-1">
              <li v-for="error in errors" :key="error">{{ error }}</li>
            </ul>
          </div>

          <button type="submit" class="btn-primary w-full" :disabled="submitting">
            <AppIcon v-if="submitting" name="lucide:loader-circle" class="h-4 w-4 animate-spin" />
            <AppIcon v-else name="lucide:log-in" class="h-4 w-4" />
            {{ submitting ? 'Logging in…' : 'Log in' }}
          </button>
        </form>

        <div class="space-y-3 border-t border-border pt-4 text-center text-sm text-muted-foreground">
          <p>
            New to JustQuiz?
            <NuxtLink to="/register" class="font-medium text-accent hover:underline">Create an account</NuxtLink>
          </p>
          <NuxtLink to="/" class="inline-flex items-center gap-1.5 font-medium text-accent hover:underline">
            <AppIcon name="lucide:arrow-left" class="h-3.5 w-3.5" />
            Continue as guest
          </NuxtLink>
        </div>
      </div>
    </div>
  </section>
</template>
