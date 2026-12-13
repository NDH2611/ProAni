<?php
declare(strict_types=1);

require_once __DIR__ . '/tet-calendar.php';

const TET_VALUES = [7000, 9000, 59000, 99000, 199000, 299000, 399000, 499000];
const TET_SECRET = 599000;
const TET_SHUFFLE_LIMIT = 9;
const TET_COUNTDOWN_STARTS_AT = '2026-12-13T00:00:00+07:00';
const TET_FIRST_AWARD_YEAR = 2027;
const TET_WINDOW_SECONDS = 72 * 3600;

function tetWindow(?int $startedAt, int $now): array {
    $opensAt = TetCalendar::newYear(TET_FIRST_AWARD_YEAR);
    $offerEndsAt = $opensAt + TET_WINDOW_SECONDS;
    $endsAt = $startedAt === null ? $offerEndsAt : $startedAt + TET_WINDOW_SECONDS;
    $phase = $now < $opensAt ? 'waiting' : ($now >= $endsAt ? 'expired' : ($startedAt === null ? 'ready' : 'select'));
    return ['phase' => $phase, 'endsAt' => $endsAt * 1000];
}

function tetDrawState(array $row): array {
    return [
        'revision'=>(int)$row['revision'], 'used'=>(int)$row['shuffle_count'],
        'deck'=>json_decode($row['envelopes'], true, 8, JSON_THROW_ON_ERROR),
        'mode'=>$row['claim_mode'], 'amount'=>$row['amount'] === null ? null : (int)$row['amount'],
        'startedAt'=>isset($row['selection_started_at']) ? (int)$row['selection_started_at'] : null,
    ];
}

function tetSecondsUntilOpen(?int $now = null): int {
    return max(0, TetCalendar::newYear(TET_FIRST_AWARD_YEAR) - ($now ?? time()));
}

function tetSharedHistory(array $awards): array {
    $names = ['hoa' => 'Hòa', 'huong' => 'Hương'];
    $history = [];
    foreach ($awards as $award) {
        $name = $names[$award['username']] ?? null;
        if ($name !== null && $award['amount'] !== null) {
            $history[] = ['year' => TET_FIRST_AWARD_YEAR, 'name' => $name, 'amount' => (int)$award['amount']];
        }
    }
    return $history;
}

function tetSchedule(?array $award, int $nowMs, array $history = [], ?array $state = null): array {
    $now = intdiv($nowMs, 1000);
    $opensAt = TetCalendar::newYear(TET_FIRST_AWARD_YEAR);
    $nextYear = (int) gmdate('Y', $now + 7 * 3600);
    if (TetCalendar::newYear($nextYear) <= $now) ++$nextYear;
    // This button always starts with a future Tết beyond the original award event.
    $nextYear = max(TET_FIRST_AWARD_YEAR + 1, $nextYear);
    $claim = $award ? ['mode' => $award['claim_mode'], 'amount' => (int)$award['amount']] : null;
    $window = tetWindow($state['startedAt'] ?? null, $now);

    return [
        'serverNow' => $nowMs,
        'countdownStartsAt' => (new DateTimeImmutable(TET_COUNTDOWN_STARTS_AT))->getTimestamp() * 1000,
        'opensAt' => $opensAt * 1000,
        'nextCountdownStartsAt' => TetCalendar::newYear($nextYear - 1) * 1000,
        'nextOpensAt' => TetCalendar::newYear($nextYear) * 1000,
        'nextYear' => $nextYear,
        'claim' => $claim,
        'countdownOnly' => $claim !== null && (int)($award['countdown_only'] ?? 0) === 1,
        'history' => $history,
        'window' => $window,
        'selection' => $claim === null && $window['phase'] === 'select' ? tetPublic($state) : null,
    ];
}

function tetDeck(bool $manual, ?callable $roll = null): array {
    $roll ??= 'random_int';

    $values = TET_VALUES;
    $secret = $manual && $roll(1, 3) === 1;
    $values[] = $secret ? TET_SECRET : TET_VALUES[$roll(0, count(TET_VALUES) - 1)];
    return tetReorder($values, $roll);
}

function tetReorder(array $values, ?callable $roll = null): array {
    $roll ??= 'random_int';

    $previous = $values;
    for ($i = count($values) - 1; $i > 0; --$i) {
        $j = $roll(0, $i);
        [$values[$i], $values[$j]] = [$values[$j], $values[$i]];
    }
    // Each entry must move at least one value to another slot.
    if ($values === $previous) $values[] = array_shift($values);
    return $values;
}

function tetPublic(array $state): array {
    return [
        'revision' => $state['revision'],
        'remaining' => TET_SHUFFLE_LIMIT - $state['used'],
        'secret' => $state['amount'] === null && in_array(TET_SECRET, $state['deck'], true),
        'claim' => $state['amount'] === null ? null : ['mode'=>$state['mode'], 'amount'=>$state['amount']],
    ];
}

function tetApply(array $state, string $action, ?int $revision, ?int $slot, ?callable $roll = null): array {
    if ($state['amount'] !== null || ($action !== 'enter' && $revision !== $state['revision'])) return $state;
    switch ($action) {
        case 'enter':
            $state['deck'] = $state['revision'] === 0 ? tetDeck(false, $roll) : tetReorder($state['deck'], $roll);
            break;
        case 'shuffle':
            if ($state['used'] >= TET_SHUFFLE_LIMIT) return $state;
            $deck = tetDeck(true, $roll);
            $state['deck'] = $deck === $state['deck'] ? tetReorder($deck, $roll) : $deck;
            ++$state['used'];
            break;
        case 'fixed':
        case 'draw':
            $state['mode'] = $action;
            $state['amount'] = $action === 'fixed' ? 250000 : $state['deck'][$slot];
            break;
    }
    ++$state['revision'];
    return $state;
}


function tetActionResult(array $before, array $after, string $action, ?int $slot): array {
    $applied = $before !== $after;
    $result = tetPublic($after) + ['applied'=>$applied];
    if ($action === 'draw' && $applied && $after['amount'] !== null) {
        $others = $after['deck'];
        $others[$slot] = null;
        $result['openedOthers'] = $others;
    }
    return $result;
}
