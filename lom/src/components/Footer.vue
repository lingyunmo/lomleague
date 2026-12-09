<template>
  <n-layout-footer class="footer">
    <div class="footer-content">
      <div class="footer-details">
        <RouterLink to="/" class="footer-brand" aria-label="lom 联盟首页">
          <img src="/logo.jpg" alt="" width="44" height="44" loading="lazy" />
          <span>
            <strong>lom 联盟</strong>
            <span class="footer-brand-name">Legacy Of Minecraft League</span>
          </span>
        </RouterLink>
        <div class="footer-location">
          <h2>联系地址</h2>
          <address>上海市浦东新区银城中路68号<br />时代金融中心16层</address>
        </div>
        <div class="footer-contact">
          <h2>联系我们</h2>
          <a href="mailto:admin@bzlom.cn">admin@bzlom.cn</a>
          <a href="mailto:yklom@foxmail.com"><span class="footer-contact-label">技术支持</span> 凌云陌 (lingyunmo)</a>
        </div>
      </div>
      <div class="footer-meta">
        <span>© 2014-{{ year }} lom league.</span>
        <span class="footer-version">v{{ version }}</span>
      </div>
    </div>
  </n-layout-footer>
</template>

<style scoped>
.footer {
  --footer-accent: var(--color-portal-accent, var(--color-brand-primary));
  --footer-divider: color-mix(in srgb, var(--color-text-primary) 14%, transparent);
  border-top: 1px solid var(--footer-divider);
  background: linear-gradient(var(--glass-bg, transparent), transparent 12rem), var(--color-footer-bg);
  padding: 0 clamp(20px, 5vw, 48px);
  color: var(--color-text-secondary);
  font-size: 14px;
}

.footer-content {
  max-width: 1168px;
  margin: 0 auto;
  position: relative;
}
.footer-content::before {
  content: '';
  position: absolute;
  inset: -1px auto auto 0;
  width: 44px;
  height: 2px;
  background: var(--footer-accent);
}
.footer-details {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 24px clamp(24px, 4vw, 56px);
  padding: clamp(28px, 4vw, 48px) 0 24px;
}
.footer-brand {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-self: start;
  line-height: 1.25;
}
.footer-brand img {
  flex: none;
  border: 1px solid var(--footer-divider);
  border-radius: 10px;
  object-fit: cover;
}
.footer-brand strong {
  font-size: 21px;
  letter-spacing: -0.015em;
}
.footer-brand-name {
  display: block;
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.footer-details h2 {
  margin: 0 0 8px;
  color: var(--color-text-primary);
  font-size: 14px;
  font-weight: 650;
  line-height: 1.5;
}
.footer-location address {
  font-style: normal;
  line-height: 1.8;
}
.footer-contact {
  display: grid;
  justify-items: start;
}
.footer-contact h2 {
  margin-bottom: 0;
}
.footer a {
  color: var(--color-text-primary);
  text-decoration: none;
}
.footer-contact a {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 0.5em;
  min-height: 44px;
  max-width: 100%;
  overflow-wrap: anywhere;
  text-underline-offset: 0.2em;
}
.footer-contact-label {
  color: var(--color-text-secondary);
}
.footer-contact a:hover,
.footer-contact a:focus-visible {
  text-decoration: underline;
  text-decoration-color: var(--footer-accent);
}
.footer a:focus-visible {
  outline: 2px solid var(--footer-accent);
  outline-offset: 3px;
}
.footer-meta {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 20px;
  border-top: 1px solid var(--footer-divider);
  padding: 14px 0 18px;
  font-size: 12px;
}
.footer-version {
  font-variant-numeric: tabular-nums;
}
@media (max-width: 1340px) {
  .footer-meta {
    padding-inline-end: 68px;
  }
}
@media (max-width: 760px) {
  .footer-details {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .footer-brand {
    grid-column: 1 / -1;
  }
}
@media (max-width: 480px) {
  .footer-details {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
    padding-bottom: 16px;
  }
  .footer-meta {
    justify-content: flex-start;
  }
}
</style>
<script setup>
import { RouterLink } from 'vue-router';

const year = new Date().getFullYear();
const version = __APP_VERSION__;
</script>
