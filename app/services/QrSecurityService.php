<?php

namespace App\Services;

use App\Models\Ticket;

class QrSecurityService
{
    public function generateQrPayload(Ticket $ticket): string
    {
        $nonce = bin2hex(random_bytes(8));
        $plaintext = json_encode([
            'tid' => $ticket->ticket_id,
            'seq' => $ticket->sequence_no,
            'ts' => now()->timestamp,
            'nonce' => $nonce,
        ]);

        $rawKey = $ticket->qr_encryption_key ?? bin2hex(random_bytes(32));
        $key = hash('sha256', $rawKey, true);
        $iv = random_bytes(16);

        $encrypted = openssl_encrypt($plaintext, 'aes-256-cbc', $key, OPENSSL_RAW_DATA, $iv);
        if ($encrypted === false) {
            throw new \RuntimeException('AES encryption failed');
        }

        $hmac = hash_hmac('sha256', $iv . $encrypted, $key, true);
        return base64_encode($iv . $hmac . $encrypted);
    }

    public function verifyQrPayload(string $blob, Ticket $ticket): ?array
    {
        $decoded = base64_decode($blob, true);
        if ($decoded === false || strlen($decoded) < 48) {
            return null;
        }

        $rawKey = $ticket->qr_encryption_key ?? '';
        $key = hash('sha256', $rawKey, true);

        $iv = substr($decoded, 0, 16);
        $hmac = substr($decoded, 16, 32);
        $ciphertext = substr($decoded, 48);

        $expectedHmac = hash_hmac('sha256', $iv . $ciphertext, $key, true);
        if (!hash_equals($expectedHmac, $hmac)) {
            return null;
        }

        $plaintext = openssl_decrypt($ciphertext, 'aes-256-cbc', $key, OPENSSL_RAW_DATA, $iv);
        if ($plaintext === false) {
            return null;
        }

        $payload = json_decode($plaintext, true);
        if (!is_array($payload) || ($payload['tid'] ?? null) !== $ticket->ticket_id) {
            return null;
        }

        return $payload;
    }
}