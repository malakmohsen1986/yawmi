/* حساب مواعيد الصلاة — طريقة الهيئة المصرية العامة للمساحة
   فجر 19.5° / عشاء 17.5° / العصر (مذهب الشافعي) = 1 */
(function (root) {
  var DEG = Math.PI / 180;
  function sin(d) { return Math.sin(d * DEG); }
  function cos(d) { return Math.cos(d * DEG); }
  function tan(d) { return Math.tan(d * DEG); }
  function arcsin(x) { return Math.asin(x) / DEG; }
  function arccos(x) { return Math.acos(x) / DEG; }
  function arccot(x) { return Math.atan(1 / x) / DEG; }
  function fixAngle(a) { a = a - 360 * Math.floor(a / 360); return a; }
  function fixHour(a) { a = a - 24 * Math.floor(a / 24); return a; }

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  function sunPosition(jd) {
    var D = jd - 2451545.0;
    var g = fixAngle(357.529 + 0.98560028 * D);
    var q = fixAngle(280.459 + 0.98564736 * D);
    var L = fixAngle(q + 1.915 * sin(g) + 0.020 * sin(2 * g));
    var e = 23.439 - 0.00000036 * D;
    var RA = fixHour(Math.atan2(cos(e) * sin(L), cos(L)) / DEG / 15);
    var eqt = q / 15 - RA;
    if (eqt > 12) eqt -= 24; if (eqt < -12) eqt += 24;
    return { decl: arcsin(sin(e) * sin(L)), eqt: eqt };
  }

  /* ترجع كائن {fajr,sunrise,dhuhr,asr,maghrib,isha} بدقائق UTC من بداية اليوم */
  function timesUTC(dateStr, lat, lng, params) {
    params = params || {};
    var fajrAngle = params.fajr === undefined ? 19.5 : params.fajr;
    var ishaAngle = params.isha === undefined ? 17.5 : params.isha;
    var asrFactor = params.asr === undefined ? 1 : params.asr;

    var p = dateStr.split('-').map(Number);
    var jd = julian(p[0], p[1], p[2]) - lng / (15 * 24);
    var t = { fajr: 5 / 24, sunrise: 6 / 24, dhuhr: 12 / 24, asr: 13 / 24, maghrib: 18 / 24, isha: 18 / 24 };

    function midDay() { return fixHour(12 - sunPosition(jd + t.dhuhr).eqt); }
    function angleTime(angle, time, ccw) {
      var decl = sunPosition(jd + time).decl;
      var v = (1 / 15) * arccos((-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat)));
      return midDay() + (ccw ? -v : v);
    }
    function asrTime(time) {
      var decl = sunPosition(jd + time).decl;
      var angle = -arccot(asrFactor + tan(Math.abs(lat - decl)));
      return angleTime(angle, time, false);
    }
    function toMin(h) { return h * 60 - (lng / 15) * 60; }

    var out = {};
    out.fajr = toMin(angleTime(fajrAngle, t.fajr, true));
    out.sunrise = toMin(angleTime(0.833, t.sunrise, true));
    out.dhuhr = toMin(midDay());
    out.asr = toMin(asrTime(t.asr));
    out.maghrib = toMin(angleTime(0.833, t.maghrib, false));
    out.isha = toMin(angleTime(ishaAngle, t.isha, false));
    return out;
  }

  root.Prayer = { timesUTC: timesUTC };
})(typeof window !== 'undefined' ? window : globalThis);
