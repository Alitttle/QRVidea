import { BadRequestException } from '@nestjs/common';

export type TrendPreset = '7d' | '30d';

export interface TrendRangeQuery {
  preset?: TrendPreset;
  startDate?: string;
  endDate?: string;
}

const SHANGHAI_TIME_ZONE = 'Asia/Shanghai';
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: SHANGHAI_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export const getShanghaiDay = (date = new Date()) => {
  return formatter.format(date);
};

const hourFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: SHANGHAI_TIME_ZONE,
  hour: 'numeric',
  hour12: false,
});

/** 上海时区当前小时，0–23 */
export const getShanghaiHour = (date = new Date()) => {
  return Number(hourFormatter.format(date));
};

const parseDayAsShanghaiDate = (day: string) => {
  if (!DATE_PATTERN.test(day)) {
    throw new BadRequestException('日期格式必须为 yyyy-MM-dd');
  }
  const time = new Date(`${day}T00:00:00+08:00`).getTime();
  if (Number.isNaN(time)) {
    throw new BadRequestException('日期格式必须为 yyyy-MM-dd');
  }
  return new Date(time);
};

export const addShanghaiDays = (day: string, amount: number) => {
  const date = parseDayAsShanghaiDate(day);
  return getShanghaiDay(new Date(date.getTime() + amount * DAY_MS));
};

export const listShanghaiDays = (startDate: string, endDate: string) => {
  const start = parseDayAsShanghaiDate(startDate).getTime();
  const end = parseDayAsShanghaiDate(endDate).getTime();
  if (start > end) {
    throw new BadRequestException('开始日期不能晚于结束日期');
  }

  const days: string[] = [];
  for (let time = start; time <= end; time += DAY_MS) {
    days.push(getShanghaiDay(new Date(time)));
  }
  return days;
};

export const getTrendDateRange = (query: TrendRangeQuery, now = new Date()) => {
  const today = getShanghaiDay(now);
  if (query.startDate || query.endDate) {
    if (!query.startDate || !query.endDate) {
      throw new BadRequestException(
        '自定义趋势必须同时提供 startDate 和 endDate',
      );
    }
    const dates = listShanghaiDays(query.startDate, query.endDate);
    if (dates.length > 30) {
      throw new BadRequestException('自定义趋势日期跨度不能超过30天');
    }
    return {
      startDate: query.startDate,
      endDate: query.endDate,
      dates,
    };
  }

  const preset = query.preset ?? '7d';
  if (preset !== '7d' && preset !== '30d') {
    throw new BadRequestException('preset 仅支持 7d 或 30d');
  }
  const days = preset === '30d' ? 30 : 7;
  const startDate = addShanghaiDays(today, -(days - 1));
  return {
    startDate,
    endDate: today,
    dates: listShanghaiDays(startDate, today),
  };
};

/** 上海时区自然月区间（含首尾日），用于全平台本月流量等聚合 */
export const getShanghaiCalendarMonthRange = (now = new Date()) => {
  const today = getShanghaiDay(now);
  const [yearStr, monthStr] = today.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const startDate = `${yearStr}-${monthStr}-01`;
  const nextMonth =
    month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };
  const firstOfNext = `${nextMonth.y}-${String(nextMonth.m).padStart(2, '0')}-01`;
  const monthEnd = addShanghaiDays(firstOfNext, -1);
  const endDate = today <= monthEnd ? today : monthEnd;
  return { startDate, endDate, monthEnd };
};

export const getBusinessWeekKey = (date = new Date()) => {
  const shanghaiDay = getShanghaiDay(date);
  const current = parseDayAsShanghaiDate(shanghaiDay);
  const year = current.getUTCFullYear();
  const startOfYear = parseDayAsShanghaiDate(`${year}-01-01`);
  const dayOfYear =
    Math.floor((current.getTime() - startOfYear.getTime()) / DAY_MS) + 1;
  const week = Math.ceil(dayOfYear / 7);
  return `${year}-${String(week).padStart(2, '0')}`;
};
