import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, reactive, ref } from 'vue';
import { mount, flushPromises } from '@vue/test-utils';
import {
  NConfigProvider,
  NDialogProvider,
  NMessageProvider,
  NEmpty,
  NPagination,
  NDatePicker,
  zhCN,
  dateZhCN,
  darkTheme,
} from 'naive-ui';
const calls = vi.hoisted(() => ({ fetchUser: vi.fn(), fetchAchievements: vi.fn(), logout: vi.fn() }));
vi.mock('./stores/authStore.js', () => ({ useAuthStore: () => calls }));
const activeRoute = reactive({ name: 'Main', meta: {}, params: {}, query: {} });
vi.mock('vue-router', async (original) => ({
  ...(await original()),
  useRoute: () => activeRoute,
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock('./components/Navbar.vue', () => ({ default: { template: '<nav aria-label="主导航" />' } }));
vi.mock('./components/Footer.vue', () => ({ default: { template: '<footer />' } }));
vi.mock('./components/ThemeSwitcher.vue', () => ({ default: { template: '<aside />' } }));
vi.mock('./composables/useTheme.js', async () => ({ useTheme: () => ({ darkMode }), naiveThemeOverrides: overrides }));
const darkMode = ref(false);
const overrides = vi.hoisted(() => ({ common: { primaryColor: '#0088aa' } }));
import App from './App.vue';
let wrapper;
afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  darkMode.value = false;
  activeRoute.name = 'Main';
  activeRoute.meta = {};
  activeRoute.params = {};
  activeRoute.query = {};
  vi.unstubAllGlobals();
});
function fixture() {
  const screen = defineComponent({
    setup: () => () =>
      h('section', [
        h(NEmpty),
        h(NPagination, { itemCount: 100, pageSize: 10, showSizePicker: true, pageSizes: [10, 20] }),
        h(NDatePicker),
      ]),
  });
  wrapper = mount(App, {
    global: {
      components: { NConfigProvider, NDialogProvider, NMessageProvider },
      stubs: { RouterView: screen, RouterLink: { template: '<a><slot /></a>' } },
    },
  });
}
it('animates content navigation without replaying on query changes or retaining motion after focus', async () => {
  const preference = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => preference),
  );
  fixture();
  const content = wrapper.get('main');
  const cancel = vi.fn();
  const animate = vi.fn(() => ({ cancel }));
  content.element.animate = animate;
  activeRoute.name = 'Forums';
  await wrapper.vm.$nextTick();
  expect(animate).toHaveBeenCalledTimes(1);
  activeRoute.query = { page: '2' };
  await wrapper.vm.$nextTick();
  expect(animate).toHaveBeenCalledTimes(1);
  await content.trigger('focusin');
  expect(cancel).toHaveBeenCalledOnce();
  activeRoute.name = 'Forum';
  activeRoute.params = { id: '1' };
  await wrapper.vm.$nextTick();
  expect(animate).toHaveBeenCalledTimes(2);
  preference.matches = true;
  activeRoute.params = { id: '2' };
  await wrapper.vm.$nextTick();
  expect(animate).toHaveBeenCalledTimes(2);
  expect(cancel).toHaveBeenCalledTimes(2);
});
it('replaces the main navbar on anniversary routes and keeps the common footer and appearance controls', async () => {
  fixture();
  expect(wrapper.find('[aria-label="主导航"]').exists()).toBe(true);
  activeRoute.meta = { layout: 'anniversary' };
  activeRoute.name = 'Anniversary';
  await wrapper.vm.$nextTick();
  expect(wrapper.find('[aria-label="主导航"]').exists()).toBe(false);
  expect(wrapper.get('[aria-label="周年庆导航"]').text()).toContain('联盟主站');
  expect(wrapper.get('[aria-label="周年庆导航"]').text()).toContain('登录');
  expect(wrapper.get('.anniversary-brand img').attributes('src')).toBe('/anniversary-assets/logo.svg');
  expect(wrapper.find('footer').exists()).toBe(true);
  expect(wrapper.find('aside').exists()).toBe(true);
  activeRoute.name = 'AnniversaryAdmin';
  await wrapper.vm.$nextTick();
  expect(wrapper.get('[aria-label="周年庆导航"]').text()).toContain('周年庆');
  activeRoute.name = 'Main';
  activeRoute.meta = {};
  await wrapper.vm.$nextTick();
  expect(wrapper.find('[aria-label="主导航"]').exists()).toBe(true);
  expect(wrapper.find('[aria-label="周年庆导航"]').exists()).toBe(false);
});
describe('global Chinese locale with the existing appearance provider', () => {
  it('places dialogs and messages inside the same Chinese locale/theme provider', () => {
    fixture();
    const config = wrapper.getComponent(NConfigProvider);
    expect(config.props('locale')).toBe(zhCN);
    expect(config.props('dateLocale')).toBe(dateZhCN);
    expect(config.findComponent(NDialogProvider).exists()).toBe(true);
    expect(config.findComponent(NMessageProvider).exists()).toBe(true);
  });
  it('renders real default empty/pagination/date controls in Chinese', async () => {
    fixture();
    await flushPromises();
    expect(wrapper.getComponent(NEmpty).text()).toContain('无数据');
    expect(wrapper.getComponent(NPagination).text()).toContain('10 / 页');
    expect(wrapper.getComponent(NDatePicker).get('input').attributes('placeholder')).toBe('选择日期');
    expect(wrapper.text()).not.toContain('No Data');
    expect(wrapper.text()).not.toContain('/ page');
  });
  it('keeps global dark-mode and palette overrides reactive', async () => {
    fixture();
    expect(wrapper.getComponent(NConfigProvider).props('theme')).toBeNull();
    darkMode.value = true;
    await flushPromises();
    expect(wrapper.getComponent(NConfigProvider).props('theme')).toBe(darkTheme);
    expect(wrapper.getComponent(NConfigProvider).props('themeOverrides')).toBe(overrides);
  });
});
