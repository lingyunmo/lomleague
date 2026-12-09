<template>
  <section id="explore" class="library home-section">
    <div class="section-heading" data-reveal>
      <div>
        <p class="eyebrow">02 / 作品与项目</p>
        <h2>原创视频、模组与成员主页</h2>
      </div>
      <span class="section-note">浏览作品，查看项目与创作者。</span>
    </div>
    <div class="library-tools" data-reveal>
      <div class="library-tabs" role="group" aria-label="作品分类">
        <button v-for="tab in tabs" :key="tab.key" :aria-pressed="kind === tab.key" @click="kind = tab.key">
          {{ tab.label }}
        </button>
      </div>
      <label class="library-search"
        ><span aria-hidden="true">⌕</span
        ><input v-model="query" type="search" placeholder="搜索作品、模组、成员" aria-label="搜索联盟档案"
      /></label>
    </div>
    <TransitionGroup
      tag="div"
      name="archive-change"
      class="archive-grid"
      aria-live="polite"
      data-reveal
      @before-leave="prepareLeave"
      @before-enter="prepareEnter"
      @leave-cancelled="prepareEnter"
    >
      <a
        v-for="(item, index) in results"
        :key="item.id"
        :href="item.url"
        target="_blank"
        rel="noopener noreferrer"
        class="archive-card"
        :class="`archive-${item.kind}`"
        :style="{ '--archive-step': Math.min(index, 5) }"
      >
        <div class="archive-art" data-depth>
          <span class="archive-glyph" aria-hidden="true">{{ item.glyph }}</span
          ><span class="archive-index">{{ item.label }}</span
          ><span class="archive-arrow" aria-hidden="true">↗</span>
        </div>
        <div class="archive-copy">
          <span class="archive-type">{{ item.category }}</span>
          <h3>{{ item.title }}</h3>
          <p>{{ item.description }}</p>
        </div>
      </a>
    </TransitionGroup>
    <p v-if="!results.length" class="library-empty">
      没有找到“{{ query }}”。试试成员名或作品名。<button
        @click="
          query = '';
          kind = 'all';
        "
      >
        清除筛选
      </button>
    </p>
    <details class="history-details" data-reveal>
      <summary>
        优酷时期作品记录 <span>{{ youkuHighlights.length }} 条记录</span>
      </summary>
      <ul>
        <li v-for="record in youkuHighlights" :key="record">{{ record }}</li>
      </ul>
    </details>
    <details class="history-details" data-reveal>
      <summary>
        模组版本与内容记录 <span>{{ modVersions.length }} 个历史版本</span>
      </summary>
      <div class="version-tags">
        <span v-for="version in modVersions" :key="version">{{ version }}</span>
      </div>
      <ul>
        <li v-for="feature in modFeatures" :key="feature">{{ feature }}</li>
      </ul>
    </details>
    <details class="history-details" data-reveal>
      <summary>
        凯雷的系列作品 <span>{{ kaileiCategories.length }} 个系列</span>
      </summary>
      <div class="series-list">
        <a
          v-for="series in kaileiCategories"
          :key="series.name"
          :href="`https://space.bilibili.com/297984331/search/video?keyword=${encodeURIComponent(series.name)}`"
          target="_blank"
          rel="noopener noreferrer"
          ><strong>{{ series.name }}</strong
          ><span>{{ series.desc }} · {{ series.count }} ↗</span></a
        >
      </div>
    </details>
    <details class="history-details" data-reveal>
      <summary>
        曾为联盟留下大量视频的朋友 <span>{{ formerMembers.length }} 位创作者</span>
      </summary>
      <div class="former-links">
        <a
          v-for="member in formerMembers"
          :key="member.uid"
          :href="`https://space.bilibili.com/${member.uid}`"
          target="_blank"
          rel="noopener noreferrer"
          >{{ member.name }} ↗</a
        >
      </div>
    </details>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue';
import {
  featuredFilms,
  githubRepos,
  modVersions,
  modFeatures,
  kaileiCategories,
  youkuHighlights,
} from '../../data/homepage.js';
import { currentMembers, formerMembers } from '../../data/members.js';
const kind = ref('all');
const query = ref('');
function prepareLeave(element) {
  // Retiring filter results cannot remain keyboard/click targets during the fade.
  element.style.width = `${element.offsetWidth}px`;
  element.style.left = `${element.offsetLeft}px`;
  element.style.top = `${element.offsetTop}px`;
  element.inert = true;
  element.setAttribute('aria-hidden', 'true');
}
function prepareEnter(element) {
  for (const property of ['width', 'left', 'top']) element.style.removeProperty(property);
  element.inert = false;
  element.removeAttribute('aria-hidden');
}
const tabs = [
  { key: 'all', label: '精选档案' },
  { key: 'film', label: '原创影像' },
  { key: 'project', label: '模组与代码' },
  { key: 'member', label: '创作者' },
];
const items = [
  ...featuredFilms.map((film, index) => ({
    id: film.bvid,
    kind: 'film',
    title: `2019-nCoV · ${film.title}`,
    description: `${film.date} / Minecraft 原创微电影`,
    category: '原创影像',
    glyph: '▷',
    label: `EP. ${String(index + 1).padStart(2, '0')}`,
    url: `https://www.bilibili.com/video/${film.bvid}`,
  })),
  ...githubRepos.map((repo) => ({
    id: repo.label,
    kind: 'project',
    title: repo.label,
    description: '开源项目 / 查看代码与发布记录',
    category: '模组与代码',
    glyph: '{ }',
    label: 'OPEN SOURCE',
    url: repo.url,
  })),
  ...currentMembers.map((member) => ({
    id: member.uid,
    kind: 'member',
    title: member.name,
    description: member.sign || '联盟创作者 / Bilibili',
    category: '联盟成员',
    glyph: member.name.slice(0, 1),
    label: 'CREATOR',
    url: `https://space.bilibili.com/${member.uid}`,
  })),
];
const results = computed(() => {
  const search = query.value.trim().toLocaleLowerCase();
  const matching = items.filter(
    (item) =>
      (kind.value === 'all' || item.kind === kind.value) &&
      `${item.title} ${item.description}`.toLocaleLowerCase().includes(search),
  );
  if (kind.value === 'all' && !search)
    return [
      items[3],
      items[0],
      ...items.filter((item) => item.kind === 'project').slice(0, 2),
      ...items.filter((item) => item.kind === 'member').slice(0, 2),
    ];
  return matching;
});
</script>

<style scoped>
.library-tools {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  margin: 30px 0;
}
.library-tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.library-tabs button {
  transition:
    background 200ms,
    color 200ms,
    border-color 200ms;
  padding: 10px 16px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--color-text-muted);
  border-radius: 6px;
  cursor: pointer;
}
.library-tabs button[aria-pressed='true'] {
  color: var(--color-text-primary);
  border-color: var(--portal-line);
  background: var(--portal-surface);
}
.library-search {
  display: flex;
  gap: 8px;
  align-items: center;
  border-bottom: 1px solid var(--portal-line);
  padding: 8px 0;
  width: 250px;
}
.library-search span {
  font-size: 24px;
}
input {
  background: transparent;
  border: 0;
  color: var(--color-text-primary);
  width: 100%;
  font: inherit;
  padding: 5px;
  min-width: 0;
}
.archive-grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 22px;
}
.archive-change-move {
  transition: transform 620ms var(--motion-ease, ease);
}
.archive-change-enter-active {
  transition:
    transform 620ms var(--motion-ease, ease),
    opacity 360ms ease;
  transition-delay: calc(var(--archive-step, 0) * 45ms);
}
.archive-change-enter-from {
  opacity: 0;
  transform: perspective(900px) translateY(30px) rotateX(8deg) scale(0.94);
}
.archive-change-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.96);
}
.archive-change-leave-active {
  position: absolute;
  pointer-events: none;
  transition:
    opacity 210ms ease,
    transform 260ms var(--motion-ease, ease);
}
.archive-change-enter-active:focus-within {
  transition: none;
  opacity: 1;
  transform: none;
}
.archive-card {
  color: inherit;
  text-decoration: none;
  min-width: 0;
}
.archive-art {
  transition:
    transform 400ms var(--motion-ease, ease),
    border-color 300ms;
  aspect-ratio: 1.85;
  background: var(--glass-bg);
  backdrop-filter: var(--glass-blur);
  position: relative;
  padding: 20px;
  overflow: hidden;
  border-radius: var(--glass-radius);
  border: 1px solid var(--glass-border);
  box-shadow: var(--shadow-medium);
  display: flex;
  align-items: center;
  justify-content: center;
}
.archive-art.depth-active {
  transform: perspective(900px) rotateX(calc(var(--depth-y, 0) * -3deg)) rotateY(calc(var(--depth-x, 0) * 3deg));
  transition-duration: 160ms;
  border-color: var(--color-brand-primary);
}
.archive-art::after {
  content: '';
  position: absolute;
  width: 120px;
  height: 120px;
  border: 1px solid var(--color-brand-secondary);
  transform: rotate(-30deg);
  transition: transform 0.4s;
}
.archive-card:hover .archive-art::after,
.archive-card:focus-visible .archive-art::after {
  transform: rotate(-10deg) scale(1.2);
}
.archive-glyph {
  transition: transform 400ms var(--motion-ease, ease);
  color: var(--color-portal-accent);
  font:
    48px ui-monospace,
    monospace;
  z-index: 1;
}
.archive-index {
  position: absolute;
  bottom: 16px;
  left: 18px;
  font:
    10px ui-monospace,
    monospace;
  letter-spacing: 2px;
  color: var(--color-text-secondary);
}
.archive-arrow {
  transition: transform 300ms var(--motion-ease, ease);
  position: absolute;
  top: 12px;
  right: 16px;
  font-size: 24px;
  color: var(--color-portal-accent);
}
.archive-card:hover .archive-glyph,
.archive-card:focus-visible .archive-glyph {
  transform: translateY(-6px) scale(1.08);
}
.archive-card:hover .archive-arrow,
.archive-card:focus-visible .archive-arrow {
  transform: translate(3px, -3px);
}
.archive-project .archive-glyph,
.archive-project .archive-arrow {
  color: var(--color-brand-secondary);
}
.archive-member .archive-glyph,
.archive-member .archive-arrow {
  color: var(--color-portal-accent);
}
.archive-copy {
  padding: 20px 2px;
}
.archive-type {
  color: var(--color-text-muted);
  font-size: 11px;
}
h3 {
  margin: 8px 0;
  font-size: 17px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.archive-copy p {
  color: var(--color-text-muted);
  margin: 0;
  font-size: 12px;
  overflow-wrap: anywhere;
}
.library-empty {
  padding: 40px;
  text-align: center;
}
.library-empty button {
  margin-left: 12px;
  color: var(--color-brand-primary);
  border: 0;
  background: transparent;
  cursor: pointer;
}
.history-details {
  border-top: 1px solid var(--portal-line);
  padding: 22px 0;
}
summary {
  cursor: pointer;
  font-size: 14px;
}
summary span {
  float: right;
  font-size: 11px;
  color: var(--color-text-muted);
}
ul {
  line-height: 2.2;
  font-size: 13px;
  color: var(--color-text-secondary);
}
.version-tags,
.former-links {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 20px 0;
  font-size: 12px;
}
.version-tags span {
  padding: 5px 8px;
  background: var(--portal-surface);
}
.former-links a,
.series-list a {
  color: var(--color-text-secondary);
  text-decoration: none;
}
.series-list {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  padding: 24px 0;
}
.series-list a {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
}
.series-list span {
  color: var(--color-text-muted);
  font-size: 12px;
}
@media (max-width: 760px) {
  .archive-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }
  .library-tools {
    align-items: stretch;
    flex-direction: column;
  }
  .library-search {
    width: 100%;
  }
  .library-tabs button {
    padding: 8px 10px;
  }
  summary span {
    display: block;
    float: none;
    margin-top: 6px;
  }
  .series-list {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 420px) {
  .archive-grid {
    grid-template-columns: 1fr;
  }
}
@media (prefers-reduced-motion: reduce) {
  *,
  *::after {
    transition: none !important;
  }
  .archive-art.depth-active {
    transform: none;
  }
}
</style>
