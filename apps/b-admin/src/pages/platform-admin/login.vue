<template>
  <main class="platform-login">
    <section class="platform-login__brand">
      <a class="platform-login__back" :href="BRAND_SITE_URL">
        <span aria-hidden="true">←</span>
        返回官网
      </a>
      <div class="platform-login__brand-copy">
        <span class="platform-login__eyebrow">QRVidea · PLATFORM CONTROL</span>
        <h1>平台内容治理中心</h1>
        <p>
          面向平台运营人员，统一查看跨账号内容、处理审核和查看审核记录。
          商家账号无法进入此入口。
        </p>
        <div class="platform-login__signals">
          <span>跨账号审核队列</span>
          <span>审核操作留痕</span>
          <span>内容风险控制</span>
        </div>
      </div>
      <div class="platform-login__visual" aria-hidden="true">
        <span class="platform-login__visual-orbit"></span>
        <span class="platform-login__visual-core">SUPER</span>
      </div>
    </section>

    <section class="platform-login__panel">
      <div class="platform-login__card">
        <span class="platform-login__badge">平台超管</span>
        <h2>登录管理后台</h2>
        <p>使用平台运营账号登录，商家账号不在此处授权。</p>

        <form @submit.prevent="submit">
          <label>
            <span>管理员账号</span>
            <input
              v-model.trim="form.username"
              type="text"
              autocomplete="username"
              placeholder="请输入超管账号"
              @input="errorText = ''"
            />
          </label>
          <label>
            <span>登录密码</span>
            <span class="platform-login__password">
              <input
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="请输入登录密码"
                @input="errorText = ''"
              />
              <button
                type="button"
                :aria-label="showPassword ? '隐藏密码' : '显示密码'"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? '◉' : '○' }}
              </button>
            </span>
          </label>

          <p v-if="errorText" class="platform-login__error" role="alert">
            {{ errorText }}
          </p>

          <button
            class="platform-login__submit"
            type="submit"
            :disabled="submitting"
          >
            {{ submitting ? '正在验证…' : '安全登录' }}
          </button>
        </form>

        <footer>
          <span>普通商家请返回 QRVidea 后台登录</span>
          <router-link to="/">返回用户后台</router-link>
        </footer>
      </div>
    </section>
  </main>
</template>

<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from '@/hooks/use-router';
import { loginSuperAdmin } from '@/apis/super-admin';
import { getSuperAdminToken } from '@/utils/super-admin-auth';
import { BRAND_SITE_URL } from '@/constants/brand';

const router = useRouter();
const route = useRoute();
const submitting = ref(false);
const showPassword = ref(false);
const errorText = ref('');
const form = reactive({
  username: '',
  password: ''
});

function targetPath(): string {
  const requested = String(route.query.redirect || '');
  return requested.startsWith('/platform-admin/')
    ? requested
    : '/platform-admin/video-review';
}

async function submit() {
  if (submitting.value) return;
  if (!form.username || !form.password) {
    errorText.value = '请输入管理员账号和密码';
    return;
  }
  submitting.value = true;
  errorText.value = '';
  try {
    await loginSuperAdmin(form);
    await router.replace(targetPath());
  } catch (error) {
    errorText.value =
      error instanceof Error ? error.message : '登录失败，请稍后重试';
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  if (getSuperAdminToken()) {
    void router.replace(targetPath());
  }
});
</script>

<style scoped lang="scss">
.platform-login {
  display: grid;
  min-height: 100vh;
  grid-template-columns: minmax(0, 1.1fr) minmax(420px, 0.9fr);
  background: #f4fbf9;
}

.platform-login__brand {
  position: relative;
  display: flex;
  min-height: 100vh;
  overflow: hidden;
  flex-direction: column;
  padding: 38px clamp(36px, 6vw, 88px);
  box-sizing: border-box;
  background:
    radial-gradient(circle at 86% 18%, rgb(20 184 166 / 26%), transparent 28%),
    radial-gradient(circle at 12% 90%, rgb(194 65 12 / 12%), transparent 30%),
    linear-gradient(145deg, #0d3d3a, #0f766e 62%, #115e59);
  color: #fff;
}

.platform-login__back {
  position: relative;
  z-index: 2;
  display: inline-flex;
  width: fit-content;
  align-items: center;
  gap: 8px;
  color: rgb(255 255 255 / 78%);
  font-size: 13px;
  text-decoration: none;
}

.platform-login__brand-copy {
  position: relative;
  z-index: 2;
  margin: auto 0;
}

.platform-login__eyebrow {
  display: block;
  color: #99f6e4;
  font-size: 11px;
  font-weight: 750;
  letter-spacing: 0.16em;
}

.platform-login__brand h1 {
  max-width: 720px;
  margin: 20px 0 0;
  font-size: clamp(42px, 5vw, 74px);
  font-weight: 720;
  letter-spacing: -0.06em;
  line-height: 1.04;
}

.platform-login__brand-copy > p {
  max-width: 620px;
  margin: 22px 0 0;
  color: rgb(236 254 255 / 74%);
  font-size: 15px;
  line-height: 1.85;
}

.platform-login__signals {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 30px;
}

.platform-login__signals span {
  padding: 9px 13px;
  border: 1px solid rgb(153 246 228 / 22%);
  border-radius: 999px;
  background: rgb(255 255 255 / 7%);
  color: #ccfbf1;
  font-size: 11px;
}

.platform-login__visual {
  position: absolute;
  right: -130px;
  bottom: -180px;
  width: 520px;
  height: 520px;
  border: 1px solid rgb(153 246 228 / 18%);
  border-radius: 50%;
}

.platform-login__visual-orbit {
  position: absolute;
  inset: 70px;
  border: 1px dashed rgb(153 246 228 / 22%);
  border-radius: 50%;
}

.platform-login__visual-core {
  position: absolute;
  top: 50%;
  left: 50%;
  display: grid;
  width: 180px;
  height: 180px;
  place-items: center;
  border: 1px solid rgb(153 246 228 / 26%);
  border-radius: 38px;
  background: rgb(255 255 255 / 8%);
  color: rgb(204 251 241 / 54%);
  font-size: 28px;
  font-weight: 800;
  letter-spacing: 0.16em;
  transform: translate(-50%, -50%) rotate(-8deg);
}

.platform-login__panel {
  display: grid;
  place-items: center;
  padding: 34px;
  background:
    radial-gradient(circle at 100% 0, rgb(20 184 166 / 10%), transparent 30%),
    #f4fbf9;
}

.platform-login__card {
  width: min(420px, 100%);
  padding: 34px;
  border: 1px solid #e7f5f3;
  border-radius: 24px;
  background: #fff;
  box-shadow: 0 24px 70px rgb(17 94 89 / 10%);
}

.platform-login__badge {
  display: inline-flex;
  min-height: 26px;
  align-items: center;
  padding: 0 9px;
  border-radius: 999px;
  background: #ccfbf1;
  color: #0f766e;
  font-size: 10px;
  font-weight: 750;
}

.platform-login__card h2 {
  margin: 18px 0 0;
  color: #172554;
  font-size: 30px;
  font-weight: 720;
  letter-spacing: -0.035em;
}

.platform-login__card > p {
  margin: 9px 0 0;
  color: #64748b;
  font-size: 12px;
  line-height: 1.7;
}

.platform-login__card form {
  display: grid;
  gap: 16px;
  margin-top: 26px;
}

.platform-login__card label {
  display: grid;
  gap: 8px;
}

.platform-login__card label > span:first-child {
  color: #334155;
  font-size: 12px;
  font-weight: 650;
}

.platform-login__card input {
  width: 100%;
  height: 50px;
  padding: 0 14px;
  border: 1px solid #dcebe7;
  border-radius: 12px;
  background: #f8fafc;
  color: #172554;
  font-family: inherit;
  font-size: 13px;
  outline: none;
  box-sizing: border-box;
}

.platform-login__card input:focus {
  border-color: #14b8a6;
  background: #fff;
  box-shadow: 0 0 0 4px rgb(15 118 110 / 9%);
}

.platform-login__password {
  position: relative;
}

.platform-login__password input {
  padding-right: 48px;
}

.platform-login__password button {
  position: absolute;
  top: 50%;
  right: 7px;
  width: 36px;
  height: 36px;
  border: 0;
  background: transparent;
  color: #64748b;
  font-size: 18px;
  cursor: pointer;
  transform: translateY(-50%);
}

.platform-login__error {
  margin: 0;
  padding: 10px 12px;
  border: 1px solid #fed7aa;
  border-radius: 10px;
  background: #fff7ed;
  color: #c2410c;
  font-size: 11px;
  line-height: 1.6;
}

.platform-login__submit {
  min-height: 50px;
  border: 0;
  border-radius: 12px;
  background: #0f766e;
  box-shadow: 0 12px 26px rgb(15 118 110 / 20%);
  color: #fff;
  font-family: inherit;
  font-size: 14px;
  font-weight: 680;
  cursor: pointer;
}

.platform-login__submit:disabled {
  cursor: wait;
  opacity: 0.66;
}

.platform-login__card footer {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 22px;
  padding-top: 17px;
  border-top: 1px solid #e7f5f3;
  color: #94a3b8;
  font-size: 10px;
}

.platform-login__card footer a {
  color: #0f766e;
  font-weight: 650;
  text-decoration: none;
}

@media (width <= 900px) {
  .platform-login {
    grid-template-columns: 1fr;
  }

  .platform-login__brand {
    min-height: 240px;
    padding: 26px 24px 32px;
  }

  .platform-login__brand-copy {
    margin: 42px 0 0;
  }

  .platform-login__brand h1 {
    font-size: 38px;
  }

  .platform-login__brand-copy > p,
  .platform-login__signals {
    display: none;
  }

  .platform-login__panel {
    padding: 24px 16px 38px;
  }
}

@media (width <= 520px) {
  .platform-login__card {
    padding: 24px 20px;
    border-radius: 18px;
  }

  .platform-login__card footer {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
