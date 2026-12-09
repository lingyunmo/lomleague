import { mount, flushPromises } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import Activities from './Activities.vue';
import api from '../api/api.js';

vi.mock('../api/api.js', () => ({ default: { get: vi.fn() } }));

let wrapper;
afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('cycles visible cards, pauses offscreen and on focus, and honors reduced motion without disabling manual switching', async () => {
  vi.useFakeTimers();
  const rows = ['跑酷', '建筑', '生存'].map((name, id) => ({
    id,
    name,
    image: '1.png',
    description: '',
    start_time: '2026-01-01',
    end_time: '2026-12-31',
  }));
  api.get.mockResolvedValue({ data: rows });
  let intersect;
  const disconnect = vi.fn();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback) {
        intersect = (isIntersecting) => callback([{ isIntersecting }]);
      }
      observe() {}
      disconnect() {
        disconnect();
      }
    },
  );
  let preferenceChanged;
  const preference = {
    matches: false,
    addEventListener: vi.fn((_, callback) => {
      preferenceChanged = callback;
    }),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => preference),
  );
  const visibility = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  wrapper = mount(Activities, { attachTo: document.body });
  await flushPromises();
  const active = () => wrapper.get('.activity-card.is-active .card-title').text();
  const tick = () => vi.advanceTimersByTimeAsync(6000);
  expect(active()).toBe('跑酷');
  expect(wrapper.findAll('.activity-card[inert]')).toHaveLength(2);
  await tick();
  expect(active()).toBe('跑酷');

  intersect(true);
  await wrapper.vm.$nextTick();
  expect(wrapper.find('.dot.active i').exists()).toBe(true);
  await tick();
  expect(active()).toBe('建筑');
  intersect(false);
  await wrapper.vm.$nextTick();
  await tick();
  expect(active()).toBe('建筑');

  intersect(true);
  const previous = wrapper.get('[aria-label="上一项活动"]');
  previous.element.focus();
  await wrapper.vm.$nextTick();
  await tick();
  expect(active()).toBe('建筑');
  await previous.trigger('click');
  expect(active()).toBe('跑酷');
  expect(wrapper.get('.carousel-stage').attributes('data-direction')).toBe('previous');
  previous.element.blur();

  visibility.mockReturnValue(true);
  document.dispatchEvent(new Event('visibilitychange'));
  await wrapper.vm.$nextTick();
  await tick();
  expect(active()).toBe('跑酷');
  visibility.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));

  preference.matches = true;
  preferenceChanged();
  await wrapper.vm.$nextTick();
  await tick();
  expect(active()).toBe('跑酷');
  expect(wrapper.find('.dot.active i').exists()).toBe(false);
  await wrapper.get('[aria-label="下一项活动"]').trigger('click');
  expect(active()).toBe('建筑');
  wrapper.unmount();
  wrapper = undefined;
  expect(disconnect).toHaveBeenCalledOnce();
  expect(preference.removeEventListener).toHaveBeenCalledWith('change', preferenceChanged);
  expect(vi.getTimerCount()).toBe(0);
});
