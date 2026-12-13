<?php
declare(strict_types=1);

// Meeus, Astronomical Algorithms, chapters 25 and 49. Vietnamese month
// numbering follows Hồ Ngọc Đức's rules for the 105° E meridian.
final class TetCalendar
{
    private const EPOCH = 2451550.09765;
    private const MONTH = 29.530588853;
    private const UNIX_DAY = 2440588;
    private const VIETNAM_OFFSET = 25200;

    public static function newYear(int $year): int
    {
        $first = self::winterMonth($year - 1);
        $last = self::winterMonth($year);
        $offset = 2; // The ordinary sequence is month 11, month 12, month 1.
        if ($last - $first === 13) {
            // A leap 11 or 12 defers month 1 by one lunation.
            foreach ([1, 2] as $month) {
                if (self::solarTerm(self::moonDay($first + $month))
                    === self::solarTerm(self::moonDay($first + $month + 1))) {
                    ++$offset;
                    break;
                }
            }
        }
        return (self::moonDay($first + $offset) - self::UNIX_DAY) * 86400 - self::VIETNAM_OFFSET;
    }

    private static function winterMonth(int $year): int
    {
        $end = intdiv(gmmktime(0, 0, 0, 12, 31, $year), 86400) + self::UNIX_DAY;
        $moon = (int) floor(($end - self::EPOCH) / self::MONTH);
        while (self::moonDay($moon + 1) <= $end) ++$moon;
        while (self::moonDay($moon) > $end) --$moon;
        return self::solarTerm(self::moonDay($moon)) >= 9 ? $moon - 1 : $moon;
    }

    private static function sinDegrees(float $angle): float
    {
        return sin(deg2rad($angle));
    }

    private static function moonDay(int $k): int
    {
        $t = $k / 1236.85;
        $jde = self::EPOCH + self::MONTH * $k + .0001337 * $t**2 - .000000150 * $t**3 + .00000000073 * $t**4;
        $e = 1 - .002516 * $t - .0000074 * $t**2;
        $sun = 2.5534 + 29.10535670 * $k - .0000014 * $t**2 - .00000011 * $t**3;
        $moon = 201.5643 + 385.81693528 * $k + .0107582 * $t**2 + .00001238 * $t**3 - .000000058 * $t**4;
        $latitude = 160.7108 + 390.67050284 * $k - .0016118 * $t**2 - .00000227 * $t**3 + .000000011 * $t**4;
        $node = 124.7746 - 1.56375588 * $k + .0020672 * $t**2 + .00000215 * $t**3;

        $terms = [
            [-.40720,$moon], [.17241*$e,$sun], [.01608,2*$moon], [.01039,2*$latitude],
            [.00739*$e,$moon-$sun], [-.00514*$e,$moon+$sun], [.00208*$e**2,2*$sun],
            [-.00111,$moon-2*$latitude], [-.00057,$moon+2*$latitude], [.00056*$e,2*$moon+$sun],
            [-.00042,3*$moon], [.00042*$e,$sun+2*$latitude], [.00038*$e,$sun-2*$latitude],
            [-.00024*$e,2*$moon-$sun], [-.00017,$node], [-.00007,$moon+2*$sun],
            [.00004,2*$moon-2*$latitude], [.00004,3*$sun], [.00003,$moon+$sun-2*$latitude],
            [.00003,2*$moon+2*$latitude], [-.00003,$moon+$sun+2*$latitude],
            [.00003,$moon-$sun+2*$latitude], [-.00002,$moon-$sun-2*$latitude],
            [-.00002,3*$moon+$sun], [.00002,4*$moon],
            [.000325,299.77+.107408*$k-.009173*$t**2], [.000165,251.88+.016321*$k],
            [.000164,251.83+26.651886*$k], [.000126,349.42+36.412478*$k],
            [.000110,84.66+18.206239*$k], [.000062,141.74+53.303771*$k],
            [.000060,207.14+2.453732*$k], [.000056,154.84+7.306860*$k],
            [.000047,34.52+27.261239*$k], [.000042,207.19+.121824*$k],
            [.000040,291.34+1.844379*$k], [.000037,161.72+24.198154*$k],
            [.000035,239.56+25.513099*$k], [.000023,331.55+3.592518*$k],
        ];
        foreach ($terms as [$coefficient, $angle]) $jde += $coefficient * self::sinDegrees($angle);

        // Convert Terrestrial Time to UT with the forecast ΔT for this era.
        $year = 2000 + ($jde - 2451545) / 365.2425;
        $y = $year - 2000;
        $deltaT = $year < 2050
            ? 62.92 + .32217*$y + .005589*$y**2
            : -20 + 32*(($year-1820)/100)**2 - max(0, .5628*(2150-$year));
        return (int) floor($jde - $deltaT/86400 + .5 + self::VIETNAM_OFFSET/86400);
    }

    private static function solarTerm(int $day): int
    {
        $t = ($day - .5 - self::VIETNAM_OFFSET/86400 - 2451545)/36525;
        $mean = 280.46646 + 36000.76983*$t + .0003032*$t**2;
        $anomaly = 357.52911 + 35999.05029*$t - .0001537*$t**2;
        $longitude = $mean + (1.914602 - .004817*$t - .000014*$t**2)*self::sinDegrees($anomaly)
            + (.019993 - .000101*$t)*self::sinDegrees(2*$anomaly) + .000289*self::sinDegrees(3*$anomaly);
        $longitude -= .00569 + .00478*self::sinDegrees(125.04 - 1934.136*$t);
        return (int) floor(($longitude - 360*floor($longitude/360))/30);
    }
}
