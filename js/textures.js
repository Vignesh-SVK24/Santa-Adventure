/**
 * ============================================================================
 * 1. PROCEDURAL PBR TEXTURE FACTORY (Color, Roughness, Bump & Emissive Maps)
 * ============================================================================
 */
class PBRTextureFactory {
    static createGlisteningSnowMaps() {
        const size = 256;
        const colorCanvas = document.createElement('canvas');
        const bumpCanvas = document.createElement('canvas');
        const roughCanvas = document.createElement('canvas');
        colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
        colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

        const cCtx = colorCanvas.getContext('2d');
        const bCtx = bumpCanvas.getContext('2d');
        const rCtx = roughCanvas.getContext('2d');

        cCtx.fillStyle = '#eef4fc';
        cCtx.fillRect(0, 0, size, size);
        bCtx.fillStyle = '#808080';
        bCtx.fillRect(0, 0, size, size);
        rCtx.fillStyle = '#b5b5b5';
        rCtx.fillRect(0, 0, size, size);

        // Furrowed longitudinal ice tracks
        for (let i = 0; i < 44; i++) {
            const x = Math.random() * size;
            const w = 2 + Math.random() * 6;
            cCtx.fillStyle = 'rgba(203, 224, 248, 0.45)';
            cCtx.fillRect(x, 0, w, size);

            bCtx.fillStyle = 'rgba(55, 55, 55, 0.5)';
            bCtx.fillRect(x, 0, w, size);

            rCtx.fillStyle = 'rgba(35, 35, 35, 0.65)';
            rCtx.fillRect(x, 0, w * 0.7, size);
        }

        // Glistening micro ice crystals
        for (let i = 0; i < 900; i++) {
            const x = Math.random() * size;
            const y = Math.random() * size;
            const r = 0.8 + Math.random() * 2.2;
            cCtx.fillStyle = '#ffffff';
            cCtx.beginPath();
            cCtx.arc(x, y, r, 0, Math.PI * 2);
            cCtx.fill();

            bCtx.fillStyle = '#d8d8d8';
            bCtx.fillRect(x, y, r, r);

            rCtx.fillStyle = '#181818';
            rCtx.fillRect(x, y, r, r);
        }

        const map = new THREE.CanvasTexture(colorCanvas);
        const bumpMap = new THREE.CanvasTexture(bumpCanvas);
        const roughnessMap = new THREE.CanvasTexture(roughCanvas);
        [map, bumpMap, roughnessMap].forEach(t => {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(3, 45);
        });
        return { map, bumpMap, roughnessMap };
    }

    static createVelvetFabricMaps() {
        const size = 128;
        const colorCanvas = document.createElement('canvas');
        const bumpCanvas = document.createElement('canvas');
        colorCanvas.width = bumpCanvas.width = size;
        colorCanvas.height = bumpCanvas.height = size;

        const cCtx = colorCanvas.getContext('2d');
        const bCtx = bumpCanvas.getContext('2d');

        cCtx.fillStyle = '#dc2626';
        cCtx.fillRect(0, 0, size, size);
        bCtx.fillStyle = '#808080';
        bCtx.fillRect(0, 0, size, size);

        for (let y = 0; y < size; y += 2) {
            for (let x = 0; x < size; x += 2) {
                const n = Math.random();
                cCtx.fillStyle = n > 0.5 ? 'rgba(255,90,90,0.12)' : 'rgba(120,10,10,0.16)';
                cCtx.fillRect(x, y, 2, 2);

                const bVal = Math.floor(105 + n * 55);
                bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
                bCtx.fillRect(x, y, 2, 2);
            }
        }

        const map = new THREE.CanvasTexture(colorCanvas);
        const bumpMap = new THREE.CanvasTexture(bumpCanvas);
        [map, bumpMap].forEach(t => {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(4, 4);
        });
        return { map, bumpMap };
    }

    static createSherpaFurBump() {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#707070';
        ctx.fillRect(0, 0, size, size);

        for (let i = 0; i < 450; i++) {
            const x = Math.random() * size;
            const y = Math.random() * size;
            const r = 2 + Math.random() * 5;
            const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
            grad.addColorStop(0, '#ffffff');
            grad.addColorStop(1, 'rgba(112,112,112,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(3, 3);
        return tex;
    }

    static createPineBarkMaps() {
        const size = 128;
        const cCanvas = document.createElement('canvas');
        const bCanvas = document.createElement('canvas');
        cCanvas.width = bCanvas.width = size;
        cCanvas.height = bCanvas.height = size;
        const cCtx = cCanvas.getContext('2d');
        const bCtx = bCanvas.getContext('2d');

        cCtx.fillStyle = '#3e1f0d';
        cCtx.fillRect(0, 0, size, size);
        bCtx.fillStyle = '#757575';
        bCtx.fillRect(0, 0, size, size);

        for (let i = 0; i < 160; i++) {
            const x = Math.random() * size;
            const y = Math.random() * size;
            const h = 12 + Math.random() * 35;
            cCtx.fillStyle = Math.random() > 0.5 ? '#261105' : '#572d14';
            cCtx.fillRect(x, y, 3, h);
            bCtx.fillStyle = Math.random() > 0.5 ? '#222222' : '#d0d0d0';
            bCtx.fillRect(x, y, 3, h);
        }

        const map = new THREE.CanvasTexture(cCanvas);
        const bumpMap = new THREE.CanvasTexture(bCanvas);
        map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
        return { map, bumpMap };
    }

    static createSnowballMaps() {
        const size = 256;
        const cCanvas = document.createElement('canvas');
        const bCanvas = document.createElement('canvas');
        cCanvas.width = bCanvas.width = size;
        cCanvas.height = bCanvas.height = size;
        const cCtx = cCanvas.getContext('2d');
        const bCtx = bCanvas.getContext('2d');

        cCtx.fillStyle = '#f1f5f9';
        cCtx.fillRect(0, 0, size, size);
        bCtx.fillStyle = '#808080';
        bCtx.fillRect(0, 0, size, size);

        for (let i = 0; i < 750; i++) {
            const x = Math.random() * size;
            const y = Math.random() * size;
            const r = 3 + Math.random() * 14;
            const shade = Math.floor(215 + Math.random() * 40);
            cCtx.fillStyle = `rgb(${shade - 6},${shade},255)`;
            cCtx.beginPath();
            cCtx.arc(x, y, r, 0, Math.PI * 2);
            cCtx.fill();

            const bVal = Math.floor(60 + Math.random() * 180);
            bCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.55)`;
            bCtx.beginPath();
            bCtx.arc(x, y, r, 0, Math.PI * 2);
            bCtx.fill();
        }

        const map = new THREE.CanvasTexture(cCanvas);
        const bumpMap = new THREE.CanvasTexture(bCanvas);
        map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
        return { map, bumpMap };
    }

    static createCandyStripeTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 128;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 128, 128);

        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        for (let i = -128; i < 256; i += 32) {
            ctx.moveTo(i, 0);
            ctx.lineTo(i + 15, 0);
            ctx.lineTo(i - 49, 128);
            ctx.lineTo(i - 64, 128);
            ctx.closePath();
        }
        ctx.fill();

        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        for (let i = -128; i < 256; i += 32) {
            ctx.beginPath();
            ctx.moveTo(i + 15, 0);
            ctx.lineTo(i - 49, 128);
            ctx.stroke();
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
    }

    static createCabinWoodTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 128;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#4a2511';
        ctx.fillRect(0, 0, 128, 128);
        for (let y = 0; y < 128; y += 16) {
            ctx.fillStyle = y % 32 === 0 ? '#5c2f16' : '#3d1e0d';
            ctx.fillRect(0, y, 128, 14);
            ctx.fillStyle = '#241005';
            ctx.fillRect(0, y + 14, 128, 2);
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
    }

    static createWindowGlowTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 64;
        const ctx = canvas.getContext('2d');
        const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 34);
        grad.addColorStop(0, '#fef9c3');
        grad.addColorStop(0.55, '#fbbf24');
        grad.addColorStop(1, '#d97706');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 64, 64);

        // Window mullion cross
        ctx.fillStyle = '#3b1d0a';
        ctx.fillRect(30, 0, 4, 64);
        ctx.fillRect(0, 30, 64, 4);
        ctx.strokeStyle = '#3b1d0a';
        ctx.lineWidth = 5;
        ctx.strokeRect(0, 0, 64, 64);

        return new THREE.CanvasTexture(canvas);
    }
}
