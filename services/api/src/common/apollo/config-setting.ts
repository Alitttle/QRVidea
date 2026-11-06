export class ConfigSetting<T> {
  keys: string[] = [''];
  setting: T | undefined = undefined;

  set(setting?: T) {
    this.setting = setting;
  }
  get() {
    return this.setting || 'polyv-default-%s@polyv.net';
  }
}
