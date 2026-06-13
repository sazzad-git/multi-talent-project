import dayjs from 'dayjs';
/**
 * Date helper
 */
export class DateHelper {
  /**
   * Add days
   * @param value
   * @param unit
   * @returns
   */
  static add(value: number, unit: dayjs.ManipulateType) {
    return dayjs(value).add(30, unit);
  }

  // format date
  static format(date: number | string | Date) {
    const d = new Date(date);
    return d.toISOString();
  }
  static formatDate(date: number | string | Date) {
    const d = new Date(date);
    return d.toDateString();
  }

  static now() {
    const date = new Date();
    return date;
  }

  static nowString() {
    const date = new Date();
    return date.toISOString();
  }

  static nowDate() {
    const date = new Date();
    return date.toDateString();
  }

  static addDays(dateData, days: number) {
    days = Number(days);
    const date = new Date(dateData.valueOf());
    date.setDate(date.getDate() + days);
    return date.toDateString();
  }

  static addMonths(dateData, months: number) {
    months = Number(months);
    const date = new Date(dateData.valueOf());
    date.setMonth(date.getMonth() + months);
    return date.toDateString();
  }

  static addYears(dateData, years: number) {
    years = Number(years);
    const date = new Date(dateData.valueOf());
    date.setFullYear(date.getFullYear() + years);
    return date.toDateString();
  }

  static addHours(dateData, hours: number) {
    hours = Number(hours);
    const date = new Date(dateData.valueOf());
    date.setHours(date.getHours() + hours);
    return date.toDateString();
  }

  static addMinutes(dateData, minutes: number) {
    minutes = Number(minutes);
    const date = new Date(dateData.valueOf());
    date.setMinutes(date.getMinutes() + minutes);
    return date.toDateString();
  }

  static addSeconds(dateData, seconds: number) {
    seconds = Number(seconds);
    const date = new Date(dateData.valueOf());
    date.setSeconds(date.getSeconds() + seconds);
    return date.toDateString();
  }

  static diff(
    date1: string,
    date2: string,
    unit?: dayjs.QUnitType | dayjs.OpUnitType,
    float?: boolean,
  ) {
    const date1Data = dayjs(date1);
    const date2Data = dayjs(date2);

    return date2Data.diff(date1Data, unit, float);
  }


static calculateDateFromString(dateString: string): Date | null {
  if(!dateString || typeof dateString !== 'string') {
    return null
  }
  // Normalize the input string (trim whitespace, lowercase, and remove any excessive spaces)
  const normalizedString = dateString.trim().toLowerCase().replace(/\s+/g, ' ');

  // Define regex patterns for different time units, allowing for plural forms
  const timeUnitRegex = /^(\d+)\s*(second|sec|minute|min|hour|h|day|d|week|w|month|mo|year|y|seconds|minutes|hours|days|weeks|months|years)$/i;

  // Match against the time units (days, weeks, months, years)
  const match = normalizedString.match(timeUnitRegex);
  if (!match) {
    throw new Error('Invalid time format. Please use "1s", "1 minute", "2 days", etc.');
  }

  // Extract the amount (number) and unit (e.g., days, seconds, etc.)
  const amount = parseInt(match[1], 10);
  let unit = match[2].toLowerCase();

  // Handle plural units by normalizing them to singular form
  const pluralToSingularMap: { [key: string]: string } = {
    'seconds': 'second',
    'minutes': 'minute',
    'hours': 'hour',
    'days': 'day',
    'weeks': 'week',
    'months': 'month',
    'years': 'year',
  };

  if (pluralToSingularMap[unit]) {
    unit = pluralToSingularMap[unit];  // Normalize plural to singular for the logic
  }

  // Get the current date and time
  const currentDate = new Date();

  // Add the time based on the unit
  switch (unit) {
    case 'second':
    case 'sec':
      currentDate.setSeconds(currentDate.getSeconds() + amount);
      break;
    case 'minute':
    case 'min':
      currentDate.setMinutes(currentDate.getMinutes() + amount);
      break;
    case 'hour':
    case 'h':
      currentDate.setHours(currentDate.getHours() + amount);
      break;
    case 'day':
    case 'd':
      currentDate.setDate(currentDate.getDate() + amount);
      break;
    case 'week':
    case 'w':
      currentDate.setDate(currentDate.getDate() + (amount * 7)); // Add weeks
      break;
    case 'month':
    case 'mo':
      currentDate.setMonth(currentDate.getMonth() + amount);
      break;
    case 'year':
    case 'y':
      currentDate.setFullYear(currentDate.getFullYear() + amount);
      break;
    default:
      throw new Error('Unsupported time unit');
  }

  // Return the updated date (this will return the Date object in local timezone)
  return currentDate;
}


static async calculateExtendedDeliveryDate(existingDate: Date, extendTime: string): Promise<Date> {
  // Normalize the input string (trim whitespace, lowercase, and remove any excessive spaces)
  const normalizedString = extendTime.trim().toLowerCase().replace(/\s+/g, ' ');

  // Define regex patterns for different time units, allowing for plural forms
  const timeUnitRegex = /^(\d+)\s*(second|sec|minute|min|hour|h|day|d|week|w|month|mo|year|y|seconds|minutes|hours|days|weeks|months|years)$/i;

  // Match against the time units (days, weeks, months, years)
  const match = normalizedString.match(timeUnitRegex);
  if (!match) {
    throw new Error('Invalid time format. Please use "1s", "1 minute", "2 days", etc.');
  }

  // Extract the amount (number) and unit (e.g., days, seconds, etc.)
  const amount = parseInt(match[1], 10);
  let unit = match[2].toLowerCase();

  // Handle plural units by normalizing them to singular form
  const pluralToSingularMap: { [key: string]: string } = {
    'seconds': 'second',
    'minutes': 'minute',
    'hours': 'hour',
    'days': 'day',
    'weeks': 'week',
    'months': 'month',
    'years': 'year',
  };

  if (pluralToSingularMap[unit]) {
    unit = pluralToSingularMap[unit];  // Normalize plural to singular for the logic
  }

  // Use the provided existing date
  const newDate = new Date(existingDate);

  // Add the time based on the unit
  switch (unit) {
    case 'second':
    case 'sec':
      newDate.setSeconds(newDate.getSeconds() + amount);
      break;
    case 'minute':
    case 'min':
      newDate.setMinutes(newDate.getMinutes() + amount);
      break;
    case 'hour':
    case 'h':
      newDate.setHours(newDate.getHours() + amount);
      break;
    case 'day':
    case 'd':
      newDate.setDate(newDate.getDate() + amount);
      break;
    case 'week':
    case 'w':
      newDate.setDate(newDate.getDate() + (amount * 7)); // Add weeks
      break;
    case 'month':
    case 'mo':
      newDate.setMonth(newDate.getMonth() + amount);
      break;
    case 'year':
    case 'y':
      newDate.setFullYear(newDate.getFullYear() + amount);
      break;
    default:
      throw new Error('Unsupported time unit');
  }

  // Return the updated date
  return newDate;
}




}
