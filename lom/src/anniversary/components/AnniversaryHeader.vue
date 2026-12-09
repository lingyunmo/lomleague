<template>
  <header class="anniversary-nav">
    <div class="anniversary-nav-inner">
      <RouterLink :to="{ name: 'Anniversary' }" class="anniversary-brand">
        <img src="/anniversary-assets/logo.svg" width="36" height="36" alt="" />
        <span>lom <strong>11th</strong></span>
        <span class="anniversary-brand-caption">十一周年庆典</span>
      </RouterLink>
      <nav aria-label="周年庆导航">
        <RouterLink v-if="route.name === 'AnniversaryAdmin'" :to="{ name: 'Anniversary' }">周年庆</RouterLink>
        <RouterLink v-else-if="auth.isAdmin" :to="{ name: 'AnniversaryAdmin' }">活动管理</RouterLink>
        <RouterLink :to="{ name: 'Main' }">联盟主站</RouterLink>
        <RouterLink v-if="auth.isLoggedIn" :to="{ name: 'Profile' }">个人中心</RouterLink>
        <RouterLink v-else :to="{ name: 'Login', query: { redirect: '/anniversary' } }">登录</RouterLink>
      </nav>
    </div>
  </header>
</template>

<script setup>
import { RouterLink, useRoute } from 'vue-router';
import { useAuthStore } from '../../stores/authStore.js';

const route = useRoute();
const auth = useAuthStore();
</script>

<style scoped>
.anniversary-nav {
  position: sticky;
  top: 0;
  z-index: 999;
  background: var(--anniversary-surface);
  color: var(--anniversary-text);
  border-bottom: 2px solid transparent;
  border-image: linear-gradient(90deg, #3b82f6, #8b5cf6, #ec4899) 1;
}
.anniversary-nav-inner {
  width: min(100%, 1400px);
  min-height: 68px;
  margin-inline: auto;
  padding: 4px clamp(16px, 3vw, 24px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0 20px;
}
.anniversary-nav a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
  text-decoration: none;
}
.anniversary-brand {
  gap: 8px;
  font-size: 24px;
  font-weight: 800;
}
.anniversary-brand img {
  flex: none;
}
.anniversary-brand strong {
  color: #c4b5fd;
  font-size: 15px;
  font-style: italic;
}
.anniversary-brand-caption {
  border-inline-start: 1px solid #ffffff26;
  padding-inline-start: 12px;
  margin-inline-start: 4px;
  color: #b4bdcc;
  font-size: 14px;
  font-weight: 500;
}
.anniversary-nav nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0 18px;
  font-size: 14px;
}
.anniversary-nav nav a:hover,
.anniversary-nav nav a:focus-visible {
  color: #c4b5fd;
}
.anniversary-nav a:focus-visible {
  outline: 2px solid #c4b5fd;
  outline-offset: 2px;
}
@media (max-width: 520px) {
  .anniversary-nav-inner {
    padding-block: 6px;
  }
  .anniversary-nav nav {
    flex-basis: 100%;
    gap: 0 20px;
  }
}
</style>
