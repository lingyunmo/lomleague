<template>
  <section ref="scene" class="home-container" aria-labelledby="anniversary-events">
    <div class="ambient-light blue"></div>
    <div class="ambient-light purple"></div>

    <div class="content-wrapper">
      <div class="header-section">
        <h1 id="anniversary-events" class="main-title">活动列表 <span class="highlight" lang="en">Events</span></h1>
      </div>

      <div v-if="activities.length === 0" class="empty-state">
        <Inbox :size="48" class="empty-icon" />
        <p>暂无活动安排，敬请期待...</p>
      </div>

      <div
        v-else
        class="carousel-stage"
        :data-direction="direction"
        @pointerenter="if ($event.pointerType === 'mouse') pointerInside = true;"
        @pointerleave="pointerInside = false"
        @focusin="focusInside = true"
        @focusout="focusInside = $event.currentTarget.contains($event.relatedTarget)"
      >
        <div class="carousel-container">
          <div
            v-for="(activity, index) in activities"
            :key="activity.id"
            class="activity-card"
            :class="{ 'is-active': index === currentIndex }"
            :style="getCardStyle(index)"
            :inert="index !== currentIndex ? '' : undefined"
          >
            <div class="card-left">
              <img :src="getImageUrl(activity.image)" :alt="activity.name" loading="lazy" />
              <div class="card-overlay"></div>

              <div class="status-badge" :class="getStatusClass(activity)">
                {{ getActivityStatusText(activity) }}
              </div>
            </div>

            <div class="card-right">
              <div class="card-header-group">
                <h3 class="card-title">{{ activity.name }}</h3>

                <div class="meta-row">
                  <div class="meta-item">
                    <Calendar :size="14" class="icon" />
                    <span>{{ formatTime(activity.start_time) }}</span>
                  </div>
                  <div class="meta-divider">|</div>
                  <div class="meta-item">
                    <Clock :size="14" class="icon" />
                    <span>{{ formatDuration(activity) }}</span>
                  </div>
                </div>
              </div>

              <div class="rich-content-wrapper custom-scrollbar">
                <div class="rich-text" v-html="sanitizeDescription(activity.description)"></div>
              </div>

              <div class="card-footer">
                <button class="detail-btn">查看详情 <ArrowRight :size="16" /></button>
              </div>
            </div>
          </div>
        </div>

        <div v-if="activities.length > 1" class="indicators" role="group" aria-label="活动切换">
          <button class="carousel-control" type="button" aria-label="上一项活动" @click="step(-1)">
            <ChevronLeft :size="21" aria-hidden="true" />
          </button>
          <button
            v-for="(item, index) in activities"
            :key="item.id"
            type="button"
            class="dot"
            :class="{ active: currentIndex === index }"
            :aria-label="item.name"
            :aria-current="currentIndex === index ? 'true' : undefined"
            @click="setCurrentIndex(index)"
          >
            <span aria-hidden="true"><i v-if="currentIndex === index && canPlay" /></span>
          </button>
          <button class="carousel-control" type="button" aria-label="下一项活动" @click="step(1)">
            <ChevronRight :size="21" aria-hidden="true" />
          </button>
          <button
            v-if="!reduced"
            class="carousel-control"
            type="button"
            :aria-label="autoplay ? '暂停自动切换' : '开启自动切换'"
            @click="autoplay = !autoplay"
          >
            <Pause v-if="autoplay" :size="17" aria-hidden="true" />
            <Play v-else :size="17" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted, watch } from 'vue';
import DOMPurify from 'dompurify';
import api from '../api/api.js';
import { Calendar, Clock, Inbox, ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-vue-next';

const scene = ref(null);
const activities = ref([]);
const currentIndex = ref(0);
const direction = ref('next');
const autoplay = ref(true);
const reduced = ref(false);
const inView = ref(false);
const tabVisible = ref(true);
const pointerInside = ref(false);
const focusInside = ref(false);
const canPlay = computed(
  () =>
    autoplay.value &&
    !reduced.value &&
    inView.value &&
    tabVisible.value &&
    !pointerInside.value &&
    !focusInside.value &&
    activities.value.length > 1,
);
let observer, preference;
let mounted = false;

// --- 数据获取 ---
const sanitizeDescription = (description) => DOMPurify.sanitize(description || '');
const fetchActivities = async () => {
  try {
    const { data } = await api.get('/activities');
    if (mounted) activities.value = Array.isArray(data) ? data : [];
  } catch {
    if (mounted) activities.value = [];
  }
};

// --- 3D 核心逻辑 (宽屏适配版) ---
const getCardStyle = (index) => {
  const total = activities.value.length;
  if (total === 0) return {};

  let diff = index - currentIndex.value;
  if (diff > total / 2) diff -= total;
  if (diff < -total / 2) diff += total;

  // 参数调整：让卡片散得更开，避免宽卡片重叠
  const distance = Math.abs(diff);
  const offset = Math.max(-2, Math.min(diff, 2));
  const rotateY = offset * -27;
  const scale = diff === 0 ? 1 : 0.89 - Math.min(distance - 1, 1) * 0.09;
  const opacity = diff === 0 ? 1 : distance === 1 ? 0.68 : 0.32;
  const zIndex = diff === 0 ? 100 : 50 - Math.abs(diff);
  const depth = diff === 0 ? 'var(--carousel-front-depth)' : `${-120 * Math.abs(offset)}px`;
  const isVisible = distance <= 2;

  return {
    transform: `translate3d(calc(var(--carousel-offset) * ${offset}), ${Math.abs(offset) * 12}px, ${depth}) rotateY(${rotateY}deg) scale(${scale})`,
    opacity: isVisible ? opacity : 0,
    zIndex,
    visibility: isVisible ? 'visible' : 'hidden',
  };
};

// --- 工具函数 ---
const getImageUrl = (path) => '/anniversary-assets/' + (/^[0-9]+\.png$/.test(path) ? path : '4.png');
const formatTime = (ts) =>
  new Date(ts).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const formatDuration = (activity) => {
  const start = new Date(activity.start_time);
  const now = new Date();
  if (now < start) return '即将开始';
  if (now > new Date(activity.end_time)) return '已结束';
  return '进行中';
};
const getActivityStatusText = (act) => {
  const now = new Date();
  if (now < new Date(act.start_time)) return '未开始';
  if (now > new Date(act.end_time)) return '已结束';
  return '进行中';
};
const getStatusClass = (act) => {
  const now = new Date();
  if (now < new Date(act.start_time)) return 'status-upcoming';
  if (now > new Date(act.end_time)) return 'status-ended';
  return 'status-ongoing';
};

// --- 交互 ---
const setCurrentIndex = (index, moving = index < currentIndex.value ? 'previous' : 'next') => {
  if (currentIndex.value === index) return;
  direction.value = moving;
  currentIndex.value = index;
};
function step(delta) {
  const length = activities.value.length;
  if (length < 2) return;
  setCurrentIndex((currentIndex.value + delta + length) % length, delta < 0 ? 'previous' : 'next');
}
watch([canPlay, currentIndex], ([playing], _, cleanup) => {
  if (!playing) return;
  const timer = setTimeout(() => step(1), 6000);
  cleanup(() => clearTimeout(timer));
});
const syncMotion = () => {
  reduced.value = !!preference?.matches;
};
const syncVisibility = () => {
  tabVisible.value = !document.hidden;
};

onMounted(() => {
  mounted = true;
  preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  preference?.addEventListener('change', syncMotion);
  syncMotion();
  syncVisibility();
  document.addEventListener('visibilitychange', syncVisibility);
  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver(
      ([entry]) => {
        if (mounted) inView.value = entry.isIntersecting;
      },
      { threshold: 0.15 },
    );
    observer.observe(scene.value);
  } else {
    inView.value = true;
  }
  void fetchActivities();
});
onUnmounted(() => {
  mounted = false;
  observer?.disconnect();
  preference?.removeEventListener('change', syncMotion);
  document.removeEventListener('visibilitychange', syncVisibility);
});
</script>

<style scoped>
/* 1. 全局容器与背景 */
.home-container {
  position: relative;
  height: auto;
  min-height: auto;
  overflow: hidden;
  padding: 40px 0 100px 0; /* 上下留白，左右贴边 */
}

/* 极光背景 */
.ambient-light {
  position: absolute;
  border-radius: 50%;
  filter: blur(120px);
  opacity: 0.2; /* 稍微调低透明度，不要抢戏 */
  pointer-events: none;
}
.blue {
  width: 800px;
  height: 800px;
  background: #3b82f6;
  top: -200px;
  left: -10%;
}
.purple {
  width: 600px;
  height: 600px;
  background: #ec4899;
  bottom: -100px;
  right: -5%;
}

/* 2. 内容容器 - 彻底去容器化 */
.content-wrapper {
  position: relative;
  z-index: 1;
  max-width: 1400px; /* 宽屏适配 */
  margin: 0 auto;
  padding: 0 20px;
  /* 移除了背景色和阴影，让它隐形 */
}

.header-section {
  text-align: center;
  margin-bottom: 60px;
}

.main-title {
  font-size: 3.5rem; /* 更大的标题 */
  font-weight: 800;
  color: #fff;
  letter-spacing: 2px;
  margin: 0;
  text-shadow: 0 4px 20px rgba(0, 0, 0, 0.5); /* 文字发光 */
}

.highlight {
  background: linear-gradient(45deg, #3b82f6, #ec4899);
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;
  font-style: italic;
  padding-left: 15px;
}

.header-section {
  animation: anniversary-title-in 650ms cubic-bezier(0.2, 0.75, 0.2, 1) both;
}
@keyframes anniversary-title-in {
  from {
    opacity: 0;
    transform: translateY(16px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 3. 舞台与卡片 */
.carousel-stage {
  --carousel-offset: clamp(150px, 18vw, 270px);
  --carousel-front-depth: 275px;
  --carousel-card-width: min(760px, calc(80vw - 32px));
  --card-ease: cubic-bezier(0.22, 0.72, 0.16, 1);
  perspective: 1500px;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.carousel-stage[data-direction='next'] {
  --card-entry-x: 20px;
}
.carousel-stage[data-direction='previous'] {
  --card-entry-x: -20px;
}

.carousel-container {
  width: 100%;
  height: 500px;
  position: relative;
  transform-style: preserve-3d;
  animation: anniversary-deck-in 850ms var(--card-ease) both;
}
@keyframes anniversary-deck-in {
  from {
    transform: translateY(24px) translateZ(-140px) rotateX(5deg);
  }
  to {
    transform: translateY(0) translateZ(0) rotateX(0);
  }
}

/* 核心卡片样式 */
.activity-card {
  position: absolute;
  left: 50%;
  top: 50%;

  /* 宽屏卡片尺寸 */
  width: var(--carousel-card-width);
  height: 420px;
  margin-left: calc(var(--carousel-card-width) / -2);
  margin-top: -210px;

  /* 玻璃拟态深色背景 */
  background: rgba(20, 22, 26, 0.85);
  backdrop-filter: blur(24px);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 24px;
  overflow: hidden;
  transition:
    transform 820ms var(--card-ease),
    opacity 560ms ease,
    border-color 400ms ease,
    visibility 560ms;
  box-shadow: 0 40px 80px rgba(0, 0, 0, 0.6); /* 更强的阴影，增加悬浮感 */

  display: flex;
  flex-direction: row;
}
.activity-card.is-active {
  border-color: color-mix(in srgb, var(--color-brand-primary) 42%, transparent);
}
.is-active .card-header-group,
.is-active .rich-content-wrapper,
.is-active .status-badge {
  animation: anniversary-card-in 560ms var(--card-ease) both;
}
.is-active .card-header-group {
  animation-delay: 125ms;
}
.is-active .rich-content-wrapper {
  animation-delay: 200ms;
}
.is-active .status-badge {
  animation-delay: 100ms;
}
@keyframes anniversary-card-in {
  from {
    opacity: 0;
    transform: translate3d(var(--card-entry-x, 20px), 8px, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}
.activity-card:focus-within .card-header-group,
.activity-card:focus-within .rich-content-wrapper,
.activity-card:focus-within .status-badge {
  animation: none;
}

/* 左侧：图片 */
.card-left {
  width: 45%;
  position: relative;
  overflow: hidden;
  background: #000;
}

.card-left img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition:
    transform 900ms var(--card-ease),
    opacity 600ms ease;
  opacity: 0.9;
}

.is-active .card-left img {
  transform: scale(1.1);
  opacity: 1;
}

.card-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to right, transparent 70%, rgba(20, 22, 26, 0.9)); /* 图片与内容的平滑过渡 */
}

.status-badge {
  position: absolute;
  top: 20px;
  left: 20px;
  padding: 6px 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 700;
  color: white;
  backdrop-filter: blur(8px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
  z-index: 2;
}
.status-ongoing {
  background: #10b981;
}
.status-upcoming {
  background: #8b5cf6;
}
.status-ended {
  background: #6b7280;
}

/* 右侧：内容 */
.card-right {
  width: 55%;
  padding: 30px;
  display: flex;
  flex-direction: column;
}

.card-title {
  font-size: 1.8rem;
  color: #fff;
  margin-bottom: 12px;
  font-weight: 700;
  line-height: 1.2;
}

.meta-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
  padding-bottom: 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #9ca3af;
}

.meta-divider {
  color: #374151;
}

/* 富文本区域 */
.rich-content-wrapper {
  flex: 1;
  overflow-y: auto;
  margin-bottom: 20px;
  padding-right: 10px;
}

.rich-text {
  font-size: 15px;
  line-height: 1.7;
  color: #d1d5db;
}

/* 样式穿透 */
:deep(.rich-text p) {
  margin-bottom: 10px;
}
:deep(.rich-text strong) {
  color: #fff;
  font-weight: 600;
}
:deep(.rich-text ul) {
  padding-left: 20px;
  margin-bottom: 10px;
  color: #9ca3af;
}
:deep(.rich-text li) {
  margin-bottom: 4px;
}
:deep(.rich-text a) {
  color: #3b82f6;
  text-decoration: none;
  border-bottom: 1px dashed #3b82f6;
}

/* 自定义滚动条 */
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.02);
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 2px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.3);
}

/* 底部按钮 */
.card-footer {
  margin-top: auto;
}

.detail-btn {
  width: 100%;
  background: rgba(59, 130, 246, 0.1);
  border: 1px solid rgba(59, 130, 246, 0.2);
  color: #60a5fa;
  padding: 12px;
  border-radius: 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.3s;
  font-weight: 600;
  font-size: 15px;
}

.detail-btn:hover {
  background: #3b82f6;
  color: #fff;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
}

/* 指示器 */
.indicators {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin-top: 10px;
  position: relative;
}
.carousel-control,
.dot {
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: inherit;
  background: transparent;
  border: 1px solid transparent;
  cursor: pointer;
  transition:
    background-color 220ms ease,
    border-color 220ms ease;
}
.carousel-control:hover,
.dot:hover {
  background-color: #ffffff10;
}
.carousel-control:focus-visible,
.dot:focus-visible {
  outline: 2px solid #a5cfff;
  outline-offset: 2px;
}
.dot span {
  width: 9px;
  height: 6px;
  background: #ffffff46;
  border-radius: 4px;
  overflow: hidden;
  transition:
    width 420ms var(--card-ease),
    background-color 220ms ease;
}
.dot.active span {
  width: 31px;
  background: color-mix(in srgb, var(--color-brand-primary) 56%, white 10%);
}
.dot i {
  display: block;
  height: 100%;
  width: 100%;
  background: #fff;
  transform-origin: left;
  animation: anniversary-countdown 6s linear both;
}
@keyframes anniversary-countdown {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .header-section,
  .carousel-container,
  .is-active .card-header-group,
  .is-active .rich-content-wrapper,
  .is-active .status-badge,
  .dot i {
    animation: none;
  }
  .activity-card,
  .card-left img,
  .carousel-control,
  .dot,
  .dot span,
  .detail-btn {
    transition: none;
  }
  .detail-btn:hover {
    transform: none;
  }
}

/* 空状态 */
.empty-state {
  text-align: center;
  color: #6b7280;
  padding: 120px 0;
}
.empty-icon {
  margin-bottom: 16px;
  opacity: 0.5;
}

/* 移动端适配 (竖屏) */
@media (max-width: 900px) {
  .carousel-stage {
    --carousel-offset: clamp(90px, 24vw, 150px);
    --carousel-front-depth: 40px;
    --carousel-card-width: min(320px, calc(100vw - 48px));
  }
  .carousel-container {
    height: 580px;
  }

  .activity-card {
    flex-direction: column;
    height: 540px;
    margin-top: -270px;
  }

  .card-left {
    width: 100%;
    height: 220px;
  }
  .card-right {
    width: 100%;
    height: 320px;
    padding: 20px;
  }
  .main-title {
    font-size: 2.2rem;
  }
}
</style>
