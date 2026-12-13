<?php
declare(strict_types=1);
require_once __DIR__ . '/../core/auth.php';
require_once __DIR__ . '/../core/tet.php';

function tetActionHandler(): never {
    $uid = requireUser();
    requireCsrf();
    session_write_close();
    $request = authJson();
    $action = $request['action'] ?? null;
    if (in_array($action, ['schedule', 'countdown', 'history'], true)) {
        $pdo = database();
        if ($action === 'countdown') {
            $update = $pdo->prepare('UPDATE tet_draws SET countdown_only=1 WHERE user_id=? AND amount IS NOT NULL');
            $update->execute([$uid]);
        }
        $awards = $pdo->query(
            "SELECT d.user_id, u.username, d.claim_mode, d.amount, d.countdown_only
             FROM tet_draws d JOIN users u ON u.id=d.user_id
             WHERE d.amount IS NOT NULL AND u.username IN ('hoa', 'huong') ORDER BY u.username"
        )->fetchAll();
        $history = tetSharedHistory($awards);
        if ($action === 'history') successResponse(['history' => $history]);
        $award = null;
        foreach ($awards as $row) {
            if ((int)$row['user_id'] === $uid) {
                $award = $row;
                break;
            }
        }
        if ($action === 'countdown' && $award === null) errorResponse('Chưa nhận lì xì.', 409);
        $state = null;
        if ($award === null) {
            $read = $pdo->prepare('SELECT * FROM tet_draws WHERE user_id=?');
            $read->execute([$uid]);
            $row = $read->fetch();
            if ($row) {
                $state = tetDrawState($row);
                if ($state['amount'] !== null) $award = $row;
            }
        }
        successResponse(tetSchedule($award, (int)(microtime(true)*1000), $history, $state));
    }
    $revision = $request['revision'] ?? null;
    $slot = $request['slot'] ?? null;
    if (!in_array($action, ['enter', 'shuffle', 'fixed', 'draw'], true)
        || ($action !== 'enter' && (!is_int($revision) || $revision < 1))
        || ($action === 'draw' && (!is_int($slot) || $slot < 0 || $slot > 8))) {
        errorResponse('Invalid Tet action', 400);
    }
    if (tetSecondsUntilOpen() > 0) {
        errorResponse('Lì xì sẽ mở vào giao thừa.', 403);
    }

    $pdo = database();
    $pdo->beginTransaction();
    try {
        $init = $pdo->prepare("INSERT INTO tet_draws (user_id, envelopes) VALUES (?, '[]') ON DUPLICATE KEY UPDATE user_id=user_id");
        $init->execute([$uid]);
        $read = $pdo->prepare('SELECT * FROM tet_draws WHERE user_id=? FOR UPDATE');
        $read->execute([$uid]);
        $row = $read->fetch();
        $before = tetDrawState($row);
        $nowMs = (int)(microtime(true)*1000);
        $now = intdiv($nowMs, 1000);
        $window = tetWindow($before['startedAt'], $now);
        if ($before['amount'] === null && $window['phase'] !== 'select'
            && !($action === 'enter' && $window['phase'] === 'ready')) {
            $pdo->rollBack();
            successResponse(['windowUnavailable' => true]);
        }
        $state = $before;
        if ($before['amount'] === null && $action === 'enter' && $before['startedAt'] === null) {
            $state['startedAt'] = $now;
        }
        $after = $action === 'enter' && $before['startedAt'] !== null
            ? $before : tetApply($state, $action, $revision, $slot);
        if ($after !== $before) {
            $save = $pdo->prepare('UPDATE tet_draws SET revision=?, shuffle_count=?, envelopes=?, claim_mode=?, amount=?, selection_started_at=? WHERE user_id=?');
            $save->execute([$after['revision'], $after['used'], json_encode($after['deck'], JSON_THROW_ON_ERROR), $after['mode'], $after['amount'], $after['startedAt'], $uid]);
        }
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
    successResponse(tetActionResult($before, $after, $action, $slot) + [
        'serverNow' => $nowMs, 'window' => tetWindow($after['startedAt'], $now),
    ]);
}
