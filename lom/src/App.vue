<template>
  <n-config-provider :theme="naiveTheme" :theme-overrides="naiveThemeOverrides" :locale="zhCN" :date-locale="dateZhCN">
    <n-dialog-provider>
      <n-message-provider>
        <div class="app-layout" :class="{ 'anniversary-layout': anniversaryLayout }">
          <a href="#main-content" class="skip-link">跳到主要内容</a>
          <AnniversaryHeader v-if="anniversaryLayout" />
          <Navbar v-else />
          <main id="main-content" ref="mainContent" class="app-main" tabindex="-1" @focusin="cancelPageEntrance">
            <router-view />
          </main>
          <Footer />
        </div>
        <ThemeSwitcher />
      </n-message-provider>
    </n-dialog-provider>
  </n-config-provider>
</template>

<script setup>
/**
 * App.vue — 根组件
 * Naive UI 主题联动 useTheme：暗/亮模式 + 品牌色同步
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { darkTheme, zhCN, dateZhCN } from 'naive-ui';
import Navbar from './components/Navbar.vue';
import Footer from './components/Footer.vue';
import ThemeSwitcher from './components/ThemeSwitcher.vue';
import AnniversaryHeader from './anniversary/components/AnniversaryHeader.vue';
import { useAuthStore } from './stores/authStore.js';
import { useTheme, naiveThemeOverrides } from './composables/useTheme.js';
import { SESSION_EXPIRED_EVENT } from './api/session.js';

const { darkMode } = useTheme();
const naiveTheme = computed(() => (darkMode.value ? darkTheme : null));
const authStore = useAuthStore();
const route = useRoute();
const anniversaryLayout = computed(() => route.meta.layout === 'anniversary');
const router = useRouter();
const mainContent = ref(null);
const animatedPages = new Set(['Forums', 'Forum', 'Articles', 'Article', 'About', 'CoordinateTools', 'MaterialsTools']);
let pageEntrance;

function cancelPageEntrance() {
  pageEntrance?.cancel();
  pageEntrance = undefined;
}

watch(
  [() => route.name, () => route.params?.id],
  ([name], _, onCleanup) => {
    const content = mainContent.value;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (
      !animatedPages.has(name) ||
      !content?.animate ||
      !reducedMotion ||
      reducedMotion.matches ||
      document.hidden ||
      content.contains(document.activeElement)
    )
      return;
    pageEntrance = content.animate(
      [
        { opacity: 0.65, translate: '0 12px' },
        { opacity: 1, translate: '0 0' },
      ],
      { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    reducedMotion.addEventListener('change', cancelPageEntrance);
    onCleanup(() => {
      reducedMotion.removeEventListener('change', cancelPageEntrance);
      cancelPageEntrance();
    });
  },
  { flush: 'post' },
);

function handleSessionExpired() {
  authStore.logout();
  if (route.meta.requiresAuth) router.replace({ name: 'Login', query: { redirect: route.fullPath } });
}
window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
onUnmounted(() => window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired));

onMounted(async () => {
  await authStore.fetchUser();
  authStore.fetchAchievements();
});
</script>

<style>
.skip-link {
  position: fixed;
  top: -80px;
  left: 16px;
  z-index: 10000;
  padding: 12px;
  background: var(--color-bg-dark);
  color: var(--color-text-primary);
}
.skip-link:focus {
  top: 8px;
}
.app-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}
.app-main {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.app-main > * {
  flex: 1;
}
.anniversary-layout {
  --anniversary-surface: #0f1115;
  --anniversary-text: #f7f8fa;
  background: var(--anniversary-surface);
  color: var(--anniversary-text);
}
</style>
