// Offline prayer times (same settings the old AlAdhan API call used:
// Karachi method, Hanafi Asr). Returns AlAdhan-shaped "HH:mm" strings.
import { Coordinates, CalculationMethod, Madhab, PrayerTimes } from "adhan";

const params = CalculationMethod.Karachi();
params.madhab = Madhab.Hanafi;

const hhmm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export function getTimings(lat, lon, date = new Date()) {
    const t = new PrayerTimes(new Coordinates(parseFloat(lat), parseFloat(lon)), date, params);
    return {
        Fajr: hhmm(t.fajr),
        Sunrise: hhmm(t.sunrise),
        Dhuhr: hhmm(t.dhuhr),
        Asr: hhmm(t.asr),
        Maghrib: hhmm(t.maghrib),
        Isha: hhmm(t.isha),
    };
}
