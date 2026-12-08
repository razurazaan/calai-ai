import { dateStr } from './utils';

// The day picked in Home's week strip. The tab bar's "+" button logs food to this day,
// like the website does with sessionStorage.
let selected: string | null = null;

export const getSelectedDate = () => selected ?? dateStr();
export const setSelectedDate = (d: string) => {
  selected = d;
};
