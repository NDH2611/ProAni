<?php
declare(strict_types=1);

require_once __DIR__.'/../core/book-crypto.php';
require_once __DIR__.'/media.php';

function musicSnapshot(?array $row): array {
    return [
        'revision' => (int)($row['revision'] ?? 0),
        'tracks' => isset($row['content'])
            ? json_decode(bookOpen('music', $row['content']), true, 16, JSON_THROW_ON_ERROR)[0]['tracks']
            : [],
    ];
}

function musicPlaylist(): never {
    requireUser();
    session_write_close();
    requirePrivacyConsent();
    $row = database()->query("SELECT revision,content FROM shared_books WHERE book_id='music'")->fetch();
    successResponse(musicSnapshot($row ?: null));
}

function musicSavePlaylist(): never {
    $uid = requireUser();
    requireCsrf();
    session_write_close();
    $config = mediaConfigForHttp();
    requirePrivacyConsent($config['key']);
    $body = authJson(650000);
    $revision = $body['revision'] ?? null;
    $tracks = $body['tracks'] ?? null;
    if (!is_int($revision) || $revision < 0 || !is_array($tracks) || !array_is_list($tracks)) {
        errorResponse('Danh sách phát không hợp lệ.', 400);
    }
    $seen = [];
    foreach ($tracks as $track) {
        $id = $track['id'] ?? null;
        $title = $track['title'] ?? null;
        if (!is_array($track) || count($track) !== 4 || !pageIdValid($id) || isset($seen[$id])
            || !is_string($title) || trim($title) === '' || strlen($title) > 480
            || !array_key_exists('cover', $track)) {
            errorResponse('Thông tin bài hát không hợp lệ.', 400);
        }
        foreach (['audio' => 'audio/', 'cover' => 'image/'] as $field => $prefix) {
            $url = $track[$field] ?? null;
            if ($field === 'cover' && $url === null) continue;
            $ref = is_string($url) ? mediaRef($url) : null;
            $meta = $ref === null ? null : mediaMeta($config, $ref);
            if (!$meta || !str_starts_with($meta['mime'], $prefix)) errorResponse('Tệp bài hát hoặc ảnh bìa không hợp lệ.', 400);
        }
        $seen[$id] = true;
    }
    $pdo = database();
    $pdo->beginTransaction();
    try {
        $pdo->exec("INSERT IGNORE INTO shared_books (book_id) VALUES ('music')");
        $current = $pdo->query("SELECT revision FROM shared_books WHERE book_id='music' FOR UPDATE")->fetchColumn();
        if ((int)$current !== $revision) {
            $pdo->rollBack();
            errorResponse('Danh sách phát vừa được cập nhật ở thiết bị khác.', 409);
        }
        $sealed = bookSeal('music', json_encode([['tracks' => $tracks]], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE));
        $write = $pdo->prepare("UPDATE shared_books SET revision=revision+1,content=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE book_id='music'");
        $write->execute([$sealed, $uid]);
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
    successResponse(['revision' => $revision + 1, 'tracks' => $tracks]);
}

function musicExtractAudio(string $input, string $output): bool {
    $command = ['/usr/bin/timeout', '-k', '3s', '90s', '/usr/bin/ffmpeg', '-nostdin', '-loglevel', 'error', '-y',
        '-threads', '1', '-protocol_whitelist', 'file', '-f', 'mov', '-enable_drefs', '0', '-i', $input,
        '-map', '0:a:0', '-vn', '-sn', '-dn', '-map_metadata', '-1', '-map_chapters', '-1', '-c:a', 'aac',
        '-threads', '1', '-ac', '2', '-b:a', '128k', '-movflags', '+faststart', '-f', 'ipod', $output];
    $null = '/dev/null';
    $process = proc_open($command, [['file',$null,'r'], ['file',$null,'w'], ['file',$null,'w']], $pipes);
    return is_resource($process) && proc_close($process) === 0;
}

function musicUpload(): never {
    requireUser();
    requireCsrf();
    session_write_close();
    $config = mediaConfigForHttp();
    requirePrivacyConsent($config['key']);
    $file = $_FILES['file'] ?? [];
    $input = $file['tmp_name'] ?? '';
    if (($file['error'] ?? 1) !== UPLOAD_ERR_OK || !is_string($input) || !is_uploaded_file($input) || filesize($input) > 104857600) {
        errorResponse('Nhạc vượt 100 MB hoặc tải lên chưa hoàn tất.', 413);
    }
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($input);
    $output = null;
    $status = 422;
    $message = 'Không đọc được tệp âm thanh.';
    try {
        do {
            if (in_array($mime, ['video/mp4','audio/mp4','audio/x-m4a','application/mp4'], true)) {
                $output = tempnam(sys_get_temp_dir(), 'proani-music-');
                $status = 503;
                $message = 'Máy Home chưa sẵn sàng xử lý MP4.';
                if ($output === false || !is_executable('/usr/bin/ffmpeg') || !is_executable('/usr/bin/timeout')) break;
                $status = 422;
                $message = 'MP4 không có âm thanh hợp lệ hoặc quá thời gian xử lý.';
                if (!musicExtractAudio($input, $output)) break;
                $input = $output;
                $mime = 'audio/mp4';
            } elseif ($mime !== 'audio/mpeg') {
                $status = 415;
                $message = 'Hãy chọn tệp MP3, MP4 hoặc M4A.';
                break;
            }
            $size = filesize($input);
            $hash = hash_file('sha256', $input);
            if (!$size || $size > 104857600 || $hash === false) break;
            if (mediaSaveUpload($config, $input, $mime, $size, $hash) === null) {
                $status = 507;
                $message = 'Kho media đã hết dung lượng.';
                break;
            }
            $url = 'api/v1/media/file?id='.$hash;
        } while (false);
    } finally {
        if (is_string($output)) unlink($output);
    }
    if (!isset($url)) errorResponse($message, $status);
    successResponse(['url' => $url]);
}
