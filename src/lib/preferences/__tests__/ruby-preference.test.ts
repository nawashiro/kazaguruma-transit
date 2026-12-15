import {
  loadRubyPreference,
  saveRubyPreference,
  isLocalStorageAvailable,
  rubyDisplayAttribute,
  rubyPreferenceBootstrapScript,
  RUBY_PREFERENCE_KEY,
  DEFAULT_RUBY_DISPLAY,
} from '../ruby-preference';

describe('Ruby Preference Service', () => {
  beforeEach(() => {
    // 各テストの前にlocalStorageをクリア
    localStorage.clear();
    jest.clearAllMocks();
  });

  describe('isLocalStorageAvailable', () => {
    it('localStorage が使用可能な場合は true を返すこと', () => {
      expect(isLocalStorageAvailable()).toBe(true);
    });

    it('localStorage が使用不可の場合は false を返すこと', () => {
      // localStorageを一時的に無効化してテスト
      const originalLocalStorage = global.localStorage;
      // @ts-expect-error - テスト用にlocalStorageを無効化
      delete global.localStorage;

      expect(isLocalStorageAvailable()).toBe(false);

      // 復元
      global.localStorage = originalLocalStorage;
    });
  });

  describe('loadRubyPreference', () => {
    it('localStorage に設定がない場合はデフォルト値を返すこと', () => {
      expect(loadRubyPreference()).toBe(DEFAULT_RUBY_DISPLAY);
    });

    it('localStorage に "true" が保存されている場合は true を返すこと', () => {
      localStorage.setItem(RUBY_PREFERENCE_KEY, 'true');
      expect(loadRubyPreference()).toBe(true);
    });

    it('localStorage に "false" が保存されている場合は false を返すこと', () => {
      localStorage.setItem(RUBY_PREFERENCE_KEY, 'false');
      expect(loadRubyPreference()).toBe(false);
    });

    it('localStorage に不正な値が保存されている場合はデフォルト値を返すこと', () => {
      localStorage.setItem(RUBY_PREFERENCE_KEY, 'invalid');
      expect(loadRubyPreference()).toBe(DEFAULT_RUBY_DISPLAY);
    });

    it('localStorage が使用不可の場合はデフォルト値を返すこと', () => {
      // localStorageを一時的に無効化してテスト
      const originalLocalStorage = global.localStorage;
      // @ts-expect-error - テスト用にlocalStorageを無効化
      delete global.localStorage;

      expect(loadRubyPreference()).toBe(DEFAULT_RUBY_DISPLAY);

      // 復元
      global.localStorage = originalLocalStorage;
    });
  });

  describe('saveRubyPreference', () => {
    it('true を保存できること', () => {
      const result = saveRubyPreference(true);
      expect(result).toBe(true);
      expect(localStorage.getItem(RUBY_PREFERENCE_KEY)).toBe('true');
    });

    it('false を保存できること', () => {
      const result = saveRubyPreference(false);
      expect(result).toBe(true);
      expect(localStorage.getItem(RUBY_PREFERENCE_KEY)).toBe('false');
    });

    it('localStorage が使用不可の場合は false を返すこと', () => {
      // localStorageを一時的に無効化してテスト
      const originalLocalStorage = global.localStorage;
      // @ts-expect-error - テスト用にlocalStorageを無効化
      delete global.localStorage;

      const result = saveRubyPreference(true);
      expect(result).toBe(false);

      // 復元
      global.localStorage = originalLocalStorage;
    });
  });
});

describe('ルビ表示の属性', () => {
  it('有効をon、無効をoffで表すこと', () => {
    expect(rubyDisplayAttribute(true)).toBe('on');
    expect(rubyDisplayAttribute(false)).toBe('off');
  });

  it('初回描画のスクリプトが保存キーと既定の有効を含むこと', () => {
    const script = rubyPreferenceBootstrapScript();

    expect(script).toContain(JSON.stringify(RUBY_PREFERENCE_KEY));
    expect(script).toContain('"false"');
    expect(script).toContain('"on"');
    expect(script).toContain('dataset.ruby');
  });
});
