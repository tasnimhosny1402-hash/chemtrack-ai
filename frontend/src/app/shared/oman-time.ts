const options: Intl.DateTimeFormatOptions = {
  timeZone: 'Asia/Muscat', numberingSystem: 'latn', dateStyle: 'short', timeStyle: 'short',
};
const arabic = new Intl.DateTimeFormat('ar-OM', options);
const english = new Intl.DateTimeFormat('en-GB', options);

export function omanTime(value: string, ar: boolean) {
  return (ar ? arabic : english).format(new Date(value));
}

const timestamp = new Intl.DateTimeFormat('en-GB', {...options, timeStyle: 'medium'});
export function omanTimestamp(value: string) {
  return timestamp.format(new Date(value));
}
