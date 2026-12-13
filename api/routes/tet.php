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
    $seconds = tetSecondsUntilOpen();
    if ($action === 'schedule') {
        $award = database()->prepare('SELECT claim_mode, amount FROM tet_draws WHERE user_id=? AND amount IS NOT NULL');
        $award->execute([$uid]);
        successResponse(tetSchedule($award->fetch() ?: null, (int)(microtime(true)*1000)));
    }
    $revision = $request['revision'] ?? null;
    $slot = $request['slot'] ?? null;
    if (!in_array($action, ['enter', 'shuffle', 'fixed', 'draw'], true)
        || ($action !== 'enter' && (!is_int($revision) || $revision < 1))
        || ($action === 'draw' && (!is_int($slot) || $slot < 0 || $slot > 8))) {
        errorResponse('Invalid Tet action', 400);
    }
    if ($seconds > 0) {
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
        $before = [
            'revision'=>(int)$row['revision'], 'used'=>(int)$row['shuffle_count'],
            'deck'=>json_decode($row['envelopes'], true, 8, JSON_THROW_ON_ERROR),
            'mode'=>$row['claim_mode'], 'amount'=>$row['amount'] === null ? null : (int)$row['amount']
        ];
        $after = tetApply($before, $action, $revision, $slot);
        if ($after !== $before) {
            $save = $pdo->prepare('UPDATE tet_draws SET revision=?, shuffle_count=?, envelopes=?, claim_mode=?, amount=? WHERE user_id=?');
            $save->execute([$after['revision'], $after['used'], json_encode($after['deck'], JSON_THROW_ON_ERROR), $after['mode'], $after['amount'], $uid]);
        }
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
    successResponse(tetActionResult($before, $after, $action, $slot));
}
