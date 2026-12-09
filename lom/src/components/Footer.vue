<template>
  <n-layout-footer class="footer">
    <div class="footer-content">
      <div class="footer-details">
        <address>上海市浦东新区银城中路68号<span>时代金融中心16层</span></address>
        <div class="footer-contacts">
          <a href="mailto:admin@bzlom.cn">联系我们 <span>admin@bzlom.cn</span></a>
          <a href="mailto:yklom@foxmail.com">技术支持 <span>凌云陌 (lingyunmo)</span></a>
        </div>
      </div>
      <p class="footer-copyright">© 2014-{{ year }} lom league. <span class="footer-version">v{{ version }}</span></p>
    </div>
  </n-layout-footer>
</template>

<style scoped>
.footer {
  background-color: var(--color-footer-bg);
  padding: 20px 24px;
  color: var(--color-text-secondary);
  font-size: 14px;
}

.footer-content {
  max-width: 1200px;
  margin: 0 auto;
}
.footer-details,
.footer-contacts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 24px;
}
.footer-details {
  justify-content: space-between;
}
.footer-details address {
  font-style: normal;
  line-height: 1.6;
}
.footer-details address span {
  display: inline-block;
  margin-inline-start: 0.5em;
}
.footer-contacts a {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 0.5em;
  min-height: 44px;
  color: var(--color-text-primary);
  text-underline-offset: 0.2em;
}
.footer-contacts a:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 3px;
}
.footer-contacts a span {
  color: var(--color-text-secondary);
  overflow-wrap: anywhere;
}
.footer-copyright {
  margin: 8px 0 0;
  text-align: center;
}
.footer-version {
  font:
    10px ui-monospace,
    monospace;
  margin-left: 14px;
}
</style>
<script setup>
const year = new Date().getFullYear();
const version = __APP_VERSION__;
</script>
