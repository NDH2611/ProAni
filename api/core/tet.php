<?php
declare(strict_types=1);

const TET_VALUES = [7000, 9000, 59000, 99000, 199000, 299000, 399000, 499000];
const TET_SECRET = 599000;
const TET_SHUFFLE_LIMIT = 9;
const TET_COUNTDOWN_STARTS_AT = '2026-12-13T00:00:00+07:00';
const TET_OPENS_AT = '2027-02-06T00:00:00+07:00';
const TET_NEXT_OPENS_AT = '2028-01-26T00:00:00+07:00';

function tetSecondsUntilOpen(?int $now = null): int {
    return max(0, (new DateTimeImmutable(TET_OPENS_AT))->getTimestamp() - ($now ?? time()));
}

function tetSchedule(?array $award, int $nowMs): array {
    return [
        'serverNow' => $nowMs,
        'countdownStartsAt' => (new DateTimeImmutable(TET_COUNTDOWN_STARTS_AT))->getTimestamp() * 1000,
        'opensAt' => (new DateTimeImmutable(TET_OPENS_AT))->getTimestamp() * 1000,
        'nextOpensAt' => (new DateTimeImmutable(TET_NEXT_OPENS_AT))->getTimestamp() * 1000,
        'claim' => $award ? ['mode' => $award['claim_mode'], 'amount' => (int)$award['amount']] : null,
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
