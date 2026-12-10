<template>
  <workspace-shell v-if="!isSiteAEmbed">
    <app-main />
  </workspace-shell>
  <div v-else class="solution-embed-shell">
    <router-view />
  </div>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import AppMain from './components/app-main.vue';
import WorkspaceShell from './workspace-shell.vue';

const isSiteAEmbed = computed(() => {
  const hash = window.location.hash || '';
  const hashQuery = hash.includes('?')
    ? hash.slice(hash.indexOf('?') + 1)
    : '';
  return (
    new URLSearchParams(window.location.search).get('embed') === 'site-a' ||
    new URLSearchParams(hashQuery).get('embed') === 'site-a'
  );
});
</script>

<style lang="scss">
@use '../styles/stacked-table';

.solution-embed-shell {
  width: 100%;
  min-height: 100vh;
  padding: 22px 24px 30px;
  box-sizing: border-box;
  overflow-x: hidden;
  background:
    radial-gradient(circle at 88% 2%, rgb(15 118 110 / 6%), transparent 24%),
    radial-gradient(circle at 12% 0%, rgb(15 118 110 / 8%), transparent 28%),
    #E7F5F3;
}

.solution-page {
  width: min(1220px, 100%);
  margin: 0 auto;
}

@media (width <= 760px) {
  .solution-embed-shell {
    padding: 14px 12px 22px;
  }
}

.solution-hero {
  position: relative;
  overflow: hidden;
  padding: clamp(30px, 5vw, 58px);
  border: 1px solid #E7F5F3;
  border-radius: 24px;
  background:
    radial-gradient(circle at 88% 4%, rgb(15 118 110 / 15%), transparent 34%),
    radial-gradient(circle at 5% 100%, rgb(15 118 110 / 12%), transparent 32%),
    linear-gradient(145deg, #FFFFFF, #E7F5F3);
  box-shadow: 0 24px 70px rgb(17 94 89 / 8%);
}

.solution-hero::after {
  position: absolute;
  top: -110px;
  right: -70px;
  width: 340px;
  height: 340px;
  border: 1px solid rgb(15 118 110 / 13%);
  border-radius: 50%;
  content: '';
}

.solution-kicker {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #0F766E;
  font-size: 11px;
  font-weight: 750;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.solution-kicker::before {
  width: 18px;
  height: 1px;
  background: currentcolor;
  content: '';
}

.solution-hero h1 {
  position: relative;
  z-index: 1;
  max-width: 850px;
  margin: 15px 0 0;
  color: #172554;
  font-size: clamp(34px, 5vw, 64px);
  font-weight: 720;
  letter-spacing: -0.055em;
  line-height: 1.04;
}

.solution-hero__lead {
  position: relative;
  z-index: 1;
  max-width: 720px;
  margin: 18px 0 0;
  color: #64748B;
  font-size: clamp(14px, 1.5vw, 17px);
  line-height: 1.8;
}

.solution-actions {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 26px;
}

/* 全局 basic.scss 里有 a:visited { color: #0F766E }，权重高于单类名，
   因此按钮的链接态必须显式声明，否则访问过一次的按钮文字会变蓝。 */
.solution-button,
.solution-button:link,
.solution-button:visited,
.solution-button:focus,
.solution-button:active {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 18px;
  border: 1px solid #E7F5F3;
  border-radius: 12px;
  background: #FFFFFF;
  color: #172554;
  font-family: inherit;
  font-size: 13px;
  font-weight: 650;
  line-height: 1;
  text-decoration: none;
  cursor: pointer;
  transition:
    transform 160ms ease,
    background-color 160ms ease,
    border-color 160ms ease,
    color 160ms ease;
}

.solution-button:hover {
  transform: translateY(-1px);
  border-color: #14B8A6;
}

.solution-button--primary,
.solution-button--primary:link,
.solution-button--primary:visited,
.solution-button--primary:focus,
.solution-button--primary:active {
  border-color: #C2410C;
  background: #C2410C;
  color: #FFFFFF;
  font-family: inherit;
  font-size: 13px;
  font-weight: 650;
  line-height: 1;
}

.solution-button--primary:hover {
  border-color: #9A3412;
  background: #9A3412;
  color: #FFFFFF;
}

.solution-button:focus-visible,
.solution-card:focus-visible,
.solution-plan-card:focus-visible,
.solution-check input:focus-visible {
  outline: 2px solid #0F766E;
  outline-offset: 2px;
}

.solution-section {
  margin-top: clamp(30px, 5vw, 58px);
}

.solution-section__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 18px;
}

.solution-section__head h2 {
  margin: 0;
  color: #172554;
  font-size: clamp(24px, 3vw, 36px);
  font-weight: 700;
  letter-spacing: -0.04em;
}

.solution-section__head p {
  max-width: 560px;
  margin: 0;
  color: #64748B;
  font-size: 13px;
  line-height: 1.7;
  text-align: right;
}

.solution-grid {
  display: grid;
  gap: 14px;
}

.solution-grid--2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.solution-grid--3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.solution-grid--4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.solution-card {
  padding: 24px;
  border: 1px solid #E7F5F3;
  border-radius: 18px;
  background: #FFFFFF;
  color: inherit;
  text-decoration: none;
  box-shadow: 0 14px 42px rgb(23 37 84 / 5%);
}

a.solution-card {
  transition:
    transform 180ms ease,
    border-color 180ms ease,
    box-shadow 180ms ease;
}

a.solution-card:hover {
  transform: translateY(-3px);
  border-color: #14B8A6;
  box-shadow: 0 22px 54px rgb(17 94 89 / 9%);
}

.solution-card h3 {
  margin: 12px 0 0;
  color: #172554;
  font-size: 18px;
  font-weight: 680;
  letter-spacing: -0.02em;
}

.solution-card p {
  margin: 9px 0 0;
  color: #64748B;
  font-size: 12px;
  line-height: 1.7;
}

.solution-card__index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: #F8FAFC;
  color: #0F766E;
  font-size: 10px;
  font-weight: 750;
}

.solution-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-top: 16px;
  color: #0F766E;
  font-size: 12px;
  font-weight: 680;
  text-decoration: none;
}

.solution-note {
  padding: 16px 18px;
  border: 1px solid #E7F5F3;
  border-radius: 14px;
  background: #F8FAFC;
  color: #475569;
  font-size: 12px;
  line-height: 1.7;
}

.solution-table-wrap {
  overflow-x: auto;
  border: 1px solid #E7F5F3;
  border-radius: 18px;
  background: #FFFFFF;
}

.solution-table {
  width: 100%;
  min-width: 680px;
  border-collapse: collapse;
}

.solution-table th,
.solution-table td {
  padding: 14px 18px;
  border-bottom: 1px solid #E7F5F3;
  color: #475569;
  font-size: 12px;
  line-height: 1.55;
  text-align: left;
}

.solution-table thead th {
  background: #F8FAFC;
  color: #172554;
  font-weight: 680;
}

.solution-table tbody th {
  color: #172554;
  font-weight: 620;
}

.solution-table tbody tr:last-child th,
.solution-table tbody tr:last-child td {
  border-bottom: 0;
}

@media (width <= 760px) {
  .solution-table {
    @include stacked-table.stacked-table;
  }
}

.solution-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.solution-field {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.solution-field--full {
  grid-column: 1 / -1;
}

.solution-field label {
  color: #172554;
  font-size: 12px;
  font-weight: 620;
}

.solution-field input,
.solution-field select,
.solution-field textarea {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid #E7F5F3;
  border-radius: 10px;
  background: #FFFFFF;
  color: #172554;
  font: inherit;
  font-size: 13px;
  outline: none;
  transition:
    border-color 150ms ease,
    box-shadow 150ms ease;
}

.solution-field textarea {
  min-height: 110px;
  resize: vertical;
}

.solution-field input:focus,
.solution-field select:focus,
.solution-field textarea:focus {
  border-color: #14B8A6;
  box-shadow: 0 0 0 3px rgb(15 118 110 / 10%);
}

.solution-field input[aria-invalid='true'],
.solution-field select[aria-invalid='true'],
.solution-field textarea[aria-invalid='true'] {
  border-color: #DC2626;
}

.solution-error {
  color: #DC2626;
  font-size: 10.5px;
  line-height: 1.45;
}

.solution-success {
  padding: 30px;
  border: 1px solid #14B8A6;
  border-radius: 18px;
  background:
    radial-gradient(circle at 90% 0, rgb(15 118 110 / 13%), transparent 35%),
    #E7F5F3;
}

.solution-success h2 {
  margin: 14px 0 0;
  color: #115E59;
  font-size: 25px;
}

.solution-success p {
  max-width: 650px;
  margin: 9px 0 0;
  color: #475569;
  line-height: 1.7;
}

.solution-check {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 11px 0;
  border-bottom: 1px solid #E7F5F3;
  color: #475569;
  font-size: 12px;
  line-height: 1.6;
}

.solution-check:last-child {
  border-bottom: 0;
}

.solution-check input {
  width: 16px;
  height: 16px;
  margin: 2px 0 0;
  accent-color: #0F766E;
}

.solution-progress {
  height: 8px;
  overflow: hidden;
  border-radius: 999px;
  background: #F8FAFC;
}

.solution-progress i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #0F766E, #0d9488);
  transition: width 220ms ease;
}

.solution-code {
  overflow-x: auto;
  padding: 16px;
  border: 1px solid #E7F5F3;
  border-radius: 12px;
  background: #172554;
  color: #E7F5F3;
  font:
    12px/1.7 ui-monospace,
    SFMono-Regular,
    Consolas,
    monospace;
  white-space: pre-wrap;
}

@media (width <= 900px) {
  .solution-grid--3,
  .solution-grid--4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (width <= 720px) {
  .solution-hero {
    padding: 26px 20px;
    border-radius: 18px;
  }

  .solution-hero h1 {
    font-size: 34px;
  }

  .solution-section__head {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }

  .solution-section__head p {
    text-align: left;
  }

  .solution-grid--2,
  .solution-grid--3,
  .solution-grid--4,
  .solution-form {
    grid-template-columns: 1fr;
  }

  .solution-field--full {
    grid-column: auto;
  }

  .solution-card {
    padding: 20px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .solution-button,
  a.solution-card,
  .solution-progress i {
    transition: none;
  }
}
</style>
