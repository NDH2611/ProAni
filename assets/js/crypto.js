const DEFAULT_ITERATIONS = 600000;

async function deriveKey(passcode, saltBase64, iterations) {
    const encoder = new TextEncoder();
    const passcodeBytes = encoder.encode(passcode);
    const salt = base64ToUint8Array(saltBase64);

    const keyMaterial = await crypto.subtle.importKey(
        "raw",
        passcodeBytes,
        { name: "PBKDF2" },
        false,
        ["deriveKey"]
    );

    const key = await crypto.subtle.deriveKey(
        {
            name: "PBKDF2",
            salt: salt,
            iterations: iterations,
            hash: "SHA-256"
        },
        keyMaterial,
        {
            name: "AES-GCM",
            length: 256 
        },
        false,
        ["encrypt", "decrypt"]
    );

    return key;
}

async function encryptMessage(plaintext, passcode) {
    const iterations = DEFAULT_ITERATIONS;
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const saltBase64 = uint8ArrayToBase64(salt);
    const key = await deriveKey(passcode, saltBase64, iterations);
    const plaintextBytes = new TextEncoder().encode(plaintext);
    const encryptedBuffer = await crypto.subtle.encrypt(
        {
            name: "AES-GCM",
            iv: iv
        },
        key,
        plaintextBytes
    );
    return { salt: saltBase64,
             iv: uint8ArrayToBase64(iv),
             encryptedMessage: uint8ArrayToBase64(new Uint8Array(encryptedBuffer)),
             iterations: iterations
    };
}

async function decryptMessage(ciphertextB64, ivB64, key) {
    const ciphertext = base64ToUint8Array(ciphertextB64);
    const iv = base64ToUint8Array(ivB64);
    try {
        const decryptedBuffer = await crypto.subtle.decrypt(
            {
                name: "AES-GCM",
                iv: iv
            },
            key,
            ciphertext
        );
        return new TextDecoder().decode(decryptedBuffer);
    } catch (error) {
        throw new Error("DECRYPT_FAILED");
    }
}

function base64ToUint8Array(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

function uint8ArrayToBase64(bytes) {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

export {
    deriveKey,
    encryptMessage,
    decryptMessage
};
