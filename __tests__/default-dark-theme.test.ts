import { useSettingsStore } from '../src/stores/settingsStore';

const merge = (persisted: unknown) =>
  useSettingsStore.persist.getOptions().merge!(persisted, useSettingsStore.getInitialState()) as unknown as {
    appearance: string;
  };

describe('1.2.6 — dark theme by default', () => {
  it('first launch: Sombre', () => {
    expect(useSettingsStore.getInitialState().appearance).toBe('dark');
  });

  it('nothing saved yet: Sombre', () => {
    expect(merge(undefined).appearance).toBe('dark');
    expect(merge({}).appearance).toBe('dark');
  });

  it('settings saved without an appearance (before 1.2.0): Sombre', () => {
    expect(merge({ theme: 'dark', hapticsEnabled: false }).appearance).toBe('dark');
  });

  it.each(['system', 'light', 'dark'])('a saved choice (%s) is kept', (choice) => {
    expect(merge({ appearance: choice }).appearance).toBe(choice);
  });
});
