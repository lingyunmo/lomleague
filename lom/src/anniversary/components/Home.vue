<template>
  <section ref="page" class="anniversary-page">
    <Announcement />
    <Activities />
    <div class="anniversary-content">
      <div class="anniversary-columns">
        <div data-reveal class="anniversary-reveal">
          <Leaderboard :rankings="rankings" :loading="loading" :error="error" />
        </div>
        <div data-reveal class="anniversary-reveal anniversary-reveal-side">
          <Lottery v-if="profile" :key="auth.user?.id" />
          <LoginGuide v-else-if="!auth.isLoggedIn" />
          <n-card v-else title="周年档案">
            <n-spin :show="profileLoading">
              <n-alert v-if="profileError" type="error">{{ profileError }}</n-alert>
              <form class="claim-form" @submit.prevent="claim">
                <p>输入原周年账号和密码，找回积分和抽奖次数。</p>
                <n-input
                  v-model:value="username"
                  placeholder="原周年用户名"
                  :input-props="{ autocomplete: 'username' }"
                />
                <n-input
                  v-model:value="password"
                  type="password"
                  placeholder="原周年密码"
                  :input-props="{ autocomplete: 'current-password' }"
                />
                <n-button attr-type="submit" type="primary" :loading="claiming" :disabled="!username || !password"
                  >绑定周年档案</n-button
                >
              </form>
            </n-spin>
          </n-card>
        </div>
      </div>
      <div data-reveal class="anniversary-reveal anniversary-reveal-reward">
        <Reward :rankings="rankings" :loading="loading" :error="error" />
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue';
import { useAuthStore } from '@/stores/authStore.js';
import { useHomeMotion } from '../../composables/useHomeMotion.js';
import api from '../api/api.js';
import Announcement from './Announcement.vue';
import Activities from './Activities.vue';
import Leaderboard from './Leaderboard.vue';
import Lottery from './Lottery.vue';
import LoginGuide from './LoginGuide.vue';
import Reward from './Reward.vue';
import '../style.css';

const auth = useAuthStore();
const page = ref(null);
useHomeMotion(page);
const profile = ref(null);
const profileLoading = ref(false);
const profileError = ref('');
const username = ref('');
const password = ref('');
const claiming = ref(false);
const rankings = ref([]);
const loading = ref(true);
const error = ref(null);
let socket;
let fallback;
let active = false;
let liveSequence = 0;

watch(
  () => auth.token,
  async (token, _, cleanup) => {
    profile.value = null;
    profileLoading.value = Boolean(token);
    profileError.value = '';
    if (!token) return;
    let current = true;
    cleanup(() => {
      current = false;
    });
    try {
      const response = await api.get('/user');
      if (current) profile.value = response.data;
    } catch {
      if (current) profileError.value = '周年档案暂时无法读取';
    } finally {
      if (current) profileLoading.value = false;
    }
  },
  { immediate: true },
);

async function claim() {
  if (claiming.value) return;
  const token = auth.token;
  claiming.value = true;
  profileError.value = '';
  try {
    await api.post('/claim', { username: username.value, password: password.value });
    const response = await api.get('/user');
    if (token === auth.token) profile.value = response.data;
  } catch (cause) {
    if (token === auth.token) profileError.value = cause.response?.data?.message || '绑定失败，请稍后重试';
  } finally {
    password.value = '';
    claiming.value = false;
  }
}

async function loadRankings() {
  const startedAt = liveSequence;
  try {
    const response = await api.get('/leaderboard');
    if (active && liveSequence === startedAt) {
      rankings.value = response.data;
      error.value = null;
    }
  } catch {
    if (liveSequence === startedAt) error.value = '排行榜暂时无法读取';
  } finally {
    loading.value = false;
  }
}

function connect() {
  if (!active) return;
  const url = new URL('/api/anniversary/ws', location.href);
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  socket = new WebSocket(url);
  socket.addEventListener('message', (message) => {
    try {
      const rows = JSON.parse(message.data);
      if (Array.isArray(rows)) {
        liveSequence += 1;
        rankings.value = rows;
        loading.value = false;
        error.value = null;
      }
    } catch {
      error.value = '无法读取排行榜';
    }
  });
  socket.addEventListener('error', () => socket.close());
  socket.addEventListener('close', () => {
    if (!active) return;
    void loadRankings();
    fallback = setTimeout(connect, 15000);
  });
}
onMounted(() => {
  active = true;
  void loadRankings();
  connect();
});
onUnmounted(() => {
  active = false;
  clearTimeout(fallback);
  socket?.close();
});
</script>
